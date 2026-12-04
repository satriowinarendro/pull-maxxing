import { describe, expect, it } from "vitest";
import { applyTrainingAction, createProgress } from "./training/progress";
import { emptyPrescriptions } from "./training/model";
import {
  clearUnreadableSnapshot,
  decodeSnapshotJSON,
  makeSnapshot,
  readSnapshot,
  restoreSnapshot,
  saveInitialProgress,
  STORAGE_KEY,
  transactSnapshot,
  writeSnapshot,
  type StorageLike,
} from "./storage";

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

describe("versioned local storage", () => {
  it("reads missing, valid, damaged, future-version, and unavailable data distinctly", () => {
    const storage = new MemoryStorage();
    expect(readSnapshot(storage)).toEqual({ status: "missing", raw: null });
    storage.value = JSON.stringify(makeSnapshot(createProgress(7, 10), 4));
    expect(readSnapshot(storage)).toMatchObject({ status: "valid", snapshot: { version: 3, revision: 4 } });
    storage.value = "{";
    expect(readSnapshot(storage).status).toBe("invalid");
    storage.value = JSON.stringify({ version: 2, revision: 1, progress: {} });
    expect(readSnapshot(storage).status).toBe("invalid");
    storage.failRead = true;
    expect(readSnapshot(storage).status).toBe("unavailable");
  });

  it("migrates v1 rows in memory, preserves the raw save, and writes v3 on the next mutation", async () => {
    const storage = new MemoryStorage();
    const starting = createProgress(7, 10, "first-workout");
    const checkedIn = applyTrainingAction(starting, {
      type: "CHECK_IN", workoutId: "first-workout", day: "solo", feedback: "about-right",
      now: 20, historyId: "first-entry", offerId: "unused",
    });
    const currentEntry = checkedIn.history[0];
    if (!currentEntry || currentEntry.kind !== "workout") throw new Error("Expected a workout history entry");
    const { kind: _kind, target: _target, ...legacyEntry } = currentEntry;
    const legacy = {
      ...checkedIn,
      history: [legacyEntry],
    };
    const raw = JSON.stringify({ version: 1, revision: 8, progress: legacy });
    storage.value = raw;

    const read = readSnapshot(storage);
    expect(read).toMatchObject({ status: "valid", raw, snapshot: { version: 3, revision: 8 } });
    if (read.status !== "valid") throw new Error("Expected migrated progress");
    expect(read.snapshot.progress.history[0]).toMatchObject({ kind: "workout", target: { kind: "unrecorded" } });
    expect(storage.value).toBe(raw);
    expect(decodeSnapshotJSON(raw)).toMatchObject({ status: "valid", snapshot: { version: 3, revision: 8 } });

    const updated = await transactSnapshot(storage, 8, (progress) =>
      applyTrainingAction(progress, { type: "DEFER_RETEST", now: 30 }),
    );
    expect(updated.status).toBe("saved");
    expect(JSON.parse(storage.value!).version).toBe(3);
    expect(readSnapshot(storage)).toMatchObject({ status: "valid", snapshot: { revision: 9 } });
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

  it("preserves a legacy 7–9 workout in place and adds a gradual return step only for a visible reduction", () => {
    const makeLegacy = (targets: number[]) => ({
      version: 2,
      revision: 4,
      progress: {
        testedMax: 7,
        testedAt: 100,
        assistance: "foot",
        prescriptions: { solo: { day: "solo", exercises: [{ movement: "strict", targets }] }, A: null, B: null },
        comfortableStreaks: { solo: 1, A: 0, B: 0 },
        difficultStreak: 0,
        offers: [],
        acceptedAssistance: null,
        lighterWeekEndsAt: null,
        retestDeferredUntil: null,
        activeDay: "solo",
        activeWorkout: { id: "legacy-active", day: "solo", openedAt: 101 },
        confirmedHistoryId: null,
        history: [],
      },
    });

    const reduced = decodeSnapshotJSON(JSON.stringify(makeLegacy([2, 2, 2, 2])));
    expect(reduced.status).toBe("valid");
    if (reduced.status !== "valid") throw new Error("Expected legacy progress");
    expect(reduced.snapshot.progress.prescriptions.solo?.exercises[0]?.targets).toEqual([2, 2, 2, 2]);
    expect(reduced.snapshot.progress.activeWorkout).toMatchObject({ id: "legacy-active", day: "solo" });
    expect(reduced.snapshot.progress.recovery.solo[0]?.prescription.exercises[0]?.targets).toEqual([3, 2, 2, 2]);

    const unreduced = decodeSnapshotJSON(JSON.stringify(makeLegacy([3, 3, 3, 3])));
    expect(unreduced.status).toBe("valid");
    if (unreduced.status !== "valid") throw new Error("Expected legacy progress");
    expect(unreduced.snapshot.progress.recovery.solo).toEqual([]);
    expect(unreduced.snapshot.progress.prescriptions.solo?.exercises[0]?.targets).toEqual([3, 3, 3, 3]);
  });

  it("opens an existing milestone-only save with workouts and preserves its test, history, and assistance", async () => {
    const storage = new MemoryStorage();
    const prior = createProgress(24, 10, "previous-workout");
    const checkedIn = applyTrainingAction(prior, {
      type: "CHECK_IN", workoutId: "previous-workout", day: "A", feedback: "about-right",
      now: 11, historyId: "first-entry", offerId: "unused",
    });
    const legacy = {
      ...createProgress(27, 20),
      prescriptions: emptyPrescriptions(),
      assistance: "band" as const,
      history: checkedIn.history,
      retestDeferredUntil: 99,
    };
    const legacyHistory = legacy.history.map((entry) => {
      if (entry.kind !== "workout") throw new Error("Expected workout history");
      const { kind: _kind, target: _target, ...row } = entry;
      return row;
    });
    storage.value = JSON.stringify({ version: 1, revision: 8, progress: { ...legacy, history: legacyHistory } });
    const result = await transactSnapshot(storage, 8, (progress) =>
      applyTrainingAction(progress, { type: "OPEN_WORKOUT", id: "next-day", now: 30 }),
    );
    expect(result.status).toBe("saved");
    expect(readSnapshot(storage)).toMatchObject({
      status: "valid",
      snapshot: {
        revision: 9,
        progress: {
          testedMax: 27, testedAt: 20, assistance: "band", history: expect.arrayContaining([
            expect.objectContaining({ kind: "workout", id: "first-entry", completionConfirmed: false, target: { kind: "unrecorded" } }),
          ]),
          retestDeferredUntil: 99, activeWorkout: { id: "next-day", day: "A" },
          prescriptions: { A: { exercises: [{ targets: [19, 14, 14] }] } },
        },
      },
    });
  });

  it("compares the displayed revision before writing and rejects stale mutations", async () => {
    const storage = new MemoryStorage();
    writeSnapshot(storage, makeSnapshot(createProgress(7, 10), 3));
    const accepted = await transactSnapshot(storage, 3, (progress) => ({ ...progress, assistance: "band" }));
    expect(accepted.status).toBe("saved");
    if (accepted.status !== "saved") throw new Error("Expected a saved snapshot");
    expect(accepted.snapshot.revision).toBe(4);
    expect(accepted.snapshot.progress.assistance).toBe("band");
    const stale = await transactSnapshot(storage, 3, (progress) => applyTrainingAction(progress, { type: "DEFER_RETEST", now: 20 }));
    expect(stale.status).toBe("stale");
  });

  it("keeps write failures explicit and leaves the attempted progress available in memory", async () => {
    const storage = new MemoryStorage();
    writeSnapshot(storage, makeSnapshot(createProgress(7, 10), 1));
    storage.failWrite = true;
    const result = await transactSnapshot(storage, 1, (progress) => applyTrainingAction(progress, { type: "DEFER_RETEST", now: 20 }));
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
    const result = await clearUnreadableSnapshot(storage, corrupt);
    expect(result.status).toBe("changed");
    expect(storage.value).toBe(valid);
  });

  it("clears the same unreadable value after the separate confirmation step", async () => {
    const storage = new MemoryStorage();
    storage.value = "broken";
    const result = await clearUnreadableSnapshot(storage, "broken");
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
    expect(result).toMatchObject({ status: "restored", snapshot: { version: 3, revision: 6, progress: { testedMax: 12 } } });
  });

  it("migrates a v2 snapshot to v3 with conservative recovery defaults", () => {
    const current = makeSnapshot(createProgress(7, 10), 4);
    const {
      assistanceLevel: _assistanceLevel,
      rowHeightLevel: _rowHeightLevel,
      assistanceSetups: _assistanceSetups,
      rowSetup: _rowSetup,
      recovery: _recovery,
      lastComparableDoses: _lastComparableDoses,
      variation: _variation,
      ceilingStreaks: _ceilingStreaks,
      ...legacyProgress
    } = current.progress;
    const raw = JSON.stringify({ version: 2, revision: 5, progress: legacyProgress });
    const migrated = decodeSnapshotJSON(raw);
    expect(migrated).toMatchObject({
      status: "valid",
      snapshot: {
        version: 3,
        revision: 5,
        progress: {
          assistanceSetups: { foot: "Same stable foot support" },
          rowSetup: "Same safely secured bar height",
          recovery: { solo: [], A: [], B: [] },
          lastComparableDoses: { solo: null, A: null, B: null },
          history: [],
        },
      },
    });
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
