import { useEffect, useRef, useState, type FormEvent } from "react";
import type { HistoryEntry, Progress } from "../training/model";
import { isRetestDue } from "../training/model";
import { matchesRetestContext, previewRetest, retestPlanLabel, type RetestContext, type RetestPreview } from "../training/retests";
import { feedbackLabel } from "../training/labels";
import { FINAL_MILESTONE, formatTargets, lighterPrescription, nextMilestone, parseMaxInput } from "../training/program";
import { RetestPreparation } from "./RetestPreparation";
import { WorkoutExerciseSummary } from "./WorkoutExerciseSummary";
import { workoutExerciseSummaries } from "../training/workoutSummary";
import strictArt from "../assets/varsity/strict-poses.webp?no-inline";
import { GuideFigure } from "./GuideFigure";

interface ProgressScreenProps {
  progress: Progress;
  revision: number;
  now: number;
  onRetest: (max: number, expectedContext: RetestContext, expectedRevision: number, previewedAt: number) => Promise<boolean>;
  onDefer: () => void;
  retestResultId: string | null;
  startRetest: boolean;
  onRetestStarted: () => void;
  onCancelRetest: () => void;
  onOpenWorkout: () => void;
  onOpenTips: () => void;
  onDismissRetestResult: () => void;
}

type HistoryFilter = "all" | "retests";

function dateLabel(timestamp: number, includeYear = false): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" } : {}),
  }).format(timestamp);
}

function HistoryCard({ entry }: { entry: HistoryEntry }) {
  if (entry.kind === "retest") {
    return (
      <li className="history-row retest-history-row">
        <details className="history-detail">
          <summary className="history-row-heading">
            <h3>{dateLabel(entry.completedAt, true)} <span aria-hidden="true">·</span> Max retest</h3>
            <span className="history-type-tag">Retest · {entry.newMax}</span>
          </summary>
          <p className="retest-result"><strong>{entry.previousMax} → {entry.newMax}</strong> clean pull-ups</p>
          {entry.milestoneCrossed !== null && <p className="history-note">Milestone crossed: {entry.milestoneCrossed} clean pull-ups</p>}
        </details>
      </li>
    );
  }

  const day = entry.day === "solo" ? "Workout" : `Day ${entry.day}`;
  const target = entry.target.kind === "milestone"
    ? `Working toward ${entry.target.reps} clean pull-ups`
    : "Maintaining 30+ clean pull-ups";
  return (
    <li className="history-row">
      <details className="history-detail">
        <summary className="history-row-heading">
          <h3>{dateLabel(entry.completedAt, true)} <span aria-hidden="true">·</span> {day}</h3>
          <span className={`feedback-tag feedback-${entry.outcome.kind}`}>{feedbackLabel[entry.outcome.kind]}</span>
        </summary>
        <div className="history-event-detail">
          {workoutExerciseSummaries(entry).map((exercise) => <WorkoutExerciseSummary exercise={exercise} key={`${entry.id}-${exercise.movement}`} />)}
          <p className="history-note">No exact reps recorded.</p>
          {entry.outcome.kind === "modified" && entry.outcome.category && <p className="history-note">Changed: {entry.outcome.category === "did-less" ? "Did less" : entry.outcome.category === "changed-support" ? "Changed support" : entry.outcome.category === "swapped-movement" ? "Swapped a movement" : "Something else"}.</p>}
          <p className="history-target">{target}</p>
          {entry.wasLighterWeek && <p className="history-note">Lighter week sets</p>}
        </div>
      </details>
    </li>
  );
}

