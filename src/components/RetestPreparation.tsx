import { useState } from "react";
import cleanSetArt from "../assets/varsity/clean-set.webp?no-inline";
import recoveryArt from "../assets/varsity/recovery.webp?no-inline";
import warmUpArt from "../assets/varsity/warm-up.webp?no-inline";
import type { GuideFigureData } from "../exerciseContent";
import { GuideFigure } from "./GuideFigure";

interface PreparationStage {
  title: string;
  guidance: string;
  illustration: GuideFigureData;
}

const stages: PreparationStage[] = [
  {
    title: "About two days before",
    guidance: "Leave roughly 48 hours after your last hard pulling session. Choose a later day if you’re still sore or fatigued.",
    illustration: {
      src: recoveryArt,
      alt: "Training shoes and a closed notebook sit beside a bench.",
      width: 768,
      height: 512,
    },
  },
  {
    title: "On test day",
    guidance: "Do 5–10 minutes of easy dynamic warm-up. Rehearse the movement with one short, easy set. Use assistance for the rehearsal if a strict rep would be hard. Rest about five minutes before testing.",
    illustration: {
      src: warmUpArt,
      alt: "An athlete lifts one knee in an easy standing warm-up.",
      width: 768,
      height: 512,
    },
  },
  {
    title: "One clean set",
    guidance: "Use the same bar setup, overhand grip, and rep standard each time. Start with straight arms, clear the bar with your chin, and lower under control. Keep your legs quiet. End the set when you would need to swing, shorten the movement, or continue through pain. Record the number of clean reps. Zero is a valid result.",
    illustration: {
      src: cleanSetArt,
      alt: "An overhand pull-up at the top with the chin above the bar and legs quiet.",
      width: 768,
      height: 512,
    },
  },
];

export function RetestPreparation() {
  const [expanded, setExpanded] = useState(false);

  return (
    <details className="retest-preparation" onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary>How to prepare</summary>
      <ol className="retest-stages">
        {stages.map((stage) => (
          <li key={stage.title}>
            <h3>{stage.title}</h3>
            <p>{stage.guidance}</p>
            {expanded && <GuideFigure figure={stage.illustration} className="prep-figure" />}
          </li>
        ))}
      </ol>
    </details>
  );
}
