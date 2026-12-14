import { useId } from "react";
import { retestDueAt } from "../training/model";

interface WorkoutRetestReminderProps {
  testedAt: number;
  now: number;
  onOpenRetest: (screen: RetestStartScreen, trigger: HTMLElement) => void;
}

export type RetestStartScreen = "preparation" | "entry";

function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(timestamp);
}

export function WorkoutRetestReminder({ testedAt, now, onOpenRetest }: WorkoutRetestReminderProps) {
  const headingId = useId();
  const dueAt = retestDueAt(testedAt);
  const due = now >= dueAt;

  return (
    <section className={`panel retest-card${due ? " retest-card-due" : ""}`} aria-labelledby={headingId}>
      <h2 id={headingId}>{due ? "Retest due" : "Next retest"}</h2>
      <p className="retest-date">{formatDate(dueAt)}</p>
      <p className="retest-optional-copy">You can retest anytime. The four-week schedule is a suggestion.</p>
      <button className="button button-retest" type="button" onClick={(event) => onOpenRetest("entry", event.currentTarget)}>Record retest result</button>
      <button className="text-button retest-preparation-link" type="button" onClick={(event) => onOpenRetest("preparation", event.currentTarget)}>How to prepare</button>
    </section>
  );
}
