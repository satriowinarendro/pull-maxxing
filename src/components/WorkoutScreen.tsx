import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ActiveWorkout, BeginnerStarter, GuideMovement, Movement, Offer, Progress, TrainingDay, WorkoutEntry, WorkoutOutcome } from "../training/model";
import type { ApplySetupChangeAction } from "../training/progress";
import { currentPrescription } from "../training/progress";
import { isAlternatingPlan, isRetestDue } from "../training/model";
import { beginnerStarterMovement, DAY_NAMES, FINAL_MILESTONE, formatTargets, milestoneText, restRange } from "../training/program";
import { feedbackLabel, movementLabel } from "../training/labels";
import { assistanceLabel } from "../exerciseContent";
import { ExerciseCard } from "./ExerciseCard";
import { OfferCard } from "./OfferCard";
import { WorkoutCheckIn } from "./WorkoutCheckIn";
import { ChangedWorkoutScreen } from "./ChangedWorkoutScreen";
import { ChangedSupportSetupScreen } from "./ChangedSupportSetupScreen";
import { WarmupPracticeSuggestion } from "./WarmupPracticeSuggestion";

const progressMovementLabel: Record<Movement, string> = {
  strict: "Strict",
  assisted: "Assisted",
  negative: "Negatives",
  rows: "Rows",
};

interface WorkoutScreenProps {
  progress: Progress;
  now: number;
  isMobileNavigation: boolean;
  mobileDockActionsTarget: HTMLElement | null;
  onSwitchDay: (day: TrainingDay) => void;
  onChooseBeginner: (movement: BeginnerStarter, expectedWorkoutId: string | null) => void;
  onKeepBeginnerPlan: () => void;
  onCheckIn: (outcome: WorkoutOutcome, expected: ActiveWorkout) => void | Promise<boolean>;
  onUndo: (eventId: string) => void;
  onOpenWorkout: (day?: TrainingDay) => void;
  onOpenGuide: (movement: GuideMovement, trigger: HTMLButtonElement) => void;
  onWarmup: (trigger: HTMLButtonElement) => void;
  onOpenTips: (trigger: HTMLElement) => void;
  onOpenProgress: () => void;
  onPlanRetest: () => void;
  onApplySetupChange: (action: ApplySetupChangeAction) => Promise<boolean>;
  onAcceptOffer: (offerId: string, movement?: Movement, setup?: string, choiceKind?: "sets" | "assistance", choiceId?: string) => void;
  onDeclineOffer: (offerId: string) => void;
}

function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(timestamp);
}

function visibleOfferForDay(progress: Progress): Offer | null {
  const lighter = progress.offers.find((offer) => offer.kind === "lighter-week");
  if (lighter) return lighter;
  const confirmation = progress.history.find((entry) => entry.id === progress.confirmedHistoryId);
  const justSavedDay = confirmation?.kind === "workout" ? confirmation.day : null;
  return progress.offers.find((offer) => offer.kind !== "lighter-week" && offer.reason === "restoration" && offer.day === justSavedDay)
    ?? progress.offers.find((offer) => offer.kind !== "lighter-week" && offer.day === justSavedDay)
    ?? progress.offers.find((offer) => offer.kind !== "lighter-week" && offer.day === progress.activeDay)
    ?? progress.offers[0]
    ?? null;
}

function nextWorkoutLabel(day: TrainingDay): string {
  return day === "solo" ? "Repeat workout" : `Open ${DAY_NAMES[day]} workout`;
}

function BeginnerStarterOffer({ onChoose, onKeep }: {
  onChoose: (movement: BeginnerStarter, expectedWorkoutId: string | null) => void;
  onKeep: () => void;
}) {
  return (
    <section className="panel beginner-starter-offer" aria-labelledby="beginner-starter-title">
      <p className="eyebrow">Updated beginner workout</p>
      <h2 id="beginner-starter-title">Choose your next main movement.</h2>
      <p>Your saved workout and check-ins stay as they are. Choose the movement you want to use for future beginner sessions.</p>
      <div className="beginner-starter-choices">
        <button className="button button-primary" type="button" onClick={() => onChoose("negative", null)}>Foot-supported negatives · 2 sets of 2</button>
        <button className="button" type="button" onClick={() => onChoose("rows", null)}>Easy rows · 2 sets of 4</button>
      </div>
      <button className="text-button beginner-starter-keep" type="button" onClick={onKeep}>Keep my current workout</button>
    </section>
  );
}

