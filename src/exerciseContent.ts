import bandBar from "./assets/coaching/band-bar.webp?no-inline";
import bandControl from "./assets/coaching/band-control.webp?no-inline";
import bandPoses from "./assets/coaching/band-poses.webp?no-inline";
import bandSupport from "./assets/coaching/band-support.webp?no-inline";
import footBar from "./assets/coaching/foot-bar.webp?no-inline";
import footControl from "./assets/coaching/foot-control.webp?no-inline";
import footPoses from "./assets/coaching/foot-poses.webp?no-inline";
import footSupport from "./assets/coaching/foot-support.webp?no-inline";
import machineLower from "./assets/coaching/machine-lower.webp?no-inline";
import machinePoses from "./assets/coaching/machine-poses.webp?no-inline";
import machinePull from "./assets/coaching/machine-pull.webp?no-inline";
import machineSupport from "./assets/coaching/machine-support.webp?no-inline";
import rowLower from "./assets/coaching/row-lower.webp?no-inline";
import rowPoses from "./assets/coaching/row-poses.webp?no-inline";
import rowPull from "./assets/coaching/row-pull.webp?no-inline";
import rowSupport from "./assets/coaching/row-support.webp?no-inline";
import strictBar from "./assets/coaching/strict-bar.webp?no-inline";
import strictControl from "./assets/coaching/strict-control.webp?no-inline";
import strictPoses from "./assets/coaching/strict-poses.webp?no-inline";
import strictShoulders from "./assets/coaching/strict-shoulders.webp?no-inline";
import type { AssistanceMethod, Movement } from "./training/model";

