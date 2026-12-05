import { useEffect, useRef, useState } from "react";
import type { ActiveWorkout, ModificationCategory, WorkoutOutcome } from "../training/model";
import { MODIFICATION_CATEGORIES } from "../training/model";

const categoryLabels: Record<ModificationCategory, string> = {
  "did-less": "Did less",
  "changed-support": "Changed support",
  "swapped-movement": "Swapped a movement",
  "something-else": "Something else",
};

interface ChangedWorkoutScreenProps {
  workout: ActiveWorkout;
  testedMax: number;
  onBack: () => void;
  onSave: (outcome: WorkoutOutcome) => Promise<boolean>;
}

export function ChangedWorkoutScreen({ workout, testedMax, onBack, onSave }: ChangedWorkoutScreenProps) {
  const [category, setCategory] = useState<ModificationCategory | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => { headingRef.current?.focus(); }, []);

  const save = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const saved = await onSave({ kind: "modified", completion: "unspecified", ...(category ? { category } : {}) });
      if (!saved) setError("This workout changed before it could be saved. Review the current workout and try again.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="screen-content changed-session-screen">
      <button className="text-button help-back" type="button" disabled={saving} onClick={onBack}>← Back to workout</button>
      <header className="screen-heading">
        <p className="eyebrow">Changed today</p>
        <h1 id="changed-session-title" ref={headingRef} tabIndex={-1}>A different kind of session.</h1>
        <p>That still counts as showing up. Your plan can stay the same.</p>
      </header>
      <fieldset className="change-category-list" disabled={saving} aria-describedby="changed-session-note">
        <legend>What changed? <span className="muted">Optional</span></legend>
        {MODIFICATION_CATEGORIES.map((option) => (
          <label className={category === option ? "change-category is-selected" : "change-category"} key={option}>
            <input type="radio" name="change-category" checked={category === option} onChange={() => setCategory(option)} />
            <span>{categoryLabels[option]}</span>
            {category === option && <span className="change-check" aria-hidden="true">✓</span>}
          </label>
        ))}
      </fieldset>
      <p id="changed-session-note" className="history-note">Save how the session went. No need to reconstruct every set.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="changed-session-actions">
        <button className="button button-primary" type="button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save changed session"}</button>
        <button className="text-button" type="button" disabled={saving} onClick={onBack}>Back to check-in</button>
      </div>
      <p className="changed-session-footer">Your tested max stays {testedMax}. This session won’t earn a harder workout.</p>
      {saving && <p className="sr-only" role="status">Saving changed session…</p>}
      <p className="sr-only">Workout day: {workout.day === "solo" ? "Solo" : `Day ${workout.day}`}.</p>
    </div>
  );
}