function DaySwitcher({ day, onSwitchDay }: { day: TrainingDay; onSwitchDay: (day: TrainingDay) => void }) {
  return (
    <fieldset className="day-switcher">
      <legend>Choose training day</legend>
      {(["A", "B"] as const).map((candidate) => (
        <button
          key={candidate}
          type="button"
          className={day === candidate ? "day-button is-selected" : "day-button"}
          aria-pressed={day === candidate}
          onClick={() => onSwitchDay(candidate)}
        ><strong>{DAY_NAMES[candidate]}</strong><span>{candidate === "A" ? "Longer sets" : "Short sets"}</span></button>
      ))}
    </fieldset>
  );
}

function Confirmation({
  entry,
  progress,
  hasOffer,
  beginnerStarterOffer,
  onUndo,
  onOpenWorkout,
  onOpenTips,
  onPlanRetest,
  onUseChangedSetup,
}: {
  entry: WorkoutEntry;
  progress: Progress;
  hasOffer: boolean;
  beginnerStarterOffer: boolean;
  onUndo: (eventId: string) => void;
  onOpenWorkout: (day?: TrainingDay) => void;
  onOpenTips: (trigger: HTMLElement) => void;
  onPlanRetest: () => void;
  onUseChangedSetup: () => void;
}) {
  const undoAvailable = progress.undoReceipt?.eventId === entry.id;
  const cap = entry.capNotice === true;
  const tipsEligible = entry.tipsEligible === true && entry.outcome.kind === "about-right";
  const title = cap
    ? "You’ve reached the top of this workout."
    : entry.outcome.kind === "difficult" ? "Make room to recover."
      : entry.outcome.kind === "modified" ? "A different kind of session."
        : "Ready for next time.";
  const plannedDose = entry.prescription.exercises.map((exercise) => `${movementLabel[exercise.movement]} · ${formatTargets(exercise.targets)}`).join("; ");
  const total = entry.prescription.exercises.reduce((sum, exercise) => sum + exercise.targets.reduce((subtotal, target) => subtotal + target, 0), 0);
  const support = entry.prescription.exercises.some((exercise) => exercise.movement === "assisted")
    ? ` · ${assistanceLabel(entry.assistanceMethod ?? progress.assistance).toLowerCase()} support`
    : entry.prescription.exercises.some((exercise) => exercise.movement === "negative") ? " · foot-supported"
      : " · bodyweight";
  const primaryDay = progress.activeDay;
  const primaryLabel = entry.day === "solo" ? "Repeat workout" : nextWorkoutLabel(progress.activeDay);
  const nextPrescription = progress.prescriptions[entry.day];
  const nextDoseLabel = nextPrescription?.exercises
    .map((exercise) => `${movementLabel[exercise.movement]} · ${formatTargets(exercise.targets)}`).join("; ") ?? "";
  const changedNextDose = !entry.wasLighterWeek && nextPrescription !== null && nextDoseLabel !== plannedDose;
  const nextDoseDay = entry.day === "solo" ? "workout" : `Day ${entry.day}`;
  const strictCap = cap && entry.testedMax >= 3 && entry.testedMax <= 4;
  const alternatingDay = entry.day === "A" || entry.day === "B";
  const changedSupportAvailable = entry.outcome.kind === "modified" && entry.outcome.category === "changed-support"
    && entry.prescription.exercises.some((exercise) => exercise.movement === "assisted" || exercise.movement === "rows");

  return (
    <section className="panel confirmation-card" aria-labelledby="confirmation-title">
      <p className="eyebrow saved-eyebrow"><span aria-hidden="true">✓</span> Check-in saved</p>
      <h2 id="confirmation-title">{strictCap ? "You’ve reached the top of strict work for now." : title}</h2>
      <p className="saved-outcome">{feedbackLabel[entry.outcome.kind]}{entry.outcome.completion === "as-planned" ? " · as planned" : ""}</p>
      <div className="saved-dose-panel">
        <p className="eyebrow">{cap ? entry.day === "solo" ? "Repeat this workout" : `Day ${entry.day} · saved prescription`
          : alternatingDay ? `Completed Day ${entry.day} dose` : "Completed workout dose"}</p>
        <p className="saved-dose">{plannedDose}</p>
        <p className="saved-dose-detail">{total} planned {total === 1 ? "rep" : "reps"}{support}</p>
        {entry.outcome.completion === "as-planned" && !cap && <p className="saved-message">{changedNextDose
          ? `Next ${nextDoseDay}: ${nextDoseLabel}.`
          : alternatingDay
            ? `You completed Day ${entry.day} clean and as planned. Repeat this dose when that day comes around again.`
            : "You completed the plan clean and as planned. Keep this dose for next time."}</p>}
        {cap && <p className="saved-message">{strictCap
          ? "Assisted pull-ups can still progress. A fresh retest is optional."
          : alternatingDay ? "This day stays at its planned dose. Your other workout can still progress."
            : "Keep this workout at its planned dose. A fresh retest is optional."}</p>}
      </div>
      {entry.outcome.kind === "difficult" && <p className="safety-cue">Rest before the next workout. Stop if you feel pain or your form changes.</p>}
      {entry.outcome.kind === "modified" && entry.outcome.category && <p className="history-note">Changed: {entry.outcome.category === "did-less" ? "Did less" : entry.outcome.category === "changed-support" ? "Changed support" : entry.outcome.category === "swapped-movement" ? "Swapped a movement" : "Something else"}.</p>}
      {(!hasOffer || cap) && !beginnerStarterOffer && (
        <div className="button-row saved-primary-row">
          <button className="button button-primary" type="button" onClick={() => onOpenWorkout(primaryDay)}>{primaryLabel}</button>
          {cap && <button className="button" type="button" onClick={onPlanRetest}>Plan a retest</button>}
        </div>
      )}
      {beginnerStarterOffer && <p className="next-action-copy">Choose your next beginner workout before opening it.</p>}
      {!cap && alternatingDay && <p className="next-action-copy">Open {DAY_NAMES[progress.activeDay]} when you’re ready.</p>}
      {tipsEligible && !hasOffer && (
        <div className="saved-tips-invitation">
          <p>Want your next workout to feel smoother?</p>
          <button className="text-button" type="button" onClick={(event) => onOpenTips(event.currentTarget)}>Form and rest tips</button>
        </div>
      )}
      {changedSupportAvailable && <button className="text-button changed-setup-invitation" type="button" onClick={onUseChangedSetup}>Use this setup next time</button>}
      {cap && <button className="text-button saved-secondary-link" type="button" onClick={(event) => onOpenTips(event.currentTarget)}>Form and rest tips</button>}
      {hasOffer && <p className="next-action-copy">Review the next-step choice below. You can accept it or repeat your current plan.</p>}
      {undoAvailable && <button className="text-button undo-link" type="button" onClick={() => onUndo(entry.id)}>Undo check-in</button>}
      <p className="saved-max-note">Your tested max stays {entry.testedMax}.</p>
    </section>
  );
}

