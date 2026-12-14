import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { BaselineScreen } from "./components/BaselineScreen";
import { FormGuideScreen } from "./components/FormGuideScreen";
import { Navigation, type AppTab } from "./components/Navigation";
import { ProgressScreen } from "./components/ProgressScreen";
import { WorkoutScreen } from "./components/WorkoutScreen";
import { retestDueAt, type GuideMovement, type WorkoutOutcome, type ActiveWorkout, type TrainingDay } from "./training/model";
import { ProgressBackup } from "./components/ProgressBackup";
import { useProgress } from "./useProgress";
import { WorkoutHelpScreen, type WorkoutHelpCue } from "./components/WorkoutHelpScreen";
import { WorkoutWarmupScreen } from "./components/WorkoutWarmupScreen";
import { RetestFlow, type RetestFocusTarget, type RetestScreen } from "./components/RetestFlow";
import type { RetestStartScreen } from "./components/WorkoutRetestReminder";

type RetestOriginTab = "training" | "progress";

interface RetestRoute {
  sessionId: string;
  screen: RetestScreen;
  focusTarget: RetestFocusTarget;
  path: RetestScreen[];
}

interface RetestSession extends RetestRoute {
  originTab: RetestOriginTab;
  trigger: HTMLElement;
  scrollTop: number;
  savedResultId: string | null;
  suspended: boolean;
  awaitingSaveCollapse: boolean;
  navigationVersion: number;
}

interface AppHistoryState extends Record<string, unknown> {
  pullMaxxingRetest?: RetestRoute;
}

function readRetestRoute(state: unknown): RetestRoute | null {
  if (typeof state !== "object" || state === null || !("pullMaxxingRetest" in state)) return null;
  const candidate = (state as AppHistoryState).pullMaxxingRetest;
  if (!candidate || typeof candidate.sessionId !== "string"
    || !["preparation", "entry", "review", "saved"].includes(candidate.screen)
    || !["heading", "field"].includes(candidate.focusTarget)
    || !Array.isArray(candidate.path)) return null;
  return candidate;
}

function historyStateWithRetest(route: RetestRoute | null): AppHistoryState {
  const current = typeof window.history.state === "object" && window.history.state !== null
    ? window.history.state as AppHistoryState
    : {};
  const rest = { ...current };
  delete rest.pullMaxxingRetest;
  return route ? { ...rest, pullMaxxingRetest: route } : rest;
}

function retestScreenLabel(screen: RetestScreen): string {
  switch (screen) {
    case "preparation": return "Prepare for your retest";
    case "entry": return "Enter result";
    case "review": return "Edit result";
    case "saved": return "Retest saved";
  }
}

function tabFromHash(hash: string): AppTab | null {
  switch (hash) {
    case "":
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

const MAX_TIMEOUT_MS = 2_000_000_000;

function useMobileNavigation(): boolean {
  const readViewport = () => typeof window.matchMedia === "function"
    ? window.matchMedia("(max-width: 760px)").matches
    : window.innerWidth <= 760;
  const [isMobile, setIsMobile] = useState(readViewport);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") {
      const update = () => setIsMobile(window.innerWidth <= 760);
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }

    const query = window.matchMedia("(max-width: 760px)");
    const update = (event?: MediaQueryListEvent) => setIsMobile(event?.matches ?? query.matches);
    update();
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", update);
      return () => query.removeEventListener("change", update);
    }
    query.addListener(update);
    return () => query.removeListener(update);
  }, []);

  return isMobile;
}

function activeWorkoutKey(progress: ReturnType<typeof useProgress>["progress"]): string | null {
  const workout = progress?.activeWorkout;
  return workout ? `${workout.id}:${workout.day}` : null;
}

