import { useState } from "react";
import type { Progress, TrainingDay, Variation } from "../training/model";
import { formatTargets } from "../training/program";
import { plateauOptionsAvailable, variationAvailability } from "../training/variations";

interface VariationPanelProps {
  progress: Progress;
  onSetVariation: (variation: Variation | null) => void;
}

function planText(progress: Progress, day: TrainingDay): string {
  const prescription = progress.prescriptions[day];
  if (!prescription) return "No bodyweight workout on this day";
  return prescription.exercises.map((exercise) => `${exercise.movement}: ${formatTargets(exercise.targets)}`).join(" · ");
}

export function VariationPanel({ progress, onSetVariation }: VariationPanelProps) {
  const [load, setLoad] = useState("");
  const [unit, setUnit] = useState<"kg" | "lb">("kg");
  const [practiced, setPracticed] = useState(false);
  const [equipment, setEquipment] = useState(false);
  const [coach, setCoach] = useState(false);
  const assistedDay: TrainingDay = progress.testedMax < 10 ? "solo" : "A";
  const timedDay: TrainingDay = "B";
  const current = progress.variation;
  const suggested = plateauOptionsAvailable(progress);

  const offer = (variation: Variation) => variationAvailability(progress, variation) === null;
  const assisted: Variation = { kind: "assisted-finish", day: assistedDay };
  const timed: Variation = { kind: "timed", day: timedDay };
  const weightedEligible: Variation = {
    kind: "weighted", day: assistedDay, load: 1, unit,
    previouslyPracticed: true, equipmentReady: true, coachSupervised: true,
  };
  const familiarLoad = Number(load);
  const validLoad = Number.isFinite(familiarLoad) && familiarLoad > 0;

  return (
    <details className="panel variation-panel">
      <summary>Optional ways to train at a plateau</summary>
      {suggested && <p className="status-note">Your recent training reached a plateau prompt. These choices are optional; your bodyweight plan stays available.</p>}
      <p><strong>Bodyweight plan:</strong> {progress.activeDay === "solo" ? "Solo" : `Day ${progress.activeDay}`} · {planText(progress, progress.activeDay)}</p>
      {current ? (
        <section className="active-variation">
          <p><strong>Current option:</strong> {current.kind === "assisted-finish" ? "Assisted finish" : current.kind === "weighted" ? `Light weighted practice · ${current.load} ${current.unit}` : "Timed short sets"} · {current.day === "solo" ? "Solo" : `Day ${current.day}`}</p>
          <p>The saved bodyweight prescription remains available when you return.</p>
          <button className="button" type="button" onClick={() => onSetVariation(null)}>
            {current.kind === "timed" ? "Return to ordinary Day B with rest timer" : "Return to bodyweight plan"}
          </button>
        </section>
      ) : (
        <div className="variation-options">
          {offer(assisted) && (
            <div className="variation-option">
              <h3>Assisted finish · {assistedDay === "solo" ? "Solo" : "Day A"}</h3>
              <p>If the next strict rep would lose form, finish the last set’s remaining reps with familiar assistance. Keep the same total target.</p>
              <button className="button" type="button" onClick={() => onSetVariation(assisted)}>Use assisted finish</button>
            </div>
          )}
          {offer(weightedEligible) && (
            <div className="variation-option">
              <h3>Light weighted practice · {assistedDay === "solo" ? "Solo" : "Day A"}</h3>
              <p>Only choose this if you have already practiced loaded pull-ups, have suitable equipment, and a coach is supervising. If you are new to loaded pulling or unsure, keep bodyweight work.</p>
              <label>Choose a familiar light load<input type="number" min="0.1" step="any" value={load} onChange={(event) => setLoad(event.currentTarget.value)} /></label>
              <label>Load unit<select value={unit} onChange={(event) => setUnit(event.currentTarget.value as "kg" | "lb")}><option value="kg">kg</option><option value="lb">lb</option></select></label>
              <label><input type="checkbox" checked={practiced} onChange={(event) => setPracticed(event.currentTarget.checked)} /> I have practiced loaded pull-ups before</label>
              <label><input type="checkbox" checked={equipment} onChange={(event) => setEquipment(event.currentTarget.checked)} /> I have suitable, stable equipment</label>
              <label><input type="checkbox" checked={coach} onChange={(event) => setCoach(event.currentTarget.checked)} /> A coach will supervise this practice</label>
              <button className="button" type="button" disabled={!validLoad || !practiced || !equipment || !coach} onClick={() => onSetVariation({ ...weightedEligible, load: familiarLoad })}>Use this light load</button>
            </div>
          )}
          {offer(timed) && (
            <div className="variation-option">
              <h3>Timed short sets · Day B</h3>
              <p>Spread the existing Day B total across sets starting on the minute. Stop at the planned total or ten minutes; missed reps do not carry over.</p>
              <button className="button" type="button" onClick={() => onSetVariation(timed)}>Use timed short sets</button>
            </div>
          )}
          {!offer(assisted) && !offer(weightedEligible) && !offer(timed) && <p>No optional variation is available for this max. Continue the bodyweight plan and use the retest reminder when ready.</p>}
        </div>
      )}
    </details>
  );
}
