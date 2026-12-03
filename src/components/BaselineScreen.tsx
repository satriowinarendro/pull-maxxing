import { useState, type FormEvent } from "react";
import heroUrl from "../assets/varsity/first-visit.webp?no-inline";
import { FINAL_MILESTONE, milestoneText, nextMilestone, parseMaxInput } from "../training/program";

interface BaselineScreenProps {
  onSubmit: (max: number) => void;
}

export function BaselineScreen({ onSubmit }: BaselineScreenProps) {
  const [raw, setRaw] = useState("");
  const [error, setError] = useState<string | null>(null);
  const preview = parseMaxInput(raw);

  const submit = (event?: FormEvent<HTMLFormElement>, value?: number) => {
    event?.preventDefault();
    const max = value ?? parseMaxInput(raw);
    if (max === null) {
      setError("Enter a whole number from 0 and up.");
      return;
    }
    setError(null);
    onSubmit(max);
  };

  const step = (amount: number) => {
    const current = parseMaxInput(raw) ?? 0;
    setRaw(String(Math.max(0, current + amount)));
    setError(null);
  };

  return (
    <div className="baseline-layout">
      <div className="hero-wrap">
        <section className="hero-panel" aria-label="Pull-up training">
          <img src={heroUrl} alt="" width="768" height="512" />
          <div className="hero-copy">
            <p className="eyebrow">Pull-up training</p>
            <h1>Train for<br />your next rep.</h1>
          </div>
        </section>
      </div>

      <div className="baseline-column">
        <section className="panel baseline-card" aria-labelledby="baseline-title">
          <p className="eyebrow">Workout setup</p>
          <h2 id="baseline-title">Set your baseline</h2>
          <form onSubmit={(event) => submit(event)} noValidate>
            <label htmlFor="max-input">How many clean pull-ups can you do in one set?</label>
            <div className="max-entry-row">
              <div className="stepper" aria-label="Adjust pull-up max">
                <button type="button" className="step-button" aria-label="Decrease max" onClick={() => step(-1)}>−</button>
                <input
                  id="max-input"
                  name="max"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  value={raw}
                  onChange={(event) => { setRaw(event.currentTarget.value); setError(null); }}
                  aria-invalid={error ? "true" : undefined}
                  aria-describedby={error ? "max-error" : undefined}
                />
                <button type="button" className="step-button" aria-label="Increase max" onClick={() => step(1)}>+</button>
              </div>
              <button className="button button-primary baseline-submit" type="submit">Build my workout</button>
            </div>
            {error && <p id="max-error" className="field-error" role="alert">{error}</p>}
          </form>

          <div className="help-links">
            <details>
              <summary>What counts?</summary>
              <p>Count a clean rep when you start with straight arms, bring your chin above the bar without kicking, and lower under control.</p>
            </details>
            <details>
              <summary>I haven’t tested</summary>
              <p>Choose 0 and start with supported pull-ups. You can record a test result later.</p>
              <button className="text-button" type="button" onClick={() => submit(undefined, 0)}>Start with 0</button>
            </details>
          </div>
        </section>

        <section className="panel milestone-preview" aria-live="polite" aria-atomic="true">
          <p className="eyebrow">Next milestone preview</p>
          {preview === null ? (
            <p className="preview-muted">Enter a whole number to preview your next target.</p>
          ) : nextMilestone(preview) === null ? (
            <h2>{FINAL_MILESTONE} clean pull-ups · milestone reached</h2>
          ) : (
            <h2>{milestoneText(preview)}</h2>
          )}
          <p className="preview-caption">This preview is separate from your saved max.</p>
        </section>
      </div>
    </div>
  );
}
