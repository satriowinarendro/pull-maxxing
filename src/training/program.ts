import type { ExercisePrescription, Prescription, Progress, TrainingDay } from "./model";
import { emptyPrescriptions } from "./model";

export const DAY_NAMES: Record<TrainingDay, string> = {
  solo: "Solo",
  A: "Day A",
  B: "Day B",
};

export const FINAL_MILESTONE = 30;
const ENDURANCE_PLAN_START = 25;

export function parseMaxInput(raw: string): number | null {
  const value = raw.trim();
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function nextMilestone(max: number): number | null {
  if (max < 1) return 1;
  if (max < 3) return 3;
  if (max < 5) return 5;
  if (max < 7) return 7;
  if (max < 10) return 10;
  if (max < 15) return 15;
  if (max < 20) return 20;
  if (max < 25) return 25;
  if (max < FINAL_MILESTONE) return FINAL_MILESTONE;
  return null;
}

export function milestoneText(max: number): string | null {
  const milestone = nextMilestone(max);
  if (milestone === null) return null;
  return `${milestone} clean pull-up${milestone === 1 ? "" : "s"}`;
}

function exercise(movement: ExercisePrescription["movement"], ...targets: number[]): ExercisePrescription {
  return { movement, targets };
}

function roundRep(value: number): number {
  return Math.max(1, Math.floor(value + 0.5));
}

export function initialPrescriptions(max: number): Progress["prescriptions"] {
  const prescriptions = emptyPrescriptions();
  if (max <= 2) {
    prescriptions.solo = {
      day: "solo",
      exercises: [exercise("assisted", 5, 5), exercise("rows", 6, 6)],
    };
  } else if (max <= 4) {
    prescriptions.solo = {
      day: "solo",
      exercises: [
        exercise("strict", ...(max === 3 ? [1, 1, 1] : [2, 2, 2])),
        exercise("assisted", 5, 5),
      ],
    };
  } else if (max <= 6) {
    prescriptions.solo = { day: "solo", exercises: [exercise("strict", 2, 2, 2, 2)] };
  } else if (max <= 9) {
    prescriptions.solo = { day: "solo", exercises: [exercise("strict", 3, 3, 3, 3)] };
  } else {
    const trainingMax = Math.min(max, FINAL_MILESTONE);
    const shorterSet = roundRep(trainingMax * 0.5);
    const a = [roundRep(trainingMax * 0.7), shorterSet, shorterSet];
    const b = Array.from({ length: 5 }, () => roundRep(trainingMax * 0.3));
    prescriptions.A = { day: "A", exercises: [exercise("strict", ...a)] };
    prescriptions.B = { day: "B", exercises: [exercise("strict", ...b)] };
  }
  return prescriptions;
}

export function initialDay(max: number): TrainingDay {
  if (max < 10) return "solo";
  return "A";
}

export function restRange(max: number, day: TrainingDay): { minimum: number; maximum: number } {
  return max >= ENDURANCE_PLAN_START && day === "A"
    ? { minimum: 3, maximum: 5 }
    : { minimum: 2, maximum: 3 };
}

export function formatTargets(targets: readonly number[]): string {
  if (targets.length === 1 && targets[0] === 1) return "1 set of 1";
  if (targets.every((target) => target === targets[0])) {
    return `${targets.length} sets of ${targets[0]}`;
  }
  return targets.join(" / ");
}

export function formatTargetSequence(targets: readonly number[]): string {
  return targets.join(" / ");
}

export function lighterPrescription(prescription: Prescription): Prescription {
  return {
    ...prescription,
    exercises: prescription.exercises.map((item) => ({
      ...item,
      targets: item.targets.length > 1 ? item.targets.slice(0, -1) : [...item.targets],
    })),
  };
}

function updateExercise(
  prescription: Prescription,
  movement: ExercisePrescription["movement"],
  targets: number[],
): Prescription {
  return {
    ...prescription,
    exercises: prescription.exercises.map((item) =>
      item.movement === movement ? { ...item, targets } : item,
    ),
  };
}

function nextStrictTargets(max: number, targets: readonly number[]): number[] | null {
  const next = [...targets];
  if (max <= 6) {
    const single = next.findIndex((target) => target < 2);
    if (single >= 0) {
      next[single] = 2;
      return next;
    }
    if (next.length < 6) return [...next, 2];
    const double = next.findIndex((target) => target < 3);
    if (double >= 0) {
      next[double]! += 1;
      return next;
    }
    return null;
  }
  if (max <= 9) {
    const belowThree = next.findIndex((target) => target < 3);
    if (belowThree >= 0) {
      next[belowThree]! += 1;
      return next;
    }
    if (next.length < 4) return [...next, 3];
    const belowFour = next.findIndex((target) => target < 4);
    if (belowFour >= 0) {
      next[belowFour]! += 1;
      return next;
    }
    return null;
  }
  const longestSet = max < ENDURANCE_PLAN_START ? max - 1 : roundRep(max * 0.8);
  if (targets.length > 0 && targets[0]! < longestSet) {
    next[0]! += 1;
    return next;
  }
  return null;
}

export type HarderOffer =
  | { kind: "sets"; prescription: Prescription }
  | { kind: "assistance"; targets: number[] }
  | null;

export function nextHarderOffer(progress: Progress, day: TrainingDay): HarderOffer {
  const prescription = progress.prescriptions[day];
  if (!prescription) return null;

  const assisted = prescription.exercises.find((item) => item.movement === "assisted");
  if (assisted) {
    const firstBelowEight = assisted.targets.findIndex((target) => target < 8);
    if (firstBelowEight >= 0) {
      const targets = [...assisted.targets];
      targets[firstBelowEight]! += 1;
      return { kind: "sets", prescription: updateExercise(prescription, "assisted", targets) };
    }
    return { kind: "assistance", targets: assisted.targets.map(() => 5) };
  }

  const strict = prescription.exercises.find((item) => item.movement === "strict");
  if (!strict) return null;
  if (progress.testedMax >= 5 && progress.testedMax <= 9) {
    const targets = nextStrictTargets(progress.testedMax, strict.targets);
    return targets ? { kind: "sets", prescription: updateExercise(prescription, "strict", targets) } : null;
  }
  if (progress.testedMax >= 10 && progress.testedMax < FINAL_MILESTONE && day === "A") {
    const targets = nextStrictTargets(progress.testedMax, strict.targets);
    return targets ? { kind: "sets", prescription: updateExercise(prescription, "strict", targets) } : null;
  }
  if (progress.testedMax >= ENDURANCE_PLAN_START && progress.testedMax < FINAL_MILESTONE
    && day === "B" && strict.targets.length === 5) {
    const shortSet = Math.min(...strict.targets);
    return { kind: "sets", prescription: updateExercise(prescription, "strict", [...strict.targets, shortSet]) };
  }
  return null;
}

export type EasierOffer =
  | { kind: "sets"; prescription: Prescription }
  | { kind: "assistance"; targets: number[] }
  | null;

export function nextEasierOffer(progress: Progress, day: TrainingDay): EasierOffer {
  const prescription = progress.prescriptions[day];
  if (!prescription) return null;

  const assisted = prescription.exercises.find((item) => item.movement === "assisted");
  if (assisted) {
    const highest = Math.max(...assisted.targets);
    if (highest > 5) {
      const index = assisted.targets.indexOf(highest);
      const targets = [...assisted.targets];
      targets[index]! -= 1;
      return { kind: "sets", prescription: updateExercise(prescription, "assisted", targets) };
    }
    return { kind: "assistance", targets: [...assisted.targets] };
  }

  const primary = prescription.exercises.find((item) => item.movement === "strict") ?? prescription.exercises[0];
  if (!primary) return null;
  const targets = [...primary.targets];
  const allSingles = targets.every((target) => target === 1);
  if (allSingles && targets.length > 1) {
    targets.pop();
  } else if (allSingles) {
    return null;
  } else {
    const highest = Math.max(...targets);
    const index = targets.indexOf(highest);
    targets[index]! = Math.max(1, targets[index]! - 1);
  }
  return { kind: "sets", prescription: updateExercise(prescription, primary.movement, targets) };
}
