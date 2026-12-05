import type { WorkoutExerciseSummary as WorkoutExerciseSummaryData } from "../training/workoutSummary";
import { movementLabel } from "../training/labels";

export function WorkoutExerciseSummary({ exercise }: { exercise: WorkoutExerciseSummaryData }) {
  return (
    <div className="workout-exercise-summary">
      <p className="dose-kind">Planned</p>
      <p className="history-work">
        <span>{movementLabel[exercise.movement]}</span>
        <strong>{exercise.prescribed}</strong>
      </p>
    </div>
  );
}
