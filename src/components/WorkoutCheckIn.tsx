import { useState } from "react";
import type { AssistanceMethod, Feedback, LoggedExerciseResult, Movement, Prescription, Progress, TrainingDay, Variation } from "../training/model";
import { ASSISTANCE_METHODS, MOVEMENTS } from "../training/model";
import { assistanceLabel } from "../exerciseContent";
import type { DisplayedWorkout } from "../training/progress";
import type { GuideMovement } from "../training/model";
import { TimedSessionTimer } from "./TimedSessionTimer";

const feedbackOptions: { value: Feedback; label: string; detail: string }[] = [
  { value: "comfortable", label: "Comfortable", detail: "About two clean reps left" },
  { value: "about-right", label: "About right", detail: "A good level of effort" },
  { value: "too-hard", label: "Too hard", detail: "The work was difficult today" },
];

interface ExerciseDraft {
  actualReps: string[];
  actualTouched: boolean;
  skipped: boolean[];
  assistedFinish: string;
  substitutedWith: string;
  supportMethod: string;
  supportSetup: string;
  rowSetup: string;
  descentSeconds: string[];
  descentControl: string[];
  timedReps: string[];
  timedTouched: boolean;
  elapsedSeconds: string;
  skippedIntervals: boolean[];
  weightedReps: string;
  weightedCompleted: boolean;
  weightedTouched: boolean;
  supportedTopHold: boolean;
}

interface WorkoutCheckInProps {
  progress: Progress;
  workoutId: string;
  day: TrainingDay;
  prescription: Prescription;
  variation: Variation | null;
  wasLighterWeek: boolean;
  onFeedback: (feedback: Feedback, workoutId: string, day: TrainingDay, displayed: DisplayedWorkout, results?: LoggedExerciseResult[], difficultMovement?: Movement) => void;
  onOpenGuide: (movement: GuideMovement) => void;
}

function initialDraft(exercise: Prescription["exercises"][number], variation: Variation | null): ExerciseDraft {
  const timed = variation?.kind === "timed";
  const weighted = variation?.kind === "weighted" && exercise.movement === "strict";
  const bodySetCount = weighted ? Math.max(0, exercise.targets.length - 1) : exercise.targets.length;
  return {
    actualReps: Array.from({ length: bodySetCount }, () => ""),
    actualTouched: false,
    skipped: Array.from({ length: bodySetCount }, () => false),
    assistedFinish: "",
    substitutedWith: "",
    supportMethod: "",
    supportSetup: "",
    rowSetup: "",
    descentSeconds: ["", ""],
    descentControl: ["", ""],
    timedReps: timed ? exercise.targets.map(() => "") : [],
    timedTouched: false,
    elapsedSeconds: "",
    skippedIntervals: timed ? exercise.targets.map(() => false) : [],
    weightedReps: "",
    weightedCompleted: false,
    weightedTouched: false,
    supportedTopHold: false,
  };
}