export interface GuideFigureData {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface ExerciseCue {
  id: string;
  reminder: string;
  instruction: string;
  why: string;
  optional?: boolean;
  illustration: GuideFigureData;
}

export interface ExerciseContent {
  name: string;
  setup: string;
  orientation: GuideFigureData;
  cues: readonly ExerciseCue[];
}

function figure(src: string, alt: string, height = 512): GuideFigureData {
  return { src, alt, width: 768, height };
}

const sharedBarCueCopy = {
  id: "optional-bar-effort",
  reminder: "Imagine bending the bar.",
  instruction: "Lightly imagine bending the ends of the bar down toward you. Keep the bar and your hands in place as you start the pull.",
  why: "Some people find this helps them notice tension in their back.",
};

const strict: ExerciseContent = {
  name: "Strict pull-ups",
  setup: "Take a firm overhand grip about shoulder-width apart on a secure bar. Use the same grip and width when you retest.",
  orientation: figure(strictPoses, "Straight-arm hang and chin-over-bar finish side by side, feet hanging quietly."),
  cues: [
    {
      id: "set-shoulders",
      reminder: "Gently draw shoulders away from ears.",
      instruction: "Begin with straight arms and a comfortable reach. Gently draw your shoulders away from your ears and continue smoothly into the pull. Let your shoulder blades move through the rep.",
      why: "This gives you a controlled start at the bar.",
      illustration: figure(strictShoulders, "Two rear views with long arms. Downward marks beside the second pair of shoulders show the small movement away from the ears."),
    },
    {
      id: "control-rep",
      reminder: "Pull without kicking and lower to straight arms.",
      instruction: "Draw your elbows down, keep your legs quiet, and look ahead. Lift until your chin clears the bar without craning your neck. Breathe as you pull and lower smoothly to straight arms. End the set when you need to kick, shorten a rep, or drop out of the lowering phase.",
      why: "A steady body and the same start and finish make clean reps easier to count.",
      illustration: figure(strictControl, "Side view at the top, elbows down and legs hanging beneath the body."),
    },
    {
      ...sharedBarCueCopy,
      optional: true,
      illustration: figure(strictBar, "Two overhand grips stay fixed. Curved marks outside the hands show the imagined downward effort on the straight bar."),
    },
  ],
};

const foot: ExerciseContent = {
  name: "Assisted pull-ups · foot support",
  setup: "Place a stable step beneath the bar, within easy reach.",
  orientation: figure(footPoses, "The bar and stable step stay at the same height as the athlete rises from straight arms to the top."),
  cues: [
    {
      id: "set-up-support",
      reminder: "Plant your foot on a stable step and gently set your shoulders.",
      instruction: "Place one foot on a stable step beneath the bar. Grip the bar, begin with straight arms, and gently move your shoulders away from your ears.",
      why: "The step gives you a stable way to adjust how much help you use.",
      illustration: figure(footSupport, "Close view of a shoe flat on the broad top of a wooden step."),
    },
    {
      id: "move-smoothly",
      reminder: "Use enough foot support to move smoothly both ways.",
      instruction: "Keep your foot planted on the step. Press just enough to move smoothly from straight arms to chin over the bar and back down. Use more support if you start to kick or shorten the rep.",
      why: "Keeping the same point of support helps you control both directions.",
      illustration: figure(footControl, "The supported shoe stays planted as the elbows bend and the chin clears the bar."),
    },
    {
      ...sharedBarCueCopy,
      optional: true,
      illustration: figure(footBar, "Rear view of the supported foot on the step and two arrows beside the hands on a straight bar."),
    },
  ],
};

const band: ExerciseContent = {
  name: "Assisted pull-ups · band",
  setup: "Check that the pull-up band is secured to the bar.",
  orientation: figure(bandPoses, "Start and finish with the loop attached between the hands and running underneath the same foot.", 478),
  cues: [
    {
      id: "set-up-support",
      reminder: "Check the anchor and keep the band under your foot.",
      instruction: "Check that the band is undamaged and secured to the bar. Place the loop under the middle of your shoe and keep the same foot supported throughout the rep.",
      why: "Keeping your foot supported gives you a more consistent setup.",
      illustration: figure(bandSupport, "A full hanging figure between close-ups of the loop hitched to the bar and the flat band under the sole."),
    },
    {
      id: "control-rep",
      reminder: "Gently set your shoulders, then pull and lower without swinging.",
      instruction: "Start with straight arms and gently move your shoulders away from your ears. Keep your legs quiet as you pull up and lower under control.",
      why: "A quiet body helps you use the band’s support without swinging.",
      illustration: figure(bandControl, "The chin clears the bar while legs stay quiet and the band continues to support the foot.", 546),
    },
    {
      ...sharedBarCueCopy,
      optional: true,
      illustration: figure(bandBar, "An anchored band between two fixed grips. Curved arrows show the imagined effort at the hands.", 326),
    },
  ],
};

const machine: ExerciseContent = {
  name: "Assisted pull-ups · machine",
  setup: "Choose enough assistance to keep the full movement smooth. Follow the machine’s setup instructions and use its handles.",
  orientation: figure(machinePoses, "Straight-arm and bent-elbow positions on the machine, knees traveling with the pad."),
  cues: [
    {
      id: "set-up-support",
      reminder: "Grip the handles and keep your knees on the pad.",
      instruction: "Grip the machine handles and settle your knees on the pad before starting.",
      why: "Keeping your knees supported lets the pad help through the rep.",
      illustration: figure(machineSupport, "Side view of bent knees resting on the pad, feet trailing behind."),
    },
    {
      id: "pull",
      reminder: "Draw your elbows down smoothly.",
      instruction: "Draw your elbows down as you rise, using a smooth motion.",
      why: "This gives you a clear direction for the pull.",
      illustration: figure(machinePull, "Elbows drawn down beside the ribs as the athlete grips the machine handles."),
    },
    {
      id: "lower",
      reminder: "Lower to straight arms with your knees supported.",
      instruction: "Lower to straight arms with your knees still on the pad.",
      why: "A controlled return gives each rep the same starting position.",
      illustration: figure(machineLower, "At the lower position both arms reach straight to the handles and both knees stay on the pad."),
    },
  ],
};

const rows: ExerciseContent = {
  name: "Inverted rows",
  setup: "Set the bar securely in its rack. Start with a higher bar if you need an easier angle. Lower it a little when you can finish your sets smoothly at the current height.",
  orientation: figure(rowPoses, "Two side views under a low rack bar, from straight arms to chest at the bar, heels planted."),
  cues: [
    {
      id: "set-up-support",
      reminder: "Use a secure bar and plant your heels.",
      instruction: "Set the bar securely in its rack. Grip it with both hands and plant your heels.",
      why: "The bar and floor give you two stable points of contact.",
      illustration: figure(rowSupport, "Hands hold the low bar in its rack and heels meet the floor ahead of the body."),
    },
    {
      id: "pull",
      reminder: "Keep your body in one line as your chest rises.",
      instruction: "Keep a straight line from shoulders to heels and draw your elbows back as your chest rises toward the bar.",
      why: "A steady body keeps the movement focused on the row.",
      illustration: figure(rowPull, "Bent elbows bring the chest to the low bar, with shoulders, hips, and heels aligned."),
    },
    {
      id: "lower",
      reminder: "Lower to straight arms under control.",
      instruction: "Lower smoothly until your arms are straight, keeping your heels planted.",
      why: "Returning under control gives each rep the same starting position.",
      illustration: figure(rowLower, "The body lowers under the bar until the arms are straight, heels still touching the floor."),
    },
  ],
};

const assisted: Record<AssistanceMethod, ExerciseContent> = { foot, band, machine };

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
