import { useLayoutEffect, useRef, useState, type FormEvent, type Ref } from "react";
import type { HistoryEntry, Progress, Prescription } from "../training/model";
import { matchesRetestContext, previewRetest, retestPlanLabel, type RetestContext, type RetestPreview } from "../training/retests";
import { movementLabel } from "../training/labels";
import { formatTargets, lighterPrescription, parseMaxInput } from "../training/program";
import { RetestPreparation } from "./RetestPreparation";

export type RetestScreen = "preparation" | "entry" | "review" | "saved";
export type RetestFocusTarget = "heading" | "field";

interface RetestFlowProps {
  screen: RetestScreen;
  sessionId: string;
  focusTarget: RetestFocusTarget;
  navigationVersion: number;
  historyPending: boolean;
  backLabel: string;
  progress: Progress;
  revision: number;
  now: number;
  onNavigate: (screen: RetestScreen, focusTarget?: RetestFocusTarget) => void;
  onBack: () => void;
  onSave: (max: number, expectedContext: RetestContext, expectedRevision: number, previewedAt: number) => Promise<string | null>;
  onSaved: (sessionId: string, historyId: string) => void;
  onOpenWorkout: () => void;
  onBackToProgress: () => void;
  onOpenTips: (trigger: HTMLElement) => void;
}

function cleanRepLabel(value: number): string {
  return `${value} clean ${value === 1 ? "rep" : "reps"}`;
}

function compareLabel(preview: RetestPreview): "Same max" | "Higher max" | "Lower max" {
  if (preview.newMax === preview.previousMax) return "Same max";
  return preview.newMax > preview.previousMax ? "Higher max" : "Lower max";
}

function consequenceCopy(preview: RetestPreview): string {
  switch (preview.outcome) {
    case "same": return "Same workout plan.";
    case "higher-same-plan": return "Completed, comparable work carries forward within the new limits.";
    case "lower-same-plan": return "The plan uses the easier of your new entry and current comparable dose.";
    case "new-plan": return "Your workout structure changes, so today’s plan starts from the new entry.";
  }
}

function RetestExerciseRows({ prescription, label }: { prescription: Prescription | null; label: string }) {
  if (!prescription || prescription.exercises.length === 0) {
    return <p className="next-action-copy">Your next workout is being prepared.</p>;
  }
  return (
    <ul className="next-workout-rows" aria-label={label}>
      {prescription.exercises.map((exercise) => (
        <li className="next-workout-row" key={exercise.movement}>
          <div className="next-workout-exercise-name"><span>{movementLabel[exercise.movement]}</span></div>
          <strong>{formatTargets(exercise.targets)}</strong>
        </li>
      ))}
    </ul>
  );
}

