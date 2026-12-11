import type { BeginnerStarter, ExercisePrescription, Prescription, Progress, TrainingDay } from "./model";
import { emptyPrescriptions } from "./model";

export const DAY_NAMES: Record<TrainingDay, string> = {
  solo: "Solo",
  A: "Day A",
  B: "Day B",
};

export const FINAL_MILESTONE = 30;
export const MILESTONE_SEQUENCE = [1, 3, 5, 7, 10, 15, 20, 25, FINAL_MILESTONE] as const;
const ENDURANCE_PLAN_START = 10;

export const SHORT_SET_SEQUENCE: readonly (readonly number[])[] = [
  [2, 2, 2, 2],
  [2, 2, 2, 2, 2],
  [2, 2, 2, 2, 2, 2],
  [3, 2, 2, 2, 2, 2],
  [3, 3, 2, 2, 2, 2],
  [3, 3, 3, 2, 2, 2],
  [3, 3, 3, 3, 2, 2],
  [3, 3, 3, 3, 3, 2],
  [3, 3, 3, 3, 3, 3],
  [3, 3, 3, 3, 3, 3, 3],
  [3, 3, 3, 3, 3, 3, 3, 3],
];

export function parseMaxInput(raw: string): number | null {
  const value = raw.trim();
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function nextMilestone(max: number): number | null {
  return MILESTONE_SEQUENCE.find((milestone) => milestone > max) ?? null;
}

export function milestoneText(max: number): string | null {
  const milestone = nextMilestone(max);
  if (milestone === null) return null;
  return `${milestone} clean pull-up${milestone === 1 ? "" : "s"}`;
}

function exercise(movement: ExercisePrescription["movement"], ...targets: number[]): ExercisePrescription {
  return { movement, targets };
}

export function beginnerStarterPrescription(movement: BeginnerStarter): Prescription {
  const targets = movement === "negative" ? [2, 2] : [4, 4];
  return { day: "solo", exercises: [exercise(movement, ...targets)] };
}

export function beginnerStarterMovement(prescription: Prescription | null | undefined): BeginnerStarter | null {
  if (!prescription || prescription.exercises.length !== 1) return null;
  const movement = prescription.exercises[0]?.movement;
  return movement === "negative" || movement === "rows" ? movement : null;
}

export const BEGINNER_ROW_STARTER_SETUP = "Higher bar, more upright angle";

function roundRep(value: number): number {
  return Math.max(1, Math.floor(value + 0.5));
}

export function initialPrescriptions(max: number): Progress["prescriptions"] {
  const prescriptions = emptyPrescriptions();
  if (max <= 2) {
    prescriptions.solo = beginnerStarterPrescription("negative");
  } else if (max <= 4) {
    prescriptions.solo = {
      day: "solo",
      exercises: [
        exercise("strict", ...(max === 3 ? [1, 1, 1] : [2, 2, 2])),
        exercise("assisted", 5, 5),
      ],
    };
  } else if (max <= 9) {
    prescriptions.solo = { day: "solo", exercises: [exercise("strict", 2, 2, 2, 2, 2, 2)] };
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

function nextStrictTargets(max: number, day: TrainingDay, targets: readonly number[]): number[] | null {
  const next = [...targets];
  if (max <= 4) {
    const cap = Math.max(1, max - 1);
    const shortest = Math.min(...next);
    const index = next.findIndex((target) => target === shortest && target < cap);
    if (index >= 0) next[index]! += 1;
    return index >= 0 ? next : null;
  }
  if (max <= 9) {
    const ladderStart = max <= 6 ? 0 : 2;
    const ladderIndex = SHORT_SET_SEQUENCE.findIndex((step) => step.length === next.length && step.every((target, index) => target === next[index]));
    if (ladderIndex >= ladderStart) return SHORT_SET_SEQUENCE[ladderIndex + 1] ? [...SHORT_SET_SEQUENCE[ladderIndex + 1]!] : null;
    if (next.some((target) => target > 3) || (max >= 7 && next.length <= 4 && next.every((target) => target === 3))) return null;
    const allDoubles = next.every((target) => target === 2);
    if (max <= 6 && allDoubles && next.length < 6) return [...next, 2];
    const belowThree = next.findIndex((target) => target < 3);
    if (belowThree >= 0) {
      next[belowThree]! += 1;
      return next;
    }
    return next.length < 8 ? [...next, 3] : null;
  }
  if (max < FINAL_MILESTONE && day === "A") {
    const longestSet = Math.min(Math.round(max * 0.9), max - 1);
    if (next.length > 0 && next[0]! < longestSet) {
      next[0]! += 1;
      return next;
    }
    return null;
  }
  if (max < FINAL_MILESTONE && day === "B" && next.length === 5) {
    return [...next, 1];
  }
  if (max < FINAL_MILESTONE && day === "B" && next.length === 6) {
    const last = next[5] ?? 0;
    const commonTarget = Math.min(...next.slice(0, 5));
    if (last < commonTarget) {
      next[5] = last + 1;
      return next;
    }
  }
  return null;
}

export type HarderOffer =
  | { kind: "sets"; movement: ExercisePrescription["movement"]; prescription: Prescription; assistanceLevel?: number; rowHeightLevel?: number }
  | { kind: "assistance"; movement: "assisted"; targets: number[]; assistanceLevel: number }
  | null;

export function nextHarderOffers(progress: Progress, day: TrainingDay): Exclude<HarderOffer, null>[] {
  const prescription = progress.prescriptions[day];
  if (!prescription) return [];

  const candidates: Exclude<HarderOffer, null>[] = [];

  const assisted = prescription.exercises.find((item) => item.movement === "assisted");
  if (assisted) {
    const shortest = Math.min(...assisted.targets);
    const index = assisted.targets.findIndex((target) => target === shortest && target < 8);
    if (index >= 0) {
      const targets = [...assisted.targets];
      targets[index]! += 1;
      candidates.push({
        kind: "sets",
        movement: "assisted",
        prescription: updateExercise(prescription, "assisted", targets),
      });
    } else {
      candidates.push({
        kind: "assistance",
        movement: "assisted",
        targets: assisted.targets.map(() => 5),
        assistanceLevel: (progress.assistanceLevel ?? 1) + 1,
      });
    }
  }

  if (progress.testedMax <= 2) {
    const rows = prescription.exercises.find((item) => item.movement === "rows");
    if (rows) {
      const shortest = Math.min(...rows.targets);
      const index = rows.targets.findIndex((target) => target === shortest && target < 10);
      if (index >= 0) {
        const targets = [...rows.targets];
        targets[index]! += 1;
        candidates.push({ kind: "sets", movement: "rows", prescription: updateExercise(prescription, "rows", targets) });
      } else {
        candidates.push({
          kind: "sets",
          movement: "rows",
          prescription: updateExercise(prescription, "rows", rows.targets.map(() => 6)),
          rowHeightLevel: (progress.rowHeightLevel ?? 0) + 1,
        });
      }
    }
  }

  const strict = prescription.exercises.find((item) => item.movement === "strict");
  if (strict && progress.testedMax >= 3 && progress.testedMax < FINAL_MILESTONE) {
    const targets = nextStrictTargets(progress.testedMax, day, strict.targets);
    if (targets) candidates.push({ kind: "sets", movement: "strict", prescription: updateExercise(prescription, "strict", targets) });
  }

  return candidates;
}

export function nextHarderOffer(progress: Progress, day: TrainingDay): HarderOffer {
  const offers = nextHarderOffers(progress, day);
  if (offers.length === 0) return null;
  const preferred = progress.testedMax <= 2
    ? offers.find((offer) => offer.movement === "assisted")
    : progress.testedMax <= 4
      ? offers.find((offer) => offer.movement === "strict")
      : offers[0];
  return preferred ?? offers[0]!;
}

export type EasierOffer =
  | { kind: "sets"; movement: ExercisePrescription["movement"]; prescription: Prescription }
  | { kind: "assistance"; movement: "assisted"; targets: number[]; assistanceLevel: number }
  | null;

export function nextEasierOffer(progress: Progress, day: TrainingDay, chosenMovement?: ExercisePrescription["movement"]): EasierOffer {
  const prescription = progress.prescriptions[day];
  if (!prescription) return null;

  const movement = chosenMovement ?? prescription.exercises.find((item) => item.movement === "strict")?.movement ?? prescription.exercises[0]?.movement;
  if (!movement) return null;
  const item = prescription.exercises.find((exercise) => exercise.movement === movement);
  if (!item) return null;
  if (item.movement === "assisted") {
    const assisted = item;
    const highest = Math.max(...assisted.targets);
    if (highest > 5) {
      const index = assisted.targets.indexOf(highest);
      const targets = [...assisted.targets];
      targets[index]! -= 1;
      return { kind: "sets", movement: "assisted", prescription: updateExercise(prescription, "assisted", targets) };
    }
    return { kind: "assistance", movement: "assisted", targets: [...assisted.targets], assistanceLevel: Math.max(0, (progress.assistanceLevel ?? 1) - 1) };
  }

  const targets = [...item.targets];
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
  return { kind: "sets", movement, prescription: updateExercise(prescription, movement, targets) };
}
