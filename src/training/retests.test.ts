import { describe, expect, it } from "vitest";
import { initialPrescriptions } from "./program";
import { isRetestDue, retestDueAt, type Feedback, type Progress, type TrainingDay, type WorkoutOutcome } from "./model";
import { applyTrainingAction, createProgress } from "./progress";
import { previewRetest, retestContext } from "./retests";

function open(progress: Progress, id: string, now: number): Progress {
  return applyTrainingAction(progress, { type: "OPEN_WORKOUT", id, now });
}

function outcome(kind: Feedback): WorkoutOutcome {
  switch (kind) {
    case "comfortable": return { kind, completion: "as-planned" };
    case "about-right": return { kind, completion: "as-planned" };
    case "difficult": return { kind, completion: "unspecified" };
    case "modified": return { kind, completion: "unspecified", category: "something-else" };
  }
}

function complete(progress: Progress, id: string, now: number, feedback: Feedback = "about-right"): Progress {
  const active = progress.activeWorkout;
  if (!active) throw new Error("Missing active workout");
  return applyTrainingAction(progress, {
    type: "CHECK_IN", workoutId: active.id, day: active.day, outcome: outcome(feedback), now,
    historyId: `history-${id}`, offerId: `offer-${id}`,
    expected: active,
  });
}

function retest(progress: Progress, max: number, now: number): Progress {
  return applyTrainingAction(progress, {
    type: "RETEST", max, now, workoutId: `retest-workout-${now}`, historyId: `retest-history-${now}`,
    expectedRevision: 0,
    previewedAt: now,
    expectedContext: retestContext(progress),
  });
}

function keepLegacyBeginnerPlan(progress: Progress, rowTargets: number[] = [6, 6], assistedTargets: number[] = [5, 5]): Progress {
  const prescription = {
    day: "solo" as const,
    exercises: [
      { movement: "assisted" as const, targets: assistedTargets },
      { movement: "rows" as const, targets: rowTargets },
    ],
  };
  progress.prescriptions.solo = prescription;
  progress.testCycleDays.solo.prescription = prescription;
  progress.beginnerMovement = null;
  progress.beginnerPlans = { negative: null, rows: null };
  progress.beginnerRowSetup = null;
  progress.beginnerStarterOffer = false;
  if (progress.activeWorkout) progress.activeWorkout.displayedPrescription = prescription;
  return progress;
}

function selectDay(progress: Progress, day: TrainingDay, now: number): Progress {
  return progress.activeDay === day ? progress : applyTrainingAction(progress, { type: "SWITCH_DAY", day, now });
}

function setTargets(progress: Progress, day: TrainingDay, movement: string, targets: number[]) {
  const prescription = progress.prescriptions[day];
  if (!prescription) throw new Error(`No ${day} prescription`);
  const exercise = prescription.exercises.find((item) => item.movement === movement);
  if (!exercise) throw new Error(`No ${movement} exercise`);
  exercise.targets = targets;
}

describe("retest reminder date", () => {
  it("uses local calendar days across daylight-saving time and ignores legacy deferrals", () => {
    const testedAt = new Date(2026, 1, 14, 17, 42).getTime();
    const dueAt = retestDueAt(testedAt);
    const expected = new Date(2026, 2, 14).getTime();
    const progress = { ...createProgress(8, testedAt, "retest-date"), retestDeferredUntil: dueAt + 7 * 24 * 60 * 60 * 1000 };

    expect(dueAt).toBe(expected);
    expect(isRetestDue(progress, dueAt - 1)).toBe(false);
    expect(isRetestDue(progress, dueAt)).toBe(true);
  });
});

