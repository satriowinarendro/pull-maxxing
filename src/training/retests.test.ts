import { describe, expect, it } from "vitest";
import { initialPrescriptions } from "./program";
import type { Feedback, Progress, TrainingDay } from "./model";
import { applyTrainingAction, createProgress } from "./progress";
import { previewRetest } from "./retests";

function open(progress: Progress, id: string, now: number): Progress {
  return applyTrainingAction(progress, { type: "OPEN_WORKOUT", id, now });
}

function complete(progress: Progress, id: string, now: number, feedback: Feedback = "about-right"): Progress {
  const active = progress.activeWorkout;
  if (!active) throw new Error("Missing active workout");
  return applyTrainingAction(progress, {
    type: "CHECK_IN", workoutId: active.id, day: active.day, feedback, now,
    historyId: `history-${id}`, offerId: `offer-${id}`,
  });
}

function retest(progress: Progress, max: number, now: number): Progress {
  return applyTrainingAction(progress, {
    type: "RETEST", max, now, workoutId: `retest-workout-${now}`, historyId: `retest-history-${now}`,
  });
}

function setTargets(progress: Progress, day: TrainingDay, movement: string, targets: number[]) {
  const prescription = progress.prescriptions[day];
  if (!prescription) throw new Error(`No ${day} prescription`);
  const exercise = prescription.exercises.find((item) => item.movement === movement);
  if (!exercise) throw new Error(`No ${movement} exercise`);
  exercise.targets = targets;
}

