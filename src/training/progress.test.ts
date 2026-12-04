import { describe, expect, it } from "vitest";
import type { Feedback, Progress, TrainingDay } from "./model";
import { currentPrescription, DAY_MS, applyTrainingAction, createProgress } from "./progress";

function open(progress: Progress, id: string, now: number): Progress {
  return applyTrainingAction(progress, { type: "OPEN_WORKOUT", id, now });
}

function complete(progress: Progress, feedback: Feedback, id: string, now: number): Progress {
  const workout = progress.activeWorkout;
  if (!workout) throw new Error("No active workout to complete");
  return applyTrainingAction(progress, {
    type: "CHECK_IN",
    workoutId: workout.id,
    day: workout.day,
    feedback,
    now,
    historyId: `history-${id}`,
    offerId: `offer-${id}`,
  });
}

function comfortableTwice(progress: Progress, day: TrainingDay, label: string, now: number): Progress {
  let state = progress;
  if (!state.activeWorkout) state = open(state, `${label}-one`, now);
  state = complete(state, "comfortable", `${label}-one`, now);
  if (state.activeDay !== day) state = applyTrainingAction(state, { type: "SWITCH_DAY", day, now });
  state = open(state, `${label}-two`, now + 1);
  state = complete(state, "comfortable", `${label}-two`, now + 1);
  return state;
}

