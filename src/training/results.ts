import type { Progress, Prescription, WorkoutEntry } from "./model";

type ComparableWorkoutEntry = WorkoutEntry & {
  outcome: { kind: "comfortable" | "about-right"; completion: "as-planned" };
};

function samePrescription(left: Prescription | null | undefined, right: Prescription | null | undefined): boolean {
  if (!left || !right || left.day !== right.day || left.exercises.length !== right.exercises.length) return false;
  return left.exercises.every((exercise, index) => {
    const other = right.exercises[index];
    return other?.movement === exercise.movement
      && other.targets.length === exercise.targets.length
      && other.targets.every((target, targetIndex) => target === exercise.targets[targetIndex]);
  });
}

/** Explicit as-planned reports are the sole evidence that an ordinary dose was completed. */
export function isComparableWorkout(entry: WorkoutEntry): entry is ComparableWorkoutEntry {
  return entry.outcome.completion === "as-planned"
    && (entry.outcome.kind === "comfortable" || entry.outcome.kind === "about-right")
    && !entry.wasLighterWeek;
}

/** Compare only setup state used by movements in the recorded prescription. */
export function isComparableToCurrentPlan(entry: WorkoutEntry, progress: Progress): boolean {
  if (!samePrescription(entry.prescription, progress.prescriptions[entry.day])) return false;
  if (entry.prescription.exercises.some((exercise) => exercise.movement === "assisted")) {
    if (entry.assistanceMethod !== progress.assistance
      || entry.assistanceSetup !== progress.assistanceSetups[progress.assistance]
      || entry.assistanceLevel !== progress.assistanceLevel) return false;
  }
  if (entry.prescription.exercises.some((exercise) => exercise.movement === "rows")
    && (entry.rowSetup !== progress.rowSetup || entry.rowHeightLevel !== progress.rowHeightLevel)) return false;
  return true;
}

export function isFullConfirmedWorkout(entry: WorkoutEntry): boolean {
  return isComparableWorkout(entry);
}

export function recordComparableDose(progress: Progress, entry: WorkoutEntry): Progress["lastComparableDoses"]["solo"] {
  if (!isComparableWorkout(entry)) return null;
  return {
    prescription: entry.prescription,
    feedback: entry.outcome.kind,
    completedAt: entry.completedAt,
    assistanceMethod: entry.assistanceMethod ?? progress.assistance,
    assistanceSetup: entry.assistanceSetup ?? progress.assistanceSetups[progress.assistance],
    rowSetup: entry.rowSetup ?? progress.rowSetup,
    assistanceLevel: entry.assistanceLevel,
    rowHeightLevel: entry.rowHeightLevel,
  };
}
