import { useState } from "react";
import { assistanceLabel, exerciseContent } from "../exerciseContent";
import type { AssistanceMethod, GuideMovement, Progress } from "../training/model";
import { GuideFigure } from "./GuideFigure";

interface FormGuideScreenProps {
  progress: Progress | null;
  movement: GuideMovement;
  onMovementChange: (movement: GuideMovement) => void;
  onAssistanceChange: (method: AssistanceMethod) => void;
  onBackToWorkout?: () => void;
}

const movements: { id: GuideMovement; label: string }[] = [
  { id: "strict", label: "Strict pull-up" },
  { id: "assisted", label: "Assisted pull-up" },
  { id: "rows", label: "Inverted row" },
  { id: "scapular", label: "Scapular pull-up" },
  { id: "negative", label: "Negative pull-up" },
];

const methods: { id: AssistanceMethod; label: string }[] = [
  { id: "foot", label: "Stable foot support" },
  { id: "band", label: "Resistance band" },
  { id: "machine", label: "Assisted pull-up machine" },
];

export function FormGuideScreen({ progress, movement, onMovementChange, onAssistanceChange, onBackToWorkout }: FormGuideScreenProps) {
  const [previewAssistance, setPreviewAssistance] = useState<AssistanceMethod>("foot");
  const assistance = progress?.assistance ?? previewAssistance;
  const content = exerciseContent(movement, assistance);

  return (
    <div className="screen-content guide-screen">
      {onBackToWorkout && <button className="text-button guide-back" type="button" onClick={onBackToWorkout}>← Back to workout</button>}
      <header className="screen-heading">
        <p className="eyebrow">Form guide</p>
        <h1 id="form-guide-heading" tabIndex={-1}>Move with control</h1>
        <p>Keep each rep smooth. Stop a set when your range shortens or you need to kick.</p>
      </header>

      <fieldset className="movement-picker">
        <legend>Choose a movement</legend>
        <div className="movement-picker-options">
          {movements.map((item) => (
            <button
              type="button"
              key={item.id}
              className={movement === item.id ? "movement-button is-selected" : "movement-button"}
              aria-pressed={movement === item.id}
              onClick={() => onMovementChange(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </fieldset>

      {movement === "assisted" && (
        <div className="assistance-picker">
          <label htmlFor="assistance-method">Assistance</label>
          <select id="assistance-method" value={assistance} onChange={(event) => {
            const method = event.currentTarget.value as AssistanceMethod;
            if (progress) onAssistanceChange(method);
            else setPreviewAssistance(method);
          }}>
            {methods.map((method) => <option key={method.id} value={method.id}>{method.label}</option>)}
          </select>
          <p className="muted">{progress ? `Training uses the same selected support: ${assistanceLabel(assistance)}.` : `Previewing: ${assistanceLabel(previewAssistance)}.`}</p>
        </div>
      )}

      <article className="panel guide-card">
        <h2>{content.name}</h2>
        <p className="guide-setup">{content.setup}</p>
        <GuideFigure
          figure={content.orientation}
          className="orientation-figure"
          caption={<figcaption className="pose-labels"><span>{movement === "negative" ? "Top" : "Start"}</span><span>{movement === "negative" ? "Bottom" : "Finish"}</span></figcaption>}
        />

        <div className="guide-cues">
          {content.cues.map((cue) => (
            <section className="guide-cue" key={cue.id} aria-labelledby={`cue-${cue.id}`}>
              <h3 id={`cue-${cue.id}`}>
                {cue.optional && <span className="optional-label">Optional · </span>}
                {cue.reminder}
              </h3>
              <p>{cue.instruction}</p>
              <GuideFigure figure={cue.illustration} className="cue-figure" />
              <p className="cue-why">{cue.why}</p>
            </section>
          ))}
        </div>
        <p className="pain-cue">Stop if a movement causes pain.</p>
      </article>

      <section className="learn-resources" aria-label="Training method notes">
        <details className="learn-resource">
          <summary>Why this plan?</summary>
          <div>
            <p>Short clean sets recur in these coaching guides. This app chooses the exact starting dose and when to offer a change.</p>
            <p>Set ladders, the two-day split, the 28-day reminder, and the 8 × 3 ceiling are app defaults. The transcripts provide coaching examples, not promises about how quickly a max will change.</p>
            <a href="https://github.com/satriowinarendro/pull-maxxing/blob/main/docs/TRAINING_EVIDENCE.md#recommendations-ranked-by-transcript-agreement" target="_blank" rel="noreferrer">Read the training evidence and limits</a>
          </div>
        </details>
        <details className="learn-resource">
          <summary>Other methods</summary>
          <div>
            <p>Weighted pull-ups are one way to build pulling strength. If your goal is more reps in a row, keep practicing clean bodyweight sets. The evidence is limited on whether adding weight helps break a rep plateau faster.</p>
            <p><strong>Learn weighted pull-ups with a qualified coach.</strong></p>
            <p><strong>EMOM</strong> means short sets started each minute. It is one coaching method for organizing workout volume. A session total is different from a one-set clean max.</p>
            <a href="https://github.com/satriowinarendro/pull-maxxing/blob/main/docs/TRAINING_EVIDENCE.md#what-the-sources-support-for-weighted-pull-ups" target="_blank" rel="noreferrer">Review the weighted-training evidence</a>
          </div>
        </details>
      </section>
    </div>
  );
}
