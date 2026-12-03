import { useRef, useState, type FormEvent } from "react";
import type { Feedback, HistoryEntry, Progress } from "../training/model";
import { isRetestDue } from "../training/model";
import { FINAL_MILESTONE, formatTargets, nextMilestone, parseMaxInput } from "../training/program";
import { RetestPreparation } from "./RetestPreparation";

interface ProgressScreenProps {
  progress: Progress;
  now: number;
  onRetest: (max: number) => Promise<void>;
  onDefer: () => void;
}

type HistoryFilter = "all" | "retests";

const feedbackLabel: Record<Feedback, string> = {
  comfortable: "Comfortable",
  "about-right": "About right",
  "too-hard": "Too hard",
};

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
        const name = exercise.movement === "strict" ? "Strict pull-ups" : exercise.movement === "assisted" ? "Assisted pull-ups" : "Inverted rows";
        return (
          <p className="history-work" key={`${entry.id}-${exercise.movement}`}>
            <span>{name}</span>
            <strong>{formatTargets(exercise.sets)}</strong>
          </p>
        );
      })}
      <p className="history-target">{target}</p>
      {entry.wasLighterWeek && <p className="history-note">Lighter week sets</p>}
    </li>
  );
}

function RetestForm({ progress, now, onRetest, onDefer }: ProgressScreenProps) {
  const [raw, setRaw] = useState(String(progress.testedMax));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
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
      await onRetest(max);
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
            onChange={(event) => { setRaw(event.currentTarget.value); setError(null); }}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={error ? "retest-error" : undefined}
          />
          <button className="button button-primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Record a retest"}</button>
        </div>
        {error && <p id="retest-error" className="field-error" role="alert">{error}</p>}
      </form>
      <RetestPreparation />
    </section>
  );
}

export function ProgressScreen({ progress, now, onRetest, onDefer }: ProgressScreenProps) {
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
