import strictArt from "./assets/strict.svg";
import footArt from "./assets/assisted-foot.svg";
import bandArt from "./assets/assisted-band.svg";
import machineArt from "./assets/assisted-machine.svg";
import rowArt from "./assets/rows.svg";
import type { AssistanceMethod, Movement } from "./training/model";

export interface ExerciseContent {
  name: string;
  setup: string;
  cue: string;
  alt: string;
  art: string;
}

const strict: ExerciseContent = {
  name: "Strict pull-ups",
  setup: "Take an overhand grip and let your arms reach straight at the start.",
  cue: "Bring your chin above the bar without kicking.",
  alt: "Two side-by-side pull-up poses. The first hangs with straight arms; the second lifts the chin above the bar.",
  art: strictArt,
};

const assisted: Record<AssistanceMethod, ExerciseContent> = {
  foot: {
    name: "Assisted pull-ups · foot support",
    setup: "Place a stable step below the bar so one foot can stay supported.",
    cue: "Keep your foot supported. Use enough help to lift smoothly, then lower under control.",
    alt: "Two pull-up poses with the same step under the bar and a foot kept on the step in both positions.",
    art: footArt,
  },
  band: {
    name: "Assisted pull-ups · band",
    setup: "Secure a pull-up band to the bar and place one foot into its loop.",
    cue: "Keep the band under your foot and move smoothly without swinging.",
    alt: "Two pull-up poses with the band anchored at the bar and looped under the same foot in both positions.",
    art: bandArt,
  },
  machine: {
    name: "Assisted pull-ups · machine",
    setup: "Choose a stable machine setting and kneel on the supported platform.",
    cue: "Keep your knees supported and lower under control between reps.",
    alt: "Two pull-up machine poses with fixed handles and the same supported knee platform in both positions.",
    art: machineArt,
  },
};

const rows: ExerciseContent = {
  name: "Inverted rows",
  setup: "Set a secure bar in a rack and place your heels on the floor under it.",
  cue: "Keep your body in one line and bring your chest toward the bar.",
  alt: "Two inverted row poses under a fixed low bar. The first has straight arms; the second brings the chest toward the bar.",
  art: rowArt,
};

export function exerciseContent(movement: Movement, method: AssistanceMethod): ExerciseContent {
  if (movement === "assisted") return assisted[method];
  return movement === "strict" ? strict : rows;
}

export function assistanceLabel(method: AssistanceMethod): string {
  switch (method) {
    case "foot": return "Stable foot support";
    case "band": return "Resistance band";
    case "machine": return "Assisted pull-up machine";
  }
}
