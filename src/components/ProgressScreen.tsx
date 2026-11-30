import { useState, type FormEvent } from "react";
import type { Feedback, HistoryEntry, Progress } from "../training/model";
import { isRetestDue } from "../training/model";
import { FINAL_MILESTONE, formatTargets, nextMilestone, parseMaxInput } from "../training/program";
import { RetestPreparation } from "./RetestPreparation";

interface ProgressScreenProps {
  progress: Progress;
  now: number;
  onRetest: (max: number) => void;
  onDefer: () => void;
}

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
  const day = entry.day === "solo" ? "Solo" : `Day ${entry.day}`;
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
      {entry.wasLighterWeek && <p className="history-note">Lighter week sets</p>}
    </li>
  );
}

export function ProgressScreen({ progress, now, onRetest, onDefer }: ProgressScreenProps) {
  const [raw, setRaw] = useState(String(progress.testedMax));
  const [error, setError] = useState<string | null>(null);
  const due = isRetestDue(progress, now);
  const dueAt = progress.retestDeferredUntil !== null && now < progress.retestDeferredUntil
    ? progress.retestDeferredUntil
    : progress.testedAt + 28 * 24 * 60 * 60 * 1000;

  const submitRetest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const max = parseMaxInput(raw);
    if (max === null) {
      setError("Enter a whole number from 0 and up.");
      return;
    }
    setError(null);
    onRetest(max);
  };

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

      <section className="panel retest-card" aria-labelledby="retest-title">
        <p className="eyebrow">Four-week check-in</p>
        <h2 id="retest-title">{due ? "Ready to retest?" : "Record a retest"}</h2>
        {due ? (
          <p>Your reminder is ready. Test on a fresh day after warming up, using the same clean-rep standard.</p>
        ) : (
          <p>Next reminder: {dateLabel(dueAt, true)}. You can record a new result any time.</p>
        )}
        {due && <button className="button" type="button" onClick={onDefer}>Remind me in a week</button>}
        <form className="retest-form" onSubmit={submitRetest} noValidate>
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
            onChange={(event) => { setRaw(event.currentTarget.value); setError(null); }}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={error ? "retest-error" : undefined}
          />
            <button className="button button-primary" type="submit">Record a retest</button>
          </div>
          {error && <p id="retest-error" className="field-error" role="alert">{error}</p>}
        </form>
        <RetestPreparation />
      </section>

      <section className="panel history-card" aria-labelledby="history-title">
        <div className="history-heading">
          <div>
            <p className="eyebrow">Dated check-ins</p>
            <h2 id="history-title">Workout history</h2>
          </div>
          <span className="history-count">{progress.history.length} {progress.history.length === 1 ? "entry" : "entries"}</span>
        </div>
        {progress.history.length === 0 ? (
          <p className="empty-history">Your first entry will appear after you save a workout check-in.</p>
        ) : (
          <ol className="history-list">
            {progress.history.map((entry) => <HistoryCard entry={entry} key={entry.id} />)}
          </ol>
        )}
      </section>
    </div>
  );
}
