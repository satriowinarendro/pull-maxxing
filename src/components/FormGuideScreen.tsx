import { useState } from "react";
import { assistanceLabel, exerciseContent } from "../exerciseContent";
import type { AssistanceMethod, Movement, Progress } from "../training/model";

interface FormGuideScreenProps {
  progress: Progress | null;
  movement: Movement;
  onMovementChange: (movement: Movement) => void;
  onAssistanceChange: (method: AssistanceMethod) => void;
}

const movements: { id: Movement; label: string }[] = [
  { id: "strict", label: "Strict pull-up" },
  { id: "assisted", label: "Assisted pull-up" },
  { id: "rows", label: "Inverted row" },
];

const methods: { id: AssistanceMethod; label: string }[] = [
  { id: "foot", label: "Stable foot support" },
  { id: "band", label: "Resistance band" },
  { id: "machine", label: "Assisted pull-up machine" },
];

export function FormGuideScreen({ progress, movement, onMovementChange, onAssistanceChange }: FormGuideScreenProps) {
  const [previewAssistance, setPreviewAssistance] = useState<AssistanceMethod>("foot");
  const assistance = progress?.assistance ?? previewAssistance;
  const content = exerciseContent(movement, assistance);

  return (
    <div className="screen-content guide-screen">
      <header className="screen-heading">
        <p className="eyebrow">Form guide</p>
        <h1>Move with control</h1>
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
        <img className="guide-art" src={content.art} alt={content.alt} width="720" height="360" />
        <div className="pose-labels" aria-hidden="true"><span>Start</span><span>Finish</span></div>
        <div className="guide-instructions">
          <p>{content.setup}</p>
          <p>{content.cue}</p>
          {movement === "strict" && <p>Use an overhand grip, keep your body still, and return to straight arms with control.</p>}
          {movement === "assisted" && <p>{assistance === "foot" ? "Keep the step secure under your foot in both positions." : assistance === "band" ? "Check that the band is anchored to the bar and supports the same foot throughout." : "Keep your knees on the supported platform and use the machine handles."}</p>}
          {movement === "rows" && <p>Keep your body in one line from shoulders to heels and lower until your arms are straight.</p>}
          <p className="pain-cue">Stop if a movement causes pain.</p>
        </div>
      </article>
    </div>
  );
}
