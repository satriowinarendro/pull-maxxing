import { describe, expect, it } from "vitest";
import { applyTrainingAction, createProgress } from "./training/progress";
import { emptyPrescriptions } from "./training/model";
import {
  clearUnreadableSnapshot,
  makeSnapshot,
  readSnapshot,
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
    expect(readSnapshot(storage)).toEqual({ status: "missing" });
    storage.value = JSON.stringify(makeSnapshot(createProgress(7, 10), 4));
    expect(readSnapshot(storage)).toMatchObject({ status: "valid", snapshot: { version: 1, revision: 4 } });
    storage.value = "{";
    expect(readSnapshot(storage).status).toBe("invalid");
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
    writeSnapshot(storage, makeSnapshot(legacy, 8));
    const result = await transactSnapshot(storage, 8, (progress) =>
      applyTrainingAction(progress, { type: "OPEN_WORKOUT", id: "next-day", now: 30 }),
    );
    expect(result.status).toBe("saved");
    expect(readSnapshot(storage)).toMatchObject({
      status: "valid",
      snapshot: {
        revision: 9,
        progress: {
          testedMax: 27, testedAt: 20, assistance: "band", history: checkedIn.history,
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
    expect(readSnapshot(storage)).toEqual({ status: "missing" });
  });
});
