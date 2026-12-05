import { useEffect, useRef, useState } from "react";
import { assistanceLabel } from "../exerciseContent";
import type { AssistanceMethod, Progress, WorkoutEntry } from "../training/model";
import { retestContext, matchesRetestContext } from "../training/retests";
import type { ApplySetupChangeAction } from "../training/progress";
import { formatTargets } from "../training/program";

const methods: { id: AssistanceMethod; label: string }[] = [
  { id: "foot", label: "Stable foot support" },
  { id: "band", label: "Resistance band" },
  { id: "machine", label: "Assisted pull-up machine" },
];

interface ChangedSupportSetupScreenProps {
  entry: WorkoutEntry;
  progress: Progress;
  now: number;
  onBack: () => void;
  onApplied: () => void;
  onApply: (action: ApplySetupChangeAction) => Promise<boolean>;
}

export function ChangedSupportSetupScreen({ entry, progress, now, onBack, onApplied, onApply }: ChangedSupportSetupScreenProps) {
  const [baseline] = useState(() => ({
    expectedContext: retestContext(progress),
    assistance: progress.assistance,
    assistanceSetups: progress.assistanceSetups,
    rowSetup: progress.rowSetup,
  }));
  const available = entry.prescription.exercises.flatMap((exercise) =>
    exercise.movement === "assisted" || exercise.movement === "rows" ? [exercise.movement] : [],
  );
  const [movement, setMovement] = useState<"assisted" | "rows">(available.includes("assisted") ? "assisted" : "rows");
  const [method, setMethod] = useState<AssistanceMethod>(baseline.assistance);
  const [setup, setSetup] = useState(available.includes("assisted")
    ? baseline.assistanceSetups[baseline.assistance]
    : baseline.rowSetup);
  const [reviewing, setReviewing] = useState(false);
  const [previewedAt, setPreviewedAt] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => { headingRef.current?.focus(); }, [reviewing]);
  const sourceSetup = movement === "assisted" ? baseline.assistanceSetups[baseline.assistance] : baseline.rowSetup;
  const methodChanged = movement === "assisted" && method !== baseline.assistance;
  const setupChanged = setup.trim() !== (movement === "assisted" ? baseline.assistanceSetups[method] : baseline.rowSetup);
  const hasChange = methodChanged || setupChanged;
  const previewLighter = previewedAt !== null && progress.lighterWeekEndsAt !== null && previewedAt < progress.lighterWeekEndsAt;
  const lighterNow = progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt;
  const isCurrent = matchesRetestContext(progress, baseline.expectedContext)
    && progress.confirmedHistoryId === entry.id
    && (!reviewing || (previewedAt !== null && previewLighter === lighterNow));
  const currentLabel = movement === "assisted" ? `${assistanceLabel(baseline.assistance)} · ${sourceSetup}` : sourceSetup;
  const nextLabel = movement === "assisted" ? `${assistanceLabel(method)} · ${setup.trim()}` : setup.trim();
  const plan = entry.prescription.exercises.map((exercise) => `${exercise.movement === "assisted" ? "Assisted pull-ups" : exercise.movement === "rows" ? "Inverted rows" : "Strict pull-ups"} · ${formatTargets(exercise.targets)}`).join("; ");

  const pickMovement = (next: "assisted" | "rows") => {
    setMovement(next);
    setReviewing(false);
    setError(null);
    if (next === "assisted") {
      setMethod(baseline.assistance);
      setSetup(baseline.assistanceSetups[baseline.assistance]);
    } else {
      setSetup(baseline.rowSetup);
    }
  };

  const confirm = async () => {
    if (saving) return;
    if (!isCurrent) {
      setError("Progress changed after this preview. Return to the workout and review the setup again.");
      return;
    }
    if (!hasChange || !setup.trim() || setup.trim().length > 120) {
      setError("Enter a repeatable setup that differs from the current one.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (previewedAt === null) {
        setError("Review the setup change again before applying it.");
        return;
      }
      const common = {
        type: "APPLY_SETUP_CHANGE" as const,
        setup: setup.trim(),
        expectedContext: baseline.expectedContext,
        sourceEventId: entry.id,
        sourceDay: entry.day,
        previewedAt,
        now: Date.now(),
      };
      const saved = movement === "assisted"
        ? await onApply({ ...common, movement: "assisted", method })
        : await onApply({ ...common, movement: "rows" });
      if (!saved) setError("Progress changed after this preview. Return to the workout and review the setup again.");
      if (saved) onApplied();
      return saved;
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="screen-content changed-setup-screen">
      <button className="text-button help-back" type="button" disabled={saving} onClick={onBack}>← Back to saved workout</button>
      <header className="screen-heading">
        <p className="eyebrow">Optional setup change</p>
        <h1 ref={headingRef} tabIndex={-1}>{reviewing ? "Review this setup." : "Use a changed setup next time?"}</h1>
        <p>Only make this change if you want to use the same safe, repeatable setup for future work.</p>
      </header>
      {reviewing ? (
        <>
          <section className="panel setup-change-preview" aria-label="Setup change preview">
            <p><strong>Current setup:</strong> {currentLabel}</p>
            <p><strong>Next setup:</strong> {nextLabel}</p>
            <p><strong>Strength plan stays:</strong> {plan}</p>
            <p className="history-note">This changes the setup reference only. It does not add reps or change the plan.</p>
          </section>
          {!isCurrent && <p className="field-error" role="alert">Progress changed after this preview. Return to the workout and review the setup again.</p>}
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="button-row">
            <button className="button button-primary" type="button" disabled={saving || !isCurrent} onClick={() => void confirm()}>{saving ? "Saving…" : "Use this setup next time"}</button>
            <button className="button" type="button" disabled={saving} onClick={() => { setReviewing(false); setPreviewedAt(null); setError(null); }}>Edit setup</button>
          </div>
        </>
      ) : (
        <>
          {available.length > 1 && <fieldset className="setup-movement-picker">
            <legend>Which setup changed?</legend>
            {available.map((item) => <label key={item} className="setup-movement-choice">
              <input type="radio" name="setup-movement" checked={movement === item} onChange={() => pickMovement(item)} />
              <span>{item === "assisted" ? "Assisted pull-ups" : "Inverted rows"}</span>
            </label>)}
          </fieldset>}
          {movement === "assisted" && <label className="setup-field" htmlFor="changed-assistance-method">Assistance method
            <select id="changed-assistance-method" value={method} disabled={saving} onChange={(event) => {
              const next = event.currentTarget.value as AssistanceMethod;
              setMethod(next);
              setSetup(baseline.assistanceSetups[next]);
            }}>
              {methods.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
            </select>
          </label>}
          <label className="setup-field" htmlFor="changed-setup-reference">{movement === "assisted" ? "Repeatable support reference" : "Repeatable row setup reference"}
            <input id="changed-setup-reference" value={setup} maxLength={120} disabled={saving} onChange={(event) => setSetup(event.currentTarget.value)} />
          </label>
          <p className="history-note">Current {movement === "assisted" ? "support" : "row"} setup: {sourceSetup}</p>
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="button-row">
            <button className="button button-primary" type="button" disabled={saving || !hasChange || !setup.trim()} onClick={() => { setPreviewedAt(Date.now()); setReviewing(true); setError(null); }}>Review setup</button>
            <button className="button" type="button" disabled={saving} onClick={onBack}>Keep the saved plan</button>
          </div>
        </>
      )}
    </div>
  );
}
