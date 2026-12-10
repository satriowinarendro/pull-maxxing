import { useRef, useState } from "react";
import type { ActiveWorkout, Feedback, WorkoutOutcome } from "../training/model";
import { formatTargets } from "../training/program";
import { movementLabel } from "../training/labels";

const choices: { kind: Feedback; detail: string }[] = [
  { kind: "comfortable", detail: "As planned · room for about 2 more." },
  { kind: "about-right", detail: "As planned · clean, with less room left." },
  { kind: "difficult", detail: "Too hard, or form made me stop." },
  { kind: "modified", detail: "Changed for time, setup or another reason." },
];

function outcomeFor(kind: Feedback): WorkoutOutcome {
  switch (kind) {
    case "comfortable": return { kind, completion: "as-planned" };
    case "about-right": return { kind, completion: "as-planned" };
    case "difficult": return { kind, completion: "unspecified" };
    case "modified": return { kind, completion: "unspecified" };
  }
}

interface WorkoutCheckInProps {
  workout: ActiveWorkout;
  onCheckIn: (outcome: WorkoutOutcome) => void | Promise<boolean>;
  onStartChanged: () => void;
}

export function WorkoutCheckIn({ workout, onCheckIn, onStartChanged }: WorkoutCheckInProps) {
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const save = async (outcome: WorkoutOutcome) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await onCheckIn(outcome);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <section className="check-in" aria-label="Workout check-in">
      <h2 id="check-in-title">How did your working sets feel?</h2>
      <p className="check-in-dose">{workout.displayedPrescription.exercises.map((exercise) => `${movementLabel[exercise.movement]} · ${formatTargets(exercise.targets)}`).join("; ")}</p>
      <div className="feedback-grid">
        {choices.map(({ kind, detail }) => (
          <button
            className="feedback-choice"
            type="button"
            key={kind}
            disabled={saving}
            onClick={() => kind === "modified" ? onStartChanged() : void save(outcomeFor(kind))}
          >
            <strong>{kind === "about-right" ? "About right" : kind === "modified" ? "Changed today" : kind[0]!.toUpperCase() + kind.slice(1)}</strong>
            <span>{detail}</span>
          </button>
        ))}
      </div>
      {saving && <p className="sr-only" role="status">Saving check-in…</p>}
      <p className="safety-cue">Stop if you feel pain or your form changes. It is okay to rest or change the plan.</p>
      <p className="sr-only" aria-live="polite">Workout {workout.day === "solo" ? "practice" : `Day ${workout.day}`} ready to check in.</p>
    </section>
  );
}