describe("v1.4 retest transitions", () => {
  it("keeps a selected row starter, its saved dose, setup, and recovery across 0→1→0 retests", () => {
    let progress = createProgress(0, 0, "row-starter");
    progress = applyTrainingAction(progress, {
      type: "SET_BEGINNER_MOVEMENT", movement: "rows", expectedWorkoutId: "row-starter", now: 1,
    });
    const rowPlan = { day: "solo" as const, exercises: [{ movement: "rows" as const, targets: [4, 3] }] };
    progress = {
      ...progress,
      rowSetup: "Saved upright bar setup",
      beginnerRowSetup: "Saved upright bar setup",
      beginnerPlans: { ...progress.beginnerPlans, rows: rowPlan },
      prescriptions: { ...progress.prescriptions, solo: rowPlan },
      activeWorkout: { ...progress.activeWorkout!, displayedPrescription: rowPlan, rowSetup: "Saved upright bar setup" },
      recovery: {
        ...progress.recovery,
        solo: [{
          prescription: { day: "solo", exercises: [{ movement: "rows" as const, targets: [6, 6] }] },
          assistanceLevel: progress.assistanceLevel,
          rowHeightLevel: progress.rowHeightLevel,
          assistanceMethod: progress.assistance,
          assistanceSetup: progress.assistanceSetups[progress.assistance],
          rowSetup: "Saved upright bar setup",
        }],
      },
    };

    progress = retest(progress, 1, 10);
    expect(progress.beginnerMovement).toBe("rows");
    expect(progress.beginnerPlans.rows).toEqual(rowPlan);
    expect(progress.prescriptions.solo).toEqual(rowPlan);
    expect(progress.activeWorkout?.displayedPrescription).toEqual(rowPlan);
    expect(progress.activeWorkout?.rowSetup).toBe("Saved upright bar setup");
    expect(progress.recovery.solo).toHaveLength(1);
    expect(progress.recovery.solo[0]?.prescription.exercises[0]?.targets).toEqual([6, 6]);

    progress = retest(progress, 0, 20);
    expect(progress.beginnerMovement).toBe("rows");
    expect(progress.prescriptions.solo).toEqual(rowPlan);
    expect(progress.activeWorkout?.displayedPrescription).toEqual(rowPlan);
    expect(progress.activeWorkout?.rowSetup).toBe("Saved upright bar setup");
  });

  it("requires a fresh preview when a lighter week ends between preview and save", () => {
    const progress = createProgress(10, 0);
    progress.lighterWeekEndsAt = 200;
    const preview = previewRetest(progress, 10, 199, 4);
    const stale = applyTrainingAction(progress, {
      type: "RETEST",
      max: preview.newMax,
      now: 200,
      previewedAt: preview.previewedAt,
      workoutId: "stale-lighter-workout",
      historyId: "stale-lighter-history",
      expectedRevision: preview.baseRevision,
      expectedContext: preview.expectedContext,
    });
    expect(stale).toBe(progress);
    expect(progress.history).toHaveLength(0);
  });

  it("rejects a retest preview after workout or recovery state changes", () => {
    const progress = createProgress(10, 0);
    const preview = previewRetest(progress, 11, 20, 3);
    const changed = { ...progress, difficultStreak: progress.difficultStreak + 1 };
    const stale = applyTrainingAction(changed, {
      type: "RETEST",
      max: preview.newMax,
      now: 21,
      previewedAt: preview.previewedAt,
      workoutId: "stale-fatigue-workout",
      historyId: "stale-fatigue-history",
      expectedRevision: preview.baseRevision,
      expectedContext: preview.expectedContext,
    });
    expect(stale).toBe(changed);
  });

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
    expect(progress.prescriptions.solo?.exercises[0]?.targets).toEqual([2, 2, 2, 2, 2, 2]);
    expect(progress.lastComparableDoses.solo).toBeNull();
    progress = retest(progress, 6, 4);
    expect(progress.prescriptions.solo?.exercises[0]?.targets).toEqual([2, 2, 2, 2, 2, 2]);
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

  it("starts the 0–2 plan when a retest crosses from three reps to two", () => {
    const progress = createProgress(3, 0);
    setTargets(progress, "solo", "assisted", [4, 5]);
    progress.activeWorkout = null;
    const lower = retest(progress, 2, 1);
    expect(lower.prescriptions.solo).toEqual({ day: "solo", exercises: [{ movement: "negative", targets: [2, 2] }] });
  });

  it("previews the ordinary dose after a lighter week has expired, even without an active workout", () => {
    const progress = createProgress(10, 0);
    progress.lighterWeekEndsAt = 100;
    expect(previewRetest(progress, 10, 99).displayedPrescription?.exercises[0]?.targets).toEqual([7, 5]);
    expect(previewRetest(progress, 10, 100).displayedPrescription?.exercises[0]?.targets).toEqual([7, 5, 5]);
  });

  it("increments the test cycle and offers an unchanged-workout review after four balanced reports", () => {
    let progress = createProgress(10, 0, "a1");
    progress = complete(progress, "a-one", 1, "about-right");
    progress = open(progress, "b1", 2);
    progress = complete(progress, "b-one", 3, "about-right");
    progress = selectDay(progress, "A", 4);
    progress = open(progress, "a2", 5);
    progress = complete(progress, "a-two", 6, "about-right");
    progress = selectDay(progress, "B", 7);
    progress = open(progress, "b2", 8);
    progress = complete(progress, "b-two", 9, "about-right");

    const result = retest(progress, 10, 100);
    expect(result.history[0]).toMatchObject({ kind: "retest", testCycle: 1, prompt: { kind: "unchanged-workout" } });
    expect(result.testCycle).toBe(1);
    expect(result.testCycleChanged).toEqual({ solo: false, A: false, B: false });
    expect(result.comfortableStreaks).toEqual({ solo: 0, A: 0, B: 0 });
    expect(result.aboutRightStreaks).toEqual({ solo: 0, A: 0, B: 0 });
    expect(result.activeWorkout).toMatchObject({ id: "retest-workout-100", testCycle: 1, testedMax: 10 });
  });

  it("uses a completed dose increase as separate before and after evidence", () => {
    let progress = createProgress(7, 0, "first");
    progress = complete(progress, "old-one", 1, "comfortable");
    progress = open(progress, "old-two", 2);
    progress = complete(progress, "old-two", 3, "comfortable");
    const increase = progress.offers[0]!;
    progress = applyTrainingAction(progress, { type: "ACCEPT_OFFER", offerId: increase.id, now: 4 });
    progress = open(progress, "new-dose", 5);
    progress = complete(progress, "new-dose", 6, "about-right");

    const result = retest(progress, 7, 100);
    expect(result.history[0]).toMatchObject({
      kind: "retest",
      prompt: {
        kind: "repeatable-work",
        day: "solo",
        before: { exercises: [{ targets: [2, 2, 2, 2, 2, 2] }] },
        after: { exercises: [{ targets: [3, 2, 2, 2, 2, 2] }] },
        evidence: { kind: "completed-dose-step" },
      },
    });
  });

  it("preserves accepted row-height proof when entry reps are lower and the reference label is unchanged", () => {
    let progress = keepLegacyBeginnerPlan(createProgress(0, 0), [10, 10], [8, 8]);
    progress = open(progress, "row-cap-one", 1);
    progress = complete(progress, "row-cap-one", 2, "comfortable");
    progress = open(progress, "row-cap-two", 3);
    progress = complete(progress, "row-cap-two", 4, "comfortable");
    const choiceOffer = progress.offers.find((offer) => offer.kind === "movement-choice");
    if (!choiceOffer || choiceOffer.kind !== "movement-choice") throw new Error("Expected a movement choice");
    const rowChoice = choiceOffer.choices.find((choice) => choice.kind === "sets" && choice.movement === "rows");
    if (!rowChoice || rowChoice.kind !== "sets") throw new Error("Expected a row height step");
    progress = applyTrainingAction(progress, {
      type: "ACCEPT_OFFER", offerId: choiceOffer.id, now: 5, movement: "rows", choiceKind: "sets", choiceId: rowChoice.choiceId,
    });
    expect(progress.rowHeightLevel).toBe(1);
    expect(progress.rowSetup).toBe("Same safely secured bar height");
    progress = open(progress, "row-height-entry", 6);
    progress = complete(progress, "row-height-entry", 7, "about-right");

    const completed = progress.history[0];
    expect(completed?.kind === "workout" && completed.acceptedHarderSetup).toMatchObject({
      movement: "rows",
      previousSetup: "Same safely secured bar height",
      newSetup: "Same safely secured bar height",
      previousLevel: 0,
      newLevel: 1,
      previousPrescription: { exercises: [{ targets: [8, 8] }, { targets: [10, 10] }] },
      entryPrescription: { exercises: [{ targets: [8, 8] }, { targets: [6, 6] }] },
    });
    const result = retest(progress, 0, 100);
    expect(result.history[0]).toMatchObject({
      kind: "retest",
      prompt: {
        kind: "repeatable-work",
        before: { exercises: [{ targets: [8, 8] }, { targets: [10, 10] }] },
        after: { exercises: [{ targets: [8, 8] }, { targets: [6, 6] }] },
        evidence: { kind: "accepted-harder-setup", movement: "rows", previousLevel: 0, newLevel: 1 },
      },
    });
  });

  it("does not reopen unchanged-work prompts after a setup changed and returned", () => {
    let progress = keepLegacyBeginnerPlan(createProgress(0, 0));
    const originalRow = progress.rowSetup;
    progress = applyTrainingAction(progress, { type: "SET_ROW_SETUP", setup: "Changed bar height" });
    progress = applyTrainingAction(progress, { type: "SET_ROW_SETUP", setup: originalRow });
    progress = open(progress, "one", 1);
    progress = complete(progress, "one", 2, "about-right");
    progress = open(progress, "two", 3);
    progress = complete(progress, "two", 4, "about-right");
    progress = open(progress, "three", 5);
    progress = complete(progress, "three", 6, "about-right");
    progress = open(progress, "four", 7);
    progress = complete(progress, "four", 8, "about-right");
    expect(retest(progress, 0, 100).history[0]).not.toHaveProperty("prompt");
  });

  it("suppresses retest prompts during an active lighter week, recovery, a cap, and maintenance", () => {
    let unchanged = createProgress(10, 0, "a1");
    unchanged = complete(unchanged, "a-one", 1, "about-right");
    unchanged = open(unchanged, "b1", 2);
    unchanged = complete(unchanged, "b-one", 3, "about-right");
    unchanged = selectDay(unchanged, "A", 4);
    unchanged = open(unchanged, "a2", 5);
    unchanged = complete(unchanged, "a-two", 6, "about-right");
    unchanged = selectDay(unchanged, "B", 7);
    unchanged = open(unchanged, "b2", 8);
    unchanged = complete(unchanged, "b-two", 9, "about-right");

    const activeLighter = { ...unchanged, lighterWeekEndsAt: 200 };
    expect(previewRetest(activeLighter, 10, 199).prompt).toBeUndefined();
    expect(previewRetest(activeLighter, 10, 200).prompt).toMatchObject({ kind: "unchanged-workout" });

    const withRecovery = { ...unchanged, recovery: { ...unchanged.recovery, A: [{
      prescription: unchanged.prescriptions.A!,
      assistanceLevel: unchanged.assistanceLevel,
      rowHeightLevel: unchanged.rowHeightLevel,
      assistanceMethod: unchanged.assistance,
      assistanceSetup: unchanged.assistanceSetups[unchanged.assistance],
      rowSetup: unchanged.rowSetup,
    }] } };
    expect(previewRetest(withRecovery, 10, 200).prompt).toBeUndefined();

    let capped = createProgress(9, 0, "cap-one");
    setTargets(capped, "solo", "strict", Array.from({ length: 8 }, () => 3));
    capped.activeWorkout = null;
    capped = open(capped, "cap-one", 1);
    capped = complete(capped, "cap-one", 2, "comfortable");
    capped = open(capped, "cap-two", 3);
    capped = complete(capped, "cap-two", 4, "comfortable");
    expect(previewRetest(capped, 9, 200).prompt).toBeUndefined();

    let maintenance = createProgress(30, 0, "maint-a");
    maintenance = complete(maintenance, "maint-a", 1, "about-right");
    maintenance = open(maintenance, "maint-b", 2);
    maintenance = complete(maintenance, "maint-b", 3, "about-right");
    maintenance = selectDay(maintenance, "A", 4);
    maintenance = open(maintenance, "maint-a2", 5);
    maintenance = complete(maintenance, "maint-a2", 6, "about-right");
    maintenance = selectDay(maintenance, "B", 7);
    maintenance = open(maintenance, "maint-b2", 8);
    maintenance = complete(maintenance, "maint-b2", 9, "about-right");
    expect(previewRetest(maintenance, 30, 200).prompt).toBeUndefined();
  });
});
