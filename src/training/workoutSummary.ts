import type { LoggedExerciseResult, Movement, WorkoutEntry } from "./model";
import { movementLabel } from "./labels";
import { formatTargets } from "./program";

export interface WorkoutExerciseSummary {
  movement: Movement;
  prescribed: string;
  actual: string[];
}

function formatActualResult(result: LoggedExerciseResult | undefined): string[] {
  if (!result) return [];
  const details: string[] = [];
  if (result.actualSets) {
    result.actualSets.forEach((set, index) => {
      if (set.skipped) {
        details.push(`Set ${index + 1}: skipped`);
      } else if (set.assistedReps) {
        details.push(`Set ${index + 1}: ${set.reps} strict + ${set.assistedReps} assisted`);
      } else {
        details.push(`Set ${index + 1}: ${set.reps} reps`);
      }
    });
  }
  if (result.timedReps) {
    result.timedReps.forEach((reps, index) => {
      const skipped = result.skippedIntervals?.includes(index + 1);
      if (skipped) details.push(`Minute ${index + 1}: skipped`);
      else if (reps !== null) details.push(`Minute ${index + 1}: ${reps} reps`);
    });
  }
  if (result.skippedIntervals) {
    result.skippedIntervals.forEach((minute) => {
      if (!result.timedReps || minute > result.timedReps.length) details.push(`Minute ${minute}: skipped`);
    });
  }
  if (result.elapsedSeconds !== undefined) details.push(`Elapsed: ${result.elapsedSeconds} seconds`);
  if (result.weighted) {
    details.push(`Loaded set: ${result.weighted.reps} reps at ${result.weighted.load} ${result.weighted.unit} · ${result.weighted.completed ? "completed" : "not completed"}`);
  }
  if (result.negativeSeconds?.length) details.push(`Descent times: ${result.negativeSeconds.join(" / ")} seconds`);
  if (result.negativeControl?.length) details.push(`Smooth and controlled descents: ${result.negativeControl.map((controlled) => controlled ? "yes" : "no").join(" / ")}`);
  if (result.supportedTopHold) details.push("Replaced one lowering with a supported top-position hold");
  if (result.substitutedWith) details.push(`Substituted with ${movementLabel[result.substitutedWith]}`);
  if (result.supportMethod) details.push(`Support: ${result.supportMethod}`);
  if (result.supportSetup) details.push(`Support setup: ${result.supportSetup}`);
  if (result.rowSetup) details.push(`Row setup: ${result.rowSetup}`);
  return details;
}

export function workoutExerciseSummaries(entry: WorkoutEntry): WorkoutExerciseSummary[] {
  return entry.exercises.map((exercise) => ({
    movement: exercise.movement,
    prescribed: formatTargets(exercise.sets),
    actual: formatActualResult(entry.results?.find((result) => result.movement === exercise.movement)),
  }));
}
