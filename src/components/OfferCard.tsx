import { useState, type Ref } from "react";
import type { Movement, Offer, Progress, TrainingDay } from "../training/model";
import { formatTargets, DAY_NAMES, lighterPrescription } from "../training/program";
import { assistanceLabel } from "../exerciseContent";
import { movementLabel } from "../training/labels";

interface OfferCardProps {
  offer: Offer;
  progress: Progress;
  headingRef?: Ref<HTMLHeadingElement>;
  presentation?: "workout-recap";
  onAccept: (offerId: string, movement?: import("../training/model").Movement, setup?: string, choiceKind?: "sets" | "assistance", choiceId?: string) => void;
  onDecline: (offerId: string) => void;
}

function prescriptionLines(day: TrainingDay, offer: Extract<Offer, { kind: "sets" }>) {
  return offer.prescription.exercises.map((exercise) => {
    const name = movementLabel[exercise.movement];
    return <p key={`${day}-${exercise.movement}`}><strong>{name}:</strong> {formatTargets(exercise.targets)}</p>;
  });
}

export function OfferCard({ offer, progress, onAccept, onDecline, headingRef, presentation }: OfferCardProps) {
  const [setup, setSetup] = useState("");
  const declineLabel = presentation === "workout-recap" ? "Keep current plan" : "Repeat current workout";
  if (offer.kind === "movement-choice") {
    const nameFor = (movement: Movement) => movementLabel[movement];
    return (
      <section className="panel offer-card" aria-labelledby={`offer-${offer.id}`}>
        <p className="eyebrow">Suggestion · {offer.day === "solo" ? "Solo" : DAY_NAMES[offer.day]}</p>
        <h3 id={`offer-${offer.id}`} ref={headingRef} tabIndex={-1}>Choose a movement to progress</h3>
        {offer.choices.map((choice) => {
          const detail = choice.kind === "sets"
            ? formatTargets(choice.prescription.exercises.find((exercise) => exercise.movement === choice.movement)?.targets ?? [])
            : `${choice.direction === "less" ? "Use a little less help" : "Use a little more help"} · ${formatTargets(choice.targets)}`;
          const needsSetup = choice.kind === "assistance" && !choice.targetSetup;
          return (
            <div className={`movement-choice${choice.choiceId === offer.selectedChoiceId ? " suggested-choice" : ""}`} key={choice.choiceId}>
              {choice.choiceId === offer.selectedChoiceId && <p className="suggested-choice-label">Suggested starting choice</p>}
              <p><strong>{nameFor(choice.movement)}</strong>{detail ? ` · ${detail}` : ""}</p>
              {choice.kind === "assistance" && needsSetup && <label>Current setup: {choice.sourceSetup}. Next safe setup
                <input value={setup} maxLength={120} onChange={(event) => setSetup(event.currentTarget.value)} placeholder="Describe the repeatable change" />
              </label>}
              {choice.kind === "assistance" && <p>Adjust {assistanceLabel(choice.method).toLowerCase()} one repeatable step. You can decline if you do not have a safe next setup.</p>}
              <button className="button button-primary" type="button" disabled={needsSetup && !setup.trim()} onClick={() => onAccept(offer.id, choice.movement, needsSetup ? setup : choice.kind === "assistance" ? choice.targetSetup : choice.targetRowSetup, choice.kind, choice.choiceId)}>Try {nameFor(choice.movement)} · {detail}</button>
            </div>
          );
        })}
        <button className="button" type="button" onClick={() => onDecline(offer.id)}>{declineLabel}</button>
      </section>
    );
  }
  if (offer.kind === "lighter-week") {
    const dayOrder: TrainingDay[] = ["solo", "A", "B"];
    const previews = dayOrder.flatMap((day) => {
      const prescription = progress.prescriptions[day];
      if (!prescription) return [];
      const lighter = lighterPrescription(prescription);
      return prescription.exercises.flatMap((exercise, index) => {
        const nextExercise = lighter.exercises[index];
        if (!nextExercise || exercise.targets.join(",") === nextExercise.targets.join(",")) return [];
        return [`${day === "solo" ? "" : `${DAY_NAMES[day]} · `}${movementLabel[exercise.movement]}: ${formatTargets(exercise.targets)} → ${formatTargets(nextExercise.targets)}`];
      });
    });
    return (
      <section className="panel offer-card" aria-labelledby={`offer-${offer.id}`}>
        <p className="eyebrow">After two difficult sessions</p>
        <h3 id={`offer-${offer.id}`} ref={headingRef} tabIndex={-1}>Try a lighter week?</h3>
        <p>For seven days, remove the last set from each exercise that has more than one. Keep at least one set, then return to your usual work.</p>
        {previews.length > 0 && <div className="lighter-preview" aria-label="Lighter week set changes">{previews.map((preview) => <p key={preview}>{preview}</p>)}</div>}
        <div className="button-row">
          <button className="button button-primary" type="button" onClick={() => onAccept(offer.id)}>Start lighter week</button>
          <button className="button" type="button" onClick={() => onDecline(offer.id)}>{declineLabel}</button>
        </div>
      </section>
    );
  }

  const dayLabel = offer.day === "solo" ? null : DAY_NAMES[offer.day];
  const addsSet = offer.kind === "sets" && offer.prescription.exercises.some((exercise) => {
    const current = progress.prescriptions[offer.day]?.exercises.find((item) => item.movement === exercise.movement);
    return current !== undefined && exercise.targets.length > current.targets.length;
  });
  const title = offer.reason === "restoration" ? "Restore one step?"
    : offer.kind === "assistance" ? "Adjust your assistance?"
    : offer.reason === "difficult" ? "Make this session easier?"
    : addsSet ? "Try one more set?" : "Try one more rep?";
  const recapSetChanges = presentation === "workout-recap" && offer.kind === "sets"
    ? offer.prescription.exercises.filter((exercise) => {
        const previous = offer.source.exercises.find((candidate) => candidate.movement === exercise.movement);
        return !previous || previous.targets.length !== exercise.targets.length
          || previous.targets.some((target, index) => target !== exercise.targets[index]);
      })
    : null;
  return (
    <section className="panel offer-card" aria-labelledby={`offer-${offer.id}`}>
      <p className="eyebrow">{dayLabel ? `Suggestion · ${dayLabel}` : "Suggestion"}</p>
      <h3 id={`offer-${offer.id}`} ref={headingRef} tabIndex={-1}>{title}</h3>
      {offer.kind === "sets" ? (
        <div className="offer-targets">{recapSetChanges ? recapSetChanges.map((exercise) => (
          <p key={`${offer.day}-${exercise.movement}`}><strong>{movementLabel[exercise.movement]}:</strong> {formatTargets(exercise.targets)}{exercise.targets.length > 1 && new Set(exercise.targets).size > 1 ? " reps" : ""}</p>
        )) : prescriptionLines(offer.day, offer)}</div>
      ) : (
        <div className="offer-targets">
          <p>{offer.direction === "less" ? "Use a little less help" : "Use a little more help"} with {assistanceLabel(offer.method).toLowerCase()}.</p>
          <p>Return assisted work to {offer.targets.join(" / ")}.</p>
          {!offer.targetSetup && <label>Current setup: {offer.sourceSetup}. Next safe setup
            <input value={setup} maxLength={120} onChange={(event) => setSetup(event.currentTarget.value)} placeholder="Describe the repeatable change" />
          </label>}
        </div>
      )}
      {!recapSetChanges && <p className="offer-max">Your tested max stays at {progress.testedMax}.</p>}
      <div className="button-row">
        <button className="button button-primary" type="button" disabled={offer.kind === "assistance" && !offer.targetSetup && !setup.trim()} onClick={() => onAccept(offer.id, undefined, setup || (offer.kind === "assistance" ? offer.targetSetup : offer.kind === "sets" ? offer.targetRowSetup : undefined))}>Try it</button>
        <button className="button" type="button" onClick={() => onDecline(offer.id)}>{declineLabel}</button>
      </div>
    </section>
  );
}
