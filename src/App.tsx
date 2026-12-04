import { useEffect, useRef, useState } from "react";
import { BaselineScreen } from "./components/BaselineScreen";
import { FormGuideScreen } from "./components/FormGuideScreen";
import { Navigation, type AppTab } from "./components/Navigation";
import { ProgressScreen } from "./components/ProgressScreen";
import { WorkoutScreen } from "./components/WorkoutScreen";
import type { Feedback, GuideMovement, LoggedExerciseResult, Movement, TrainingDay } from "./training/model";
import type { DisplayedWorkout } from "./training/progress";
import { ProgressBackup } from "./components/ProgressBackup";
import { useProgress } from "./useProgress";

function tabFromHash(hash: string): AppTab | null {
  switch (hash) {
    case "#training": return "training";
    case "#progress": return "progress";
    case "#guide": return "guide";
    default: return null;
  }
}

function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const RETEST_INTERVAL_MS = 28 * 24 * 60 * 60 * 1000;
const MAX_TIMEOUT_MS = 2_000_000_000;

function useBoundaryClock(progress: ReturnType<typeof useProgress>["progress"]): number {
  const [now, setNow] = useState(() => Date.now());
  const lighterWeekEndsAt = progress?.lighterWeekEndsAt ?? null;
  const testedAt = progress?.testedAt ?? null;
  const retestDeferredUntil = progress?.retestDeferredUntil ?? null;
  useEffect(() => {
    const update = () => setNow(Date.now());
    const current = Math.max(now, Date.now());
    const retestDate = testedAt === null
      ? null
      : Math.max(testedAt + RETEST_INTERVAL_MS, retestDeferredUntil ?? 0);
    const targets = [lighterWeekEndsAt, retestDate]
      .filter((value): value is number => value !== null && value !== undefined && value > current);
    const next = targets.length > 0 ? Math.min(...targets) : null;
    const delay = next === null ? null : Math.min(MAX_TIMEOUT_MS, Math.max(0, next - current + 1));
    const timer = delay === null ? null : window.setTimeout(update, delay);
    document.addEventListener("visibilitychange", update);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [now, lighterWeekEndsAt, retestDeferredUntil, testedAt]);
  return now;
}

function InvalidStoragePanel({ message, retry, clear }: { message: string | null; retry: () => void; clear: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <section className="panel storage-recovery" aria-labelledby="storage-error-title">
      <p className="eyebrow">Saved progress</p>
      <h1 id="storage-error-title">Saved data needs attention</h1>
      <p>{message ?? "Retry reading it first. If it still cannot be read, you can clear it and create a new baseline."}</p>
      <div className="button-row">
        <button className="button button-primary" type="button" onClick={retry}>Retry</button>
        <button className="button" type="button" onClick={() => setConfirming(true)}>Clear saved data</button>
      </div>
      {confirming && (
        <div className="clear-confirm" role="group" aria-labelledby="clear-confirm-title" aria-describedby="clear-confirm-copy">
          <h2 id="clear-confirm-title">Clear unreadable saved data?</h2>
          <p id="clear-confirm-copy">This removes the unreadable saved progress from this browser. It cannot be restored.</p>
          <div className="button-row">
            <button className="button button-danger" type="button" onClick={() => void clear()}>Confirm and clear saved data</button>
            <button className="button" type="button" onClick={() => setConfirming(false)}>Keep saved data</button>
          </div>
        </div>
      )}
    </section>
  );
}

function EmptyProgress({ onSetup }: { onSetup: () => void }) {
  return (
    <section className="panel empty-progress">
      <p className="eyebrow">Progress</p>
      <h1>Your progress starts with a baseline</h1>
      <p>After you set your clean pull-up max, saved check-ins and your retest reminder will appear here.</p>
      <button className="button button-primary" type="button" onClick={onSetup}>Set your baseline</button>
    </section>
  );
}

export function App() {
  const controller = useProgress();
  const now = useBoundaryClock(controller.progress);
  const [tab, setTab] = useState<AppTab>(() => tabFromHash(window.location.hash) ?? "training");
  const [guideMovement, setGuideMovement] = useState<GuideMovement>("strict");
  const focusGuideHeading = useRef(false);

  useEffect(() => {
    const onHashChange = () => {
      const next = tabFromHash(window.location.hash);
      if (next) setTab(next);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (tab !== "guide" || !focusGuideHeading.current) return;
    focusGuideHeading.current = false;
    document.getElementById("form-guide-heading")?.focus();
  }, [tab]);

  const goTo = (next: AppTab) => {
    setTab(next);
    if (window.location.hash !== `#${next}`) window.location.hash = next === "guide" ? "guide" : next;
  };

  const goToGuide = (movement: GuideMovement) => {
    setGuideMovement(movement);
    focusGuideHeading.current = true;
    goTo("guide");
  };

  const onFeedback = (feedback: Feedback, workoutId: string, day: TrainingDay, displayed: DisplayedWorkout, results?: LoggedExerciseResult[], difficultMovement?: Movement) => {
    void controller.dispatch({
      type: "CHECK_IN",
      feedback,
      workoutId,
      day,
      now: Date.now(),
      historyId: makeId(),
      offerId: makeId(),
      displayed,
      results,
      difficultMovement,
    });
  };

  const progress = controller.progress;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#app-main">Skip to content</a>
      <header className="site-header">
        <a className="brand" href="#training" onClick={() => setTab("training")} aria-label="Pull Maxxing home">
          <span>Pull Maxxing</span>
        </a>
        <Navigation active={tab} onNavigate={setTab} />
      </header>

      {controller.health !== "loading" && controller.health !== "invalid" && controller.message && (
        <p className="storage-notice" role="status">{controller.message}</p>
      )}

      <main className="app-main" id="app-main" tabIndex={-1}>
        {controller.health === "loading" ? (
          <p className="loading-note" role="status">Loading saved progress…</p>
        ) : controller.health === "invalid" ? (
          <InvalidStoragePanel message={controller.message} retry={controller.retry} clear={controller.clearUnreadableData} />
        ) : progress === null ? (
          tab === "training" ? (
            <BaselineScreen onSubmit={(max) => void controller.createBaseline(max, Date.now(), makeId())} />
          ) : tab === "progress" ? (
            <EmptyProgress onSetup={() => goTo("training")} />
          ) : (
            <FormGuideScreen progress={null} movement={guideMovement} onMovementChange={setGuideMovement} onAssistanceChange={(method) => void controller.dispatch({ type: "SET_ASSISTANCE", method })} />
          )
        ) : (
          <>
            <div hidden={tab !== "training"}>
              <WorkoutScreen
                progress={progress}
                now={now}
                onSwitchDay={(day) => void controller.dispatch({ type: "SWITCH_DAY", day, now: Date.now() })}
                onFeedback={onFeedback}
                onOpenWorkout={() => void controller.dispatch({ type: "OPEN_WORKOUT", id: makeId(), now: Date.now() })}
                onOpenGuide={goToGuide}
                onOpenProgress={() => goTo("progress")}
                onAcceptOffer={(offerId, movement, setup, choiceKind, choiceId) => void controller.dispatch({ type: "ACCEPT_OFFER", offerId, now: Date.now(), movement, choiceKind, choiceId, setup })}
                onDeclineOffer={(offerId) => void controller.dispatch({ type: "DECLINE_OFFER", offerId })}
                onDismissAssistance={() => void controller.dispatch({ type: "DISMISS_ASSISTANCE" })}
                onSetVariation={(variation) => void controller.dispatch({ type: "SET_VARIATION", variation })}
              />
            </div>
            <div hidden={tab !== "progress"}>
              <ProgressScreen
                progress={progress}
                revision={controller.snapshot?.revision ?? 0}
                now={now}
                onRetest={(max, expected) => controller.dispatch({ type: "RETEST", max, now: Date.now(), workoutId: makeId(), historyId: makeId(), expectedMax: expected.testedMax, expectedTestedAt: expected.testedAt })}
                onDefer={() => void controller.dispatch({ type: "DEFER_RETEST", now: Date.now() })}
              />
            </div>
            {tab === "guide" && (
              <FormGuideScreen
                progress={progress}
                movement={guideMovement}
                onMovementChange={setGuideMovement}
                onAssistanceChange={(method) => void controller.dispatch({ type: "SET_ASSISTANCE", method })}
              />
            )}
          </>
        )}
        <ProgressBackup
          available={controller.health !== "loading" && (controller.health === "invalid" || tab === "progress" || (progress === null && tab === "training"))}
          currentSnapshot={controller.snapshot}
          currentRaw={controller.raw}
          sessionOnly={controller.health === "session-only"}
          onRestore={controller.restore}
          onClearProgress={controller.clearProgress}
        />
      </main>

    </div>
  );
}
