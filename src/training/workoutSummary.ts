import type { Movement, WorkoutEntry } from "./model";
import { formatTargets } from "./program";

export interface WorkoutExerciseSummary {
  movement: Movement;
  prescribed: string;
}

export function workoutExerciseSummaries(entry: WorkoutEntry): WorkoutExerciseSummary[] {
  return entry.prescription.exercises.map((exercise) => ({
    movement: exercise.movement,
    prescribed: formatTargets(exercise.targets),
  }));
}
