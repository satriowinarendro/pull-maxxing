import { assistanceLabel, exerciseContent } from "../exerciseContent";
import type { AssistanceMethod, Movement } from "../training/model";
import { formatTargets } from "../training/program";
import { RestTimer } from "./RestTimer";

interface ExerciseCardProps {
  movement: Movement;
  targets: number[];
  assistance: AssistanceMethod;
  isFirst: boolean;
  workoutKey: string;
  onOpenGuide: (movement: Movement) => void;
}

export function ExerciseCard({ movement, targets, assistance, isFirst, workoutKey, onOpenGuide }: ExerciseCardProps) {
  const content = exerciseContent(movement, assistance);

  return (
    <article className="panel exercise-card">
      <div className="exercise-heading-row">
        <h3>{movement === "assisted" ? "Assisted pull-ups" : content.name}</h3>
        {movement === "assisted" && <span className="support-tag">{assistanceLabel(assistance)}</span>}
      </div>
      <p className="set-target">{formatTargets(targets)}</p>
      {movement === "assisted" && <p className="range-guidance">Target range: 5–8 reps. Use enough help to control the full movement.</p>}
      {movement === "rows" && <p className="range-guidance">Target range: 6–10 reps. Keep the bar secure and use a range you can control.</p>}
      <p className="rest-guidance"><strong>Rest 2–3 minutes between sets.</strong> Take longer if you need it to repeat a clean set.</p>

      <ul className="cue-reminders" aria-label="Rep reminders">
        {content.cues.map((cue) => (
          <li key={cue.id}>
            {cue.optional && <span className="optional-label">Optional · </span>}
            {cue.reminder}
          </li>
        ))}
      </ul>
      <button className="text-button view-form-button" type="button" onClick={() => onOpenGuide(movement)}>View form</button>

      {isFirst && <RestTimer key={workoutKey} />}
    </article>
  );
}
