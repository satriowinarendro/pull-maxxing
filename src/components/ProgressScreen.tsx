import { useRef, useState, type FormEvent } from "react";
import type { HistoryEntry, Progress } from "../training/model";
import { isRetestDue } from "../training/model";
import { previewRetest, previewRetestChoice, retestPlanLabel, type RetestPreview } from "../training/retests";
import { feedbackLabel, movementLabel } from "../training/labels";
import { FINAL_MILESTONE, formatTargets, nextMilestone, parseMaxInput } from "../training/program";
import { RetestPreparation } from "./RetestPreparation";

interface ProgressScreenProps {
  progress: Progress;
  revision: number;
  now: number;
  onRetest: (max: number, expected: { testedMax: number; testedAt: number }, legacyChoice?: "continue" | "adopt") => Promise<void>;
  onDefer: () => void;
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
        <div className="history-row-heading">
          <h3>{dateLabel(entry.completedAt, true)} <span aria-hidden="true">·</span> Max retest</h3>
          <span className="history-type-tag">Retest</span>
        </div>
        <p className="retest-result"><strong>{entry.previousMax} → {entry.newMax}</strong> clean pull-ups</p>
        {entry.milestoneCrossed !== null && <p className="history-note">Milestone crossed: {entry.milestoneCrossed} clean pull-ups</p>}
      </li>
    );
  }

  const day = entry.day === "solo" ? "Workout" : `Day ${entry.day}`;
  const target = entry.target.kind === "milestone"
    ? `Working toward ${entry.target.reps} clean pull-ups`
    : entry.target.kind === "maintenance"
      ? "Maintaining 30+ clean pull-ups"
      : "Target not recorded";
  return (
    <li className="history-row">
      <div className="history-row-heading">
        <h3>{dateLabel(entry.completedAt, true)} <span aria-hidden="true">·</span> {day}</h3>
        <span className={`feedback-tag feedback-${entry.feedback}`}>{feedbackLabel[entry.feedback]}</span>
      </div>
      {entry.exercises.map((exercise) => {
        return (
          <p className="history-work" key={`${entry.id}-${exercise.movement}`}>
            <span>{movementLabel[exercise.movement]}</span>
            <strong>{formatTargets(exercise.sets)}</strong>
          </p>
        );
      })}
      <p className="history-target">{target}</p>
      {entry.wasLighterWeek && <p className="history-note">Lighter week sets</p>}
    </li>
  );
}

