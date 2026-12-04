import { describe, expect, it } from "vitest";
import type { LoggedExerciseResult, Progress, WorkoutEntry } from "./model";
import { createProgress, applyTrainingAction } from "./progress";
import { isComparableToCurrentPlan, isComparableWorkout, isFullConfirmedWorkout, normalizeWorkoutResults } from "./results";

function checkIn(progress: Progress, results?: LoggedExerciseResult[]) {
  const active = progress.activeWorkout;
  if (!active) throw new Error("Missing active workout");
  const next = applyTrainingAction(progress, {
    type: "CHECK_IN",
    workoutId: active.id,
    day: active.day,
    feedback: "comfortable",
    now: 10,
    historyId: `history-${active.id}`,
    offerId: "offer",
    results,
  });
  const entry = next.history[0];
  if (!entry || entry.kind !== "workout") throw new Error("Missing workout history");
  return { progress: next, entry };
}

describe("optional workout results", () => {
  it("keeps a quick check-in comparable when one measured movement matches", () => {
    const progress = createProgress(10, 0, "day-a");
    const { progress: checked, entry } = checkIn(progress, [{
      movement: "strict",
      actualSets: [7, 5, 5].map((reps) => ({ reps, skipped: false })),
    }]);

    expect(entry.completionConfirmed).toBe(true);
    expect(isComparableWorkout(entry, checked)).toBe(true);
    expect(isComparableToCurrentPlan(entry, checked)).toBe(true);
  });

  it("keeps descent-only notes separate from the quick check-in", () => {
    const progress = createProgress(4, 0, "beginner");
    const { progress: checked, entry } = checkIn(progress, [{
      movement: "strict",
      negativeSeconds: [3, 3],
      negativeControl: [true, true],
    }]);

    expect(entry.completionConfirmed).toBe(true);
    expect(isComparableWorkout(entry, checked)).toBe(true);
  });

  it("rejects shortened or skipped sets from comparable progression", () => {
    const progress = createProgress(10, 0, "day-a");
    const { progress: checked, entry } = checkIn(progress, [{
      movement: "strict",
      actualSets: [7, 0, 5].map((reps, index) => ({ reps, skipped: index === 1 })),
    }]);

    expect(entry.completionConfirmed).toBe(true);
    expect(isComparableWorkout(entry, checked)).toBe(false);
  });

  it("rejects a reported support setup that differs from the saved setup", () => {
    const progress = createProgress(0, 0, "beginner");
    const { progress: checked, entry } = checkIn(progress, [{
      movement: "assisted",
      supportMethod: "foot",
      supportSetup: "Different support height",
    }]);

    expect(isComparableWorkout(entry, checked)).toBe(false);
  });

  it("does not treat malformed edited results as completion confirmation", () => {
    const progress = createProgress(10, 0, "day-a");
    const malformed = [{ movement: "strict", actualSets: [{ reps: -1 }] }] as unknown as LoggedExerciseResult[];
    const { entry } = checkIn(progress, malformed);

    expect(entry.results).toBeUndefined();
    expect(entry.completionConfirmed).toBe(false);
  });

  it("keeps unentered timed intervals unknown when one actual is recorded", () => {
    const normalized = normalizeWorkoutResults(
      { day: "B", exercises: [{ movement: "strict", targets: [4, 4, 4, 4] }] },
      [{ movement: "strict", timedReps: [null, null, 3, null], elapsedSeconds: 180, skippedIntervals: [2, 4] }],
    );

    expect(normalized?.[0]).toMatchObject({
      timedReps: [null, null, 3, null],
      elapsedSeconds: 180,
      skippedIntervals: [2, 4],
    });
  });

  it("counts a complete assisted finish and rejects a shortened timed interval", () => {
    const progress = createProgress(10, 0, "mixed-finish");
    const mixed = checkIn(progress, [{
      movement: "strict",
      actualSets: [
        { reps: 7, skipped: false },
        { reps: 5, skipped: false },
        { reps: 3, assistedReps: 2, skipped: false },
      ],
    }]).entry;
    expect(isFullConfirmedWorkout(mixed)).toBe(true);

    const timed = (timedReps: (number | null)[]): WorkoutEntry => ({
      kind: "workout",
      id: "timed-entry",
      workoutId: "timed-workout",
      completedAt: 1,
      day: "B",
      feedback: "about-right",
      exercises: [{ movement: "strict", sets: [4, 4, 4, 4, 4, 4, 4, 2] }],
      wasLighterWeek: false,
      target: { kind: "milestone", reps: 25 },
      completionConfirmed: true,
      results: [{ movement: "strict", timedReps, elapsedSeconds: 480 }],
      variation: { kind: "timed", day: "B" },
    });
    expect(isFullConfirmedWorkout(timed([4, 4, 4, 4, 4, 4, 4, 2]))).toBe(true);
    expect(isFullConfirmedWorkout(timed([4, 3, 4, 4, 4, 4, 4, 2]))).toBe(false);
  });
});
