import type { Offer, Progress, TrainingDay } from "../training/model";
import { formatTargets, DAY_NAMES, lighterPrescription } from "../training/program";
import { assistanceLabel } from "../exerciseContent";

interface OfferCardProps {
  offer: Offer;
  progress: Progress;
  onAccept: (offerId: string) => void;
  onDecline: (offerId: string) => void;
}

function prescriptionLines(day: TrainingDay, offer: Extract<Offer, { kind: "sets" }>) {
  return offer.prescription.exercises.map((exercise) => {
    const name = exercise.movement === "strict" ? "Strict pull-ups" : exercise.movement === "assisted" ? "Assisted pull-ups" : "Inverted rows";
    return <p key={`${day}-${exercise.movement}`}><strong>{name}:</strong> {formatTargets(exercise.targets)}</p>;
  });
}

export function OfferCard({ offer, progress, onAccept, onDecline }: OfferCardProps) {
  if (offer.kind === "lighter-week") {
    const dayOrder: TrainingDay[] = ["solo", "A", "B"];
    const previews = dayOrder.flatMap((day) => {
      const prescription = progress.prescriptions[day];
      if (!prescription) return [];
      const lighter = lighterPrescription(prescription);
      return prescription.exercises.flatMap((exercise, index) => {
        const nextExercise = lighter.exercises[index];
        if (!nextExercise || exercise.targets.join(",") === nextExercise.targets.join(",")) return [];
        const movement = exercise.movement === "strict" ? "Strict pull-ups" : exercise.movement === "assisted" ? "Assisted pull-ups" : "Inverted rows";
        return [`${day === "solo" ? "" : `${DAY_NAMES[day]} · `}${movement}: ${formatTargets(exercise.targets)} → ${formatTargets(nextExercise.targets)}`];
      });
    });
    return (
      <section className="panel offer-card" aria-labelledby={`offer-${offer.id}`}>
        <p className="eyebrow">After two difficult sessions</p>
        <h3 id={`offer-${offer.id}`}>Try a lighter week?</h3>
        <p>For seven days, remove the last set from each exercise that has more than one. Keep at least one set, then return to your usual work.</p>
        {previews.length > 0 && <div className="lighter-preview" aria-label="Lighter week set changes">{previews.map((preview) => <p key={preview}>{preview}</p>)}</div>}
        <div className="button-row">
          <button className="button button-primary" type="button" onClick={() => onAccept(offer.id)}>Start lighter week</button>
          <button className="button" type="button" onClick={() => onDecline(offer.id)}>Repeat current workout</button>
        </div>
      </section>
    );
  }

  const dayLabel = offer.day === "solo" ? null : DAY_NAMES[offer.day];
  const addsSet = offer.kind === "sets" && offer.prescription.exercises.some((exercise) => {
    const current = progress.prescriptions[offer.day]?.exercises.find((item) => item.movement === exercise.movement);
    return current !== undefined && exercise.targets.length > current.targets.length;
  });
  const title = offer.kind === "assistance" ? "Adjust your assistance?"
    : offer.reason === "difficult" ? "Make this session easier?"
    : addsSet ? "Try one more set?" : "Try one more rep?";
  return (
    <section className="panel offer-card" aria-labelledby={`offer-${offer.id}`}>
      <p className="eyebrow">{dayLabel ? `Suggestion · ${dayLabel}` : "Suggestion"}</p>
      <h3 id={`offer-${offer.id}`}>{title}</h3>
      {offer.kind === "sets" ? (
        <div className="offer-targets">{prescriptionLines(offer.day, offer)}</div>
      ) : (
        <div className="offer-targets">
          <p>{offer.direction === "less" ? "Use a little less help" : "Use a little more help"} with {assistanceLabel(offer.method).toLowerCase()}.</p>
          <p>Return assisted work to {offer.targets.join(" / ")}.</p>
        </div>
      )}
      <p className="offer-max">Your tested max stays at {progress.testedMax}.</p>
      <div className="button-row">
        <button className="button button-primary" type="button" onClick={() => onAccept(offer.id)}>Try it</button>
        <button className="button" type="button" onClick={() => onDecline(offer.id)}>Repeat current workout</button>
      </div>
    </section>
  );
}
