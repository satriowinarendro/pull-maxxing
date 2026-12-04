import type { Feedback, LoggedExerciseResult, Progress, TrainingDay, GuideMovement, Variation } from "../training/model";
import type { DisplayedWorkout } from "../training/progress";
import { currentPrescription } from "../training/progress";
import { isAlternatingPlan, isRetestDue } from "../training/model";
import { DAY_NAMES, FINAL_MILESTONE, formatTargets, milestoneText, restRange } from "../training/program";
import { assistanceLabel } from "../exerciseContent";
import { ExerciseCard } from "./ExerciseCard";
import { OfferCard } from "./OfferCard";
import { WorkoutCheckIn } from "./WorkoutCheckIn";
import { VariationPanel } from "./VariationPanel";
import { plateauOptionsAvailable } from "../training/variations";

const feedbackOptions: { value: Feedback; label: string }[] = [
  { value: "comfortable", label: "Comfortable" },
  { value: "about-right", label: "About right" },
  { value: "too-hard", label: "Too hard" },
];

interface WorkoutScreenProps {
  progress: Progress;
  now: number;
  onSwitchDay: (day: TrainingDay) => void;
  onFeedback: (feedback: Feedback, workoutId: string, day: TrainingDay, displayed: DisplayedWorkout, results?: LoggedExerciseResult[], difficultMovement?: import("../training/model").Movement) => void;
  onOpenWorkout: () => void;
  onOpenGuide: (movement: GuideMovement) => void;
  onOpenProgress: () => void;
  onAcceptOffer: (offerId: string, movement?: import("../training/model").Movement, setup?: string, choiceKind?: "sets" | "assistance", choiceId?: string) => void;
  onDeclineOffer: (offerId: string) => void;
  onDismissAssistance: () => void;
  onSetVariation: (variation: Variation | null) => void;
}

function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(timestamp);
}

function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(timestamp);
}

function ConfirmedWorkout({ progress }: { progress: Progress }) {
  const confirmation = progress.history.find((item) => item.kind === "workout" && item.id === progress.confirmedHistoryId);
  if (!confirmation || confirmation.kind !== "workout") return null;
  const label = confirmation.day === "solo" ? "Workout" : `Day ${confirmation.day}`;
  return (
    <section className="panel confirmation-card" aria-labelledby="confirmation-title">
      <p className="eyebrow">Workout saved</p>
      <h2 id="confirmation-title">{label} · {formatDate(confirmation.completedAt)}</h2>
      <p>Your check-in: <strong>{feedbackOptions.find((item) => item.value === confirmation.feedback)?.label}</strong></p>
      {confirmation.feedback === "too-hard" && (
        <p className="safety-cue">End a set when your range shortens or you need to kick. Stop if a movement causes pain.</p>
      )}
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
        >
          {DAY_NAMES[candidate]}
        </button>
      ))}
    </fieldset>
  );
}