function RetestFlow({ open, progress, revision, now, onRetest, onBack }: {
  open: boolean;
  progress: Progress;
  revision: number;
  now: number;
  onRetest: ProgressScreenProps["onRetest"];
  onBack: () => void;
}) {
  const [raw, setRaw] = useState(String(progress.testedMax));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState<RetestPreview | null>(null);
  const pendingRef = useRef(false);
  const pageTitle = useRef<HTMLHeadingElement | null>(null);
  const hasPreview = preview !== null;
  const wasLighterNow = progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt;
  const previewIsCurrent = preview !== null && preview.baseRevision === revision
    && matchesRetestContext(progress, preview.expectedContext)
    && wasLighterNow === preview.wasLighterWeek;

  useEffect(() => {
    if (open) pageTitle.current?.focus();
  }, [open, hasPreview]);

  const submitRetest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pendingRef.current) return;
    const max = parseMaxInput(raw);
    if (max === null) {
      setError("Enter a whole number from 0 and up.");
      return;
    }
    setError(null);
    pendingRef.current = true;
    setPending(true);
    try {
      setPreview(previewRetest(progress, max, now, revision));
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  const confirmRetest = async () => {
    if (!preview || pendingRef.current) return;
    if (preview.newMax !== parseMaxInput(raw) || preview.baseRevision !== revision
      || !matchesRetestContext(progress, preview.expectedContext)) {
      setPreview(null);
      setError("Progress changed after this preview. Preview the retest again.");
      return;
    }
    const currentLighter = progress.lighterWeekEndsAt !== null && Date.now() < progress.lighterWeekEndsAt;
    if (currentLighter !== preview.wasLighterWeek) {
      setPreview(null);
      setError("The lighter week ended after this preview. Preview the retest again for your current workout.");
      return;
    }
    pendingRef.current = true;
    setPending(true);
    try {
      const saved = await onRetest(preview.newMax, preview.expectedContext, preview.baseRevision, preview.previewedAt);
      setPreview(null);
      if (!saved) setError("Progress changed after this preview. Preview the retest again.");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  const stalePreview = preview !== null && !previewIsCurrent;
  const hasFieldError = error !== null || stalePreview;
  const retestFigure = {
    src: strictArt,
    alt: "Two stages of one pull-up, starting with straight arms and finishing with the chin above the bar.",
    width: 768,
    height: 512,
  };
  const formatPlan = (prescription: RetestPreview["displayedPrescription"]) => {
    if (!prescription) return "No workout available";
    return prescription.exercises.map((exercise) => `${exercise.movement === "strict" ? "Strict pull-ups" : exercise.movement === "assisted" ? "Assisted pull-ups" : "Inverted rows"} · ${formatTargets(exercise.targets)}`).join("; ");
  };

  const alternating = preview?.prescriptions.A !== null && preview?.prescriptions.A !== undefined
    && preview.prescriptions.B !== null && preview.prescriptions.B !== undefined;
  return preview && !stalePreview ? (
    <section className="screen-content retest-preview-screen" aria-labelledby="retest-preview-title">
      <button className="text-button help-back" type="button" disabled={pending} onClick={() => { setPreview(null); setError(null); }}>← Edit result</button>
      <header className="screen-heading">
        <p className="eyebrow">Before you save</p>
        <h1 id="retest-preview-title" ref={pageTitle} tabIndex={-1}>{preview.outcome === "same" ? `Same max: ${preview.newMax} clean reps.` : `New test: ${preview.newMax} clean ${preview.newMax === 1 ? "rep" : "reps"}.`}</h1>
        <p>Previous clean test: {preview.previousMax}</p>
      </header>
      {alternating ? <section className="panel retest-day-plans" aria-label="Next workout plan">
        <p className="eyebrow">{preview.summary}</p>
        {(["A", "B"] as const).map((day) => {
          const plan = preview.prescriptions[day];
          const effective = preview.wasLighterWeek && plan ? lighterPrescription(plan) : plan;
          return effective ? <p key={day}><strong>Day {day}:</strong> {retestPlanLabel(effective)}</p> : null;
        })}
      </section> : <section className="saved-dose-panel retest-preview-dose">
        <p className="eyebrow">Next workout</p>
        <p className="saved-dose">{formatPlan(preview.displayedPrescription)}</p>
        <p className="saved-dose-detail">{preview.summary}</p>
      </section>}
      {preview.wasLighterWeek && preview.lighterWeekEndsAt !== null && <p className="history-note">The lighter week continues through {dateLabel(preview.lighterWeekEndsAt)}. This is the easier prescription shown during that week.</p>}
      {preview.newMax >= 30 && <div className="maintenance-preview"><p><strong>Maintenance Day A:</strong> {retestPlanLabel(preview.prescriptions.A)}</p><p><strong>Maintenance Day B:</strong> {retestPlanLabel(preview.prescriptions.B)}</p></div>}
      {preview.prompt?.kind === "repeatable-work" && <p className="history-note">You have reported the shown plan clean and repeatable. A higher test alone does not add work.</p>}
      {preview.prompt?.kind === "unchanged-workout" && <p className="history-note">Your test and workout are unchanged. You can keep this workout and review optional form or recovery help after saving.</p>}
      <p className="retest-result-note">Your next milestone is {nextMilestone(preview.newMax) ?? FINAL_MILESTONE} in a row. Workout totals measure something different.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="button-row retest-preview-actions">
        <button className="button button-primary" type="button" disabled={pending || stalePreview} onClick={() => void confirmRetest()}>{pending ? "Saving…" : `Save ${preview.newMax} clean ${preview.newMax === 1 ? "rep" : "reps"}`}</button>
        <button className="button" type="button" disabled={pending} onClick={() => { setPreview(null); setError(null); }}>Edit result</button>
      </div>
    </section>
  ) : (
    <section className="screen-content retest-input-screen" aria-labelledby="retest-title">
      <button className="text-button help-back" type="button" onClick={onBack}>← Progress</button>
      <header className="screen-heading">
        <p className="eyebrow">Bodyweight retest</p>
        <h1 id="retest-title" ref={pageTitle} tabIndex={-1}>One clean set.</h1>
        <p>Warm up, recover, then test fresh.</p>
      </header>
      <GuideFigure figure={retestFigure} className="retest-figure" caption={<figcaption className="pose-labels"><span>Start · straight arms</span><span>Finish · chin over bar</span></figcaption>} />
      <ul className="retest-cues">
        <li>Start with straight arms.</li>
        <li>Chin clears the bar; no swing.</li>
        <li>Return under control.</li>
      </ul>
      <RetestPreparation />
      {(stalePreview || error) && <p id="retest-error" className="field-error" role="alert">{stalePreview ? "Progress changed after this preview. Preview the retest plan again." : error}</p>}
      <form className="retest-form" onSubmit={(event) => void submitRetest(event)} noValidate>
        <label htmlFor="retest-max">Clean reps in one set</label>
        <input id="retest-max" name="retest-max" type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={raw} disabled={pending}
          onChange={(event) => { setRaw(event.currentTarget.value); setError(null); setPreview(null); }}
          aria-invalid={hasFieldError ? "true" : undefined} aria-describedby={hasFieldError ? "retest-error" : "retest-max-help"} />
        <p id="retest-max-help" className="retest-input-help">Unassisted bodyweight reps only.</p>
        <div className="retest-preview-action"><button className="button button-primary" type="submit" disabled={pending}>{pending ? "Working…" : "Preview my plan"}</button></div>
      </form>
    </section>
  );
}

function RetestInvitation({ progress, now, onOpenRetest, onDefer }: Pick<ProgressScreenProps, "progress" | "now" | "onDefer"> & { onOpenRetest: () => void }) {
  const due = isRetestDue(progress, now);
  const dueAt = progress.retestDeferredUntil !== null && now < progress.retestDeferredUntil
    ? progress.retestDeferredUntil
    : progress.testedAt + 28 * 24 * 60 * 60 * 1000;
  return (
    <section className="panel retest-card" aria-labelledby="retest-overview-title">
      <p className="eyebrow">Four-week check-in</p>
      <h2 id="retest-overview-title">{due ? "Ready for a retest?" : "Next clean test"}</h2>
      {due ? <p>A reminder is ready. Choose a fresh, recovered day and use the same clean-rep standard.</p>
        : <p>Next reminder: {dateLabel(dueAt, true)}. You can record a new result any time.</p>}
      <button className="button button-primary" type="button" onClick={onOpenRetest}>Plan a retest</button>
      {due && <button className="text-button" type="button" onClick={onDefer}>Remind me in a week</button>}
    </section>
  );
}

function RetestResultCard({ entry, progress, onOpenWorkout, onOpenTips, onDismiss }: {
  entry: Extract<HistoryEntry, { kind: "retest" }>;
  progress: Progress;
  onOpenWorkout: () => void;
  onOpenTips: () => void;
  onDismiss: () => void;
}) {
  const prescription = progress.activeWorkout?.displayedPrescription ?? progress.prescriptions[progress.activeDay];
  const prompt = entry.prompt;
  const title = prompt?.kind === "repeatable-work"
    ? "Same test. More repeatable work."
    : prompt?.kind === "unchanged-workout" ? "Your test and workout are unchanged."
      : `${entry.newMax} clean ${entry.newMax === 1 ? "rep" : "reps"} recorded.`;
  return (
    <section className="panel retest-result-card" aria-labelledby="retest-result-title">
      <p className="eyebrow saved-eyebrow">✓ Retest saved</p>
      <h2 id="retest-result-title">{title}</h2>
      <p className="retest-result-summary">{entry.previousMax} → {entry.newMax} clean pull-ups</p>
      {prompt?.kind === "repeatable-work" && <div className="retest-evidence">
        <p><strong>Earlier repeatable plan:</strong> {retestPlanLabel(prompt.before)}</p>
        <p><strong>Now repeatable:</strong> {retestPlanLabel(prompt.after)}</p>
        <p>You reported this plan clean and completed as planned.</p>
      </div>}
      {prompt?.kind === "unchanged-workout" && <p>Four comparable ordinary sessions since your last test, with no established plan progress. You can keep this workout or review one optional form and recovery cue.</p>}
      <div className="saved-dose-panel retest-next-workout">
        <p className="eyebrow">Next workout</p>
        <p className="saved-dose">{retestPlanLabel(prescription)}</p>
        <p className="saved-dose-detail">Keep your repeatable plan.</p>
      </div>
      <p className="retest-result-note">This records the test itself. It does not add another workout.</p>
      <div className="button-row retest-result-actions">
        <button className="button button-primary" type="button" onClick={onOpenWorkout}>{prompt?.kind === "unchanged-workout" ? "Keep this workout" : "Open workout"}</button>
        {prompt?.kind === "unchanged-workout" && <button className="button" type="button" onClick={onOpenTips}>Review what’s holding you back</button>}
      </div>
      <button className="text-button retest-history-link" type="button" onClick={onDismiss}>View retest in history</button>
    </section>
  );
}

export function ProgressScreen({ progress, revision, now, onRetest, onDefer, retestResultId, startRetest, onRetestStarted, onCancelRetest, onOpenWorkout, onOpenTips, onDismissRetestResult }: ProgressScreenProps) {
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [retestOpen, setRetestOpen] = useState(false);
  const startRetestHandled = useRef(false);
  const retestTrigger = useRef<HTMLElement | null>(null);
  const retestCount = progress.history.filter((entry) => entry.kind === "retest").length;
  const visibleEntries = progress.history
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => filter === "all" || entry.kind === "retest")
    .sort((left, right) => right.entry.completedAt - left.entry.completedAt || left.index - right.index)
    .map(({ entry }) => entry);

  const retestResult = retestResultId
    ? progress.history.find((entry) => entry.kind === "retest" && entry.id === retestResultId)
    : undefined;
  useEffect(() => {
    if (!startRetest) {
      startRetestHandled.current = false;
      return;
    }
    if (startRetestHandled.current) return;
    startRetestHandled.current = true;
    retestTrigger.current = null;
    setRetestOpen(true);
    onRetestStarted();
  }, [startRetest, onRetestStarted]);
  const openRetest = () => {
    retestTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setRetestOpen(true);
  };
  const closeRetest = () => {
    setRetestOpen(false);
    window.requestAnimationFrame(() => retestTrigger.current?.focus());
    onCancelRetest();
  };

  if (retestResult?.kind === "retest") {
    return (
      <div className="screen-content retest-completion-screen">
        <RetestResultCard
          entry={retestResult}
          progress={progress}
          onOpenWorkout={onOpenWorkout}
          onOpenTips={onOpenTips}
          onDismiss={() => { setRetestOpen(false); onDismissRetestResult(); }}
        />
      </div>
    );
  }

  return (
    <>
    <div hidden={retestOpen} className="screen-content progress-screen">
      <header className="screen-heading">
        <p className="eyebrow">Progress</p>
        <h1>Your progress</h1>
      </header>

      <section className="panel tested-max-card">
        <div>
          <p className="eyebrow">Tested max</p>
          <p className="max-display">{progress.testedMax}</p>
          <p className="muted">clean {progress.testedMax === 1 ? "rep" : "reps"}</p>
          <p className="history-note">Tested {dateLabel(progress.testedAt, true)}</p>
        </div>
        {nextMilestone(progress.testedMax) === null ? (
          <p className="milestone-reached-label">{FINAL_MILESTONE}-rep milestone reached</p>
        ) : (
          <p className="next-milestone-label">Next milestone <strong>{nextMilestone(progress.testedMax)}</strong></p>
        )}
      </section>

      <RetestInvitation
        key={`${progress.testedAt}-${progress.testedMax}-${progress.history.find((entry) => entry.kind === "retest")?.id ?? "initial"}`}
        progress={progress}
        now={now}
        onOpenRetest={openRetest}
        onDefer={onDefer}
      />

      <section className="panel history-card" aria-labelledby="history-title">
        <div className="history-heading">
          <div>
            <p className="eyebrow">Dated check-ins</p>
            <h2 id="history-title">Workout history</h2>
          </div>
          <span className="history-count">{visibleEntries.length} {visibleEntries.length === 1 ? "entry" : "entries"}</span>
        </div>
        <div className="history-filters" role="group" aria-label="Filter workout history">
          <button className={filter === "all" ? "filter-button is-selected" : "filter-button"} type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
            All entries <span>{progress.history.length}</span>
          </button>
          <button className={filter === "retests" ? "filter-button is-selected" : "filter-button"} type="button" aria-pressed={filter === "retests"} onClick={() => setFilter("retests")}>
            Max retests <span>{retestCount}</span>
          </button>
        </div>
        {visibleEntries.length === 0 ? (
          <p className="empty-history">
            {filter === "retests" ? "No max retests recorded yet." : "Your first entry will appear after you save a workout check-in."}
          </p>
        ) : (
          <ol className="history-list">
            {visibleEntries.map((entry) => <HistoryCard entry={entry} key={entry.id} />)}
          </ol>
        )}
      </section>
    </div>
    <div hidden={!retestOpen}>
      <RetestFlow open={retestOpen} progress={progress} revision={revision} now={now} onRetest={onRetest} onBack={closeRetest} />
    </div>
    </>
  );
}
