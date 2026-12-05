import { useState } from "react";
import type { ActiveWorkout, GuideMovement, Movement, Offer, Progress, TrainingDay, WorkoutEntry, WorkoutOutcome } from "../training/model";
import type { ApplySetupChangeAction } from "../training/progress";
import { currentPrescription } from "../training/progress";
import { isAlternatingPlan, isRetestDue } from "../training/model";
import { DAY_NAMES, FINAL_MILESTONE, formatTargets, milestoneText, restRange } from "../training/program";
import { feedbackLabel, movementLabel } from "../training/labels";
import { assistanceLabel } from "../exerciseContent";
import { ExerciseCard } from "./ExerciseCard";
import { OfferCard } from "./OfferCard";
import { WorkoutCheckIn } from "./WorkoutCheckIn";
import { ChangedWorkoutScreen } from "./ChangedWorkoutScreen";
import { ChangedSupportSetupScreen } from "./ChangedSupportSetupScreen";

interface WorkoutScreenProps {
  progress: Progress;
  now: number;
  onSwitchDay: (day: TrainingDay) => void;
  onCheckIn: (outcome: WorkoutOutcome, expected: ActiveWorkout) => void | Promise<boolean>;
  onUndo: (eventId: string) => void;
  onOpenWorkout: (day?: TrainingDay) => void;
  onOpenGuide: (movement: GuideMovement) => void;
  onWarmup: () => void;
  onOpenTips: () => void;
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
        >{DAY_NAMES[candidate]}</button>
      ))}
    </fieldset>
  );
}

function Confirmation({
  entry,
  progress,
  hasOffer,
  onUndo,
  onOpenWorkout,
  onOpenTips,
  onPlanRetest,
  onUseChangedSetup,
}: {
  entry: WorkoutEntry;
  progress: Progress;
  hasOffer: boolean;
  onUndo: (eventId: string) => void;
  onOpenWorkout: (day?: TrainingDay) => void;
  onOpenTips: () => void;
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
    : " · bodyweight";
  const primaryDay = progress.activeDay;
  const primaryLabel = entry.day === "solo" ? "Repeat workout" : nextWorkoutLabel(progress.activeDay);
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
          : alternatingDay ? `Day ${entry.day} · saved prescription` : "Repeat the same workout"}</p>
        <p className="saved-dose">{plannedDose}</p>
        <p className="saved-dose-detail">{total} planned {total === 1 ? "rep" : "reps"}{support}</p>
        {entry.outcome.completion === "as-planned" && !cap && <p className="saved-message">{alternatingDay
          ? `You completed Day ${entry.day} clean and as planned. Repeat this dose when that day comes around again.`
          : "You completed the plan clean and as planned. Keep this dose for next time."}</p>}
        {cap && <p className="saved-message">{strictCap
          ? "Assisted pull-ups can still progress. A fresh retest is optional."
          : alternatingDay ? "This day stays at its planned dose. Your other workout can still progress."
            : "Keep this workout at its planned dose. A fresh retest is optional."}</p>}
      </div>
      {entry.outcome.kind === "difficult" && <p className="safety-cue">Rest before the next workout. Stop if you feel pain or your form changes.</p>}
      {entry.outcome.kind === "modified" && entry.outcome.category && <p className="history-note">Changed: {entry.outcome.category === "did-less" ? "Did less" : entry.outcome.category === "changed-support" ? "Changed support" : entry.outcome.category === "swapped-movement" ? "Swapped a movement" : "Something else"}.</p>}
      {(!hasOffer || cap) && (
        <div className="button-row saved-primary-row">
          <button className="button button-primary" type="button" onClick={() => onOpenWorkout(primaryDay)}>{primaryLabel}</button>
          {cap && <button className="button" type="button" onClick={onPlanRetest}>Plan a retest</button>}
        </div>
      )}
      {!cap && alternatingDay && <p className="next-action-copy">Open {DAY_NAMES[progress.activeDay]} when you’re ready.</p>}
      {tipsEligible && !hasOffer && (
        <div className="saved-tips-invitation">
          <p>Want your next workout to feel smoother?</p>
          <button className="text-button" type="button" onClick={onOpenTips}>Form and rest tips</button>
        </div>
      )}
      {changedSupportAvailable && <button className="text-button changed-setup-invitation" type="button" onClick={onUseChangedSetup}>Use this setup next time</button>}
      {cap && <button className="text-button saved-secondary-link" type="button" onClick={onOpenTips}>Form and rest tips</button>}
      {hasOffer && <p className="next-action-copy">Review the next-step choice below. You can accept it or repeat your current plan.</p>}
      {undoAvailable && <button className="text-button undo-link" type="button" onClick={() => onUndo(entry.id)}>Undo check-in</button>}
      <p className="saved-max-note">Your tested max stays {entry.testedMax}.</p>
    </section>
  );
}

