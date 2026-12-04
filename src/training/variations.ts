import type { Progress, Prescription, TrainingDay, Variation } from "./model";

export interface TimedSessionPlan {
  targets: number[];
  plannedTotal: number;
  timedTotal: number;
  intervalSeconds: 60;
  capSeconds: number;
}

export type PlateauOptionReason = "not-ready" | "outside-range" | "coach-required" | null;

export function plateauOptionsAvailable(progress: Progress): boolean {
  return progress.plateauRetestEligible
    || progress.ceilingStreaks.solo >= 2
    || progress.ceilingStreaks.A >= 2
    || progress.ceilingStreaks.B >= 2;
}

export function variationAvailability(
  progress: Progress,
  variation: Variation,
): PlateauOptionReason {
  if (variation.kind === "assisted-finish") {
    return progress.testedMax >= 5 && progress.testedMax <= 14
      && ((progress.testedMax < 10 && variation.day === "solo") || (progress.testedMax >= 10 && variation.day === "A"))
      ? null : "outside-range";
  }
  if (variation.kind === "weighted") {
    const supervised = variation.previouslyPracticed && variation.equipmentReady && variation.coachSupervised;
    if (!supervised) return "coach-required";
    return progress.testedMax >= 8 && progress.testedMax <= 29
      && ((progress.testedMax < 10 && variation.day === "solo") || (progress.testedMax >= 10 && variation.day === "A"))
      ? null : "outside-range";
  }
  return progress.testedMax >= 20 && progress.testedMax <= 29 && variation.day === "B"
    ? null : "outside-range";
}

export function isVariationAvailable(progress: Progress, variation: Variation): boolean {
  return variationAvailability(progress, variation) === null;
}

export function timedTargets(max: number, plannedTotal: number): number[] {
  const perMinute = Math.max(1, Math.floor(max * 0.2));
  const targets: number[] = [];
  let remaining = Math.max(0, plannedTotal);
  while (remaining > 0 && targets.length < 10) {
    const next = Math.min(perMinute, remaining);
    targets.push(next);
    remaining -= next;
  }
  return targets;
}

export function timedSessionPlan(max: number, prescription: Prescription): TimedSessionPlan {
  const plannedTotal = prescription.exercises.flatMap((exercise) => exercise.targets).reduce((sum, reps) => sum + reps, 0);
  const targets = timedTargets(max, plannedTotal);
  return {
    targets,
    plannedTotal,
    timedTotal: targets.reduce((sum, reps) => sum + reps, 0),
    intervalSeconds: 60,
    capSeconds: 10 * 60,
  };
}

export function variationForDay(progress: Progress, day: TrainingDay): Variation | null {
  return progress.variation?.day === day ? progress.variation : null;
}

export function isCompatibleVariationDay(variation: Variation, day: TrainingDay): boolean {
  return variation.day === day;
}
