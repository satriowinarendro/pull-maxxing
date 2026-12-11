import bandBar from "./assets/varsity/band-bar.webp?no-inline";
import bandControl from "./assets/varsity/band-control.webp?no-inline";
import bandPoses from "./assets/varsity/band-poses.webp?no-inline";
import bandSupport from "./assets/varsity/band-support.webp?no-inline";
import footBar from "./assets/varsity/foot-bar.webp?no-inline";
import footControl from "./assets/varsity/foot-control.webp?no-inline";
import footPoses from "./assets/varsity/foot-poses.webp?no-inline";
import footSupport from "./assets/varsity/foot-support.webp?no-inline";
import machineLower from "./assets/varsity/machine-lower.webp?no-inline";
import machinePoses from "./assets/varsity/machine-poses.webp?no-inline";
import machinePull from "./assets/varsity/machine-pull.webp?no-inline";
import machineSupport from "./assets/varsity/machine-support.webp?no-inline";
import rowLower from "./assets/varsity/row-lower.webp?no-inline";
import rowPoses from "./assets/varsity/row-poses.webp?no-inline";
import rowPull from "./assets/varsity/row-pull.webp?no-inline";
import rowSupport from "./assets/varsity/row-support.webp?no-inline";
import strictBar from "./assets/varsity/strict-bar.webp?no-inline";
import strictControl from "./assets/varsity/strict-control.webp?no-inline";
import strictPoses from "./assets/varsity/strict-poses.webp?no-inline";
import strictShoulders from "./assets/varsity/strict-shoulders.webp?no-inline";
import negativeLower from "./assets/varsity/negative-lower.webp?no-inline";
import negativePoses from "./assets/varsity/negative-poses.webp?no-inline";
import negativeReset from "./assets/varsity/negative-reset.webp?no-inline";
import negativeSetup from "./assets/varsity/negative-setup.webp?no-inline";
import scapularPoses from "./assets/varsity/scapular-poses.webp?no-inline";
import scapularPull from "./assets/varsity/scapular-pull.webp?no-inline";
import scapularReturn from "./assets/varsity/scapular-return.webp?no-inline";
import scapularStart from "./assets/varsity/scapular-start.webp?no-inline";
import type { AssistanceMethod, GuideMovement } from "./training/model";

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

function figure(src: string, alt: string, height = 512, width = 768): GuideFigureData {
  return { src, alt, width, height };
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
  orientation: figure(strictPoses, "Straight-arm hang and chin-over-bar finish side by side, with legs quiet."),
  cues: [
    {
      id: "set-shoulders",
      reminder: "Gently draw shoulders away from ears.",
      instruction: "Begin with straight arms and a comfortable reach. Gently draw your shoulders away from your ears and continue smoothly into the pull. Let your shoulder blades move through the rep.",
      why: "This gives you a controlled start at the bar.",
      illustration: figure(strictShoulders, "Rear views of relaxed and gently lowered shoulders, with elbows straight."),
    },
    {
      id: "control-rep",
      reminder: "Pull without kicking and lower to straight arms.",
      instruction: "Brace lightly, draw your elbows down, and keep your legs quiet. Look ahead. Lift until your chin clears the bar without craning your neck. Breathe as you pull and lower smoothly to straight arms. End the set when you need to kick, shorten a rep, or drop out of the lowering phase.",
      why: "A steady body and the same start and finish make clean reps easier to count.",
      illustration: figure(strictControl, "Athlete holds the top of a pull-up with elbows down and legs still."),
    },
    {
      ...sharedBarCueCopy,
      optional: true,
      illustration: figure(strictBar, "Hands grip a straight bar with curved arrows showing the imagined effort at the ends."),
    },
  ],
};