function EmptyWorkout({ progress, now, onOpenWorkout, onOpenProgress, onChooseBeginner, onKeepBeginnerPlan }: {
  progress: Progress;
  now: number;
  onOpenWorkout: () => void;
  onOpenProgress: () => void;
  onChooseBeginner: (movement: BeginnerStarter, expectedWorkoutId: string | null) => void;
  onKeepBeginnerPlan: () => void;
}) {
  const due = isRetestDue(progress, now);
  if (progress.beginnerStarterOffer) {
    return (
      <div className="screen-content training-screen">
        <BeginnerStarterOffer onChoose={onChooseBeginner} onKeep={onKeepBeginnerPlan} />
        {due && <p><button className="text-button" type="button" onClick={onOpenProgress}>A fresh clean-rep test is ready in Progress.</button></p>}
      </div>
    );
  }
  return (
    <section className="panel empty-workout" aria-labelledby="ready-title">
      <p className="eyebrow">Ready when you are</p>
      <h2 id="ready-title">Your next workout is ready.</h2>
      <button className="button button-primary" type="button" onClick={onOpenWorkout}>{nextWorkoutLabel(progress.activeDay)}</button>
      {due && <p><button className="text-button" type="button" onClick={onOpenProgress}>A fresh clean-rep test is ready in Progress.</button></p>}
    </section>
  );
}