export function WorkoutScreen({
  progress,
  now,
  onSwitchDay,
  onFeedback,
  onOpenWorkout,
  onOpenGuide,
  onOpenProgress,
  onAcceptOffer,
  onDeclineOffer,
  onDismissAssistance,
  onSetVariation,
}: WorkoutScreenProps) {
  const currentWorkout = currentPrescription(progress, now);
  const milestone = milestoneText(progress.testedMax);
  const alternating = isAlternatingPlan(progress);
  const activeWorkout = progress.activeWorkout;
  const activeLighterWeek = progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt;
  const due = isRetestDue(progress, now);
  const visibleOffers = progress.offers;
  const openWorkoutLabel = progress.activeDay === "solo" ? "Open workout" : `Open ${DAY_NAMES[progress.activeDay]} workout`;

  if (!currentWorkout || !activeWorkout) {
    const atCap = plateauOptionsAvailable(progress);
    return (
      <div className="screen-content">
        <section className="milestone-heading">
          <p className="eyebrow">Training</p>
          <h1>{milestone === null ? `${FINAL_MILESTONE}-rep milestone reached` : `Next milestone · ${milestone}`}</h1>
        </section>
        {alternating && <DaySwitcher day={progress.activeDay} onSwitchDay={onSwitchDay} />}
        <ConfirmedWorkout progress={progress} />
        {(due || atCap) && <section className="panel plateau-prompt" aria-labelledby="plateau-prompt-title">
          <p className="eyebrow">{due ? "Four-week check-in" : "Progression check-in"}</p>
          <h2 id="plateau-prompt-title">{due ? "A retest is ready" : "You reached a workout cap"}</h2>
          <p>{due ? "Record a fresh clean-rep max, preview how your workout would change, or repeat your current dose when you are ready." : "Repeat this workout, record a retest, or explore an optional training variation from today’s workout."}</p>
          <div className="button-row">
            <button className="button button-primary" type="button" onClick={onOpenProgress}>View retest and progress options</button>
            {atCap && <button className="button" type="button" onClick={onOpenWorkout}>Open workout and options</button>}
          </div>
        </section>}
        <section className="panel milestone-reached">
          <p className="eyebrow">Tested max</p>
          <h2>{progress.testedMax} clean {progress.testedMax === 1 ? "rep" : "reps"}</h2>
          {currentWorkout ? (
            <>
              <p>Your next workout is ready when you are.</p>
              <button className="button button-primary" type="button" onClick={onOpenWorkout}>{openWorkoutLabel}</button>
            </>
          ) : (
            <button className="button" type="button" onClick={onOpenProgress}>Open Progress</button>
          )}
        </section>
        {activeLighterWeek && <p className="status-note">Lighter week active until {formatDateTime(progress.lighterWeekEndsAt!)}. Your usual sets return then.</p>}
        {visibleOffers.map((offer) => <OfferCard key={offer.id} offer={offer} progress={progress} onAccept={onAcceptOffer} onDecline={onDeclineOffer} />)}
        {progress.testedMax === 1 && <aside className="optional-single-guidance">
          <p>After warming up, you may practice one strict pull-up while fresh. It is optional skill work, not a new max. Stop if the rep slows or loses range.</p>
          <button className="text-button" type="button" onClick={() => onOpenGuide("strict")}>View strict pull-up form</button>
        </aside>}
      </div>
    );
  }

  const activeVariation = !activeLighterWeek && progress.variation?.day === activeWorkout.day ? progress.variation : null;
  const shortSetTargets = currentWorkout.exercises.find((exercise) => exercise.movement === "strict")?.targets;
  const shortSetTotal = shortSetTargets?.reduce((sum, target) => sum + target, 0);
  const rest = activeVariation?.kind === "timed" ? { minimum: 1, maximum: 1 } : restRange(progress.testedMax, activeWorkout.day);

  return (
    <div className="screen-content training-screen">
      <header className="workout-intro">
        <div className="workout-intro-title">
          {activeWorkout.day !== "solo" && <p className="eyebrow">Today · {DAY_NAMES[activeWorkout.day]}</p>}
          <h1>Today’s workout</h1>
        </div>
        {alternating && <DaySwitcher day={activeWorkout.day} onSwitchDay={onSwitchDay} />}
      </header>

      <section className="milestone-strip">
        <div>
          <p className="eyebrow">{milestone ? "Next milestone" : "Milestone reached"}</p>
          <h2>{milestone ?? `${FINAL_MILESTONE} clean pull-ups`}</h2>
          {progress.testedMax >= 5 && progress.testedMax <= 9 && !activeLighterWeek && !activeVariation && shortSetTargets && shortSetTotal !== undefined && (
            <p className="planned-volume">Today · {formatTargets(shortSetTargets)} · {shortSetTotal} total reps</p>
          )}
        </div>
        <p className="tested-max-label">Tested max <strong>{progress.testedMax}</strong></p>
      </section>
      <p className="training-schedule">
        {progress.testedMax < 5
          ? "New to pulling? Start with one session this week. Add a second on a nonconsecutive day if you feel recovered."
          : "Aim for two nonconsecutive training days each week."}
        {alternating && (activeWorkout.day === "A"
          ? " Day A practices a longer set while you’re fresh."
          : " Day B builds volume with shorter sets. Keep them easy.")}
      </p>

      {due && (
        <aside className="retest-prompt">
          <span>Ready to retest? It has been four weeks since your last test.</span>
          <button className="text-button" type="button" onClick={onOpenProgress}>Open Progress</button>
        </aside>
      )}
      {activeLighterWeek && (
        <p className="status-note">Lighter week active until {formatDateTime(progress.lighterWeekEndsAt!)}. Your usual sets return then.</p>
      )}
      {progress.acceptedAssistance && (
        <aside className="status-card">
          <p className="eyebrow">Accepted assistance guidance</p>
          <p>
            Use {assistanceLabel(progress.acceptedAssistance.method).toLowerCase()} with a little {progress.acceptedAssistance.direction} help. Assisted work is now {progress.acceptedAssistance.targets.join(" / ")}.
      </p>
          <button className="text-button" type="button" onClick={onDismissAssistance}>Dismiss guidance</button>
        </aside>
      )}

      {progress.testedMax === 1 && <aside className="optional-single-guidance">
        <p>After warming up, you may practice one strict pull-up while fresh. It is optional skill work, not a new max. Stop if the rep slows or loses range.</p>
        <button className="text-button" type="button" onClick={() => onOpenGuide("strict")}>View strict pull-up form</button>
      </aside>}
      {progress.testedMax === 2 && <p className="optional-single-guidance">After warming up, you can try 1–2 optional strict singles before assisted work. Rest between singles and skip the second if the first feels hard.</p>}
      {progress.testedMax >= 3 && progress.testedMax <= 4 && <p className="optional-single-guidance">If your strict reps slow down or lose range, finish your work with assistance.</p>}
      <p className="warmup-reminder">Take a moment to warm up before your first set. It helps prepare your body for exercise and may reduce your risk of injury.</p>

      {progress.testedMax <= 4 && (
        <section className="panel technique-practice" aria-labelledby="technique-practice-title">
          <p className="eyebrow">Beginner skill work</p>
          <h2 id="technique-practice-title">Technique practice</h2>
          <div className="technique-practice-item">
            <h3>3 easy scapular pulls</h3>
            <p>With straight elbows, draw your shoulders gently away from your ears. Use foot support if you need it, then return smoothly.</p>
            <button className="text-button" type="button" onClick={() => onOpenGuide("scapular")}>View scapular pull-up form</button>
          </div>
          {progress.testedMax <= 2 && (activeLighterWeek ? (
            <div className="technique-practice-item">
              <h3>Negative practice during a lighter week</h3>
              <p>Practice the lowering on the first two prescribed assisted reps. Use enough assistance to stay in control.</p>
              <button className="text-button" type="button" onClick={() => onOpenGuide("assisted")}>View assisted pull-up form</button>
            </div>
          ) : (
            <div className="technique-practice-item">
              <h3>2 controlled negatives with foot support</h3>
              <p>Step onto a stable support to reach the top, then lower smoothly with enough help to stay in control.</p>
              <p className="muted">If the setup or lowering is hard to control, practice the lowering on your first two prescribed assisted reps instead.</p>
              <button className="text-button" type="button" onClick={() => onOpenGuide("negative")}>View negative pull-up form</button>
            </div>
          ))}
        </section>
      )}

      <div className="exercise-list">
        {currentWorkout.exercises.map((exercise, index) => (
          <ExerciseCard
            key={exercise.movement}
            movement={exercise.movement}
            targets={exercise.targets}
            rest={rest}
            assistance={progress.assistance}
            assistanceSetup={progress.assistanceSetups[progress.assistance]}
            rowSetup={progress.rowSetup}
            isFirst={index === 0}
            workoutKey={`${activeWorkout.id}-${activeWorkout.day}`}
            onOpenGuide={onOpenGuide}
            variation={activeVariation}
          />
        ))}
      </div>

      <ConfirmedWorkout progress={progress} />

      {visibleOffers.map((offer) => <OfferCard key={offer.id} offer={offer} progress={progress} onAccept={onAcceptOffer} onDecline={onDeclineOffer} />)}

      {progress.activeWorkout && <WorkoutCheckIn
        key={`${activeWorkout.id}:${activeWorkout.day}:${activeLighterWeek}:${JSON.stringify(activeVariation)}:${progress.assistance}:${progress.assistanceSetups[progress.assistance]}:${progress.rowSetup}:${JSON.stringify(currentWorkout)}`}
        progress={progress}
        workoutId={activeWorkout.id}
        day={activeWorkout.day}
        prescription={currentWorkout}
        variation={activeVariation}
        wasLighterWeek={activeLighterWeek}
        onFeedback={onFeedback}
        onOpenGuide={onOpenGuide}
      />}
      {!activeLighterWeek && <VariationPanel progress={progress} onSetVariation={onSetVariation} />}
      </div>
  );
}
