import { assistanceLabel, exerciseContent } from "../exerciseContent";
import type { AssistanceMethod, Movement } from "../training/model";
import { formatTargets, type restRange } from "../training/program";
import { RestTimer } from "./RestTimer";

interface ExerciseCardProps {
  movement: Movement;
  targets: number[];
  rest: ReturnType<typeof restRange>;
  assistance: AssistanceMethod;
  assistanceSetup: string;
  rowSetup: string;
  isFirst: boolean;
  highlightedDose: boolean;
  showMovementHeading: boolean;
  showMovementGuideLink: boolean;
  workoutKey: string;
  onOpenGuide: (movement: Movement) => void;
}

export function ExerciseCard({
  movement,
  targets,
  rest,
  assistance,
  assistanceSetup,
  rowSetup,
  isFirst,
  highlightedDose,
  showMovementHeading,
  showMovementGuideLink,
  workoutKey,
  onOpenGuide,
}: ExerciseCardProps) {
  const content = exerciseContent(movement, assistance);
  const name = movement === "assisted" ? "Assisted pull-ups" : content.name;
  const total = targets.reduce((sum, target) => sum + target, 0);
  const doseDescription = movement === "assisted"
    ? `${total} planned reps · ${assistanceSetup}`
    : movement === "rows" ? `${total} planned reps · Current setup: ${rowSetup}` : `${total} planned reps · bodyweight`;

  return (
    <article className="exercise-dose-card">
      {showMovementHeading && (
        <div className="exercise-heading-row">
          <h3>{name}</h3>
          {movement === "assisted" && <span className="support-tag">{assistanceLabel(assistance)}</span>}
        </div>
      )}
      <div className={highlightedDose ? "dose-panel dose-panel-highlighted" : "dose-panel"}>
        {!showMovementHeading && movement === "assisted" && <p className="dose-movement">Assisted pull-ups · {assistanceLabel(assistance)}</p>}
        {!showMovementHeading && movement === "rows" && <p className="dose-movement">{name}</p>}
        <p className="set-target">{formatTargets(targets)}</p>
        <p className="dose-description">{doseDescription}</p>
      </div>
      {movement === "assisted" && <p className="range-guidance">Keep about two clean reps in reserve.</p>}
      {movement === "rows" && <p className="range-guidance">Use the same secure setup; raise the bar for an easier angle.</p>}

      <div className="exercise-rest-row">
        <div>
          <p className="rest-guidance"><strong>Rest {rest.minimum}–{rest.maximum} min</strong></p>
          <p className="rest-subcopy">Longer if needed.</p>
        </div>
        {isFirst && <RestTimer key={workoutKey} startMinutes={rest.minimum} compact />}
      </div>

      <div className="workout-cue">
        <p>Keep reps clean. Stop if pace or range changes.</p>
        {(showMovementHeading || showMovementGuideLink) && <button className="text-button" type="button" aria-label={`View ${name.toLowerCase()} form`} onClick={() => onOpenGuide(movement)}>View form</button>}
      </div>
    </article>
  );
}