export function WorkoutScreen({
  progress,
  now,
  isMobileNavigation,
  mobileDockActionsTarget,
  onSwitchDay,
  onChooseBeginner,
  onKeepBeginnerPlan,
  onCheckIn,
  onUndo,
  onOpenWorkout,
  onOpenGuide,
  onWarmup,
  onOpenTips,
  onOpenProgress,
  onPlanRetest,
  onApplySetupChange,
  onAcceptOffer,
  onDeclineOffer,
}: WorkoutScreenProps) {
  const [changingSession, setChangingSession] = useState(false);
  const [setupEntry, setSetupEntry] = useState<WorkoutEntry | null>(null);
  const activeWorkout = progress.activeWorkout;
  const [routePosition, setRoutePosition] = useState<{ workoutId: string; day: TrainingDay; index: number } | null>(null);
  const checkInOrigin = useRef<number | null>(null);
  const activeStepIndex = activeWorkout && routePosition?.workoutId === activeWorkout.id && routePosition.day === activeWorkout.day
    ? routePosition.index : 0;
  const prescription = activeWorkout?.displayedPrescription ?? currentPrescription(progress, now);
  const milestone = milestoneText(progress.testedMax);
  const alternating = isAlternatingPlan(progress);
  const lighter = activeWorkout?.wasLighterWeek ?? (progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt);
  const day = activeWorkout?.day ?? progress.activeDay;
  const setupMethod = activeWorkout?.assistanceMethod ?? progress.assistance;
  const setupAssistance = activeWorkout?.assistanceSetup ?? progress.assistanceSetups[progress.assistance];
  const setupRow = activeWorkout?.rowSetup ?? progress.rowSetup;
  const rest = restRange(activeWorkout?.testedMax ?? progress.testedMax, day);
  const checked = progress.history.find((entry) => entry.id === progress.confirmedHistoryId);
  const confirmed = checked?.kind === "workout" ? checked : null;
  const offer = visibleOfferForDay(progress);
  const title = progress.testedMax === 0 && day === "solo"
    ? "Build your first rep."
    : prescription?.exercises.length === 1
      ? `${movementLabel[prescription.exercises[0]!.movement]}.`
      : "Today’s workout.";
  const goal = milestone ? `Goal: ${milestone} in a row` : `Goal: maintain ${FINAL_MILESTONE}+`;
  const routeExercises = prescription?.exercises ?? [];
  const routeSteps = [
    { kind: "warmup" as const, fullName: "Warm up", progressLabel: "Warm up" },
    ...routeExercises.map((exercise) => ({
      kind: "movement" as const,
      movement: exercise.movement,
      fullName: movementLabel[exercise.movement],
      progressLabel: progressMovementLabel[exercise.movement],
    })),
    { kind: "check-in" as const, fullName: "Check in", progressLabel: "Check in" },
  ];
  const currentStepIndex = Math.min(activeStepIndex, routeSteps.length - 1);
  const lastStepIndex = routeSteps.length - 1;
  const selectedStarter = beginnerStarterMovement(prescription);
  const beginnerStarterActive = progress.testedMax <= 2 && day === "solo" && selectedStarter !== null;

  const openStep = (index: number, focus = true) => {
    if (!activeWorkout) return;
    const nextIndex = Math.max(0, Math.min(index, routeSteps.length - 1));
    if (nextIndex === routeSteps.length - 1 && nextIndex !== currentStepIndex) {
      checkInOrigin.current = currentStepIndex;
    }
    setRoutePosition({ workoutId: activeWorkout.id, day: activeWorkout.day, index: nextIndex });
    if (focus) window.requestAnimationFrame(() => document.getElementById(`workout-step-title-${nextIndex}`)?.focus());
  };
  const switchTrainingDay = (nextDay: TrainingDay) => {
    if (nextDay !== day) {
      setRoutePosition(null);
      checkInOrigin.current = null;
    }
    onSwitchDay(nextDay);
  };
  const goBackOneStep = () => {
    if (currentStepIndex === lastStepIndex) {
      const origin = checkInOrigin.current ?? lastStepIndex - 1;
      checkInOrigin.current = null;
      openStep(origin);
    } else {
      openStep(currentStepIndex - 1);
    }
  };
  const nextAction = currentStepIndex < lastStepIndex
    ? currentStepIndex + 1 === lastStepIndex ? "Go to check-in" : `Go to ${routeSteps[currentStepIndex + 1]!.fullName.toLowerCase()}`
    : null;
  const renderStepActionButtons = () => (
    <div className="workout-footer-actions" role="group" aria-label="Workout step actions">
      {currentStepIndex > 0 && <button className="button" type="button" onClick={goBackOneStep}>Back</button>}
      {nextAction && <button className="button button-primary" type="button" onClick={() => openStep(currentStepIndex + 1)}>{nextAction}</button>}
    </div>
  );

  if (!activeWorkout && confirmed && setupEntry) {
    return <ChangedSupportSetupScreen
      entry={setupEntry}
      progress={progress}
      now={now}
      onBack={() => setSetupEntry(null)}
      onApplied={() => setSetupEntry(null)}
      onApply={onApplySetupChange}
    />;
  }

  if (!activeWorkout && confirmed) {
    return (
      <div className="screen-content training-screen saved-training-screen">
        <Confirmation
          entry={confirmed}
          progress={progress}
          hasOffer={offer !== null}
          beginnerStarterOffer={progress.beginnerStarterOffer}
          onUndo={onUndo}
          onOpenWorkout={onOpenWorkout}
          onOpenTips={onOpenTips}
          onPlanRetest={onPlanRetest}
          onUseChangedSetup={() => setSetupEntry(confirmed)}
        />
        {progress.beginnerStarterOffer && <BeginnerStarterOffer onChoose={onChooseBeginner} onKeep={onKeepBeginnerPlan} />}
        {offer && <OfferCard offer={offer} progress={progress} onAccept={onAcceptOffer} onDecline={onDeclineOffer} />}
      </div>
    );
  }

  if (activeWorkout && changingSession) {
    return <ChangedWorkoutScreen
      workout={activeWorkout}
      testedMax={progress.testedMax}
      onBack={() => {
        setChangingSession(false);
        window.requestAnimationFrame(() => document.getElementById("check-in-title")?.focus());
      }}
      onSave={async (outcome) => {
        const saved = await onCheckIn(outcome, activeWorkout);
        if (saved) setChangingSession(false);
        return saved === true;
      }}
    />;
  }

  if (!prescription || !activeWorkout) return <EmptyWorkout
    progress={progress}
    now={now}
    onOpenWorkout={() => onOpenWorkout()}
    onOpenProgress={onOpenProgress}
    onChooseBeginner={onChooseBeginner}
    onKeepBeginnerPlan={onKeepBeginnerPlan}
  />;

  return (
    <>
    <div className="screen-content training-screen workout-session">
      <header className="workout-intro">
        <div className="workout-intro-title">
          <div className="workout-title-row">
            <p className="eyebrow">Today’s workout{alternating ? ` · ${DAY_NAMES[day]}` : ""}</p>
          </div>
          <h1>{title}</h1>
          <p className="workout-goal-line">{goal} · Tested max: {progress.testedMax}</p>
        </div>
        {alternating && <DaySwitcher day={day} onSwitchDay={switchTrainingDay} />}
      </header>

      {lighter && progress.lighterWeekEndsAt !== null && <p className="status-note">Lighter week ends {formatDate(progress.lighterWeekEndsAt)}. Your usual plan returns then.</p>}

      <ol
        className="workout-progress"
        role="list"
        aria-label="Workout progress"
        style={{ gridTemplateColumns: `repeat(${routeSteps.length}, minmax(0, 1fr))` }}
      >
        {routeSteps.map((step, index) => (
          <li
            key={`${step.kind}-${"movement" in step ? step.movement : ""}`}
            aria-label={step.fullName}
            aria-current={index === currentStepIndex ? "step" : undefined}
          >
            <span className="workout-progress-dot" aria-hidden="true" />
            <span className="workout-progress-label" aria-hidden="true">{step.progressLabel}</span>
          </li>
        ))}
      </ol>

      <section className="workout-route-step" hidden={currentStepIndex !== 0} aria-labelledby="workout-step-title-0">
        <h2 className="workout-step-title" id="workout-step-title-0" tabIndex={-1}>Warm up</h2>
        <p>Move gently for 5–10 minutes.</p>
        <WarmupPracticeSuggestion testedMax={progress.testedMax} prescription={prescription} />
        <p>After the easy set, rest until you feel ready for the working sets.</p>
        <button className="text-button warmup-guide-step-link" type="button" onClick={(event) => onWarmup(event.currentTarget)}>Warm-up guide</button>
      </section>

      {prescription.exercises.map((exercise, index) => {
        const routeIndex = index + 1;
        const alternateMovement: BeginnerStarter | null = selectedStarter === "negative" ? "rows"
          : selectedStarter === "rows" ? "negative" : null;
        const movementPurpose = beginnerStarterActive
          ? "Working sets · Build your first pull-up"
          : alternating
            ? day === "A" ? "Working sets · Longer first set" : "Working sets · Repeatable short sets"
            : null;
        return (
          <section
            key={`workout-route-${index}`}
            className="workout-route-step"
            hidden={currentStepIndex !== routeIndex}
            aria-labelledby={`workout-step-title-${routeIndex}`}
          >
            <h2
              className="workout-step-title workout-step-title-movement"
              id={`workout-step-title-${routeIndex}`}
              tabIndex={-1}
            >{movementLabel[exercise.movement]}</h2>
            {movementPurpose && <p className="workout-step-subtitle">{movementPurpose}</p>}
            <ExerciseCard
              key={index}
              movement={exercise.movement}
              targets={exercise.targets}
              rest={rest}
              assistance={setupMethod}
              assistanceSetup={setupAssistance}
              rowSetup={setupRow}
              highlightedDose
              beginnerRows={beginnerStarterActive && selectedStarter === "rows" && exercise.movement === "rows"}
              strictBeginnerSingles={progress.testedMax === 3 && exercise.movement === "strict"}
              onOpenGuide={onOpenGuide}
            />
            {beginnerStarterActive && alternateMovement && (
              <div className="beginner-movement-choice">
                <p>{selectedStarter === "negative" ? "No stable step or smooth descent? Try easy rows." : "Ready to try a supported descent?"} Choose before your first set. After starting, use Changed today to log swaps or Difficult if the work is too hard.</p>
                <button className="text-button" type="button" onClick={() => onChooseBeginner(alternateMovement, activeWorkout.id)}>
                  {alternateMovement === "rows" ? "Use easy rows" : "Use supported negatives"}
                </button>
              </div>
            )}
          </section>
        );
      })}

      <section className="workout-route-step" hidden={currentStepIndex !== routeSteps.length - 1} aria-labelledby={`workout-step-title-${routeSteps.length - 1}`}>
        <h2 className="workout-step-title" id={`workout-step-title-${routeSteps.length - 1}`} tabIndex={-1}>Check in</h2>
        <WorkoutCheckIn
          key={`${activeWorkout.id}:${activeWorkout.day}:${activeWorkout.testCycle}:${activeWorkout.wasLighterWeek}`}
          workout={activeWorkout}
          onCheckIn={(outcome) => onCheckIn(outcome, activeWorkout)}
          onStartChanged={() => setChangingSession(true)}
        />
      </section>

      <div className="workout-page-links">
        <button className="text-button" type="button" onClick={(event) => onOpenTips(event.currentTarget)}>Form and rest tips</button>
        {isMobileNavigation && currentStepIndex < lastStepIndex - 1 && (
          <button className="text-button workout-early-check-in-inline" type="button" onClick={() => openStep(lastStepIndex)}>Go to check-in</button>
        )}
      </div>
      <details className="schedule-details">
        <summary>Weekly schedule</summary>
        <p>{progress.testedMax <= 4
          ? "Start with one workout. Add a second nonconsecutive day when you feel recovered."
          : "Leave at least one nontraining day between strength workouts. Rest longer when you need it."}</p>
      </details>

      <div className="workout-footer" hidden={isMobileNavigation}>
        {renderStepActionButtons()}
        {currentStepIndex < lastStepIndex - 1 && (
          <button className="text-button workout-early-check-in" type="button" onClick={() => openStep(lastStepIndex)}>
            Go to check-in
          </button>
        )}
      </div>
    </div>
    {isMobileNavigation && mobileDockActionsTarget !== null && createPortal(renderStepActionButtons(), mobileDockActionsTarget)}
    </>
  );
}