function useBoundaryClock(progress: ReturnType<typeof useProgress>["progress"]): number {
  const [now, setNow] = useState(() => Date.now());
  const lighterWeekEndsAt = progress?.lighterWeekEndsAt ?? null;
  const testedAt = progress?.testedAt ?? null;
  useEffect(() => {
    const update = () => setNow(Date.now());
    const current = Date.now();
    const retestDate = testedAt === null ? null : retestDueAt(testedAt);
    const targets = [lighterWeekEndsAt, retestDate]
      .filter((value): value is number => value !== null && value !== undefined && value > now);
    const next = targets.length > 0 ? Math.min(...targets) : null;
    const delay = next === null ? null : Math.min(MAX_TIMEOUT_MS, Math.max(0, next - current + 1));
    const timer = delay === null ? null : window.setTimeout(update, delay);
    document.addEventListener("visibilitychange", update);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [now, lighterWeekEndsAt, testedAt]);
  return now;
}

function InvalidStoragePanel({ message, invalidRaw, retry, clear }: {
  message: string | null;
  invalidRaw: string | null;
  retry: () => void;
  clear: (expectedRaw: string) => Promise<void>;
}) {
  const [confirmingRaw, setConfirmingRaw] = useState<string | null>(null);
  const expectedRaw = confirmingRaw === invalidRaw ? confirmingRaw : null;
  return (
    <section className="panel storage-recovery" aria-labelledby="storage-error-title">
      <p className="eyebrow">Saved progress</p>
      <h1 id="storage-error-title">Saved data needs attention</h1>
      <p>{message ?? "Retry reading it first. If it still cannot be read, you can clear it and create a new baseline."}</p>
      <div className="button-row">
        <button className="button button-primary" type="button" onClick={retry}>Retry</button>
        <button className="button" type="button" onClick={() => invalidRaw !== null && setConfirmingRaw(invalidRaw)}>Clear saved data</button>
      </div>
      {confirmingRaw !== null && expectedRaw === null && (
        <p className="storage-notice" role="status">Saved progress changed in another tab. Review the current version before clearing it.</p>
      )}
      {expectedRaw !== null && (
        <div className="clear-confirm" role="group" aria-labelledby="clear-confirm-title" aria-describedby="clear-confirm-copy">
          <h2 id="clear-confirm-title">Clear unreadable saved data?</h2>
          <p id="clear-confirm-copy">This removes the unreadable saved progress from this browser. It cannot be restored.</p>
          <div className="button-row">
            <button className="button button-danger" type="button" onClick={() => void clear(expectedRaw)}>Confirm and clear saved data</button>
            <button className="button" type="button" onClick={() => setConfirmingRaw(null)}>Keep saved data</button>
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
  const progress = controller.progress;
  const isMobileNavigation = useMobileNavigation();
  const [tab, setTab] = useState<AppTab>(() => tabFromHash(window.location.hash) ?? "training");
  const [guideMovement, setGuideMovement] = useState<GuideMovement>("strict");
  const [helpMode, setHelpMode] = useState<"tips" | "warmup" | null>(null);
  const [helpCue, setHelpCue] = useState<WorkoutHelpCue | null>(null);
  const [helpOriginTab, setHelpOriginTab] = useState<AppTab | null>(null);
  const [helpOriginDay, setHelpOriginDay] = useState<TrainingDay>("solo");
  const [retestSession, setRetestSession] = useState<RetestSession | null>(null);
  const [showGuideBack, setShowGuideBack] = useState(false);
  const [mobileDockActionsTarget, setMobileDockActionsTarget] = useState<HTMLElement | null>(null);
  const helpTrigger = useRef<HTMLElement | null>(null);
  const retestSessionRef = useRef<RetestSession | null>(null);
  const retestFocusOverride = useRef<{ sessionId: string; screen: RetestScreen; focusTarget: RetestFocusTarget } | null>(null);
  const mobileDock = useRef<HTMLDivElement | null>(null);
  const guideOrigin = useRef<{ trigger: HTMLElement | null; scrollTop: number } | null>(null);
  const internalHash = useRef<string | null>(null);
  const helpScrollTop = useRef(0);
  const focusGuideHeading = useRef(false);
  const workoutScroll = useRef<{ key: string; top: number } | null>(null);
  const currentWorkoutKey = activeWorkoutKey(progress);
  const previousWorkoutKey = useRef(currentWorkoutKey);
  const progressRef = useRef(progress);
  const tabRef = useRef(tab);
  const helpActiveRef = useRef(false);

  const updateRetestSession = (session: RetestSession | null) => {
    retestSessionRef.current = session;
    setRetestSession(session);
  };

  useLayoutEffect(() => {
    progressRef.current = progress;
    tabRef.current = tab;
    helpActiveRef.current = helpMode !== null;
  }, [progress, tab, helpMode]);

  const saveWorkoutScroll = () => {
    const current = progressRef.current;
    const key = activeWorkoutKey(current);
    if (tabRef.current === "training" && !helpActiveRef.current && key !== null) {
      workoutScroll.current = { key, top: window.scrollY };
    }
  };

  const restoreWorkoutScroll = (scrollTop?: number, trigger?: HTMLElement | null, focusTab = false) => {
    const key = activeWorkoutKey(progressRef.current);
    const saved = key !== null && workoutScroll.current?.key === key ? workoutScroll.current.top : 0;
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: scrollTop ?? saved, behavior: "auto" });
      if (trigger) trigger.focus({ preventScroll: true });
      else if (focusTab) document.querySelector<HTMLElement>(`.primary-nav a[href="#${tabRef.current}"]`)?.focus({ preventScroll: true });
    });
  };

  const restoreRetestOrigin = useEffectEvent((session: RetestSession) => {
    tabRef.current = session.originTab;
    setTab(session.originTab);
    setHelpMode(null);
    setHelpCue(null);
    setHelpOriginTab(null);
    if (session.originTab === "training") {
      restoreWorkoutScroll(session.scrollTop, session.trigger);
    } else {
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: session.scrollTop, behavior: "auto" });
        if (session.trigger.isConnected) session.trigger.focus({ preventScroll: true });
      });
    }
  });

  const openRetest = (initialScreen: RetestStartScreen, trigger: HTMLElement) => {
    const originTab: RetestOriginTab = tabRef.current === "training" ? "training" : "progress";
    if (originTab === "training") saveWorkoutScroll();
    const route: RetestRoute = {
      sessionId: makeId(),
      screen: initialScreen,
      focusTarget: "heading",
      path: [initialScreen],
    };
    const session: RetestSession = {
      ...route,
      originTab,
      trigger,
      scrollTop: window.scrollY,
      savedResultId: null,
      suspended: false,
      awaitingSaveCollapse: false,
      navigationVersion: 0,
    };
    window.history.pushState(historyStateWithRetest(route), "", "#progress");
    tabRef.current = "progress";
    setTab("progress");
    setHelpMode(null);
    setHelpCue(null);
    setHelpOriginTab(null);
    updateRetestSession(session);
  };

  const navigateRetest = (screen: RetestScreen, focusTarget: RetestFocusTarget = "heading") => {
    const session = retestSessionRef.current;
    if (!session || session.savedResultId !== null) return;
    const previous = session.path.at(-2);
    if (previous === screen) {
      retestFocusOverride.current = { sessionId: session.sessionId, screen, focusTarget };
      window.history.back();
      return;
    }
    const route: RetestRoute = {
      sessionId: session.sessionId,
      screen,
      focusTarget,
      path: [...session.path, screen],
    };
    window.history.pushState(historyStateWithRetest(route), "", "#progress");
    updateRetestSession({ ...session, ...route, suspended: false, navigationVersion: session.navigationVersion + 1 });
  };

  const markRetestSaved = (sessionId: string, historyId: string) => {
    const session = retestSessionRef.current;
    if (!session || session.sessionId !== sessionId) return;
    updateRetestSession({ ...session, screen: "saved", focusTarget: "heading", savedResultId: historyId, awaitingSaveCollapse: true });
    window.history.go(-session.path.length);
  };

  const exitRetestToOrigin = () => {
    if (!retestSessionRef.current) return;
    window.history.back();
  };

  const exitRetestToProgress = () => {
    const session = retestSessionRef.current;
    if (!session) return;
    updateRetestSession(null);
    window.history.pushState(historyStateWithRetest(null), "", "#progress");
    tabRef.current = "progress";
    setTab("progress");
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "auto" });
      document.querySelector<HTMLElement>(".progress-screen h1")?.focus({ preventScroll: true });
    });
  };

  useEffect(() => {
    const onScroll = () => saveWorkoutScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (previousWorkoutKey.current === currentWorkoutKey) return;
    previousWorkoutKey.current = currentWorkoutKey;
    workoutScroll.current = null;
    if (tabRef.current === "training") {
      window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
    }
  }, [currentWorkoutKey]);

  useLayoutEffect(() => {
    const dock = mobileDock.current;
    if (!dock) return;
    const root = document.documentElement;
    const measure = () => root.style.setProperty("--mobile-dock-clearance", `${Math.ceil(dock.getBoundingClientRect().height)}px`);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(dock);
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      root.style.removeProperty("--mobile-dock-clearance");
    };
  }, [isMobileNavigation]);

  useEffect(() => {
    const onHashChange = () => {
      const next = tabFromHash(window.location.hash);
      if (next) {
        const internalNavigation = internalHash.current === window.location.hash;
        const previous = tabRef.current;
        internalHash.current = null;
        tabRef.current = next;
        setTab(next);
        setHelpMode(null);
        setHelpCue(null);
        setHelpOriginTab(null);
        if (!internalNavigation) {
          const origin = next === "training" ? guideOrigin.current : null;
          if (origin) {
            guideOrigin.current = null;
            setShowGuideBack(false);
            restoreWorkoutScroll(origin.scrollTop, origin.trigger, false);
          } else if (next === "training" && previous !== "training") {
            restoreWorkoutScroll(undefined, null, true);
          } else if (previous !== next) {
            window.requestAnimationFrame(() => {
              window.scrollTo({ top: 0, behavior: "auto" });
              document.querySelector<HTMLElement>(`.primary-nav a[href="#${next}"]`)?.focus({ preventScroll: true });
            });
          }
        }
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const session = retestSessionRef.current;
      const route = readRetestRoute(event.state);
      if (session?.awaitingSaveCollapse) {
        const savedRoute: RetestRoute = {
          sessionId: session.sessionId,
          screen: "saved",
          focusTarget: "heading",
          path: ["saved"],
        };
        window.history.pushState(historyStateWithRetest(savedRoute), "", "#progress");
        updateRetestSession({ ...session, ...savedRoute, suspended: false, awaitingSaveCollapse: false, navigationVersion: session.navigationVersion + 1 });
        tabRef.current = "progress";
        setTab("progress");
        return;
      }
      if (session && route?.sessionId === session.sessionId) {
        const focusOverride = retestFocusOverride.current;
        const focusTarget = focusOverride?.sessionId === session.sessionId && focusOverride.screen === route.screen
          ? focusOverride.focusTarget
          : route.focusTarget;
        retestFocusOverride.current = null;
        updateRetestSession({ ...session, ...route, focusTarget, suspended: false, navigationVersion: session.navigationVersion + 1 });
        tabRef.current = "progress";
        setTab("progress");
        return;
      }

      if (session) {
        retestFocusOverride.current = null;
        const returnedToOrigin = route === null && tabFromHash(window.location.hash) === session.originTab;
        if (returnedToOrigin) {
          updateRetestSession({ ...session, suspended: true });
          restoreRetestOrigin(session);
        } else {
          updateRetestSession(null);
        }
      }
      if (route) window.history.replaceState(historyStateWithRetest(null), "", window.location.href);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (tab !== "guide" || !focusGuideHeading.current) return;
    focusGuideHeading.current = false;
    document.getElementById("form-guide-heading")?.focus();
  }, [tab]);

  const goTo = (next: AppTab) => {
    if (retestSessionRef.current) {
      window.history.replaceState(historyStateWithRetest(null), "", window.location.href);
      updateRetestSession(null);
      retestFocusOverride.current = null;
    }
    const previous = tabRef.current;
    const returningFromHelp = previous === "training" && next === "training" && helpActiveRef.current;
    if (previous === "training" && next !== "training") saveWorkoutScroll();
    const helpTop = helpScrollTop.current;
    const helpOrigin = helpTrigger.current;
    guideOrigin.current = null;
    setShowGuideBack(false);
    setHelpMode(null);
    setHelpCue(null);
    setHelpOriginTab(null);
    tabRef.current = next;
    setTab(next);
    const nextHash = `#${next}`;
    if (window.location.hash !== nextHash) {
      internalHash.current = nextHash;
      window.location.hash = nextHash;
    }
    if (returningFromHelp) restoreWorkoutScroll(helpTop, helpOrigin);
    else if (previous !== next && next === "training") restoreWorkoutScroll();
    else if (previous !== next) window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
  };

  const goToGuide = (movement: GuideMovement, trigger?: HTMLElement) => {
    const origin = {
      trigger: trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null),
      scrollTop: window.scrollY,
    };
    setHelpMode(null);
    setHelpCue(null);
    setHelpOriginTab(null);
    setGuideMovement(movement);
    focusGuideHeading.current = true;
    goTo("guide");
    guideOrigin.current = origin;
    setShowGuideBack(true);
  };

  const backToWorkoutFromGuide = () => {
    const origin = guideOrigin.current;
    if (!origin) return;
    guideOrigin.current = null;
    setShowGuideBack(false);
    tabRef.current = "training";
    setTab("training");
    if (window.location.hash !== "#training") {
      internalHash.current = "#training";
      window.location.hash = "training";
    }
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: origin.scrollTop, behavior: "auto" });
      origin.trigger?.focus({ preventScroll: true });
    });
  };

  const openSideTrip = (mode: "tips" | "warmup", trigger?: HTMLElement) => {
    saveWorkoutScroll();
    helpScrollTop.current = window.scrollY;
    helpTrigger.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setHelpOriginTab(tab);
    const confirmed = progress?.history.find((entry) => entry.id === progress.confirmedHistoryId);
    setHelpOriginDay(progress?.activeWorkout?.day ?? (confirmed?.kind === "workout" ? confirmed.day : progress?.activeDay ?? "solo"));
    setHelpMode(mode);
    setHelpCue(null);
  };

  const closeWorkoutHelp = () => {
    setHelpMode(null);
    setHelpCue(null);
    if (helpOriginTab) setTab(helpOriginTab);
    setHelpOriginTab(null);
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: helpScrollTop.current, behavior: "auto" });
      helpTrigger.current?.focus({ preventScroll: true });
    });
  };

  const onCheckIn = (outcome: WorkoutOutcome, expected: ActiveWorkout) => {
    return controller.dispatch({
      type: "CHECK_IN",
      outcome,
      workoutId: expected.id,
      day: expected.day,
      now: Date.now(),
      historyId: makeId(),
      offerId: makeId(),
      expected,
    });
  };

  const helpActive = helpMode !== null;
  const retestActive = retestSession !== null && !retestSession.suspended;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#app-main" onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        document.getElementById("app-main")?.focus();
      }}>Skip to content</a>
      <header className="site-header">
        <a className="brand" href="#training" onClick={(event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          goTo("training");
        }} aria-label="Pull Maxxing home">
          <span>Pull Maxxing</span>
        </a>
        {!isMobileNavigation && <Navigation active={tab} onNavigate={goTo} />}
      </header>

      {controller.health !== "loading" && controller.health !== "invalid" && controller.message && (
        <p className="storage-notice" role="status">{controller.message}</p>
      )}

      <main className={`app-main${tab === "training" && !helpActive && progress?.activeWorkout ? " workout-main" : ""}`} id="app-main" tabIndex={-1}>
        {controller.health === "loading" ? (
          <p className="loading-note" role="status">Loading saved progress…</p>
        ) : controller.health === "invalid" ? (
          <InvalidStoragePanel
            message={controller.message}
            invalidRaw={controller.invalidRaw}
            retry={controller.retry}
            clear={async (raw) => { if (await controller.clearUnreadableData(raw)) goTo("training"); }}
          />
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
            <div className="workout-main-session" hidden={helpActive || tab !== "training" || retestActive}>
              <WorkoutScreen
                progress={progress}
                now={now}
                isMobileNavigation={isMobileNavigation}
                mobileDockActionsTarget={mobileDockActionsTarget}
                onSwitchDay={(day) => void controller.dispatch({ type: "SWITCH_DAY", day, now: Date.now() })}
                onChooseBeginner={(movement, expectedWorkoutId) => void controller.dispatch({ type: "SET_BEGINNER_MOVEMENT", movement, expectedWorkoutId, now: Date.now() })}
                onKeepBeginnerPlan={() => void controller.dispatch({ type: "DISMISS_BEGINNER_STARTER_OFFER" })}
                onCheckIn={onCheckIn}
                onUndo={(eventId) => void controller.dispatch({ type: "UNDO_CHECK_IN", eventId })}
                onOpenWorkout={(day) => void controller.dispatch({ type: "OPEN_WORKOUT", id: makeId(), now: Date.now(), ...(day ? { day } : {}) })}
                onOpenGuide={goToGuide}
                onWarmup={(trigger) => openSideTrip("warmup", trigger)}
                onOpenTips={(trigger) => openSideTrip("tips", trigger)}
                onOpenProgress={() => goTo("progress")}
                onOpenRetest={openRetest}
                onApplySetupChange={(action) => controller.dispatch(action)}
                onAcceptOffer={(offerId, movement, setup, choiceKind, choiceId) => void controller.dispatch({ type: "ACCEPT_OFFER", offerId, now: Date.now(), movement, choiceKind, choiceId, setup })}
                onDeclineOffer={(offerId) => void controller.dispatch({ type: "DECLINE_OFFER", offerId })}
              />
            </div>
            <div hidden={helpActive || tab !== "progress" || retestActive}>
              <ProgressScreen
                progress={progress}
                now={now}
                onOpenRetest={openRetest}
              />
            </div>
            {retestSession && <div hidden={helpActive || retestSession.suspended}>
              <RetestFlow
                key={retestSession.sessionId}
                sessionId={retestSession.sessionId}
                screen={retestSession.screen}
                focusTarget={retestSession.focusTarget}
                navigationVersion={retestSession.navigationVersion}
                historyPending={retestSession.awaitingSaveCollapse}
                backLabel={retestSession.screen === "review" ? "Edit result" : retestSession.path.length > 1 ? retestScreenLabel(retestSession.path.at(-2)!) : retestSession.originTab === "training" ? "Workout" : "Progress"}
                progress={progress}
                revision={controller.snapshot?.revision ?? 0}
                now={now}
                onNavigate={navigateRetest}
                onBack={() => {
                  if (retestSession.screen === "review") {
                    navigateRetest("entry", "field");
                  } else {
                    const previous = retestSession.path.at(-2);
                    if (previous) navigateRetest(previous);
                    else exitRetestToOrigin();
                  }
                }}
                onSave={async (max, expectedContext, expectedRevision, previewedAt) => {
                  const historyId = makeId();
                  const saved = await controller.dispatch({ type: "RETEST", max, now: Date.now(), previewedAt, workoutId: makeId(), historyId, expectedRevision, expectedContext });
                  return saved ? historyId : null;
                }}
                onSaved={markRetestSaved}
                onOpenWorkout={() => goTo("training")}
                onBackToProgress={exitRetestToProgress}
                onOpenTips={(trigger) => openSideTrip("tips", trigger)}
              />
            </div>}
            {tab === "guide" && (
              <FormGuideScreen
                progress={progress}
                movement={guideMovement}
                onMovementChange={setGuideMovement}
                onAssistanceChange={(method) => void controller.dispatch({ type: "SET_ASSISTANCE", method })}
                onBackToWorkout={showGuideBack ? backToWorkoutFromGuide : undefined}
              />
            )}
            {progress && helpMode === "tips" && (
              <WorkoutHelpScreen
                progress={progress}
                day={helpOriginDay}
                cue={helpCue}
                onChoose={setHelpCue}
                onBack={closeWorkoutHelp}
                onBackToChoices={() => setHelpCue(null)}
                onPreviewEasier={(offer, expectedContext, setup) => {
                  const now = Date.now();
                  if (progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt) return Promise.resolve(false);
                  return controller.dispatch({ type: "APPLY_EASIER_PREVIEW", offer, now, expectedContext, setup });
                }}
                onAcceptEasier={closeWorkoutHelp}
              />
            )}
            {helpMode === "warmup" && progress && <WorkoutWarmupScreen
              onBack={closeWorkoutHelp}
              testedMax={progress.testedMax}
              prescription={progress.activeWorkout?.displayedPrescription ?? progress.prescriptions[helpOriginDay]}
            />}
          </>
        )}
        <ProgressBackup
          available={!helpActive && !retestActive && controller.health !== "loading" && (controller.health === "invalid" || tab === "progress" || (progress === null && tab === "training"))}
          currentSnapshot={controller.snapshot}
          currentRaw={controller.raw}
          sessionOnly={controller.health === "session-only"}
          onRestore={controller.restore}
          onClearProgress={async (raw, sessionSnapshot) => {
            const result = await controller.clearProgress(raw, sessionSnapshot);
            if (result.ok) goTo("training");
            return result;
          }}
        />
      </main>

      <div className="mobile-dock" ref={mobileDock} hidden={!isMobileNavigation}>
        <div
          className="mobile-dock-actions"
          ref={setMobileDockActionsTarget}
          hidden={!isMobileNavigation || tab !== "training" || helpActive}
        />
        {isMobileNavigation && <Navigation active={tab} onNavigate={goTo} placement="bottom" />}
      </div>

    </div>
  );
}
