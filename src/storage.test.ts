import { describe, expect, it } from "vitest";
import type { WorkoutEntry } from "./training/model";
import { applyTrainingAction, createProgress } from "./training/progress";
import {
  clearSnapshotIfUnchanged,
  decodeSnapshotJSON,
  makeSnapshot,
  readSnapshot,
  restoreSnapshot,
  saveInitialProgress,
  serializeSnapshot,
  STORAGE_KEY,
  transactSnapshot,
  writeSnapshot,
  type StorageLike,
} from "./storage";
import type { Progress } from "./training/model";

class MemoryStorage implements StorageLike {
  value: string | null = null;
  failRead = false;
  failWrite = false;

  getItem(key: string): string | null {
    if (key !== STORAGE_KEY) return null;
    if (this.failRead) throw new Error("read denied");
    return this.value;
  }

  setItem(key: string, value: string): void {
    if (key !== STORAGE_KEY) return;
    if (this.failWrite) throw new Error("quota");
    this.value = value;
  }

  removeItem(key: string): void {
    if (key === STORAGE_KEY) this.value = null;
  }
}

function legacyV4Raw(progress: Progress, revision: number): string {
  const value = JSON.parse(serializeSnapshot(makeSnapshot(progress, revision))) as {
    version: number;
    progress: Record<string, unknown>;
  };
  value.version = 4;
  delete value.progress["beginnerMovement"];
  delete value.progress["beginnerPlans"];
  delete value.progress["beginnerRowSetup"];
  delete value.progress["beginnerStarterOffer"];
  return JSON.stringify(value);
}