const foot: ExerciseContent = {
  name: "Assisted pull-ups · foot support",
  setup: "Place a stable step beneath the bar, within easy reach.",
  orientation: figure(footPoses, "Start and finish at the same fixed bar with one foot on a stable step."),
  cues: [
    {
      id: "set-up-support",
      reminder: "Plant your foot on a stable step and gently set your shoulders.",
      instruction: "Place one foot on a stable step beneath the bar. Grip the bar, begin with straight arms, and gently move your shoulders away from your ears.",
      why: "The step gives you a stable way to adjust how much help you use.",
      illustration: figure(footSupport, "A shoe rests flat on a wide, level step."),
    },
    {
      id: "move-smoothly",
      reminder: "Use enough foot support to move smoothly both ways.",
      instruction: "Brace lightly and keep your foot planted on the step. Press just enough to move smoothly from straight arms to chin over the bar and back down. Keep your legs quiet. Use more support if you start to kick or shorten the rep.",
      why: "Keeping the same point of support helps you control both directions.",
      illustration: figure(footControl, "Athlete bends the elbows while keeping the supported foot planted.", 720, 1080),
    },
    {
      ...sharedBarCueCopy,
      optional: true,
      illustration: figure(footBar, "Fixed hands on a straight bar, with one foot supported on the step."),
    },
  ],
};

const band: ExerciseContent = {
  name: "Assisted pull-ups · band",
  setup: "Check that the pull-up band is secured to the bar.",
  orientation: figure(bandPoses, "Start and finish with the band attached between the hands and under the same foot."),
  cues: [
    {
      id: "set-up-support",
      reminder: "Check the anchor and keep the band under your foot.",
      instruction: "Check that the band is undamaged and secured to the bar. Place the loop under the middle of your shoe and keep the same foot supported throughout the rep.",
      why: "Keeping your foot supported gives you a more consistent setup.",
      illustration: figure(bandSupport, "Close-ups show the band anchoring to the bar and passing flat under the shoe."),
    },
    {
      id: "control-rep",
      reminder: "Gently set your shoulders, then pull and lower without swinging.",
      instruction: "Brace lightly, start with straight arms, and gently move your shoulders away from your ears. Keep your legs quiet as you pull up and lower under control.",
      why: "A quiet body helps you use the band’s support without swinging.",
      illustration: figure(bandControl, "The band supports one foot while the athlete reaches the top with quiet legs."),
    },
    {
      ...sharedBarCueCopy,
      optional: true,
      illustration: figure(bandBar, "Two fixed grips on the straight bar with the band anchored between them.", 720, 1080),
    },
  ],
};

const machine: ExerciseContent = {
  name: "Assisted pull-ups · machine",
  setup: "Choose enough assistance to keep the full movement smooth. Follow the machine’s setup instructions and use its handles.",
  orientation: figure(machinePoses, "Straight-arm and bent-elbow positions with knees staying on the moving pad."),
  cues: [
    {
      id: "set-up-support",
      reminder: "Grip the handles and keep your knees on the pad.",
      instruction: "Grip the machine handles and settle your knees on the pad before starting.",
      why: "Keeping your knees supported lets the pad help through the rep.",
      illustration: figure(machineSupport, "Both knees rest on the machine pad with feet behind them."),
    },
    {
      id: "pull",
      reminder: "Draw your elbows down smoothly.",
      instruction: "Brace lightly and keep your knees on the pad as you draw your elbows down smoothly.",
      why: "This gives you a clear direction for the pull.",
      illustration: figure(machinePull, "Elbows draw down beside the torso while the hands hold the machine grips."),
    },
    {
      id: "lower",
      reminder: "Lower to straight arms with your knees supported.",
      instruction: "Lower to straight arms with your knees still on the pad.",
      why: "A controlled return gives each rep the same starting position.",
      illustration: figure(machineLower, "Arms reach straight to the handles while knees stay on the pad."),
    },
  ],
};

const rows: ExerciseContent = {
  name: "Inverted rows",
  setup: "Set the bar securely in its rack. Start with a higher bar if you need an easier angle. Lower it a little when you can finish your sets smoothly at the current height.",
  orientation: figure(rowPoses, "Straight-arm and bent-elbow row positions using the same rack height and planted heels."),
  cues: [
    {
      id: "set-up-support",
      reminder: "Use a secure bar and plant your heels.",
      instruction: "Set the bar securely in its rack. Grip it with both hands and plant your heels.",
      why: "The bar and floor give you two stable points of contact.",
      illustration: figure(rowSupport, "Close-ups show both hands holding the racked bar and both heels contacting the floor."),
    },
    {
      id: "pull",
      reminder: "Keep your body in one line as your chest rises.",
      instruction: "Keep a straight line from shoulders to heels and draw your elbows back as your chest rises toward the bar.",
      why: "A steady body keeps the movement focused on the row.",
      illustration: figure(rowPull, "Elbows bend as the chest rises toward the bar, with shoulders, hips, and heels in line."),
    },
    {
      id: "lower",
      reminder: "Lower to straight arms under control.",
      instruction: "Lower smoothly until your arms are straight, keeping your heels planted.",
      why: "Returning under control gives each rep the same starting position.",
      illustration: figure(rowLower, "The athlete lowers to straight arms and keeps the heels on the floor."),
    },
  ],
};