function RetestForm({ progress, revision, now, onRetest, onDefer }: ProgressScreenProps) {
  const [raw, setRaw] = useState(String(progress.testedMax));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState<RetestPreview | null>(null);
  const pendingRef = useRef(false);
  const due = isRetestDue(progress, now);
  const dueAt = progress.retestDeferredUntil !== null && now < progress.retestDeferredUntil
    ? progress.retestDeferredUntil
    : progress.testedAt + 28 * 24 * 60 * 60 * 1000;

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
    if (preview.legacyChoiceRequired && preview.legacyChoice === null) {
      setError("Choose whether to keep the current dose or adopt the new entry.");
      return;
    }
    if (preview.newMax !== parseMaxInput(raw)
      || preview.baseRevision !== revision
      || preview.baseTestedMax !== progress.testedMax
      || preview.baseTestedAt !== progress.testedAt) {
      setPreview(null);
      setError("Progress changed after this preview. Preview the retest again.");
      return;
    }
    const currentLighter = progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt;
    if (currentLighter !== preview.wasLighterWeek) {
      setPreview(previewRetest(progress, preview.newMax, now, revision));
      setError("The lighter week ended. Review the updated workout before confirming.");
      return;
    }
    pendingRef.current = true;
    setPending(true);
    try {
      await onRetest(preview.newMax, { testedMax: preview.baseTestedMax, testedAt: preview.baseTestedAt }, preview.legacyChoice ?? undefined);
      setPreview(null);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  return (
    <section className="panel retest-card" aria-labelledby="retest-title">
      <p className="eyebrow">Four-week check-in</p>
      <h2 id="retest-title">{due ? "Ready to retest?" : "Record a retest"}</h2>
      {due ? (
        <p>Your reminder is ready. Test on a fresh day after warming up, using the same clean-rep standard.</p>
      ) : (
        <p>Next reminder: {dateLabel(dueAt, true)}. You can record a new result any time.</p>
      )}
      {due && <button className="button" type="button" onClick={onDefer}>Remind me in a week</button>}
      <form className="retest-form" onSubmit={(event) => void submitRetest(event)} noValidate>
        <label htmlFor="retest-max">New clean pull-up max</label>
        <div className="retest-entry-row">
          <input
            id="retest-max"
            name="retest-max"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            value={raw}
            disabled={pending}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setRaw(value);
              setError(null);
              if (preview && parseMaxInput(value) !== preview.newMax) setPreview(null);
            }}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={error ? "retest-error" : undefined}
          />
          <button className="button button-primary" type="submit" disabled={pending}>{pending ? "Working…" : "Preview retest plan"}</button>
        </div>
        {error && <p id="retest-error" className="field-error" role="alert">{error}</p>}
      </form>
      {preview && (
        <section className="retest-preview" aria-live="polite" aria-labelledby="retest-preview-title">
          <h3 id="retest-preview-title">Review the new plan</h3>
          <p>{preview.summary}</p>
          {preview.legacyChoiceRequired && (
            <fieldset className="legacy-plan-choice">
              <legend>Your saved workout uses the earlier sequence. Choose how to continue.</legend>
              <label>
                <input type="radio" name="legacy-plan-choice" checked={preview.legacyChoice === "continue"} onChange={() => setPreview(previewRetestChoice(progress, preview.newMax, now, revision, "continue"))} />
                Continue current dose · {retestPlanLabel(preview.legacyCurrentPrescription)}
              </label>
              <label>
                <input type="radio" name="legacy-plan-choice" checked={preview.legacyChoice === "adopt"} onChange={() => setPreview(previewRetestChoice(progress, preview.newMax, now, revision, "adopt"))} />
                Adopt new entry · {retestPlanLabel(preview.legacyAdoptPrescription)}
              </label>
            </fieldset>
          )}
          <p><strong>{preview.activeDay === "solo" ? "Solo" : `Day ${preview.activeDay}`} workout:</strong> {retestPlanLabel(preview.displayedPrescription)}</p>
          {preview.wasLighterWeek && preview.lighterWeekEndsAt !== null && (
            <p>The lighter week continues through {dateLabel(preview.lighterWeekEndsAt)}. This is the easier prescription shown during that week.</p>
          )}
          {preview.newMax >= 30 && <div><p><strong>Maintenance Day A:</strong> {retestPlanLabel(preview.prescriptions.A)}</p><p><strong>Maintenance Day B:</strong> {retestPlanLabel(preview.prescriptions.B)}</p></div>}
          <div className="button-row">
            <button className="button button-primary" type="button" disabled={pending || (preview.legacyChoiceRequired && preview.legacyChoice === null)} onClick={() => void confirmRetest()}>{pending ? "Saving…" : "Confirm retest"}</button>
            <button className="button" type="button" disabled={pending} onClick={() => setPreview(null)}>Cancel</button>
          </div>
        </section>
      )}
      <RetestPreparation />
    </section>
  );
}

export function ProgressScreen({ progress, revision, now, onRetest, onDefer }: ProgressScreenProps) {
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const retestCount = progress.history.filter((entry) => entry.kind === "retest").length;
  const visibleEntries = progress.history
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => filter === "all" || entry.kind === "retest")
    .sort((left, right) => right.entry.completedAt - left.entry.completedAt || left.index - right.index)
    .map(({ entry }) => entry);

  return (
    <div className="screen-content progress-screen">
      <header className="screen-heading">
        <p className="eyebrow">Progress</p>
        <h1>Your progress</h1>
      </header>

      <section className="panel tested-max-card">
        <div>
          <p className="eyebrow">Tested max</p>
          <p className="max-display">{progress.testedMax}</p>
          <p className="muted">clean {progress.testedMax === 1 ? "rep" : "reps"}</p>
        </div>
        {nextMilestone(progress.testedMax) === null ? (
          <p className="milestone-reached-label">{FINAL_MILESTONE}-rep milestone reached</p>
        ) : (
          <p className="next-milestone-label">Next milestone <strong>{nextMilestone(progress.testedMax)}</strong></p>
        )}
      </section>

      <RetestForm
        key={`${progress.testedAt}-${progress.testedMax}-${progress.history.find((entry) => entry.kind === "retest")?.id ?? "initial"}`}
        progress={progress}
        revision={revision}
        now={now}
        onRetest={onRetest}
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
  );
}