function numberFrom(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function repsFrom(value: string): number | null {
  const parsed = numberFrom(value);
  return parsed !== null && Number.isSafeInteger(parsed) ? parsed : null;
}

function updateArray<T>(items: T[], index: number, value: T): T[] {
  return items.map((item, position) => position === index ? value : item);
}

function movementName(movement: Movement): string {
  return movement === "strict" ? "Strict pull-ups" : movement === "assisted" ? "Assisted pull-ups" : "Inverted rows";
}

export function WorkoutCheckIn({ progress, workoutId, day, prescription, variation, wasLighterWeek, onFeedback, onOpenGuide }: WorkoutCheckInProps) {
  const [drafts, setDrafts] = useState<Record<string, ExerciseDraft>>(() => Object.fromEntries(
    prescription.exercises.map((exercise) => [exercise.movement, initialDraft(exercise, variation)]),
  ));
  const [difficultMovement, setDifficultMovement] = useState<Movement | "">("");
  const [timerRunning, setTimerRunning] = useState(false);

  const update = (movement: Movement, patch: Partial<ExerciseDraft>) => {
    setDrafts((current) => {
      const exercise = prescription.exercises.find((item) => item.movement === movement);
      if (!exercise) return current;
      const existing = current[movement] ?? initialDraft(exercise, variation);
      return { ...current, [movement]: { ...existing, ...patch } };
    });
  };

  const results: LoggedExerciseResult[] = [];
  let valid = true;
  for (const exercise of prescription.exercises) {
    const draft = drafts[exercise.movement];
    if (!draft) continue;
    const result: LoggedExerciseResult = { movement: exercise.movement };
    let edited = false;
    if (draft.actualTouched || draft.skipped.some(Boolean)) {
      result.actualSets = draft.actualReps.map((value, index) => {
        const reps = repsFrom(value);
        if (reps === null && value.trim() !== "") valid = false;
        const assistedReps = index === draft.actualReps.length - 1 ? repsFrom(draft.assistedFinish) : null;
        if (index === draft.actualReps.length - 1 && draft.assistedFinish.trim() !== "" && assistedReps === null) valid = false;
        const target = exercise.targets[index] ?? 0;
        if (assistedReps !== null && assistedReps > target) valid = false;
        return {
          reps: draft.skipped[index] ? 0 : reps ?? Math.max(0, target - (assistedReps ?? 0)),
          skipped: draft.skipped[index] ?? false,
          ...(assistedReps === null ? {} : { assistedReps }),
        };
      });
      if (result.actualSets.length) edited = true;
    } else if (draft.assistedFinish.trim() !== "") {
      const assistedReps = repsFrom(draft.assistedFinish);
      const lastTarget = exercise.targets.at(-1) ?? 0;
      if (assistedReps === null || draft.actualReps.length === 0 || assistedReps > lastTarget) valid = false;
      else {
        result.actualSets = draft.actualReps.map((_value, index) => ({
          reps: index === draft.actualReps.length - 1 ? lastTarget - assistedReps : exercise.targets[index] ?? 0,
          skipped: false,
          ...(index === draft.actualReps.length - 1 ? { assistedReps } : {}),
        }));
        edited = true;
      }
    }
    if (draft.substitutedWith) { result.substitutedWith = draft.substitutedWith as Movement; edited = true; }
    if (draft.supportMethod) { result.supportMethod = draft.supportMethod as AssistanceMethod; edited = true; }
    if (draft.supportSetup.trim()) { result.supportSetup = draft.supportSetup.trim(); edited = true; }
    if (draft.rowSetup.trim()) { result.rowSetup = draft.rowSetup.trim(); edited = true; }
    const descentSeconds = draft.descentSeconds.map((value) => value.trim() ? numberFrom(value) : null);
    if (draft.descentSeconds.some((value, index) => value.trim() && (descentSeconds[index] === null || descentSeconds[index]! <= 0))) valid = false;
    if (draft.descentSeconds.some((value) => value.trim())) {
      result.negativeSeconds = descentSeconds.filter((seconds): seconds is number => seconds !== null);
      edited = true;
    }
    if (draft.descentControl.some(Boolean)) {
      result.negativeControl = draft.descentControl.filter(Boolean).map((value) => value === "yes");
      edited = true;
    }
    if (draft.supportedTopHold) { result.supportedTopHold = true; edited = true; }
    if (variation?.kind === "timed" && (draft.timedTouched || draft.elapsedSeconds.trim() || draft.skippedIntervals.some(Boolean))) {
      if (draft.timedTouched) result.timedReps = draft.timedReps.map((value, index) => {
        const reps = repsFrom(value);
        if (reps === null && value.trim() !== "") valid = false;
        return draft.skippedIntervals[index] ? 0 : reps ?? exercise.targets[index] ?? 0;
      });
      result.skippedIntervals = draft.skippedIntervals.flatMap((skipped, index) => skipped ? [index + 1] : []);
      if (draft.elapsedSeconds.trim()) {
        const elapsed = repsFrom(draft.elapsedSeconds);
        if (elapsed === null || elapsed <= 0) valid = false;
        else result.elapsedSeconds = elapsed;
      }
      edited = true;
    }
    if (variation?.kind === "weighted" && exercise.movement === "strict" && draft.weightedTouched) {
      const reps = repsFrom(draft.weightedReps);
      const maximum = exercise.targets.at(-1) ?? 0;
      if (reps === null || reps > maximum) valid = false;
      else {
        result.weighted = { load: variation.load, unit: variation.unit, reps, completed: draft.weightedCompleted };
        edited = true;
      }
    }
    if (edited) results.push(result);
  }

  const displayed: DisplayedWorkout = {
    prescription,
    wasLighterWeek,
    variation,
    assistanceMethod: progress.assistance,
    assistanceSetup: progress.assistanceSetups[progress.assistance],
    rowSetup: progress.rowSetup,
  };
  const descentMovement = progress.testedMax <= 4
    ? prescription.exercises.find((exercise) => exercise.movement === "strict")?.movement
      ?? prescription.exercises.find((exercise) => exercise.movement === "assisted")?.movement
    : undefined;

  return (
    <section className="panel check-in" aria-labelledby="check-in-title">
      <p className="eyebrow">Optional check-in</p>
      <h2 id="check-in-title">How did it feel?</h2>
      <p>Comfortable means you finished the prescribed work with good form and could have done about two more clean reps.</p>
      {variation?.kind === "timed" && <TimedSessionTimer
        targets={prescription.exercises[0]?.targets ?? []}
        onSkipMinute={(index) => {
          const exercise = prescription.exercises[0];
          if (!exercise) return;
          const draft = drafts[exercise.movement] ?? initialDraft(exercise, variation);
          update(exercise.movement, { skippedIntervals: updateArray(draft.skippedIntervals, index, true) });
        }}
        onStopEarly={(seconds, currentMinute) => {
          const exercise = prescription.exercises[0];
          if (!exercise) return;
          setDrafts((current) => {
            const existing = current[exercise.movement] ?? initialDraft(exercise, variation);
            const skippedIntervals = existing.skippedIntervals.map((skipped, index) => {
              if (index < currentMinute) return skipped;
              const enteredActual = existing.timedReps[index]?.trim() !== "";
              return skipped || !enteredActual;
            });
            return {
              ...current,
              [exercise.movement]: { ...existing, elapsedSeconds: seconds > 0 ? String(seconds) : "", skippedIntervals },
            };
          });
        }}
        onElapsedSeconds={(seconds) => {
          const exercise = prescription.exercises[0];
          if (!exercise) return;
          update(exercise.movement, { elapsedSeconds: String(seconds) });
        }}
        onRunningChange={setTimerRunning}
      />}
      <details className="actual-results">
        <summary>Log actual reps or other details (optional)</summary>
        <p>Unedited movements stay confirmed by your check-in. Record only the changes or extra details you want to save.</p>
        {prescription.exercises.map((exercise) => {
          const draft = drafts[exercise.movement];
          if (!draft) return null;
          return (
            <fieldset className="actual-exercise" key={exercise.movement}>
              <legend>{movementName(exercise.movement)}</legend>
              {variation?.kind === "timed" ? (
                <>
                  {exercise.targets.map((_target, index) => (
                    <div className="actual-set-row" key={`interval-${index}`}>
                      <label>Minute {index + 1} reps<input type="number" min="0" step="1" value={draft.timedReps[index] ?? ""} onChange={(event) => {
                        const value = event.currentTarget.value;
                        update(exercise.movement, { timedTouched: true, timedReps: updateArray(draft.timedReps, index, value) });
                      }} /></label>
                      <label><input type="checkbox" checked={draft.skippedIntervals[index] ?? false} onChange={(event) => {
                        const checked = event.currentTarget.checked;
                        update(exercise.movement, { skippedIntervals: updateArray(draft.skippedIntervals, index, checked) });
                      }} /> Skip this minute</label>
                    </div>
                  ))}
                  <label>Total elapsed seconds (optional)<input type="number" min="1" step="1" value={draft.elapsedSeconds} onChange={(event) => {
                    const value = event.currentTarget.value;
                    update(exercise.movement, { elapsedSeconds: value });
                  }} /></label>
                </>
              ) : (
                <>
                  {draft.actualReps.map((value, index) => (
                    <div className="actual-set-row" key={`set-${index}`}>
                      <label>Set {index + 1} actual reps<input type="number" min="0" step="1" value={value} onChange={(event) => {
                        const next = event.currentTarget.value;
                        update(exercise.movement, { actualTouched: true, actualReps: updateArray(draft.actualReps, index, next) });
                      }} /></label>
                      <label><input type="checkbox" checked={draft.skipped[index] ?? false} onChange={(event) => {
                        const checked = event.currentTarget.checked;
                        update(exercise.movement, { skipped: updateArray(draft.skipped, index, checked) });
                      }} /> Skip this set</label>
                    </div>
                  ))}
                  {variation?.kind === "assisted-finish" && exercise.movement === "strict" && <label>Assisted reps used to finish the last set<input type="number" min="0" max={exercise.targets.at(-1)} step="1" value={draft.assistedFinish} onChange={(event) => {
                    const value = event.currentTarget.value;
                    update(exercise.movement, { assistedFinish: value });
                  }} /></label>}
                </>
              )}
              {variation?.kind === "weighted" && exercise.movement === "strict" && (
                <div className="weighted-result-fields">
                  <p>Last set at the selected light load · {variation.load} {variation.unit}</p>
                  <label>Loaded reps<input type="number" min="0" max={exercise.targets.at(-1)} step="1" value={draft.weightedReps} onChange={(event) => {
                    const value = event.currentTarget.value;
                    update(exercise.movement, { weightedTouched: true, weightedReps: value });
                  }} /></label>
                  <label><input type="checkbox" checked={draft.weightedCompleted} onChange={(event) => {
                    const checked = event.currentTarget.checked;
                    update(exercise.movement, { weightedTouched: true, weightedCompleted: checked });
                  }} /> Completed the planned loaded set</label>
                </div>
              )}
              {exercise.movement === "assisted" && <label>Support used (optional)<select value={draft.supportMethod} onChange={(event) => {
                const value = event.currentTarget.value;
                update(exercise.movement, { supportMethod: value });
              }}><option value="">Use saved support</option>{ASSISTANCE_METHODS.map((method) => <option key={method} value={method}>{assistanceLabel(method)}</option>)}</select></label>}
              {exercise.movement === "assisted" && <label>Support setup used (optional)<input maxLength={120} value={draft.supportSetup} onChange={(event) => {
                const value = event.currentTarget.value;
                update(exercise.movement, { supportSetup: value });
              }} /></label>}
              {exercise.movement === "rows" && <label>Row setup used (optional)<input maxLength={120} value={draft.rowSetup} onChange={(event) => {
                const value = event.currentTarget.value;
                update(exercise.movement, { rowSetup: value });
              }} /></label>}
              <label>Substituted movement (optional)<select value={draft.substitutedWith} onChange={(event) => {
                const value = event.currentTarget.value;
                update(exercise.movement, { substitutedWith: value });
              }}><option value="">No substitution</option>{MOVEMENTS.filter((movement) => movement !== exercise.movement).map((movement) => <option key={movement} value={movement}>{movementName(movement)}</option>)}</select></label>
              {exercise.movement === descentMovement && <>
                <label><input type="checkbox" checked={draft.supportedTopHold} onChange={(event) => {
                  const checked = event.currentTarget.checked;
                  update(exercise.movement, { supportedTopHold: checked });
                }} /> Replaced one lowering with a supported top-position hold</label>
                {draft.descentSeconds.map((value, index) => <label key={`descent-time-${index}`}>Descent {index + 1} time in seconds (optional)<input type="number" min="0.1" step="any" value={value} onChange={(event) => {
                  const next = event.currentTarget.value;
                  update(exercise.movement, { descentSeconds: updateArray(draft.descentSeconds, index, next) });
                }} /></label>)}
                {draft.descentControl.map((value, index) => <label key={`descent-control-${index}`}>Descent {index + 1} smooth and controlled?
                  <select value={value} onChange={(event) => {
                    const next = event.currentTarget.value;
                    update(exercise.movement, { descentControl: updateArray(draft.descentControl, index, next) });
                  }}>
                    <option value="">Not recorded</option><option value="yes">Yes</option><option value="no">No</option>
                  </select>
                </label>)}
              </>}
            </fieldset>
          );
        })}
        <label>Which movement felt hardest? (optional)
          <select value={difficultMovement} onChange={(event) => setDifficultMovement(event.currentTarget.value as Movement | "")}>
            <option value="">No single movement</option>
            {prescription.exercises.map((exercise) => <option key={exercise.movement} value={exercise.movement}>{movementName(exercise.movement)}</option>)}
          </select>
        </label>
        <div className="technique-review">
          <p><strong>Technique review (optional)</strong></p>
          <p>Choose a form guide for the part you want to practice.</p>
          <div className="button-row">
            <button className="text-button" type="button" onClick={() => onOpenGuide("strict")}>Grip</button>
            <button className="text-button" type="button" onClick={() => onOpenGuide(progress.testedMax <= 4 ? "scapular" : "strict")}>Starting the pull</button>
            <button className="text-button" type="button" onClick={() => onOpenGuide("assisted")}>Finishing the pull</button>
            <button className="text-button" type="button" onClick={() => onOpenGuide(progress.testedMax <= 4 ? "assisted" : "strict")}>Keeping reps smooth when tired</button>
          </div>
        </div>
      </details>
      {!valid && <p className="field-error" role="alert">Check the actual numbers. Reps and elapsed time must be whole, nonnegative values; loaded reps cannot exceed the planned set.</p>}
      <div className="feedback-grid">
        {feedbackOptions.map((option) => (
          <button className="feedback-choice" key={option.value} type="button" disabled={!valid || timerRunning} onClick={() => onFeedback(option.value, workoutId, day, displayed, results.length ? results : undefined, difficultMovement || undefined)}>
            <strong>{option.label}</strong><span>{option.detail}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
