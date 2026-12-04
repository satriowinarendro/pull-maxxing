import { assistanceLabel, exerciseContent } from "../exerciseContent";
import type { AssistanceMethod, Movement, Variation } from "../training/model";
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
  workoutKey: string;
  onOpenGuide: (movement: Movement) => void;
  variation?: Variation | null;
}

export function ExerciseCard({ movement, targets, rest, assistance, assistanceSetup, rowSetup, isFirst, workoutKey, onOpenGuide, variation }: ExerciseCardProps) {
  const content = exerciseContent(movement, assistance);
  const timed = variation?.kind === "timed";
  const weighted = variation?.kind === "weighted" && movement === "strict";

  return (
    <article className="panel exercise-card">
      <div className="exercise-heading-row">
        <h3>{movement === "assisted" ? "Assisted pull-ups" : content.name}</h3>
        {movement === "assisted" && <span className="support-tag">{assistanceLabel(assistance)}</span>}
      </div>
      <p className="set-target">{formatTargets(targets)}</p>
      {movement === "assisted" && <p className="range-guidance">Repeatable setup: {assistanceSetup}. Target range: 5–8 reps. Use enough help to finish with about two clean reps left. Lower smoothly for about 3 seconds if comfortable.</p>}
      {movement === "rows" && <p className="range-guidance">Current setup: {rowSetup}. Target range: 6–10 reps. Raise the secured bar if you need an easier angle to finish clean reps.</p>}
      {timed ? (
        <p className="rest-guidance"><strong>Start each short set on the minute.</strong> Stop at the planned total or ten minutes; a missed rep is not a debt.</p>
      ) : <p className="rest-guidance"><strong>Rest {rest.minimum}–{rest.maximum} minutes between sets.</strong> Take longer if you need it to repeat a clean set.</p>}
      {variation?.kind === "assisted-finish" && movement === "strict" && <p className="range-guidance">On the last set, finish any remaining reps with familiar assistance if the next strict rep would lose form. Keep the same total target.</p>}
      {weighted && <p className="range-guidance">The last set uses the selected light load ({variation.load} {variation.unit}), up to {targets.at(-1)} clean reps. Keep the load steady and stop if form changes.</p>}

      <ul className="cue-reminders" aria-label="Rep reminders">
        {content.cues.map((cue) => (
          <li key={cue.id}>
            {cue.optional && <span className="optional-label">Optional · </span>}
            {cue.reminder}
          </li>
        ))}
      </ul>
      <button className="text-button view-form-button" type="button" onClick={() => onOpenGuide(movement)}>View form</button>

      {isFirst && !timed && <RestTimer key={workoutKey} startMinutes={rest.minimum} />}
    </article>
  );
}