describe("saved workout progression", () => {
  it("offers a repeatable lower-support setup after two smooth beginner descents", () => {
    let progress = createProgress(0, 0, "smooth-one");
    const smoothResult = [{ movement: "assisted" as const, negativeSeconds: [3, 3], negativeControl: [true, true] }];
    const first = progress.activeWorkout!;
    progress = applyTrainingAction(progress, {
      type: "CHECK_IN", workoutId: first.id, day: first.day, feedback: "comfortable", now: 1,
      historyId: "smooth-history-one", offerId: "smooth-offer-one", results: smoothResult,
    });
    progress = open(progress, "smooth-two", 2);
    const second = progress.activeWorkout!;
    progress = applyTrainingAction(progress, {
      type: "CHECK_IN", workoutId: second.id, day: second.day, feedback: "comfortable", now: 3,
      historyId: "smooth-history-two", offerId: "smooth-offer-two", results: smoothResult,
    });

    const offer = progress.offers[0];
    expect(offer?.kind).toBe("movement-choice");
    if (offer?.kind !== "movement-choice") throw new Error("Expected movement choices");
    expect(offer.choices).toContainEqual(expect.objectContaining({
      kind: "assistance", movement: "assisted", direction: "less", targets: [5, 5],
      sourceSetup: "Same stable foot support", reason: "progression",
    }));
    const choiceIds = offer.choices.map((choice) => choice.choiceId);
    expect(new Set(choiceIds).size).toBe(choiceIds.length);
    const descentChoice = offer.choices.find((choice) => choice.choiceId === "assistance:descent");
    expect(descentChoice).toBeDefined();
    const accepted = applyTrainingAction(progress, {
      type: "ACCEPT_OFFER", offerId: offer.id, movement: "assisted", choiceKind: "assistance",
      choiceId: "assistance:descent", setup: "Lower stable foot platform", now: 4,
    });
    expect(accepted.assistanceLevel).toBe(progress.assistanceLevel + 1);
    expect(accepted.assistanceSetups.foot).toBe("Lower stable foot platform");
    expect(accepted.prescriptions.solo?.exercises.find((exercise) => exercise.movement === "assisted")?.targets).toEqual([5, 5]);
  });

  it("offers more support after an uncontrolled beginner descent and excludes it from carryover", () => {
    const progress = createProgress(0, 0, "uncontrolled");
    const active = progress.activeWorkout!;
    const checked = applyTrainingAction(progress, {
      type: "CHECK_IN", workoutId: active.id, day: active.day, feedback: "comfortable", now: 1,
      historyId: "uncontrolled-history", offerId: "uncontrolled-offer",
      results: [{ movement: "assisted", negativeSeconds: [3, 1], negativeControl: [true, false] }],
    });
    expect(checked.comfortableStreaks.solo).toBe(0);
    expect(checked.history[0]?.kind === "workout" && checked.history[0].completionConfirmed).toBe(true);
    expect(checked.offers[0]).toMatchObject({ kind: "assistance", direction: "more", targets: [5, 5] });
  });

  it("offers one Day Solo increase after two comfortable completions and accepts it without changing the tested max", () => {
    let progress = createProgress(7, 100, "first");
    progress = complete(progress, "comfortable", "one", 100);
    expect(progress.comfortableStreaks.solo).toBe(1);
    expect(progress.offers).toHaveLength(0);
    progress = open(progress, "second", 200);
    progress = complete(progress, "comfortable", "two", 200);
    const offer = progress.offers[0];
    expect(offer?.kind).toBe("sets");
    if (offer?.kind !== "sets") throw new Error("Expected a set progression");
    expect(offer.prescription.exercises[0]?.targets).toEqual([3, 2, 2, 2, 2, 2]);
    expect(progress.comfortableStreaks.solo).toBe(0);

    progress = applyTrainingAction(progress, { type: "ACCEPT_OFFER", offerId: offer.id, now: 300 });
    expect(progress.testedMax).toBe(7);
    expect(progress.prescriptions.solo?.exercises[0]?.targets).toEqual([3, 2, 2, 2, 2, 2]);
    expect(progress.offers).toHaveLength(0);
  });

  it("declining an offer preserves the current prescription", () => {
    let progress = createProgress(7, 0, "first");
    progress = complete(progress, "comfortable", "one", 1);
    progress = open(progress, "second", 2);
    progress = complete(progress, "comfortable", "two", 3);
    const offer = progress.offers[0];
    expect(offer).toBeDefined();
    progress = applyTrainingAction(progress, { type: "DECLINE_OFFER", offerId: offer!.id });
    expect(progress.prescriptions.solo?.exercises[0]?.targets).toEqual([2, 2, 2, 2, 2, 2]);
    expect(progress.offers).toHaveLength(0);
  });

  it("stores only one history entry for a visible workout ID, including the exact sets", () => {
    const progress = createProgress(10, 0, "workout-A");
    const action = {
      type: "CHECK_IN" as const,
      workoutId: "workout-A",
      day: "A" as const,
      feedback: "about-right" as const,
      now: 10,
      historyId: "history-1",
      offerId: "offer-1",
    };
    const after = applyTrainingAction(progress, action);
    expect(after.history).toHaveLength(1);
    expect(after.history.find((entry) => entry.kind === "workout")?.exercises[0]?.sets).toEqual([7, 5, 5]);
    expect(after.history.find((entry) => entry.kind === "workout")?.target).toEqual({ kind: "milestone", reps: 15 });
    expect(after.confirmedHistoryId).toBe("history-1");
    expect(applyTrainingAction(after, action)).toBe(after);
  });

  it("rejects a stale workout day or ID without mutating state", () => {
    const progress = createProgress(10, 0, "workout-A");
    const stale = applyTrainingAction(progress, {
      type: "CHECK_IN", workoutId: "old-id", day: "B", feedback: "comfortable", now: 1,
      historyId: "history-old", offerId: "offer-old",
    });
    expect(stale).toBe(progress);
  });

  it("switches an unlogged alternating workout without changing its ID", () => {
    const progress = createProgress(10, 0, "workout-A");
    const switched = applyTrainingAction(progress, { type: "SWITCH_DAY", day: "B", now: 1 });
    expect(switched.activeWorkout).toMatchObject({ id: "workout-A", day: "B", openedAt: 0, displayedPrescription: { day: "B" } });
    expect(switched.history).toHaveLength(0);
  });

  it("offers the sixth Day B set after two comfortable check-ins", () => {
    let progress = createProgress(10, 0, "day-a");
    progress = complete(progress, "comfortable", "a", 1);
    expect(progress.activeDay).toBe("B");
    progress = open(progress, "day-b", 2);
    progress = complete(progress, "comfortable", "b1", 3);
    progress = open(progress, "day-b2", 4);
    progress = applyTrainingAction(progress, { type: "SWITCH_DAY", day: "B", now: 1 });
    progress = complete(progress, "comfortable", "b2", 5);
    expect(progress.offers).toHaveLength(1);
    expect(progress.offers[0]).toMatchObject({ kind: "sets", day: "B", prescription: { exercises: [{ targets: [3, 3, 3, 3, 3, 1] }] } });
    expect(progress.prescriptions.B?.exercises[0]?.targets).toEqual([3, 3, 3, 3, 3]);
  });

  it("offers a lighter week after two difficult completions across the alternating days", () => {
    let progress = createProgress(10, 0, "day-a");
    progress = complete(progress, "too-hard", "a", 10);
    expect(progress.difficultStreak).toBe(1);
    expect(progress.offers[0]?.kind).toBe("sets");
    progress = open(progress, "day-b", 20);
    progress = complete(progress, "too-hard", "b", 30);
    expect(progress.difficultStreak).toBe(2);
    expect(progress.offers).toHaveLength(1);
    expect(progress.offers[0]?.kind).toBe("lighter-week");
  });

  it("snapshots lighter sets, keeps one set, and restores normal work at the exclusive end", () => {
    let progress = createProgress(10, 0, "day-a");
    progress = complete(progress, "too-hard", "a", 10);
    progress = open(progress, "day-b", 20);
    progress = complete(progress, "too-hard", "b", 30);
    const offer = progress.offers[0]!;
    const startsAt = 1_000;
    progress = applyTrainingAction(progress, { type: "ACCEPT_OFFER", offerId: offer.id, now: startsAt });
    expect(progress.lighterWeekEndsAt).toBe(startsAt + 7 * DAY_MS);
    expect(progress.offers).toHaveLength(0);
    expect(currentPrescription(progress, startsAt)?.exercises[0]?.targets).toEqual([7, 5]);

    progress = open(progress, "lighter-day", startsAt + 1);
    progress = complete(progress, "about-right", "lighter", startsAt + 2);
    const lighterEntry = progress.history.find((entry) => entry.kind === "workout");
    expect(lighterEntry?.wasLighterWeek).toBe(true);
    expect(lighterEntry?.exercises[0]?.sets).toEqual([7, 5]);

    progress = applyTrainingAction(progress, { type: "SWITCH_DAY", day: "A", now: 1 });
    const atExpiry = progress.lighterWeekEndsAt!;
    expect(currentPrescription(progress, atExpiry)?.exercises[0]?.targets).toEqual([7, 5, 5]);
    progress = open(progress, "ordinary-day", atExpiry);
    progress = complete(progress, "about-right", "ordinary", atExpiry);
    expect(progress.lighterWeekEndsAt).toBeNull();
    const ordinaryEntry = progress.history.find((entry) => entry.kind === "workout");
    expect(ordinaryEntry?.wasLighterWeek).toBe(false);
    expect(ordinaryEntry?.exercises[0]?.sets).toEqual([7, 5, 5]);
  });

  it("keeps a global lighter-week suggestion exclusive while a logged workout is pending", () => {
    let progress = createProgress(7, 0, "one");
    progress = complete(progress, "too-hard", "a", 1);
    progress = open(progress, "two", 2);
    progress = complete(progress, "too-hard", "b", 3);
    progress = open(progress, "three", 4);
    progress = complete(progress, "comfortable", "c", 5);
    expect(progress.offers).toHaveLength(1);
    expect(progress.offers[0]?.kind).toBe("lighter-week");
  });

  it("persists less-help direction after accepting assisted progression guidance", () => {
    let progress = createProgress(0, 0, "one");
    progress.prescriptions.solo!.exercises[0]!.targets = [8, 8];
    progress = complete(progress, "comfortable", "a", 1);
    progress = open(progress, "two", 2);
    progress = complete(progress, "comfortable", "b", 3);
    const offer = progress.offers[0];
    expect(offer?.kind).toBe("movement-choice");
    if (offer?.kind !== "movement-choice") throw new Error("Expected movement choices");
    const assisted = offer.choices.find((choice) => choice.movement === "assisted");
    expect(assisted?.kind).toBe("assistance");
    progress = applyTrainingAction(progress, { type: "ACCEPT_OFFER", offerId: offer.id, now: 4, movement: "assisted", setup: "Foot support one rung lower" });
    expect(progress.acceptedAssistance).toEqual({ method: "foot", direction: "less", targets: [5, 5], sourceSetup: "Same stable foot support", nextSetup: "Foot support one rung lower", acceptedAt: 4 });
    expect(progress.prescriptions.solo?.exercises[0]?.targets).toEqual([5, 5]);
    progress = applyTrainingAction(progress, { type: "DISMISS_ASSISTANCE" });
    expect(progress.acceptedAssistance).toBeNull();
  });

  it("restores easier strict work one step at a time before adding sets", () => {
    let progress = createProgress(5, 0, "one");
    progress.prescriptions.solo!.exercises[0]!.targets = [1, 1, 1, 1];
    progress = comfortableTwice(progress, "solo", "restore", 1);
    expect(progress.offers[0]).toMatchObject({
      kind: "sets",
      prescription: { exercises: [{ movement: "strict", targets: [2, 1, 1, 1] }] },
    });

    progress = createProgress(7, 0, "one");
    progress.prescriptions.solo!.exercises[0]!.targets = [2, 3, 3, 3];
    progress = comfortableTwice(progress, "solo", "restore-seven", 1);
    expect(progress.offers[0]).toMatchObject({
      kind: "sets",
      prescription: { exercises: [{ movement: "strict", targets: [3, 3, 3, 3] }] },
    });
  });

  it("unchanged retesting preserves state while changed retesting rebuilds and opens the first workout", () => {
    let progress = createProgress(7, 10, "active");
    progress = complete(progress, "too-hard", "hard", 20);
    const before = progress;
    const same = applyTrainingAction(progress, { type: "RETEST", max: 7, now: 30, workoutId: "ignored", historyId: "retest-same" });
    expect(same.prescriptions).toEqual(before.prescriptions);
    expect(same.history.slice(1)).toEqual(before.history);
    expect(same.history[0]).toMatchObject({ kind: "retest", previousMax: 7, newMax: 7, milestoneCrossed: null });
    expect(same.offers).toEqual(before.offers);
    expect(same.activeDay).toBe(before.activeDay);
    expect(same.testedAt).toBe(30);
    expect(applyTrainingAction(same, { type: "RETEST", max: 7, now: 30, workoutId: "ignored", historyId: "retest-same" })).toBe(same);

    const changed = applyTrainingAction(same, { type: "RETEST", max: 10, now: 40, workoutId: "new-A", historyId: "retest-up" });
    expect(changed.activeWorkout?.id).toBe("new-A");
    expect(changed.activeWorkout?.day).toBe("A");
    expect(changed.confirmedHistoryId).toBeNull();
    expect(changed.history.slice(2)).toEqual(before.history);
    expect(changed.history[0]).toMatchObject({ kind: "retest", previousMax: 7, newMax: 10, milestoneCrossed: 10 });
    expect(changed.prescriptions.A?.exercises[0]?.targets).toEqual([7, 5, 5]);
    expect(changed.offers).toHaveLength(0);

    const lower = applyTrainingAction(changed, { type: "RETEST", max: 4, now: 50, workoutId: "new-solo", historyId: "retest-down" });
    expect(lower.history[0]).toMatchObject({ kind: "retest", previousMax: 10, newMax: 4, milestoneCrossed: null });
    expect(lower.history.slice(1)).toEqual(changed.history);
  });

  it("defers a due retest by seven days", () => {
    let progress = createProgress(7, 100);
    progress = applyTrainingAction(progress, { type: "DEFER_RETEST", now: 200 });
    expect(progress.retestDeferredUntil).toBe(200 + 7 * DAY_MS);
  });

  it("records maintenance as the workout target once the max reaches 30", () => {
    const progress = createProgress(30, 0, "maintenance-workout");
    const checkedIn = complete(progress, "about-right", "maintenance", 10);
    expect(checkedIn.history[0]).toMatchObject({ kind: "workout", target: { kind: "maintenance" } });
  });
});