function EmptyWorkout({ progress, now, onOpenWorkout, onOpenProgress }: {
  progress: Progress;
  now: number;
  onOpenWorkout: () => void;
  onOpenProgress: () => void;
}) {
  const due = isRetestDue(progress, now);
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
  onSwitchDay,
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
      ? `${prescription.exercises[0]?.movement === "strict" ? "Strict pull-ups" : prescription.exercises[0]?.movement === "assisted" ? "Assisted pull-ups" : "Inverted rows"}.`
      : "Today’s workout.";
  const goal = milestone ? `Goal: ${milestone} in a row` : `Goal: maintain ${FINAL_MILESTONE}+`;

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
          onUndo={onUndo}
          onOpenWorkout={onOpenWorkout}
          onOpenTips={onOpenTips}
          onPlanRetest={onPlanRetest}
          onUseChangedSetup={() => setSetupEntry(confirmed)}
        />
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

  if (!prescription || !activeWorkout) return <EmptyWorkout progress={progress} now={now} onOpenWorkout={() => onOpenWorkout()} onOpenProgress={onOpenProgress} />;

  return (
    <div className="screen-content training-screen">
      <header className="workout-intro">
        <div className="workout-intro-title">
          <div className="workout-title-row">
            <p className="eyebrow">Today’s workout{alternating ? ` · ${DAY_NAMES[day]}` : ""}</p>
            <button className="text-button warmup-link" type="button" onClick={onWarmup}>Warm up</button>
          </div>
          <h1>{title}</h1>
          <p className="workout-goal-line">{goal} · Tested max: {progress.testedMax}</p>
        </div>
        {alternating && <DaySwitcher day={day} onSwitchDay={onSwitchDay} />}
      </header>

      {lighter && progress.lighterWeekEndsAt !== null && <p className="status-note">Lighter week ends {formatDate(progress.lighterWeekEndsAt)}. Your usual plan returns then.</p>}

      {progress.testedMax <= 4 && <section className="technique-practice" aria-labelledby="technique-practice-title">
        <h2 id="technique-practice-title">Practice</h2>
        <div className="technique-practice-item">
          <h3><button className="practice-guide-button" type="button" aria-label="Scapular pull-up form guide" onClick={() => onOpenGuide("scapular")}>Scapular pull-ups</button></h3>
          <p className="practice-dose">3 easy reps; gently draw your shoulders down with straight arms.</p>
        </div>
        {progress.testedMax <= 2 && <div className="technique-practice-item">
          <h3><button className="practice-guide-button" type="button" aria-label="Foot-supported negative form guide" onClick={() => onOpenGuide("negative")}>Foot-supported negatives</button></h3>
          <p className="practice-dose">2 easy reps; use a stable step checked by a coach or trusted adult.</p>
        </div>}
      </section>}

      {progress.testedMax === 1 && <p className="optional-single-note">One fresh strict rep is optional. Stop if it feels slow.</p>}
      {progress.testedMax === 2 && <p className="optional-single-note">One or two separated strict singles are optional. Stop if the first feels slow.</p>}

      <section className="exercise-list" aria-label="Strength plan">
        {progress.testedMax <= 4 && <h2 className="strength-heading">Strength</h2>}
        {prescription.exercises.map((exercise, index) => (
          <ExerciseCard
            key={exercise.movement}
            movement={exercise.movement}
            targets={exercise.targets}
            rest={rest}
            assistance={setupMethod}
            assistanceSetup={setupAssistance}
            rowSetup={setupRow}
            isFirst={index === 0}
            highlightedDose={index === 0}
            showMovementHeading={prescription.exercises.length > 1 && progress.testedMax > 0}
            showMovementGuideLink={progress.testedMax === 0}
            workoutKey={`${activeWorkout.id}-${day}`}
            onOpenGuide={onOpenGuide}
          />
        ))}
      </section>

      <div className="workout-help-link"><button className="text-button" type="button" onClick={onOpenTips}>Form and rest tips</button></div>
      <WorkoutCheckIn key={`${activeWorkout.id}:${activeWorkout.day}:${activeWorkout.testCycle}:${activeWorkout.wasLighterWeek}`} workout={activeWorkout} onCheckIn={(outcome) => onCheckIn(outcome, activeWorkout)} onStartChanged={() => setChangingSession(true)} />
      <details className="schedule-details">
        <summary>Weekly schedule</summary>
        <p>{progress.testedMax <= 4
          ? "Start with one workout. Add a second nonconsecutive day when you feel recovered."
          : "Leave at least one nontraining day between strength workouts. Rest longer when you need it."}</p>
      </details>
    </div>
  );
}