describe("versioned local storage", () => {
  it("reads missing, valid, damaged, future-version, and unavailable data distinctly", () => {
    const storage = new MemoryStorage();
    expect(readSnapshot(storage)).toEqual({ status: "missing", raw: null });
    storage.value = JSON.stringify(makeSnapshot(createProgress(7, 10), 4));
    expect(readSnapshot(storage)).toMatchObject({ status: "valid", snapshot: { version: 5, revision: 4 } });
    storage.value = "{";
    expect(readSnapshot(storage).status).toBe("invalid");
    storage.value = JSON.stringify({ ...makeSnapshot(createProgress(7, 10), 4), version: 3 });
    expect(readSnapshot(storage)).toMatchObject({
      status: "invalid",
      message: "Saved progress can’t be opened. Clear progress to start a new plan.",
    });
    storage.value = JSON.stringify({ version: 2, revision: 1, progress: {} });
    expect(readSnapshot(storage).status).toBe("invalid");
    storage.failRead = true;
    expect(readSnapshot(storage).status).toBe("unavailable");
  });

  it("creates an initial baseline only when the key is still missing", async () => {
    const storage = new MemoryStorage();
    const progress = createProgress(7, 10, "first-workout");
    const result = await saveInitialProgress(storage, progress);
    expect(result.status).toBe("saved");
    expect(readSnapshot(storage)).toMatchObject({ status: "valid", snapshot: { revision: 1, progress: { activeWorkout: { id: "first-workout" } } } });
    const second = await saveInitialProgress(storage, createProgress(4, 11));
    expect(second.status).toBe("stale");
  });

  it("compares the displayed revision before writing and rejects stale mutations", async () => {
    const storage = new MemoryStorage();
    writeSnapshot(storage, makeSnapshot(createProgress(7, 10), 3));
    const originalRaw = storage.value!;
    const accepted = await transactSnapshot(storage, 3, (progress) => ({ ...progress, assistance: "band" }), originalRaw);
    expect(accepted.status).toBe("saved");
    if (accepted.status !== "saved") throw new Error("Expected a saved snapshot");
    expect(accepted.snapshot.revision).toBe(4);
    expect(accepted.snapshot.progress.assistance).toBe("band");
    const stale = await transactSnapshot(storage, 3, (progress) => applyTrainingAction(progress, { type: "DEFER_RETEST", now: 20 }), originalRaw);
    expect(stale.status).toBe("stale");
  });

  it("keeps write failures explicit and leaves the attempted progress available in memory", async () => {
    const storage = new MemoryStorage();
    writeSnapshot(storage, makeSnapshot(createProgress(7, 10), 1));
    storage.failWrite = true;
    const result = await transactSnapshot(storage, 1, (progress) => applyTrainingAction(progress, { type: "DEFER_RETEST", now: 20 }), storage.value!);
    expect(result.status).toBe("write-failed");
    if (result.status !== "write-failed") throw new Error("Expected a write failure");
    expect(result.snapshot.progress.retestDeferredUntil).toBe(20 + 7 * 24 * 60 * 60 * 1000);
    expect(readSnapshot(storage)).toMatchObject({ status: "valid", snapshot: { revision: 1 } });
  });

  it("clears unreadable data only if its raw value has not been replaced", async () => {
    const storage = new MemoryStorage();
    const corrupt = "not a snapshot";
    const valid = JSON.stringify(makeSnapshot(createProgress(7, 100), 8));
    storage.value = corrupt;
    const originalGet = storage.getItem.bind(storage);
    let reads = 0;
    storage.getItem = (key) => {
      reads += 1;
      if (reads === 2) storage.value = valid;
      return originalGet(key);
    };
    const result = await clearSnapshotIfUnchanged(storage, corrupt, "invalid");
    expect(result.status).toBe("changed");
    expect(storage.value).toBe(valid);
  });

  it("clears the same unreadable value after the separate confirmation step", async () => {
    const storage = new MemoryStorage();
    storage.value = "broken";
    const result = await clearSnapshotIfUnchanged(storage, "broken", "invalid");
    expect(result.status).toBe("cleared");
    expect(readSnapshot(storage)).toEqual({ status: "missing", raw: null });
  });

  it("restores a backup with the destination revision rather than its imported revision", async () => {
    const storage = new MemoryStorage();
    const current = makeSnapshot(createProgress(7, 10), 5);
    writeSnapshot(storage, current);
    const expectedRaw = storage.value;
    const imported = makeSnapshot(createProgress(12, 20), 900);
    const result = await restoreSnapshot(storage, imported, expectedRaw);
    expect(result).toMatchObject({ status: "restored", snapshot: { version: 5, revision: 6, progress: { testedMax: 12 } } });
  });

  it("reads and upgrades a v4 beginner save without changing its active workout or history", async () => {
    const progress = createProgress(0, 10, "legacy-active");
    const legacyPlan = {
      day: "solo" as const,
      exercises: [
        { movement: "assisted" as const, targets: [5, 5] },
        { movement: "rows" as const, targets: [6, 6] },
      ],
    };
    progress.prescriptions.solo = legacyPlan;
    progress.activeWorkout!.displayedPrescription = legacyPlan;
    progress.testCycleDays.solo.prescription = legacyPlan;
    const legacyHistory: WorkoutEntry = {
      kind: "workout",
      id: "legacy-checkin",
      workoutId: "older-workout",
      completedAt: 5,
      day: "solo",
      testedMax: 0,
      target: { kind: "milestone", reps: 1 },
      prescription: legacyPlan,
      testCycle: 0,
      outcome: { kind: "about-right", completion: "as-planned" },
      wasLighterWeek: false,
      assistanceLevel: 1,
      rowHeightLevel: 0,
      assistanceMethod: "foot",
      assistanceSetup: "Same stable foot support",
      rowSetup: "Same safely secured bar height",
    };
    progress.history = [legacyHistory];
    const raw = legacyV4Raw(progress, 8);
    const storage = new MemoryStorage();
    storage.value = raw;

    const result = readSnapshot(storage);
    expect(result).toMatchObject({
      status: "valid",
      snapshot: {
        version: 5,
        revision: 8,
        progress: {
          beginnerMovement: null,
          beginnerStarterOffer: true,
          prescriptions: { solo: legacyPlan },
          activeWorkout: { id: "legacy-active", displayedPrescription: legacyPlan },
          history: [legacyHistory],
        },
      },
      raw,
    });

    if (result.status !== "valid") throw new Error("Expected a readable v4 save");
    const migrated = await transactSnapshot(storage, 8, (current) => ({ ...current, retestDeferredUntil: 123 }), raw);
    expect(migrated.status).toBe("saved");
    expect(storage.value).toContain('"version":5');
    expect(readSnapshot(storage)).toMatchObject({ status: "valid", snapshot: { version: 5, revision: 9 } });
  });

  it("round-trips qualitative v5 history without retaining numeric actuals", () => {
    const progress = createProgress(7, 10, "active-workout");
    const prescription = { day: "solo" as const, exercises: [{ movement: "strict" as const, targets: [2, 2, 2, 2, 2, 2] }] };
    const entry: WorkoutEntry = {
      kind: "workout",
      id: "checkin-one",
      workoutId: "workout-one",
      completedAt: 30,
      day: "solo",
      testedMax: 7,
      target: { kind: "milestone", reps: 10 },
      prescription,
      testCycle: 0,
      outcome: { kind: "comfortable", completion: "as-planned" },
      wasLighterWeek: false,
      assistanceLevel: 1,
      rowHeightLevel: 0,
      assistanceMethod: "foot",
      assistanceSetup: "Same stable foot support",
      rowSetup: "Same safely secured bar height",
      tipsEligible: true,
    };
    progress.history = [entry];
    const raw = serializeSnapshot(makeSnapshot(progress, 7));
    const restored = decodeSnapshotJSON(raw);
    expect(restored.status).toBe("valid");
    if (restored.status !== "valid") throw new Error("Expected the v4 snapshot to decode");
    expect(restored.snapshot.revision).toBe(7);
    expect(restored.snapshot.version).toBe(5);
    expect(restored.snapshot.progress.history[0]).toMatchObject({
      outcome: { kind: "comfortable", completion: "as-planned" },
      prescription,
      testCycle: 0,
      tipsEligible: true,
    });
    expect(restored.snapshot.progress.history[0]).not.toHaveProperty("results");
    expect(raw).not.toContain("actualSets");
  });

  it("rejects a v4 history event with legacy numeric result fields", () => {
    const progress = createProgress(7, 10, "active-workout");
    const event: WorkoutEntry = {
      kind: "workout",
      id: "checkin-one",
      workoutId: "workout-one",
      completedAt: 30,
      day: "solo",
      testedMax: 7,
      target: { kind: "milestone", reps: 10 },
      prescription: { day: "solo", exercises: [{ movement: "strict", targets: [2, 2, 2, 2, 2, 2] }] },
      testCycle: 0,
      outcome: { kind: "comfortable", completion: "as-planned" },
      wasLighterWeek: false,
      assistanceLevel: 1,
      rowHeightLevel: 0,
      assistanceMethod: "foot",
      assistanceSetup: "Same stable foot support",
      rowSetup: "Same safely secured bar height",
    };
    progress.history = [event];
    const value = JSON.parse(serializeSnapshot(makeSnapshot(progress, 7))) as {
      version: number;
      revision: number;
      progress: { history: Array<Record<string, unknown>> };
    };
    value.progress.history[0]!["results"] = [{ movement: "strict", actualSets: [{ reps: 2 }] }];
    expect(decodeSnapshotJSON(JSON.stringify(value)).status).toBe("invalid");
  });

  it("clears a valid save only when the confirmed raw value is still current", async () => {
    const storage = new MemoryStorage();
    const original = JSON.stringify(makeSnapshot(createProgress(7, 100), 8));
    const newer = JSON.stringify(makeSnapshot(createProgress(9, 120), 9));
    storage.value = original;
    const originalGet = storage.getItem.bind(storage);
    let reads = 0;
    storage.getItem = (key) => {
      reads += 1;
      if (reads === 2) storage.value = newer;
      return originalGet(key);
    };
    expect(await clearSnapshotIfUnchanged(storage, original, "valid")).toMatchObject({ status: "changed", current: { status: "valid", snapshot: { revision: 9 } } });
    expect(storage.value).toBe(newer);

    storage.getItem = originalGet;
    expect(await clearSnapshotIfUnchanged(storage, newer, "valid")).toEqual({ status: "cleared" });
    expect(readSnapshot(storage)).toEqual({ status: "missing", raw: null });
  });

  it("rejects a stale tab after clear and recreation reuses revision 1", async () => {
    const storage = new MemoryStorage();
    writeSnapshot(storage, makeSnapshot(createProgress(7, 100), 1));
    const staleTabRaw = storage.value!;
    expect(await clearSnapshotIfUnchanged(storage, staleTabRaw, "valid")).toEqual({ status: "cleared" });
    const fresh = await saveInitialProgress(storage, createProgress(9, 200));
    expect(fresh.status).toBe("saved");
    if (fresh.status !== "saved") throw new Error("Expected a new baseline");
    expect(fresh.snapshot.revision).toBe(1);

    const staleMutation = await transactSnapshot(storage, 1, (progress) => ({ ...progress, assistance: "band" }), staleTabRaw);
    expect(staleMutation.status).toBe("stale");
    expect(readSnapshot(storage)).toMatchObject({ status: "valid", snapshot: { revision: 1, progress: { testedMax: 9, assistance: "foot" } } });
  });

  it("starts restored revision at 1 for missing or unreadable destination data and rejects unsafe timestamps", async () => {
    const storage = new MemoryStorage();
    const imported = makeSnapshot(createProgress(12, 20), 900);
    expect(await restoreSnapshot(storage, imported, null)).toMatchObject({ status: "restored", snapshot: { revision: 1 } });
    storage.value = "broken";
    const result = await restoreSnapshot(storage, imported, "broken");
    expect(result).toMatchObject({ status: "restored", snapshot: { revision: 1 } });
    const malformedTimestamp = JSON.stringify({ ...imported, progress: { ...imported.progress, testedAt: 8_640_000_000_000_001 } });
    expect(decodeSnapshotJSON(malformedTimestamp).status).toBe("invalid");
    expect(decodeSnapshotJSON(JSON.stringify({ ...imported, revision: Number.MAX_SAFE_INTEGER + 1 })).status).toBe("invalid");
  });

  it("requires a fresh preview if the destination changes while a backup is selected", async () => {
    const storage = new MemoryStorage();
    const original = makeSnapshot(createProgress(7, 10), 2);
    writeSnapshot(storage, original);
    const expectedRaw = storage.value;
    const changed = makeSnapshot(createProgress(9, 12), 3);
    const changedRaw = JSON.stringify(changed);
    const originalGet = storage.getItem.bind(storage);
    let reads = 0;
    storage.getItem = (key) => {
      reads += 1;
      if (reads === 2) storage.value = changedRaw;
      return originalGet(key);
    };
    const imported = makeSnapshot(createProgress(12, 20), 1);
    const result = await restoreSnapshot(storage, imported, expectedRaw);
    expect(result).toMatchObject({ status: "changed", current: { status: "valid", snapshot: { progress: { testedMax: 9 } } } });
    expect(storage.value).toBe(changedRaw);
  });
});
