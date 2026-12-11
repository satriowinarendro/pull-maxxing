import { describe, expect, it } from "vitest";
import type { Feedback, Progress, TrainingDay, WorkoutOutcome } from "./model";
import { currentPrescription, DAY_MS, applyTrainingAction, createProgress, previewEasierOffer } from "./progress";
import { retestContext } from "./retests";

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

function complete(progress: Progress, kind: Feedback, id: string, now: number): Progress {
  const workout = progress.activeWorkout;
  if (!workout) throw new Error("No active workout to complete");
  return applyTrainingAction(progress, {
    type: "CHECK_IN",
    workoutId: workout.id,
    day: workout.day,
    outcome: outcome(kind),
    now,
    historyId: `history-${id}`,
    offerId: `offer-${id}`,
    expected: workout,
  });
}

function selectDay(progress: Progress, day: TrainingDay, now: number): Progress {
  return progress.activeDay === day ? progress : applyTrainingAction(progress, { type: "SWITCH_DAY", day, now });
}

function keepLegacyBeginnerPlan(progress: Progress): Progress {
  const prescription = {
    day: "solo" as const,
    exercises: [
      { movement: "assisted" as const, targets: [5, 5] },
      { movement: "rows" as const, targets: [6, 6] },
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

describe("v4 saved workout progression", () => {
  it("records only the immutable displayed plan, target, test cycle, and support levels", () => {
    const progress = createProgress(10, 100, "workout-A");
    const workout = progress.activeWorkout!;
    expect(workout).toMatchObject({ testedMax: 10, target: { kind: "milestone", reps: 15 }, testCycle: 0, assistanceLevel: 1, rowHeightLevel: 0 });
    const saved = complete(progress, "about-right", "a", 200);
    expect(saved.history[0]).toMatchObject({
      kind: "workout",
      day: "A",
      testedMax: 10,
      target: { kind: "milestone", reps: 15 },
      testCycle: 0,
      prescription: { day: "A", exercises: [{ movement: "strict", targets: [7, 5, 5] }] },
      assistanceLevel: 1,
      rowHeightLevel: 0,
      outcome: { kind: "about-right", completion: "as-planned" },
    });
    expect(JSON.stringify(saved.history[0])).not.toMatch(/actualSets|elapsedSeconds|weighted|timedReps/);
    expect(applyTrainingAction(saved, {
      type: "CHECK_IN", workoutId: workout.id, day: workout.day, outcome: outcome("about-right"), now: 201,
      historyId: "history-a", offerId: "offer-duplicate", expected: workout,
    })).toBe(saved);
  });

  it("refreshes a stale pending workout and requires confirmation against the new snapshot", () => {
    const progress = createProgress(7, 0, "pending");
    const oldWorkout = progress.activeWorkout!;
    progress.prescriptions.solo = {
      day: "solo",
      exercises: [{ movement: "strict", targets: [3, 2, 2, 2, 2, 2] }],
    };
    const stale = applyTrainingAction(progress, {
      type: "CHECK_IN", workoutId: oldWorkout.id, day: oldWorkout.day, outcome: outcome("comfortable"), now: 1,
      historyId: "history-stale", offerId: "offer-stale", expected: oldWorkout,
    });
    expect(stale.history).toHaveLength(0);
    expect(stale.activeWorkout?.displayedPrescription.exercises[0]?.targets).toEqual([3, 2, 2, 2, 2, 2]);

    const refreshed = stale.activeWorkout!;
    const saved = applyTrainingAction(stale, {
      type: "CHECK_IN", workoutId: refreshed.id, day: refreshed.day, outcome: outcome("comfortable"), now: 2,
      historyId: "history-fresh", offerId: "offer-fresh", expected: refreshed,
    });
    expect(saved.history).toHaveLength(1);
    expect(saved.history[0]?.kind === "workout" && saved.history[0].prescription.exercises[0]?.targets).toEqual([3, 2, 2, 2, 2, 2]);
  });

  it("keeps independent day offers when a user switches between A and B", () => {
    let progress = createProgress(10, 0, "a1");
    progress = complete(progress, "comfortable", "a-one", 1);
    progress = selectDay(progress, "A", 2);
    progress = open(progress, "a2", 3);
    progress = complete(progress, "comfortable", "a-two", 4);
    expect(progress.offers.filter((offer) => offer.kind !== "lighter-week").map((offer) => offer.day)).toContain("A");

    progress = selectDay(progress, "B", 5);
    progress = open(progress, "b1", 6);
    progress = complete(progress, "comfortable", "b-one", 7);
    progress = selectDay(progress, "B", 8);
    progress = open(progress, "b2", 9);
    progress = complete(progress, "comfortable", "b-two", 10);
    expect(progress.offers.filter((offer) => offer.kind !== "lighter-week").map((offer) => offer.day).sort()).toEqual(["A", "B"]);
  });

  it("prioritizes one global lighter-week offer after two difficult reports", () => {
    let progress = createProgress(10, 0, "a1");
    progress = complete(progress, "difficult", "a-hard", 1);
    expect(progress.difficultStreak).toBe(1);
    expect(progress.offers[0]?.kind).not.toBe("lighter-week");
    progress = open(progress, "b1", 2);
    progress = complete(progress, "difficult", "b-hard", 3);
    expect(progress.difficultStreak).toBe(2);
    expect(progress.offers).toHaveLength(1);
    expect(progress.offers[0]?.kind).toBe("lighter-week");
  });

  it("records a lighter dose without advancing or consuming a pending harder setup", () => {
    let progress = createProgress(10, 0, "a1");
    progress = complete(progress, "difficult", "a-hard", 1);
    progress = open(progress, "b1", 2);
    progress = complete(progress, "difficult", "b-hard", 3);
    progress.aboutRightStreaks.B = 2;
    const offer = progress.offers[0]!;
    progress = applyTrainingAction(progress, { type: "ACCEPT_OFFER", offerId: offer.id, now: 100 });
    expect(progress.aboutRightStreaks).toEqual({ solo: 0, A: 0, B: 0 });
    expect(progress.lighterWeekEndsAt).toBe(100 + 7 * DAY_MS);
    expect(currentPrescription(progress, 101)?.exercises[0]?.targets).toEqual([7, 5]);
    progress = open(progress, "lighter-workout", 101);
    progress = complete(progress, "about-right", "lighter", 102);
    expect(progress.history[0]).toMatchObject({ wasLighterWeek: true, prescription: { exercises: [{ targets: [7, 5] }] } });
    expect(progress.comfortableStreaks.B).toBe(0);
  });

  it("shows tips only after a second comparable About right and resets that streak on Modified", () => {
    let progress = createProgress(7, 0, "one");
    progress = complete(progress, "about-right", "one", 1);
    expect(progress.history[0]).not.toHaveProperty("tipsEligible");
    progress = open(progress, "two", 2);
    progress = complete(progress, "about-right", "two", 3);
    expect(progress.history[0]).toMatchObject({ outcome: { kind: "about-right" }, tipsEligible: true });
    progress = open(progress, "three", 4);
    progress = complete(progress, "about-right", "three", 5);
    expect(progress.history[0]).toHaveProperty("tipsEligible", true);
    progress = open(progress, "four", 6);
    progress = complete(progress, "modified", "changed", 7);
    expect(progress.aboutRightStreaks.solo).toBe(0);
    expect(progress.history[0]).toMatchObject({ outcome: { kind: "modified", completion: "unspecified", category: "something-else" } });
  });

  it("keeps About right streaks independent for alternating days", () => {
    let progress = createProgress(10, 0, "a1");
    progress = complete(progress, "about-right", "a-one", 1);
    progress = open(progress, "b1", 2);
    progress = complete(progress, "about-right", "b-one", 3);
    expect(progress.aboutRightStreaks).toEqual({ solo: 0, A: 1, B: 1 });
    progress = selectDay(progress, "A", 4);
    progress = open(progress, "a2", 5);
    progress = complete(progress, "about-right", "a-two", 6);
    expect(progress.history[0]).toHaveProperty("tipsEligible", true);
    expect(progress.aboutRightStreaks).toEqual({ solo: 0, A: 2, B: 1 });
    progress = selectDay(progress, "B", 7);
    progress = open(progress, "b2", 8);
    progress = complete(progress, "about-right", "b-two", 9);
    expect(progress.history[0]).toHaveProperty("tipsEligible", true);
    expect(progress.aboutRightStreaks).toEqual({ solo: 0, A: 2, B: 2 });
  });

  it("attaches one cap notice per cycle and suppresses maintenance caps", () => {
    let progress = createProgress(9, 0, "cap-one");
    progress.prescriptions.solo = { day: "solo", exercises: [{ movement: "strict", targets: Array.from({ length: 8 }, () => 3) }] };
    progress.activeWorkout = null;
    progress = open(progress, "cap-one", 1);
    progress = complete(progress, "comfortable", "cap-one", 2);
    progress = open(progress, "cap-two", 3);
    progress = complete(progress, "comfortable", "cap-two", 4);
    expect(progress.history[0]).toHaveProperty("capNotice", true);

    progress = open(progress, "cap-three", 5);
    progress = complete(progress, "comfortable", "cap-three", 6);
    progress = open(progress, "cap-four", 7);
    progress = complete(progress, "comfortable", "cap-four", 8);
    expect(progress.history[0]).not.toHaveProperty("capNotice");

    progress = applyTrainingAction(progress, {
      type: "RETEST", max: 9, now: 9, previewedAt: 9, workoutId: "same-cycle-reset", historyId: "cap-cycle-retest",
      expectedRevision: 0, expectedContext: retestContext(progress),
    });
    progress = open(progress, "cap-five", 10);
    progress = complete(progress, "comfortable", "cap-five", 11);
    progress = open(progress, "cap-six", 12);
    progress = complete(progress, "comfortable", "cap-six", 13);
    expect(progress.history[0]).toHaveProperty("capNotice", true);
    expect(progress.history[0]).toMatchObject({ testCycle: 1, prescription: { exercises: [{ targets: [3, 3, 3, 3, 3, 3, 3, 3] }] } });

    let maintenance = createProgress(30, 0, "maintenance-one");
    maintenance = complete(maintenance, "comfortable", "maint-one", 1);
    maintenance = open(maintenance, "maintenance-two", 2);
    maintenance = complete(maintenance, "comfortable", "maint-two", 3);
    expect(maintenance.history[0]).not.toHaveProperty("capNotice");
  });

  it("shows the strict-specific cap after two comfortable reports while assisted work can progress", () => {
    let progress = createProgress(3, 0, "strict-cap-one");
    const capPlan = {
      day: "solo" as const,
      exercises: [
        { movement: "strict" as const, targets: [2, 2, 2] },
        { movement: "assisted" as const, targets: [5, 5] },
      ],
    };
    progress = { ...progress, prescriptions: { ...progress.prescriptions, solo: capPlan }, activeWorkout: { ...progress.activeWorkout!, displayedPrescription: capPlan } };
    progress = complete(progress, "comfortable", "strict-cap-one", 1);
    progress = open(progress, "strict-cap-two", 2);
    progress = complete(progress, "comfortable", "strict-cap-two", 3);
    expect(progress.history[0]).toHaveProperty("capNotice", true);
    expect(progress.offers.some((offer) => offer.kind !== "lighter-week" && offer.day === "solo"
      && (offer.kind === "movement-choice" ? offer.choices.some((choice) => choice.movement === "assisted") : offer.movement === "assisted"))).toBe(true);
  });

  it("clamps a recovery target after a saved changed-support setup and rejects stale or expired previews", () => {
    let progress = keepLegacyBeginnerPlan(createProgress(0, 0, "setup-start"));
    progress = complete(progress, "difficult", "setup-difficult", 1);
    const easier = progress.offers[0]!;
    progress = applyTrainingAction(progress, { type: "ACCEPT_OFFER", offerId: easier.id, now: 2, setup: "More foot help" });
    progress = open(progress, "setup-checkin", 3);
    const workout = progress.activeWorkout!;
    progress = applyTrainingAction(progress, {
      type: "CHECK_IN",
      workoutId: workout.id,
      day: workout.day,
      outcome: { kind: "modified", completion: "unspecified", category: "changed-support" },
      now: 4,
      historyId: "changed-support-event",
      offerId: "unused-offer",
      expected: workout,
    });
    const sourceEventId = progress.confirmedHistoryId!;
    const expectedContext = retestContext(progress);
    const action = {
      type: "APPLY_SETUP_CHANGE" as const,
      movement: "assisted" as const,
      method: "band" as const,
      setup: "Same band and anchor",
      expectedContext,
      sourceEventId,
      sourceDay: "solo" as const,
      previewedAt: 5,
      now: 6,
    };
    const updated = applyTrainingAction(progress, action);
    expect(updated.assistance).toBe("band");
    expect(updated.assistanceSetups.band).toBe("Same band and anchor");
    expect(updated.recovery.solo[0]).toMatchObject({ assistanceMethod: "band", assistanceSetup: "Same band and anchor", assistanceLevel: 0 });
    expect(updated.recovery.solo[0]?.prescription.exercises.find((exercise) => exercise.movement === "assisted")?.targets)
      .toEqual(progress.prescriptions.solo?.exercises.find((exercise) => exercise.movement === "assisted")?.targets);
    expect(applyTrainingAction(progress, { ...action, sourceEventId: "another-event" })).toBe(progress);
    expect(applyTrainingAction(progress, { ...action, sourceDay: "A" })).toBe(progress);

    const duringLighterWeek = { ...progress, lighterWeekEndsAt: 100 };
    const expiredPreview = {
      ...action,
      expectedContext: retestContext(duringLighterWeek),
      previewedAt: 99,
      now: 101,
    };
    expect(applyTrainingAction(duringLighterWeek, expiredPreview)).toBe(duringLighterWeek);
  });

  it("only applies an easier preview against the current day and rejects an active or expired lighter-week boundary", () => {
    const progress = createProgress(7, 0, "easier-preview");
    const offer = previewEasierOffer(progress, "solo", 10, "easier-preview-offer");
    if (!offer || offer.kind === "lighter-week" || offer.kind === "movement-choice") throw new Error("Expected a bounded easier dose preview");
    const action = { type: "APPLY_EASIER_PREVIEW" as const, offer, expectedContext: retestContext(progress), now: 11 };
    const accepted = applyTrainingAction(progress, action);
    expect(accepted.prescriptions.solo?.exercises[0]?.targets).not.toEqual(progress.prescriptions.solo?.exercises[0]?.targets);
    expect(applyTrainingAction(progress, { ...action, offer: { ...offer!, day: "A" } })).toBe(progress);

    const lighterWeek = { ...progress, lighterWeekEndsAt: 100 };
    expect(previewEasierOffer(lighterWeek, "solo", 99, "blocked")).toBeNull();
    const beforeExpiry = previewEasierOffer(progress, "solo", 99, "previewed-before-expiry");
    if (!beforeExpiry || beforeExpiry.kind === "lighter-week" || beforeExpiry.kind === "movement-choice") throw new Error("Expected a preview before lighter week");
    expect(applyTrainingAction(lighterWeek, { ...action, offer: beforeExpiry, expectedContext: retestContext(lighterWeek), now: 101 })).toBe(lighterWeek);
  });

  it("restores the exact pre-check-in state once and closes Undo after a later workout opens", () => {
    const before = createProgress(7, 0, "one");
    const checked = complete(before, "comfortable", "one", 1);
    const eventId = checked.history[0]!.id;
    expect(checked.undoReceipt?.eventId).toBe(eventId);
    const undone = applyTrainingAction(checked, { type: "UNDO_CHECK_IN", eventId });
    expect(undone.activeWorkout).toEqual(before.activeWorkout);
    expect(undone.activeDay).toBe(before.activeDay);
    expect(undone.history).toEqual(before.history);
    expect(undone.undoReceipt).toBeNull();
    expect(applyTrainingAction(undone, { type: "UNDO_CHECK_IN", eventId })).toBe(undone);

    const resaved = complete(undone, "comfortable", "resave", 2);
    const opened = open(resaved, "later", 3);
    expect(opened.undoReceipt).toBeNull();
  });

  it("marks only workouts that use an edited setup as changed in the test cycle", () => {
    let progress = createProgress(10, 0, "a");
    progress = applyTrainingAction(progress, { type: "SET_ROW_SETUP", setup: "New row bar height" });
    expect(progress.testCycleChanged).toEqual({ solo: false, A: false, B: false });
    progress = applyTrainingAction(progress, { type: "SET_ASSISTANCE_SETUP", method: "foot", setup: "New foot support" });
    expect(progress.testCycleChanged).toEqual({ solo: false, A: false, B: false });
    progress = applyTrainingAction(progress, { type: "SET_ASSISTANCE", method: "band" });
    expect(progress.testCycleChanged).toEqual({ solo: false, A: false, B: false });

    progress = createProgress(0, 0, "solo");
    progress = applyTrainingAction(progress, { type: "SET_BEGINNER_MOVEMENT", movement: "rows", expectedWorkoutId: "solo", now: 1 });
    progress = applyTrainingAction(progress, { type: "SET_ROW_SETUP", setup: "New row bar height" });
    expect(progress.testCycleChanged).toEqual({ solo: true, A: false, B: false });
    expect(progress.aboutRightStreaks.solo).toBe(0);
  });

  it("preserves the Comfortable count across support preference edits at the same assistance level", () => {
    let progress = createProgress(4, 0, "one");
    progress = complete(progress, "comfortable", "one", 1);
    progress.aboutRightStreaks.solo = 1;
    progress.ceilingStreaks.solo = 1;
    const assistanceLevel = progress.assistanceLevel;

    progress = applyTrainingAction(progress, { type: "SET_ASSISTANCE", method: "band" });
    expect(progress.comfortableStreaks.solo).toBe(1);
    expect(progress.assistanceLevel).toBe(assistanceLevel);
    expect(progress.aboutRightStreaks.solo).toBe(0);
    expect(progress.ceilingStreaks.solo).toBe(0);
    expect(progress.testCycleChanged.solo).toBe(true);

    progress = open(progress, "two", 2);
    progress = applyTrainingAction(progress, {
      type: "SET_ASSISTANCE_SETUP", method: "band", setup: "Same band, adjusted anchor",
    });
    expect(progress.comfortableStreaks.solo).toBe(1);
    expect(progress.assistanceLevel).toBe(assistanceLevel);
    expect(progress.activeWorkout).toMatchObject({
      assistanceMethod: "band",
      assistanceSetup: "Same band, adjusted anchor",
    });
  });

  it("resets other assisted-day streaks when a user accepts a real assistance-level change", () => {
    let progress = createProgress(10, 0, "a-one");
    const dayA = {
      day: "A" as const,
      exercises: [
        { movement: "strict" as const, targets: [7, 5, 5] },
        { movement: "assisted" as const, targets: [8, 8] },
      ],
    };
    const dayB = {
      day: "B" as const,
      exercises: [
        { movement: "strict" as const, targets: [3, 3, 3, 3, 3] },
        { movement: "assisted" as const, targets: [8, 8] },
      ],
    };
    progress = {
      ...progress,
      prescriptions: { ...progress.prescriptions, A: dayA, B: dayB },
      activeWorkout: { ...progress.activeWorkout!, displayedPrescription: dayA },
    };
    progress = complete(progress, "comfortable", "a-one", 1);
    progress = selectDay(progress, "A", 2);
    progress = open(progress, "a-two", 3);
    progress = complete(progress, "comfortable", "a-two", 4);

    const offer = progress.offers[0];
    if (!offer || offer.kind !== "movement-choice") throw new Error("Expected a mixed progression offer");
    const assistanceChoice = offer.choices.find((choice) => choice.kind === "assistance");
    if (!assistanceChoice || assistanceChoice.kind !== "assistance") throw new Error("Expected an assistance-level choice");
    progress.comfortableStreaks.B = 1;
    progress = applyTrainingAction(progress, {
      type: "ACCEPT_OFFER",
      offerId: offer.id,
      choiceKind: "assistance",
      choiceId: assistanceChoice.choiceId,
      setup: "Slightly less foot support",
      now: 5,
    });

    expect(progress.assistanceLevel).toBe(2);
    expect(progress.comfortableStreaks).toEqual({ solo: 0, A: 0, B: 0 });
  });

  it("expires a pending assistance-level choice when its source method changes", () => {
    let progress = createProgress(4, 0, "one");
    const plan = {
      day: "solo" as const,
      exercises: [
        { movement: "strict" as const, targets: [2, 2, 2] },
        { movement: "assisted" as const, targets: [8, 8] },
      ],
    };
    progress = {
      ...progress,
      prescriptions: { ...progress.prescriptions, solo: plan },
      activeWorkout: { ...progress.activeWorkout!, displayedPrescription: plan },
    };
    progress = complete(progress, "comfortable", "one", 1);
    progress = open(progress, "two", 2);
    progress = complete(progress, "comfortable", "two", 3);

    const offer = progress.offers[0];
    if (!offer || offer.kind !== "movement-choice") throw new Error("Expected a mixed progression offer");
    const assistanceChoice = offer.choices.find((choice) => choice.kind === "assistance");
    if (!assistanceChoice || assistanceChoice.kind !== "assistance") throw new Error("Expected an assistance-level choice");

    progress = applyTrainingAction(progress, { type: "SET_ASSISTANCE", method: "band" });
    expect(progress.offers).not.toContainEqual(expect.objectContaining({ id: offer.id }));
    const afterChange = progress;
    progress = applyTrainingAction(progress, {
      type: "ACCEPT_OFFER",
      offerId: offer.id,
      choiceKind: "assistance",
      choiceId: assistanceChoice.choiceId,
      setup: "Less foot support",
      now: 4,
    });

    expect(progress).toBe(afterChange);
    expect(progress.assistanceLevel).toBe(1);
    expect(progress.assistance).toBe("band");
    expect(progress.assistanceSetups.band).toBe("Same band and anchor point");
  });

  it("remembers separate beginner doses and rejects stale movement switches", () => {
    let progress = createProgress(0, 0, "first-negative");
    expect(progress.prescriptions.solo).toEqual({ day: "solo", exercises: [{ movement: "negative", targets: [2, 2] }] });
    expect(applyTrainingAction(progress, {
      type: "SET_BEGINNER_MOVEMENT", movement: "rows", expectedWorkoutId: "stale-id", now: 1,
    })).toBe(progress);

    progress = applyTrainingAction(progress, {
      type: "SET_BEGINNER_MOVEMENT", movement: "rows", expectedWorkoutId: "first-negative", now: 1,
    });
    expect(progress.activeWorkout?.displayedPrescription).toEqual({ day: "solo", exercises: [{ movement: "rows", targets: [4, 4] }] });
    expect(progress.rowSetup).toBe("Higher bar, more upright angle");
    progress = applyTrainingAction(progress, { type: "SET_ROW_SETUP", setup: "My saved upright bar height" });
    progress = complete(progress, "comfortable", "rows-one", 2);
    expect(progress.history[0]).toMatchObject({
      prescription: { exercises: [{ movement: "rows", targets: [4, 4] }] },
      rowSetup: "My saved upright bar height",
    });
    progress = open(progress, "rows-two", 3);
    progress = complete(progress, "comfortable", "rows-two", 4);
    const rowOffer = progress.offers[0];
    if (!rowOffer || rowOffer.kind !== "sets") throw new Error("Expected a row dose offer");
    progress = applyTrainingAction(progress, { type: "ACCEPT_OFFER", offerId: rowOffer.id, now: 5 });
    expect(progress.prescriptions.solo?.exercises[0]?.targets).toEqual([5, 4]);

    progress = open(progress, "negative-again", 6);
    progress = applyTrainingAction(progress, {
      type: "SET_BEGINNER_MOVEMENT", movement: "negative", expectedWorkoutId: "negative-again", now: 7,
    });
    expect(progress.activeWorkout?.displayedPrescription).toEqual({ day: "solo", exercises: [{ movement: "negative", targets: [2, 2] }] });
    progress = applyTrainingAction(progress, {
      type: "SET_BEGINNER_MOVEMENT", movement: "rows", expectedWorkoutId: "negative-again", now: 8,
    });
    expect(progress.activeWorkout?.displayedPrescription.exercises[0]?.targets).toEqual([5, 4]);
    expect(progress.rowSetup).toBe("My saved upright bar height");

    const switched = applyTrainingAction(progress, {
      type: "SET_BEGINNER_MOVEMENT", movement: "negative", expectedWorkoutId: "negative-again", now: 9,
    });
    expect(switched.activeWorkout?.id).toBe("negative-again");
    expect(switched.activeWorkout?.displayedPrescription.exercises[0]?.movement).toBe("negative");
    expect(applyTrainingAction(switched, {
      type: "SET_BEGINNER_MOVEMENT", movement: "rows", expectedWorkoutId: "stale-id", now: 10,
    })).toBe(switched);
  });

  it("repeats the starter dose after planned negatives and keeps its difficult-session recovery", () => {
    let progress = createProgress(0, 0, "negative-one");
    progress = complete(progress, "about-right", "negative-one", 1);
    expect(progress.prescriptions.solo).toEqual({ day: "solo", exercises: [{ movement: "negative", targets: [2, 2] }] });
    expect(progress.offers).toHaveLength(0);

    progress = open(progress, "negative-two", 2);
    progress = complete(progress, "difficult", "negative-two", 3);
    expect(progress.offers[0]).toMatchObject({
      kind: "sets",
      movement: "negative",
      prescription: { exercises: [{ movement: "negative", targets: [1, 2] }] },
    });
  });

  it("requires a v4 beginner to choose or keep the next plan before opening a new workout", () => {
    let progress = keepLegacyBeginnerPlan(createProgress(0, 0));
    progress.beginnerStarterOffer = true;
    const oldPlan = progress.prescriptions.solo;
    expect(applyTrainingAction(progress, { type: "OPEN_WORKOUT", id: "blocked", now: 1 })).toBe(progress);
    progress = applyTrainingAction(progress, {
      type: "SET_BEGINNER_MOVEMENT", movement: "negative", expectedWorkoutId: null, now: 2,
    });
    expect(progress.beginnerStarterOffer).toBe(false);
    expect(progress.prescriptions.solo).toEqual({ day: "solo", exercises: [{ movement: "negative", targets: [2, 2] }] });
    expect(progress.history).toHaveLength(0);
    expect(oldPlan?.exercises.map((exercise) => exercise.movement)).toEqual(["assisted", "rows"]);
    expect(applyTrainingAction(progress, { type: "OPEN_WORKOUT", id: "next", now: 3 }).activeWorkout?.id).toBe("next");
  });
});
