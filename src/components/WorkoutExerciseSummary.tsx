import type { WorkoutExerciseSummary as WorkoutExerciseSummaryData } from "../training/workoutSummary";
import { movementLabel } from "../training/labels";

export function WorkoutExerciseSummary({ exercise }: { exercise: WorkoutExerciseSummaryData }) {
  return (
    <div className="workout-exercise-summary">
      <p className="dose-kind">Prescribed</p>
      <p className="history-work">
        <span>{movementLabel[exercise.movement]}</span>
        <strong>{exercise.prescribed}</strong>
      </p>
      {exercise.actual.length > 0 && (
        <ul className="actual-result-list" aria-label={`${movementLabel[exercise.movement]} actual results`}>
          {exercise.actual.map((line, index) => <li key={`${exercise.movement}-actual-${index}`}>Actual · {line}</li>)}
        </ul>
      )}
    </div>
  );
}
