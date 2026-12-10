import { describe, expect, it } from "vitest";
import type { Feedback, Progress, WorkoutOutcome } from "./model";
import { createProgress, applyTrainingAction } from "./progress";
import { isComparableToCurrentPlan, isComparableWorkout, isFullConfirmedWorkout } from "./results";

function checkIn(progress: Progress, kind: Feedback = "comfortable") {
  const active = progress.activeWorkout;
  if (!active) throw new Error("Missing active workout");
  const outcome: WorkoutOutcome = kind === "comfortable" || kind === "about-right"
    ? { kind, completion: "as-planned" }
    : kind === "difficult" ? { kind, completion: "unspecified" } : { kind, completion: "unspecified", category: "did-less" };
  const next = applyTrainingAction(progress, {
    type: "CHECK_IN",
    workoutId: active.id,
    day: active.day,
    outcome,
    now: 10,
    historyId: `history-${active.id}`,
    offerId: "offer",
    expected: active,
  });
  const entry = next.history[0];
  if (!entry || entry.kind !== "workout") throw new Error("Missing workout history");
  return { progress: next, entry };
}

describe("qualitative completion comparison", () => {
  it("treats Comfortable and About right as complete reports of the displayed plan", () => {
    for (const kind of ["comfortable", "about-right"] as const) {
      const progress = createProgress(10, 0, `day-a-${kind}`);
      const { progress: checked, entry } = checkIn(progress, kind);
      expect(isComparableWorkout(entry)).toBe(true);
      expect(isComparableToCurrentPlan(entry, checked)).toBe(true);
      expect(isFullConfirmedWorkout(entry)).toBe(true);
    }
  });

  it("does not infer completed work from Difficult or Modified", () => {
    for (const kind of ["difficult", "modified"] as const) {
      const { progress, entry } = checkIn(createProgress(10, 0, kind), kind);
      expect(entry.outcome.completion).toBe("unspecified");
      expect(isComparableWorkout(entry)).toBe(false);
      expect(isFullConfirmedWorkout(entry)).toBe(false);
      expect(progress.lastComparableDoses.A).toBeNull();
    }
  });

  it("captures the assistance and row progression levels shown on the workout", () => {
    let beginner = createProgress(0, 0, "beginner");
    beginner = applyTrainingAction(beginner, { type: "SET_BEGINNER_MOVEMENT", movement: "rows", expectedWorkoutId: "beginner", now: 1 });
    const { progress, entry } = checkIn(beginner);
    if (entry.kind !== "workout") throw new Error("Missing workout entry");
    expect(entry).toMatchObject({ assistanceLevel: 1, rowHeightLevel: 0, assistanceSetup: "Same stable foot support", rowSetup: "Higher bar, more upright angle" });
    expect(progress.lastComparableDoses.solo).toMatchObject({ assistanceLevel: 1, rowHeightLevel: 0 });

    const changedLevel: Progress = { ...progress, rowHeightLevel: 1 };
    expect(isComparableToCurrentPlan(entry, changedLevel)).toBe(false);
  });

  it("ignores unused equipment settings on a strict-only workout", () => {
    const { progress, entry } = checkIn(createProgress(10, 0, "strict-only"));
    const changedUnused: Progress = {
      ...progress,
      assistance: "band",
      assistanceLevel: 4,
      rowHeightLevel: 5,
      rowSetup: "A different row height",
      assistanceSetups: { ...progress.assistanceSetups, band: "A different band" },
    };
    expect(isComparableToCurrentPlan(entry, changedUnused)).toBe(true);
  });

  it("requires the same relevant support reference and level for assisted work", () => {
    const { progress, entry } = checkIn(createProgress(3, 0, "assisted"));
    const changedSetup: Progress = {
      ...progress,
      assistanceSetups: { ...progress.assistanceSetups, foot: "Different foot height" },
    };
    expect(isComparableToCurrentPlan(entry, changedSetup)).toBe(false);
  });
});