describe("v1.3 retest transitions", () => {
  it("carries a completed max-6 6×3 dose to max 7, but does not carry an accepted-only dose", () => {
    let completedDose = createProgress(6, 0);
    setTargets(completedDose, "solo", "strict", [3, 3, 3, 3, 3, 3]);
    completedDose.activeWorkout = null;
    completedDose = open(completedDose, "completed-dose", 1);
    completedDose = complete(completedDose, "completed-dose", 2);
    const carried = retest(completedDose, 7, 3);
    expect(carried.prescriptions.solo?.exercises[0]?.targets).toEqual([3, 3, 3, 3, 3, 3]);

    const acceptedOnly = createProgress(6, 0);
    setTargets(acceptedOnly, "solo", "strict", [3, 3, 3, 3, 3, 3]);
    acceptedOnly.activeWorkout = null;
    const fresh = retest(acceptedOnly, 7, 4);
    expect(fresh.prescriptions.solo?.exercises[0]?.targets).toEqual([2, 2, 2, 2, 2, 2]);
  });

  it("carries the completed portion of a sixth Day B set from 24 to 25", () => {
    let progress = createProgress(24, 0);
    progress.activeWorkout = null;
    progress.activeDay = "B";
    setTargets(progress, "B", "strict", [7, 7, 7, 7, 7, 4]);
    progress = open(progress, "day-b", 1);
    progress = complete(progress, "day-b", 2);
    const changed = retest(progress, 25, 3);
    expect(changed.prescriptions.B?.exercises[0]?.targets).toEqual([8, 8, 8, 8, 8, 4]);
  });

  it("keeps a lower comparable short-set dose below the new entry", () => {
    const progress = createProgress(8, 0);
    setTargets(progress, "solo", "strict", [1, 1, 1, 1, 1, 1]);
    progress.activeWorkout = null;
    const changed = retest(progress, 7, 1);
    expect(changed.prescriptions.solo?.exercises[0]?.targets).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it("does not revive a completed dose that a lower retest replaced", () => {
    let progress = createProgress(7, 0);
    progress.activeWorkout = null;
    setTargets(progress, "solo", "strict", [3, 3, 3, 3, 3, 3]);
    progress = open(progress, "completed-high-dose", 1);
    progress = complete(progress, "completed-high-dose", 2, "comfortable");
    expect(progress.lastComparableDoses.solo?.prescription.exercises[0]?.targets).toEqual([3, 3, 3, 3, 3, 3]);

    progress = retest(progress, 5, 3);
    expect(progress.prescriptions.solo?.exercises[0]?.targets).toEqual([2, 2, 2, 2]);
    expect(progress.lastComparableDoses.solo).toBeNull();
    progress = retest(progress, 6, 4);
    expect(progress.prescriptions.solo?.exercises[0]?.targets).toEqual([2, 2, 2, 2]);
  });

  it("enters exact maintenance targets at 30 and keeps those ceilings above 30", () => {
    const at29 = createProgress(29, 0);
    setTargets(at29, "A", "strict", [26, 15, 15]);
    setTargets(at29, "B", "strict", [9, 9, 9, 9, 9, 8]);
    at29.activeWorkout = null;
    const at30 = retest(at29, 30, 1);
    expect(at30.prescriptions.A?.exercises[0]?.targets).toEqual([21, 15, 15]);
    expect(at30.prescriptions.B?.exercises[0]?.targets).toEqual([9, 9, 9, 9, 9]);

    const high = createProgress(30, 0);
    setTargets(high, "A", "strict", [21, 15, 15]);
    setTargets(high, "B", "strict", [9, 9, 9, 9, 9]);
    high.activeWorkout = null;
    for (const max of [31, 40]) {
      const result = retest(high, max, max);
      expect(result.prescriptions.A?.exercises[0]?.targets).toEqual([21, 15, 15]);
      expect(result.prescriptions.B?.exercises[0]?.targets).toEqual([9, 9, 9, 9, 9]);
    }
  });

  it("starts an easier new maintenance entry with a return step when the 29-to-30 transition happens during recovery", () => {
    const progress = createProgress(29, 0);
    progress.activeWorkout = null;
    setTargets(progress, "A", "strict", [19, 15, 15]);
    progress.recovery.A = [{
      prescription: initialPrescriptions(29).A!,
      assistanceLevel: progress.assistanceLevel,
      rowHeightLevel: progress.rowHeightLevel,
      assistanceMethod: progress.assistance,
      assistanceSetup: progress.assistanceSetups[progress.assistance],
      rowSetup: progress.rowSetup,
      variation: null,
    }];
    const changed = retest(progress, 30, 1);
    expect(changed.prescriptions.A?.exercises[0]?.targets).toEqual([20, 15, 15]);
    expect(changed.recovery.A).toHaveLength(1);
    expect(changed.recovery.A[0]?.prescription.exercises[0]?.targets).toEqual([21, 15, 15]);
  });

  it("preserves return steps below fresh entry during a higher retest and offers them in reverse order", () => {
    let progress = createProgress(10, 0);
    progress.activeWorkout = null;
    progress.activeDay = "B";
    setTargets(progress, "B", "strict", [1, 3, 3, 3, 3]);
    const step = (targets: number[]) => ({
      prescription: { day: "B" as const, exercises: [{ movement: "strict" as const, targets }] },
      assistanceLevel: progress.assistanceLevel,
      rowHeightLevel: progress.rowHeightLevel,
      assistanceMethod: progress.assistance,
      assistanceSetup: progress.assistanceSetups[progress.assistance],
      rowSetup: progress.rowSetup,
      variation: null,
    });
    progress.recovery.B = [step([3, 3, 3, 3, 3]), step([2, 3, 3, 3, 3])];
    progress = retest(progress, 11, 1);
    expect(progress.prescriptions.B?.exercises[0]?.targets).toEqual([1, 3, 3, 3, 3]);
    expect(progress.recovery.B.map((item) => item.prescription.exercises[0]?.targets)).toEqual([
      [3, 3, 3, 3, 3], [2, 3, 3, 3, 3],
    ]);

    progress = open(progress, "restore-one", 2);
    progress = complete(progress, "restore-one", 3, "comfortable");
    progress = applyTrainingAction(progress, { type: "SWITCH_DAY", day: "B", now: 4 });
    progress = open(progress, "restore-two", 5);
    progress = complete(progress, "restore-two", 6, "comfortable");
    expect(progress.offers[0]).toMatchObject({ kind: "sets", reason: "restoration", prescription: { exercises: [{ targets: [2, 3, 3, 3, 3] }] } });
    const first = progress.offers[0]!;
    progress = applyTrainingAction(progress, { type: "ACCEPT_OFFER", offerId: first.id, now: 7 });
    expect(progress.recovery.B).toHaveLength(1);
  });

  it("keeps a smaller assisted dose when a max falls from three to two", () => {
    const progress = createProgress(3, 0);
    setTargets(progress, "solo", "assisted", [4, 5]);
    progress.activeWorkout = null;
    const lower = retest(progress, 2, 1);
    expect(lower.prescriptions.solo?.exercises.find((exercise) => exercise.movement === "assisted")?.targets).toEqual([4, 5]);
  });

  it("previews the ordinary dose after a lighter week has expired, even without an active workout", () => {
    const progress = createProgress(10, 0);
    progress.lighterWeekEndsAt = 100;
    expect(previewRetest(progress, 10, 99).displayedPrescription?.exercises[0]?.targets).toEqual([7, 5]);
    expect(previewRetest(progress, 10, 100).displayedPrescription?.exercises[0]?.targets).toEqual([7, 5, 5]);
  });
});