const scapular: ExerciseContent = {
  name: "Scapular pull-ups",
  setup: "Hold a secure bar with an overhand grip. Keep your feet supported if you need help.",
  orientation: {
    src: scapularPoses,
    alt: "Two views show a relaxed reach and a small rise driven by the shoulders with elbows straight.",
    width: 1440,
    height: 960,
  },
  cues: [
    {
      id: "comfortable-reach",
      reminder: "Start with a comfortable reach.",
      instruction: "Begin with straight arms and let your shoulders reach comfortably. Keep your feet supported if you need help.",
      why: "A comfortable start keeps the practice gentle.",
      illustration: figure(scapularStart, "Rear view of a comfortable overhead reach with both arms straight."),
    },
    {
      id: "small-shoulder-rise",
      reminder: "Draw your shoulders gently away from your ears.",
      instruction: "Gently draw your shoulders away from your ears. Keep your elbows straight and let your body rise a little.",
      why: "The movement comes from the shoulders while your arms stay long.",
      illustration: figure(scapularPull, "Marks at the shoulders show a small movement away from the ears."),
    },
    {
      id: "smooth-return",
      reminder: "Return to the comfortable reach slowly.",
      instruction: "Let your shoulders reach comfortably again. Keep your legs quiet and return smoothly.",
      why: "A smooth return completes the controlled movement.",
      illustration: figure(scapularReturn, "The athlete returns to a long-arm reach with quiet legs."),
    },
  ],
};

const negative: ExerciseContent = {
  name: "Foot-supported negatives",
  setup: "Place a stable step within easy reach beneath a secure bar. Use enough foot support to control the lowering.",
  orientation: figure(negativePoses, "Foot-supported top position followed by a return to straight arms."),
  cues: [
    {
      id: "step-to-top",
      reminder: "Step into the top position without craning your neck.",
      instruction: "Step up until your chin clears the bar. Keep your neck comfortable and use the support to reach the top.",
      why: "The step gives you a controlled way to start each lowering rep.",
      illustration: figure(negativeSetup, "One foot presses into a stable step with the athlete's chin clear of the bar."),
    },
    {
      id: "supported-lowering",
      reminder: "Lower smoothly with foot support.",
      instruction: "Keep enough weight on the support to lower smoothly to straight arms. When every descent stays smooth, try slightly less foot pressure next time. Add more support if control fades. Brace lightly and keep your legs quiet.",
      why: "Foot support helps you stay in control through the full lowering phase.",
      illustration: figure(negativeLower, "The athlete lowers under control while a foot stays on the support."),
    },
    {
      id: "reset-support",
      reminder: "Reset your weight on the support.",
      instruction: "Put your weight back on the stable support before resetting for the next rep.",
      why: "Resetting from the step avoids dropping into another rep.",
      illustration: figure(negativeReset, "The athlete returns weight to the stable support before starting another rep.", 470),
    },
  ],
};

const assisted: Record<AssistanceMethod, ExerciseContent> = { foot, band, machine };

export function exerciseContent(movement: GuideMovement, method: AssistanceMethod): ExerciseContent {
  if (movement === "assisted") return assisted[method];
  if (movement === "strict") return strict;
  if (movement === "rows") return rows;
  return movement === "scapular" ? scapular : negative;
}

export function assistanceLabel(method: AssistanceMethod): string {
  switch (method) {
    case "foot": return "Stable foot support";
    case "band": return "Resistance band";
    case "machine": return "Assisted pull-up machine";
  }
}
