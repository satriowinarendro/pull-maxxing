import { useState } from "react";
import { exerciseContent } from "../exerciseContent";
import type { Offer, Progress, TrainingDay } from "../training/model";
import { nextEasierOffer } from "../training/program";
import { matchesRetestContext, retestContext, type RetestContext } from "../training/retests";
import { previewEasierOffer } from "../training/progress";
import { GuideFigure } from "./GuideFigure";
import { OfferCard } from "./OfferCard";

export type WorkoutHelpCue = "grip" | "start" | "finish" | "fatigue";

const choices: { id: WorkoutHelpCue; label: string; detail: string }[] = [
  { id: "grip", label: "Grip", detail: "Keeping a secure hold." },
  { id: "start", label: "Starting the pull", detail: "Moving from the bottom position." },
  { id: "finish", label: "Finishing the rep", detail: "Clearing the bar with clean form." },
  { id: "fatigue", label: "Overall fatigue", detail: "Keeping clean reps across sets." },
];

interface WorkoutHelpScreenProps {
  progress: Progress;
  day: TrainingDay;
  cue: WorkoutHelpCue | null;
  onChoose: (cue: WorkoutHelpCue) => void;
  onBack: () => void;
  onBackToChoices: () => void;
  onPreviewEasier: (offer: Offer, expectedContext: RetestContext, setup?: string) => Promise<boolean>;
  onAcceptEasier: () => void;
}

function makePreviewId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `easier-preview-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function WorkoutHelpScreen({ progress, day, cue, onChoose, onBack, onBackToChoices, onPreviewEasier, onAcceptEasier }: WorkoutHelpScreenProps) {
  const [easierOffer, setEasierOffer] = useState<Offer | null>(null);
  const [easierContext, setEasierContext] = useState<RetestContext | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const canPreviewEasier = nextEasierOffer(progress, day) !== null;
  const previewIsCurrent = easierContext !== null && matchesRetestContext(progress, easierContext);
  const selected = choices.find((choice) => choice.id === cue);
  const strictCues = exerciseContent("strict", "foot").cues;
  const figures = {
    grip: strictCues.find((item) => item.id === "optional-bar-effort")?.illustration,
    start: strictCues.find((item) => item.id === "set-shoulders")?.illustration,
    finish: strictCues.find((item) => item.id === "control-rep")?.illustration,
  };

  const startEasierPreview = () => {
    const offer = previewEasierOffer(progress, day, Date.now(), makePreviewId());
    if (!offer) {
      setPreviewError("There isn’t a lower workout step for this day. You can keep the current plan and rest longer.");
      return;
    }
    setPreviewError(null);
    setEasierContext(retestContext(progress));
    setEasierOffer(offer);
  };

  const cancelEasierPreview = () => {
    setEasierOffer(null);
    setEasierContext(null);
    setPreviewError(null);
  };

  if (easierOffer && easierContext && previewIsCurrent) {
    return (
      <div className="screen-content help-screen easier-preview-screen">
        <button className="text-button help-back" type="button" onClick={cancelEasierPreview}>← Back to fatigue cue</button>
        <header className="screen-heading">
          <p className="eyebrow">Optional preview · {day === "solo" ? "Solo" : `Day ${day}`}</p>
          <h1>Make this workout easier?</h1>
          <p>Only accept this change if it would help. Keeping the current plan is also okay.</p>
        </header>
        <OfferCard
          offer={easierOffer}
          progress={progress}
          onAccept={(_id, _movement, setup) => void (async () => {
            const accepted = await onPreviewEasier(easierOffer, easierContext, setup);
            if (accepted) onAcceptEasier();
            else {
              cancelEasierPreview();
              setPreviewError("Your workout or recovery changed after this preview. Preview an easier workout again.");
              onChoose("fatigue");
            }
          })()}
          onDecline={cancelEasierPreview}
        />
      </div>
    );
  }

  if (easierOffer && easierContext && !previewIsCurrent) {
    return (
      <div className="screen-content help-screen easier-preview-screen" role="status">
        <button
          className="text-button help-back"
          type="button"
          onClick={() => {
            cancelEasierPreview();
            setPreviewError("Your workout or recovery changed after this preview. Preview an easier workout again.");
            onChoose("fatigue");
          }}
        >Back to fatigue cue</button>
        <header className="screen-heading">
          <p className="eyebrow">Optional preview · {day === "solo" ? "Solo" : `Day ${day}`}</p>
          <h1>Your workout changed.</h1>
          <p>Your workout or recovery changed after this preview. Preview an easier workout again.</p>
        </header>
      </div>
    );
  }

  if (cue === null || !selected) {
    return (
      <div className="screen-content help-screen" aria-labelledby="workout-help-title">
        <button className="text-button help-back" type="button" onClick={onBack}>← Back to workout</button>
        <header className="screen-heading">
          <p className="eyebrow">Optional form and recovery help</p>
          <h1 id="workout-help-title">What tends to end the set?</h1>
          <p>Choose one thing to review. You can also go straight back.</p>
        </header>
        <div className="help-choice-list">
          {choices.map((choice) => (
            <button className="help-choice" key={choice.id} type="button" onClick={() => onChoose(choice.id)}>
              <strong>{choice.label}<span aria-hidden="true">›</span></strong>
              <span>{choice.detail}</span>
            </button>
          ))}
        </div>
        <p className="help-note">This opens a cue. It won’t change your workout.</p>
        <button className="text-button" type="button" onClick={onBack}>Back to workout</button>
      </div>
    );
  }

  const fatigue = cue === "fatigue";
  const title = fatigue ? "Take more rest between sets." : selected.label;
  const figure = fatigue ? undefined : figures[cue];
  const cueCopy: Record<WorkoutHelpCue, string[]> = {
    grip: ["Choose a grip that feels secure and comfortable.", "If the bar feels slippery or painful to hold, stop and ask a trusted adult or coach to check the setup."],
    start: ["Begin from a controlled hang. Keep your elbows straight and gently move your shoulders down before pulling.", "Use stable support if you need help starting the movement."],
    finish: ["Bring your chin over the bar without craning your neck or kicking.", "End the set when you would need to shorten the movement or change form."],
    fatigue: ["Use the plan’s rest guidance as a starting point. Take longer when you need it.", "Start the next set when you can keep the same clean range and pace. If form or pace breaks down, stop the set and recover."],
  };

  return (
    <div className="screen-content help-screen" aria-labelledby="workout-help-title">
      <button className="text-button help-back" type="button" onClick={onBackToChoices}>← Choose another cue</button>
      <header className="screen-heading">
        <p className="eyebrow">{selected.label}</p>
        <h1 id="workout-help-title">{title}</h1>
        {!fatigue && <p>{selected.detail}</p>}
      </header>
      {figure && <GuideFigure figure={figure} className="help-cue-figure" />}
      <section className="panel help-cue-card">
        {cueCopy[cue].map((line) => <p key={line}>{line}</p>)}
      </section>
      <div className="help-actions">
        <button className="button button-primary" type="button" onClick={onBack}>Back to workout</button>
        {fatigue && canPreviewEasier && <button className="button" type="button" onClick={startEasierPreview}>Preview an easier workout</button>}
      </div>
      {previewError && <p className="storage-notice" role="status">{previewError}</p>}
      {fatigue && <p className="help-note">Preview first. Accept an easier dose only if you want that change.</p>}
    </div>
  );
}
