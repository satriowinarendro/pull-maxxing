import { exerciseContent } from "../exerciseContent";
import type { AssistanceMethod, Movement } from "../training/model";
import { formatTargets, type restRange } from "../training/program";

interface ExerciseCardProps {
  movement: Movement;
  targets: number[];
  rest: ReturnType<typeof restRange>;
  assistance: AssistanceMethod;
  assistanceSetup: string;
  rowSetup: string;
  highlightedDose: boolean;
  beginnerRows: boolean;
  strictBeginnerSingles: boolean;
  onOpenGuide: (movement: Movement, trigger: HTMLButtonElement) => void;
}

export function ExerciseCard({
  movement,
  targets,
  rest,
  assistance,
  assistanceSetup,
  rowSetup,
  highlightedDose,
  beginnerRows,
  strictBeginnerSingles,
  onOpenGuide,
}: ExerciseCardProps) {
  const content = exerciseContent(movement, assistance);
  const name = movement === "assisted" ? "Assisted pull-ups" : content.name;
  const total = targets.reduce((sum, target) => sum + target, 0);
  const doseDescription = movement === "assisted"
    ? `${total} planned reps · ${assistanceSetup}`
    : movement === "rows" ? `${total} planned reps · ${beginnerRows ? "higher bar, more upright setup" : `Current setup: ${rowSetup}`}`
      : movement === "negative" ? `About 3 sec per rep · ${total} reps`
        : `${total} planned reps · bodyweight`;

  return (
    <article className="exercise-dose-card">
      <div className={highlightedDose ? "dose-panel dose-panel-highlighted" : "dose-panel"}>
        <p className="set-target">{formatTargets(targets)}</p>
        <p className="dose-description">{doseDescription}</p>
      </div>
      {movement === "assisted" && <p className="range-guidance">Use enough support to keep the full range smooth and repeatable. Keep about two clean reps in reserve.</p>}
      {movement === "rows" && <p className="range-guidance">{beginnerRows
        ? "Use a more upright angle that leaves room for a couple more clean reps."
        : "Use the same secure setup; raise the bar for an easier angle."}</p>}

      <div className="exercise-rest-row">
        <div>
          {movement === "negative" || (movement === "rows" && beginnerRows)
            ? <p className="rest-guidance"><strong>Rest until you’re ready to repeat clean reps.</strong></p>
            : <>
              <p className="rest-guidance"><strong>Rest {rest.minimum}–{rest.maximum} min</strong></p>
              <p className="rest-subcopy">Longer if needed.</p>
            </>}
        </div>
      </div>

      <div className="workout-cue">
        {movement === "negative"
          ? <p>Keep one foot supported throughout the descent. End the set if you lose control. Use slightly less support after consistently smooth descents, and more if control fades.</p>
          : strictBeginnerSingles
            ? <p>Keep each single smooth. If a strict rep stops being smooth, continue to assisted work.</p>
          : <p>Keep reps clean. Stop if pace or range changes.</p>}
        <button className="text-button" type="button" aria-label={`View ${name.toLowerCase()} form`} onClick={(event) => onOpenGuide(movement, event.currentTarget)}>View form</button>
      </div>
    </article>
  );
}
