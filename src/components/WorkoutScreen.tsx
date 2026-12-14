import { useEffect, useRef, useState, type Ref } from "react";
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
import { WorkoutRetestReminder, type RetestStartScreen } from "./WorkoutRetestReminder";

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
  onOpenRetest: (screen: RetestStartScreen, trigger: HTMLElement) => void;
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

function BeginnerStarterOffer({ onChoose, onKeep, headingRef }: {
  onChoose: (movement: BeginnerStarter, expectedWorkoutId: string | null) => void;
  onKeep: () => void;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <section className="panel beginner-starter-offer" aria-labelledby="beginner-starter-title">
      <p className="eyebrow">Updated beginner workout</p>
      <h2 id="beginner-starter-title" ref={headingRef} tabIndex={-1}>Choose your next main movement.</h2>
      <p>Your saved workout and check-ins stay as they are. Choose the movement you want to use for future beginner sessions.</p>
      <div className="beginner-starter-choices">
        <button className="button button-primary" type="button" onClick={() => onChoose("negative", null)}>Foot-supported negatives · 2 sets of 2</button>
        <button className="button" type="button" onClick={() => onChoose("rows", null)}>Easy rows · 2 sets of 4</button>
      </div>
      <button className="text-button beginner-starter-keep" type="button" onClick={onKeep}>Keep current plan</button>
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

function sameTargets(left: number[], right: number[]): boolean {
  return left.length === right.length && left.every((target, index) => target === right[index]);
}

function samePrescription(left: WorkoutEntry["prescription"], right: WorkoutEntry["prescription"]): boolean {
  return left.exercises.length === right.exercises.length && left.exercises.every((exercise, index) => {
    const other = right.exercises[index];
    return other?.movement === exercise.movement && sameTargets(exercise.targets, other.targets);
  });
}

function changedExerciseCopy(before: number[] | undefined, after: number[]): string {
  if (!before) return "Added to this workout.";
  if (after.length === before.length + 1 && before.every((target, index) => target === after[index])) return "One more set.";
  if (before.length === after.length + 1 && after.every((target, index) => target === before[index])) return "One fewer set.";
  if (before.length === after.length && after[0] === (before[0] ?? 0) + 1 && before.slice(1).every((target, index) => target === after[index + 1])) {
    return "One extra rep in the first set.";
  }
  if (before.length === after.length && after[0] === (before[0] ?? 0) - 1 && before.slice(1).every((target, index) => target === after[index + 1])) {
    return "One fewer rep in the first set.";
  }
  return `Updated targets: ${formatTargets(after)}.`;
}

function recordedSetup(entry: WorkoutEntry, movement: Movement): string | null {
  if (movement === "assisted" && entry.assistanceSetup) {
    if (!entry.assistanceMethod) return entry.assistanceSetup;
    const label = assistanceLabel(entry.assistanceMethod);
    const normalizedSetup = entry.assistanceSetup.replace(/^same\s+/i, "").trim().toLowerCase();
    return normalizedSetup === label.trim().toLowerCase() ? label : `${label} · ${entry.assistanceSetup}`;
  }
  if (movement === "rows" && entry.rowSetup) return entry.rowSetup;
  if (movement === "negative") return "Foot-supported";
  return null;
}

function CompletedWorkout({ entry, undoAvailable, onUndo }: {
  entry: WorkoutEntry;
  undoAvailable: boolean;
  onUndo: (eventId: string) => void;
}) {
  return (
    <section className="completed-workout" aria-labelledby="completed-workout-title">
      <div className="completed-workout-heading">
        <h2 id="completed-workout-title">Completed workout{entry.day === "solo" ? "" : ` · Day ${entry.day}`}</h2>
        <p className="completed-workout-caption">Planned sets</p>
      </div>
      <ul className="completed-workout-rows">
        {entry.prescription.exercises.map((exercise) => {
          const setup = recordedSetup(entry, exercise.movement);
          return (
            <li className="completed-workout-row" key={exercise.movement}>
              <div className="completed-exercise-name">
                <span>{movementLabel[exercise.movement]}</span>
                {setup && <span className="completed-exercise-setup">{setup}</span>}
              </div>
              <strong>{formatTargets(exercise.targets)}</strong>
            </li>
          );
        })}
      </ul>
      {undoAvailable && <button className="button button-undo" type="button" onClick={() => onUndo(entry.id)}>Undo check-in</button>}
    </section>
  );
}

function NextWorkout({ entry, progress, now, onOpenWorkout, headingRef }: {
  entry: WorkoutEntry;
  progress: Progress;
  now: number;
  onOpenWorkout: (day?: TrainingDay) => void;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const day = progress.activeDay;
  const alternating = isAlternatingPlan(progress);
  const prescription = currentPrescription(progress, now);
  const previous = day === entry.day
    ? entry.prescription
    : progress.lastComparableDoses[day]?.prescription ?? null;
  const sameAsPrevious = previous !== null && prescription !== null && samePrescription(previous, prescription);
  const isSoloRepeat = day === "solo" && entry.day === "solo" && sameAsPrevious;
  const changedByMovement = new Map(previous?.exercises.map((exercise) => [exercise.movement, exercise.targets]) ?? []);
  const changed = previous !== null && prescription !== null && !samePrescription(previous, prescription);
  const title = alternating ? `Next workout · ${DAY_NAMES[day]}` : "Next workout";
  const startLabel = alternating ? `Start ${DAY_NAMES[day]} workout` : "Start next workout";
  const nextDayA = entry.day === "A" && day === "B" && !entry.wasLighterWeek
    ? progress.prescriptions.A
    : null;
  const changedDayAExercises = nextDayA?.exercises.filter((exercise) => {
    const before = entry.prescription.exercises.find((candidate) => candidate.movement === exercise.movement);
    return !before || !sameTargets(before.targets, exercise.targets);
  }) ?? [];

  return (
    <section className="panel next-workout-panel" aria-labelledby="next-workout-title">
      <h2 id="next-workout-title" ref={headingRef} tabIndex={-1}>{title}</h2>
      {isSoloRepeat ? <p className="same-dose-note">Same sets and reps</p> : prescription ? (
        <ul className="next-workout-rows" aria-label="Next workout exercises">
          {prescription.exercises.map((exercise) => {
            const beforeTargets = changedByMovement.get(exercise.movement);
            const exerciseChanged = beforeTargets !== undefined && !sameTargets(beforeTargets, exercise.targets)
              || previous !== null && beforeTargets === undefined;
            return (
              <li className={`next-workout-row${exerciseChanged ? " is-changed" : ""}`} key={exercise.movement}>
                <div className="next-workout-exercise-name">
                  <span>{movementLabel[exercise.movement]}</span>
                  {exerciseChanged && <span className="next-workout-change-label">Changed</span>}
                </div>
                <strong>{formatTargets(exercise.targets)}{exercise.targets.length > 1 && new Set(exercise.targets).size > 1 ? " reps" : ""}</strong>
                {exerciseChanged && <p className="next-workout-change-copy">{changedExerciseCopy(beforeTargets, exercise.targets)}</p>}
              </li>
            );
          })}
          {previous?.exercises.filter((exercise) => !prescription.exercises.some((next) => next.movement === exercise.movement)).map((exercise) => (
            <li className="next-workout-row is-changed" key={`removed-${exercise.movement}`}>
              <div className="next-workout-exercise-name">
                <span>{movementLabel[exercise.movement]}</span>
                <span className="next-workout-change-label">Changed</span>
              </div>
              <strong>No longer in this workout</strong>
            </li>
          ))}
          {changed && entry.wasLighterWeek === false && progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt
            && <li className="next-workout-context">Lighter week sets.</li>}
        </ul>
      ) : <p className="next-action-copy">Your next workout is being prepared.</p>}
      {changedDayAExercises.length > 0 && <aside className="accepted-day-note" aria-label="Accepted Day A change">
        <p className="eyebrow">Next Day A</p>
        {changedDayAExercises.map((exercise) => <p className="accepted-day-row" key={exercise.movement}>
          <span>{movementLabel[exercise.movement]}</span><strong>{formatTargets(exercise.targets)}</strong>
        </p>)}
      </aside>}
      <button className="button button-primary next-workout-start" type="button" onClick={() => onOpenWorkout(day)}>{startLabel}</button>
    </section>
  );
}

function Confirmation({
  entry,
  progress,
  now,
  offer,
  beginnerStarterOffer,
  onUndo,
  onOpenWorkout,
  onOpenTips,
  onOpenRetest,
  onUseChangedSetup,
  onChooseBeginner,
  onKeepBeginnerPlan,
  onAcceptOffer,
  onDeclineOffer,
  headingRef,
  nextHeadingRef,
  offerHeadingRef,
  beginnerHeadingRef,
}: {
  entry: WorkoutEntry;
  progress: Progress;
  now: number;
  offer: Offer | null;
  beginnerStarterOffer: boolean;
  onUndo: (eventId: string) => void;
  onOpenWorkout: (day?: TrainingDay) => void;
  onOpenTips: (trigger: HTMLElement) => void;
  onOpenRetest: (screen: RetestStartScreen, trigger: HTMLElement) => void;
  onUseChangedSetup: () => void;
  onChooseBeginner: (movement: BeginnerStarter, expectedWorkoutId: string | null) => void;
  onKeepBeginnerPlan: () => void;
  onAcceptOffer: (offerId: string, movement?: Movement, setup?: string, choiceKind?: "sets" | "assistance", choiceId?: string) => void;
  onDeclineOffer: (offerId: string) => void;
  headingRef: Ref<HTMLHeadingElement>;
  nextHeadingRef: Ref<HTMLHeadingElement>;
  offerHeadingRef: Ref<HTMLHeadingElement>;
  beginnerHeadingRef: Ref<HTMLHeadingElement>;
}) {
  const undoAvailable = progress.undoReceipt?.eventId === entry.id;
  const cap = entry.capNotice === true;
  const hasOffer = offer !== null;
  const tipsEligible = entry.tipsEligible === true && entry.outcome.kind === "about-right";
  const changedSupportAvailable = entry.outcome.kind === "modified" && entry.outcome.category === "changed-support"
    && entry.prescription.exercises.some((exercise) => exercise.movement === "assisted" || exercise.movement === "rows");
  const changeCategory = entry.outcome.kind === "modified" ? entry.outcome.category : undefined;
  const changeLabels = { "did-less": "Did less", "changed-support": "Changed support", "swapped-movement": "Swapped a movement", "something-else": "Something else" };
  const strictCap = cap && entry.testedMax >= 3 && entry.testedMax <= 4;
  const alternating = isAlternatingPlan(progress);
  const capStartLabel = alternating ? `Start ${DAY_NAMES[progress.activeDay]} workout` : "Start next workout";

  return (
    <div className="saved-workout-recap">
      <section className="confirmation-card" aria-labelledby="confirmation-title">
        <h1 id="confirmation-title" ref={headingRef} className="saved-confirmation-title" tabIndex={-1}>
          <span className="confirmation-check" aria-hidden="true">✓</span> Workout saved
        </h1>
        <p className="saved-outcome">{feedbackLabel[entry.outcome.kind]}{entry.outcome.completion === "as-planned" ? " · as planned" : ""}</p>
        {cap && <p className="cap-guidance">{strictCap ? "Strict work stays at this dose. Assisted work can still progress." : "Keep this workout at its planned dose."}</p>}
        <CompletedWorkout entry={entry} undoAvailable={undoAvailable} onUndo={onUndo} />
        {entry.outcome.kind === "difficult" && <p className="safety-cue">Rest before the next workout. Stop if you feel pain or your form changes.</p>}
        {changeCategory && <p className="history-note saved-change-category">Changed: {changeLabels[changeCategory]}.</p>}
      </section>

      {beginnerStarterOffer && <BeginnerStarterOffer
        headingRef={beginnerHeadingRef}
        onChoose={onChooseBeginner}
        onKeep={onKeepBeginnerPlan}
      />}
      {offer && <OfferCard offer={offer} progress={progress} onAccept={onAcceptOffer} onDecline={onDeclineOffer} headingRef={offerHeadingRef} presentation="workout-recap" />}
      {cap && offer && <button className="button button-cap-start" type="button" onClick={() => onOpenWorkout(progress.activeDay)}>{capStartLabel}</button>}
      {!beginnerStarterOffer && !hasOffer && <NextWorkout entry={entry} progress={progress} now={now} onOpenWorkout={onOpenWorkout} headingRef={nextHeadingRef} />}

      <WorkoutRetestReminder testedAt={progress.testedAt} now={now} onOpenRetest={onOpenRetest} />
      {tipsEligible && !hasOffer && (
        <div className="saved-tips-invitation">
          <p>Want your next workout to feel smoother?</p>
          <button className="text-button" type="button" onClick={(event) => onOpenTips(event.currentTarget)}>Form and rest tips</button>
        </div>
      )}
      {changedSupportAvailable && <button className="text-button changed-setup-invitation" type="button" onClick={onUseChangedSetup}>Use this setup next time</button>}
      {cap && <button className="text-button saved-secondary-link" type="button" onClick={(event) => onOpenTips(event.currentTarget)}>Form and rest tips</button>}
    </div>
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
  onOpenRetest,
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
  const confirmationHeadingRef = useRef<HTMLHeadingElement>(null);
  const nextWorkoutHeadingRef = useRef<HTMLHeadingElement>(null);
  const offerHeadingRef = useRef<HTMLHeadingElement>(null);
  const beginnerHeadingRef = useRef<HTMLHeadingElement>(null);
  const confirmationId = confirmed?.id ?? null;
  const previousConfirmedId = useRef(confirmationId);
  const hasOffer = offer !== null;
  const decisionKey = offer || progress.beginnerStarterOffer
    ? `${offer?.id ?? ""}|${progress.beginnerStarterOffer ? "beginner" : ""}`
    : "none";
  const previousDecision = useRef({ key: decisionKey, confirmationId });

  useEffect(() => {
    if (confirmationId !== null && previousConfirmedId.current !== confirmationId) {
      window.requestAnimationFrame(() => confirmationHeadingRef.current?.focus());
    }
    previousConfirmedId.current = confirmationId;
  }, [confirmationId]);

  useEffect(() => {
    const previous = previousDecision.current;
    if (previous.key !== decisionKey && previous.key !== "none" && previous.confirmationId === confirmationId && confirmationId !== null) {
      window.requestAnimationFrame(() => {
        const target = progress.beginnerStarterOffer
          ? beginnerHeadingRef.current
          : hasOffer ? offerHeadingRef.current : nextWorkoutHeadingRef.current;
        target?.focus();
      });
    }
    previousDecision.current = { key: decisionKey, confirmationId };
  }, [decisionKey, confirmationId, progress.beginnerStarterOffer, hasOffer]);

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
          now={now}
          offer={offer}
          beginnerStarterOffer={progress.beginnerStarterOffer}
          onUndo={onUndo}
          onOpenWorkout={onOpenWorkout}
          onOpenTips={onOpenTips}
          onOpenRetest={onOpenRetest}
          onUseChangedSetup={() => setSetupEntry(confirmed)}
          onChooseBeginner={onChooseBeginner}
          onKeepBeginnerPlan={onKeepBeginnerPlan}
          onAcceptOffer={onAcceptOffer}
          onDeclineOffer={onDeclineOffer}
          headingRef={confirmationHeadingRef}
          nextHeadingRef={nextWorkoutHeadingRef}
          offerHeadingRef={offerHeadingRef}
          beginnerHeadingRef={beginnerHeadingRef}
        />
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