function RetestPlan({ preview, title = "Workout after saving" }: { preview: RetestPreview; title?: string }) {
  const alternating = preview.prescriptions.A !== null && preview.prescriptions.B !== null;
  const planNote = alternating ? `Day ${preview.activeDay} opens first.` : consequenceCopy(preview);
  return (
    <section className="panel retest-plan-panel" aria-labelledby="retest-plan-title">
      <h2 id="retest-plan-title">{title}</h2>
      <p className="retest-plan-summary">{planNote}</p>
      {alternating ? (
        <div className="retest-day-plans">
          {(["A", "B"] as const).map((day) => {
            const planned = preview.prescriptions[day];
            const prescription = preview.wasLighterWeek && planned ? lighterPrescription(planned) : planned;
            return prescription ? (
              <section className="retest-day-plan" aria-labelledby={`retest-day-${day}`} key={day}>
                <h3 id={`retest-day-${day}`}>{preview.newMax >= 30 ? `Maintenance Day ${day}` : `Day ${day}`} · {day === "A" ? "Longer first set" : "Repeatable short sets"}</h3>
                <RetestExerciseRows prescription={prescription} label={`Day ${day} workout exercises`} />
              </section>
            ) : null;
          })}
        </div>
      ) : (
        <RetestExerciseRows prescription={preview.displayedPrescription} label="Workout after saving exercises" />
      )}
      {preview.wasLighterWeek && preview.lighterWeekEndsAt !== null && (
        <p className="retest-lighter-note">Lighter week through {new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" }).format(preview.lighterWeekEndsAt)}.</p>
      )}
    </section>
  );
}

function RetestSavedPlan({ progress, preview, now }: { progress: Progress; preview: RetestPreview | null; now: number }) {
  const activeDay = progress.activeDay;
  const lighter = progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt;
  const activePrescription = progress.activeWorkout?.displayedPrescription
    ?? (lighter && progress.prescriptions[activeDay] ? lighterPrescription(progress.prescriptions[activeDay]!) : progress.prescriptions[activeDay]);
  const alternating = progress.prescriptions.A !== null && progress.prescriptions.B !== null;

  if (!alternating && activePrescription) {
    return (
      <section className="panel retest-plan-panel" aria-labelledby="saved-retest-plan-title">
        <h2 id="saved-retest-plan-title">Next workout</h2>
        <p className="retest-plan-summary">{preview ? consequenceCopy(preview) : "Your saved workout is ready."}</p>
        <RetestExerciseRows prescription={activePrescription} label="Next workout exercises" />
      </section>
    );
  }

  if (alternating) {
    return (
      <section className="panel retest-plan-panel" aria-labelledby="saved-retest-plan-title">
        <h2 id="saved-retest-plan-title">Next workout</h2>
        <p className="retest-plan-summary">Day {activeDay} opens first.</p>
        <div className="retest-day-plans">
          {(["A", "B"] as const).map((day) => {
            const planned = day === activeDay ? activePrescription : progress.prescriptions[day];
            const prescription = day === activeDay ? planned : lighter && planned ? lighterPrescription(planned) : planned;
            return prescription ? (
              <section className="retest-day-plan" aria-labelledby={`saved-retest-day-${day}`} key={day}>
                <h3 id={`saved-retest-day-${day}`}>{progress.testedMax >= 30 ? `Maintenance Day ${day}` : `Day ${day}`} · {day === "A" ? "Longer first set" : "Repeatable short sets"}</h3>
                <RetestExerciseRows prescription={prescription} label={`Day ${day} workout exercises`} />
              </section>
            ) : null;
          })}
        </div>
        {lighter && progress.lighterWeekEndsAt !== null && <p className="retest-lighter-note">Lighter week through {new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" }).format(progress.lighterWeekEndsAt)}.</p>}
      </section>
    );
  }

  return (
    <section className="panel retest-plan-panel" aria-labelledby="saved-retest-plan-title">
      <h2 id="saved-retest-plan-title">Next workout</h2>
      <p className="retest-plan-summary">Your next workout is being prepared.</p>
      {preview && <RetestExerciseRows prescription={preview.displayedPrescription} label="Next workout exercises" />}
    </section>
  );
}

function RetestSaved({ entry, progress, preview, now, headingRef, actionsPending, onOpenWorkout, onBackToProgress, onOpenTips }: {
  entry: Extract<HistoryEntry, { kind: "retest" }> | undefined;
  progress: Progress;
  preview: RetestPreview | null;
  now: number;
  headingRef: Ref<HTMLHeadingElement>;
  actionsPending: boolean;
  onOpenWorkout: () => void;
  onBackToProgress: () => void;
  onOpenTips: (trigger: HTMLElement) => void;
}) {
  const prompt = entry?.prompt;
  const max = entry?.newMax ?? preview?.newMax ?? progress.testedMax;
  const previousMax = entry?.previousMax ?? preview?.previousMax;
  return (
    <section className="screen-content retest-completion-screen" aria-labelledby="retest-saved-title">
      <header className="screen-heading">
        <h1 id="retest-saved-title" ref={headingRef} tabIndex={-1}><span className="confirmation-check" aria-hidden="true">✓</span> Retest saved</h1>
        <p className="retest-result-summary">{cleanRepLabel(max)} recorded.</p>
        {previousMax !== undefined && <p>{previousMax} → {max} clean pull-ups</p>}
      </header>
      {prompt?.kind === "repeatable-work" && <div className="panel retest-evidence">
        <p><strong>Earlier repeatable plan:</strong> {retestPlanLabel(prompt.before)}</p>
        <p><strong>Now repeatable:</strong> {retestPlanLabel(prompt.after)}</p>
        <p>You reported this plan clean and completed as planned.</p>
      </div>}
      {prompt?.kind === "unchanged-workout" && <p className="history-note">Your test and workout are unchanged. You can keep the plan or review optional form and recovery help.</p>}
      <RetestSavedPlan progress={progress} preview={preview} now={now} />
      <div className="retest-result-actions">
        <button className="button button-primary" type="button" disabled={actionsPending} onClick={onOpenWorkout}>Open workout</button>
        {prompt?.kind === "unchanged-workout" && <button className="text-button" type="button" disabled={actionsPending} onClick={(event) => onOpenTips(event.currentTarget)}>Review what’s holding you back</button>}
        <button className="text-button" type="button" disabled={actionsPending} onClick={onBackToProgress}>Back to Progress</button>
      </div>
    </section>
  );
}

export function RetestFlow({ screen, sessionId, focusTarget, navigationVersion, historyPending, backLabel, progress, revision, now, onNavigate, onBack, onSave, onSaved, onOpenWorkout, onBackToProgress, onOpenTips }: RetestFlowProps) {
  const [raw, setRaw] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState<RetestPreview | null>(null);
  const [savedResultId, setSavedResultId] = useState<string | null>(null);
  const pendingRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wasLighterNow = progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt;
  const previewIsCurrent = preview !== null && preview.baseRevision === revision
    && matchesRetestContext(progress, preview.expectedContext)
    && wasLighterNow === preview.wasLighterWeek;
  const stalePreview = screen === "review" && preview !== null && !previewIsCurrent;
  const savedEntry = savedResultId
    ? progress.history.find((entry) => entry.kind === "retest" && entry.id === savedResultId)
    : undefined;

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
    const target = screen === "entry" && focusTarget === "field" ? inputRef.current : headingRef.current;
    target?.focus({ preventScroll: true });
  }, [screen, focusTarget, navigationVersion]);

  const submitRetest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pendingRef.current) return;
    const max = parseMaxInput(raw);
    if (max === null) {
      setError("Enter a whole number from 0 and up.");
      inputRef.current?.focus();
      return;
    }
    setError(null);
    setPreview(previewRetest(progress, max, now, revision));
    onNavigate("review");
  };

  const confirmRetest = async () => {
    if (!preview || pendingRef.current) return;
    if (preview.newMax !== parseMaxInput(raw) || !previewIsCurrent) {
      setError("Progress changed after this preview. Edit the result and review it again.");
      return;
    }
    const currentLighter = progress.lighterWeekEndsAt !== null && Date.now() < progress.lighterWeekEndsAt;
    if (currentLighter !== preview.wasLighterWeek) {
      setError("The lighter week ended after this preview. Edit the result and review it again for your current workout.");
      return;
    }
    pendingRef.current = true;
    setPending(true);
    setError(null);
    try {
      const historyId = await onSave(preview.newMax, preview.expectedContext, preview.baseRevision, preview.previewedAt);
      if (historyId) {
        setSavedResultId(historyId);
        onSaved(sessionId, historyId);
      } else {
        setPreview(null);
        setError("Progress changed after this preview. Review the result again before saving.");
        onNavigate("entry");
      }
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  if (screen === "saved") {
    return <RetestSaved entry={savedEntry?.kind === "retest" ? savedEntry : undefined} progress={progress} preview={preview} now={now}
      headingRef={headingRef} actionsPending={historyPending} onOpenWorkout={onOpenWorkout} onBackToProgress={onBackToProgress} onOpenTips={onOpenTips} />;
  }

  if (screen === "preparation") {
    return (
      <section className="screen-content retest-preparation-screen" aria-labelledby="retest-preparation-title">
        <button className="text-button help-back" type="button" onClick={onBack}>← {backLabel}</button>
        <header className="screen-heading">
          <p className="eyebrow">Optional preparation</p>
          <h1 id="retest-preparation-title" ref={headingRef} tabIndex={-1}>Prepare for your retest</h1>
        </header>
        <RetestPreparation />
        <button className="button button-primary retest-guide-action" type="button" onClick={() => onNavigate("entry")}>Record retest result</button>
      </section>
    );
  }

  if (screen === "entry") {
    const hasFieldError = error !== null;
    return (
      <section className="screen-content retest-input-screen" aria-labelledby="retest-title">
        <button className="text-button help-back" type="button" onClick={onBack}>← {backLabel}</button>
        <header className="screen-heading">
          <p className="eyebrow">Retest · Step 1 of 2</p>
          <h1 id="retest-title" ref={headingRef} tabIndex={-1}>Enter your retest result</h1>
          <p>Last test · {cleanRepLabel(progress.testedMax)}</p>
        </header>
        {error && <p id="retest-error" className="field-error" role="alert">{error}</p>}
        <form className="retest-form" onSubmit={submitRetest} noValidate>
          <label htmlFor="retest-max">Clean reps in one set</label>
          <input ref={inputRef} id="retest-max" name="retest-max" type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={raw} disabled={pending}
            onChange={(event) => { setRaw(event.currentTarget.value); setError(null); setPreview(null); }}
            aria-invalid={hasFieldError ? "true" : undefined} aria-describedby={hasFieldError ? "retest-error" : "retest-max-help"} />
          <p id="retest-max-help" className="retest-input-help">Count unassisted reps only. Enter 0 if you did none.</p>
          <button className="button button-primary retest-preview-action" type="submit" disabled={pending}>{pending ? "Working…" : "Review result"}</button>
        </form>
        <button className="text-button retest-preparation-link" type="button" onClick={() => onNavigate("preparation")}>How to prepare</button>
      </section>
    );
  }

  if (!preview) {
    return (
      <section className="screen-content retest-input-screen" aria-labelledby="retest-title">
        <button className="text-button help-back" type="button" onClick={() => onNavigate("entry")}>← Enter result</button>
        <header className="screen-heading">
          <p className="eyebrow">Retest · Step 2 of 2</p>
          <h1 id="retest-title" ref={headingRef} tabIndex={-1}>Review your retest</h1>
        </header>
        <p className="field-error" role="alert">Enter a result before reviewing it.</p>
        <button className="button button-primary" type="button" onClick={() => onNavigate("entry")}>Enter result</button>
      </section>
    );
  }

  return (
    <section className="screen-content retest-preview-screen" aria-labelledby="retest-preview-title">
      <button className="text-button help-back" type="button" disabled={pending} onClick={() => onNavigate("entry", "field")}>← Edit result</button>
      <header className="screen-heading">
        <p className="eyebrow">Retest · Step 2 of 2</p>
        <h1 id="retest-preview-title" ref={headingRef} tabIndex={-1}>Review your retest</h1>
      </header>
      <section className="panel retest-comparison" aria-labelledby="retest-comparison-title">
        <h2 id="retest-comparison-title">{compareLabel(preview)}</h2>
        <div className="retest-comparison-values">
          <p><span>Previous test</span><strong>{cleanRepLabel(preview.previousMax)}</strong></p>
          <p><span>New result</span><strong>{cleanRepLabel(preview.newMax)}</strong></p>
        </div>
      </section>
      <RetestPlan preview={preview} />
      {preview.outcome !== "same" && preview.prompt?.kind === "repeatable-work" && <p className="history-note">A higher test alone does not add work while this plan remains clean and repeatable.</p>}
      {preview.prompt?.kind === "unchanged-workout" && <p className="history-note">Your workout plan stays the same. Optional form and recovery help remain available after saving.</p>}
      {stalePreview && <p className="field-error" role="alert">{error ?? "Progress changed after this preview. Edit the result and review it again."}</p>}
      {error && !stalePreview && <p className="field-error" role="alert">{error}</p>}
      <div className="retest-preview-actions">
        <button className="button button-primary" type="button" disabled={pending || stalePreview} onClick={() => void confirmRetest()}>{pending ? "Saving…" : `Save ${cleanRepLabel(preview.newMax)}`}</button>
      </div>
    </section>
  );
}
