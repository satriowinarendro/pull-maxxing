import { useState } from "react";
import type { HistoryEntry, Progress } from "../training/model";
import { feedbackLabel } from "../training/labels";
import { FINAL_MILESTONE, nextMilestone } from "../training/program";
import { WorkoutExerciseSummary } from "./WorkoutExerciseSummary";
import { workoutExerciseSummaries } from "../training/workoutSummary";
import { WorkoutRetestReminder, type RetestStartScreen } from "./WorkoutRetestReminder";

interface ProgressScreenProps {
  progress: Progress;
  now: number;
  onOpenRetest: (screen: RetestStartScreen, trigger: HTMLElement) => void;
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

export function ProgressScreen({ progress, now, onOpenRetest }: ProgressScreenProps) {
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const milestone = nextMilestone(progress.testedMax);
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
        <h1 tabIndex={-1}>Your progress</h1>
      </header>

      <section className="panel tested-max-card" aria-label="Tested max and next milestone">
        <div className="tested-max-result">
          <p className="eyebrow">Tested max</p>
          <p className="tested-max-score"><span className="max-display">{progress.testedMax}</span>{" "}clean {progress.testedMax === 1 ? "rep" : "reps"}</p>
          <p className="history-note">Tested {dateLabel(progress.testedAt, true)}</p>
        </div>
        <div className="tested-max-milestone">
          {milestone === null ? (
            <p className="milestone-reached-label">{FINAL_MILESTONE}-rep milestone reached</p>
          ) : (
            <>
              <p className="next-milestone-label">Next milestone</p>
              <p className="next-milestone-value"><strong>{milestone}</strong>{" "}clean {milestone === 1 ? "rep" : "reps"}</p>
            </>
          )}
        </div>
      </section>

      <WorkoutRetestReminder testedAt={progress.testedAt} now={now} onOpenRetest={onOpenRetest} />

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
