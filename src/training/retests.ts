import type { HistoryEntry, Progress, Prescription, RetestEntry, TrainingDay } from "./model";
import { initialDay, initialPrescriptions, MILESTONE_SEQUENCE, SHORT_SET_SEQUENCE, formatTargets, lighterPrescription, nextEasierOffer } from "./program";
import { isComparableToCurrentPlan, isComparableWorkout, isFullConfirmedWorkout } from "./results";
import { createProgress } from "./initialProgress";

type ComparableDose = NonNullable<Progress["lastComparableDoses"]["solo"]>;
type RetestOutcome = "same" | "higher-same-plan" | "lower-same-plan" | "new-plan";

export interface RetestTransition {
  progress: Progress;
  outcome: RetestOutcome;
  summary: string;
}

export interface RetestPreview {
  baseTestedMax: number;
  baseTestedAt: number;
  baseRevision: number;
  previewedAt: number;
  previousMax: number;
  newMax: number;
  outcome: RetestOutcome;
  summary: string;
  activeDay: TrainingDay;
  prescriptions: Progress["prescriptions"];
  displayedPrescription: Prescription | null;
  lighterWeekEndsAt: number | null;
  wasLighterWeek: boolean;
  variationEnds: boolean;
}

function total(targets: readonly number[]): number {
  return targets.reduce((sum, value) => sum + value, 0);
}

function mapRepTotalToShared(totalReps: number, max: number): number[] {
  const fresh = initialPrescriptions(max).solo?.exercises.find((exercise) => exercise.movement === "strict")?.targets ?? SHORT_SET_SEQUENCE[0]!;
  const minimum = total(fresh);
  const goal = Math.max(minimum, Math.min(24, totalReps));
  const step = [...SHORT_SET_SEQUENCE].reverse().find((candidate) => total(candidate) <= goal);
  return [...(step ?? SHORT_SET_SEQUENCE[0]!)];
}

function rangeForMax(max: number): string {
  if (max <= 2) return "supported";
  if (max <= 4) return "beginner-strict";
  if (max <= 9) return "short-set";
  if (max < 30) return "two-day";
  return "maintenance";
}

function samePrescription(left: Prescription | null | undefined, right: Prescription | null | undefined): boolean {
  if (!left || !right || left.day !== right.day || left.exercises.length !== right.exercises.length) return false;
  return left.exercises.every((exercise, index) => {
    const other = right.exercises[index];
    return other?.movement === exercise.movement
      && other.targets.length === exercise.targets.length
      && other.targets.every((target, targetIndex) => target === exercise.targets[targetIndex]);
  });
}

function sameStructure(left: Prescription | null | undefined, right: Prescription | null | undefined): boolean {
  return Boolean(left && right && left.day === right.day && left.exercises.length === right.exercises.length
    && left.exercises.every((exercise, index) => right.exercises[index]?.movement === exercise.movement));
}

function prescriptionFromEntry(entry: Extract<HistoryEntry, { kind: "workout" }>): Prescription {
  return {
    day: entry.day,
    exercises: entry.exercises.map(({ movement, sets }) => ({ movement, targets: [...sets] })),
  };
}

function latestComparableDose(progress: Progress, day: TrainingDay): ComparableDose | null {
  const lastRetestIndex = progress.history.findIndex((entry) => entry.kind === "retest");
  const sinceRetest = lastRetestIndex < 0 ? progress.history : progress.history.slice(0, lastRetestIndex);
  for (const entry of sinceRetest) {
    if (entry.kind === "workout" && entry.day === day && isComparableWorkout(entry, progress)
      && isComparableToCurrentPlan(entry, progress)) {
      return {
        prescription: prescriptionFromEntry(entry),
        feedback: entry.feedback as "comfortable" | "about-right",
        completedAt: entry.completedAt,
        assistanceMethod: entry.assistanceMethod ?? progress.assistance,
        assistanceSetup: entry.assistanceSetup ?? progress.assistanceSetups[progress.assistance],
        rowSetup: entry.rowSetup ?? progress.rowSetup,
      };
    }
  }
  const fallback = progress.lastComparableDoses[day];
  const current = progress.prescriptions[day];
  if (!fallback || !current || fallback.prescription.exercises.length !== current.exercises.length
    || !fallback.prescription.exercises.every((exercise, index) => {
      const target = current.exercises[index];
      return target?.movement === exercise.movement;
    })) return null;
  if (current.exercises.some((exercise) => exercise.movement === "assisted")
    && (fallback.assistanceMethod !== progress.assistance || fallback.assistanceSetup !== progress.assistanceSetups[progress.assistance])) return null;
  if (current.exercises.some((exercise) => exercise.movement === "rows") && fallback.rowSetup !== progress.rowSetup) return null;
  return fallback;
}

function retainDosesWithinPlan(
  doses: Progress["lastComparableDoses"],
  prescriptions: Progress["prescriptions"],
): Progress["lastComparableDoses"] {
  const retained = { ...doses };
  for (const day of ["solo", "A", "B"] as const) {
    const dose = doses[day];
    const plan = prescriptions[day];
    if (!dose || !plan || dose.prescription.day !== day || dose.prescription.exercises.length !== plan.exercises.length) {
      retained[day] = null;
      continue;
    }
    const fits = dose.prescription.exercises.every((exercise, index) => {
      const planned = plan.exercises[index];
      return planned?.movement === exercise.movement
        && exercise.targets.length <= planned.targets.length
        && exercise.targets.every((target, targetIndex) => target <= (planned.targets[targetIndex] ?? 0));
    });
    if (!fits) retained[day] = null;
  }
  return retained;
}

function carriedDayPlan(max: number, day: TrainingDay, source: Prescription | null, higher: boolean): Prescription | null {
  const fresh = initialPrescriptions(max)[day];
  if (!fresh || !source) return fresh;

  if (max <= 4 && day === "solo") {
    return {
      ...fresh,
      exercises: fresh.exercises.map((freshExercise) => {
        const established = source.exercises.find((exercise) => exercise.movement === freshExercise.movement);
        if (!established) return freshExercise;
        const isStrict = freshExercise.movement === "strict";
        const length = higher ? Math.max(freshExercise.targets.length, established.targets.length)
          : Math.min(freshExercise.targets.length, established.targets.length);
        const targets = Array.from({ length }, (_, index) => {
          const target = freshExercise.targets[index] ?? 1;
          const previous = established.targets[index] ?? target;
          const selected = higher ? Math.max(target, previous) : Math.min(target, previous);
          return isStrict ? Math.max(1, Math.min(Math.max(1, max - 1), selected)) : Math.max(1, selected);
        });
        return { ...freshExercise, targets };
      }),
    };
  }

  if (max >= 5 && max < 10 && day === "solo") {
    const strict = source.exercises.find((exercise) => exercise.movement === "strict");
    const freshStrict = fresh.exercises.find((exercise) => exercise.movement === "strict");
    if (!strict || !freshStrict) return fresh;
    const repTotal = total(strict.targets);
    const freshTotal = total(freshStrict.targets);
    const target = higher || repTotal >= freshTotal
      ? mapRepTotalToShared(higher ? Math.max(repTotal, freshTotal) : Math.min(repTotal, freshTotal), max)
      : strict.targets.map((value) => Math.max(1, Math.min(max - 1, value)));
    return {
      ...fresh,
      exercises: fresh.exercises.map((exercise) => exercise.movement === "strict" ? { ...exercise, targets: [...target] } : exercise),
    };
  }

  const exercises = fresh.exercises.map((freshExercise) => {
    const established = source.exercises.find((exercise) => exercise.movement === freshExercise.movement);
    if (!established) return freshExercise;
    if (day === "A" && freshExercise.movement === "strict") {
      const maxTargets = max >= 30 ? [21, 15, 15] : [Math.min(max - 1, Math.round(max * 0.9)), Math.round(max * 0.5), Math.round(max * 0.5)];
      const targets = freshExercise.targets.map((target, index) => {
        const previous = established.targets[index] ?? target;
        const value = higher ? Math.max(target, previous) : Math.min(target, previous);
        return Math.max(1, Math.min(maxTargets[index] ?? target, value));
      });
      return { ...freshExercise, targets };
    }
    if (day === "B" && freshExercise.movement === "strict") {
      const cap = max >= 30 ? 9 : Math.round(max * 0.3);
      const length = max >= 30 ? 5 : higher ? Math.min(6, Math.max(freshExercise.targets.length, established.targets.length))
        : Math.min(freshExercise.targets.length, established.targets.length);
      const targets = Array.from({ length }, (_, index) => {
        const target = freshExercise.targets[index] ?? (index === 5 ? 1 : cap);
        const previous = established.targets[index] ?? target;
        return Math.max(1, Math.min(cap, higher ? Math.max(target, previous) : Math.min(target, previous)));
      });
      return { ...freshExercise, targets };
    }
    const length = higher ? Math.max(freshExercise.targets.length, established.targets.length)
      : Math.min(freshExercise.targets.length, established.targets.length);
    const targets = Array.from({ length }, (_, index) => {
      const target = freshExercise.targets[index] ?? 1;
      const previous = established.targets[index] ?? target;
      return higher ? Math.max(target, previous) : Math.min(target, previous);
    });
    return { ...freshExercise, targets };
  });
  return { ...fresh, exercises };
}

function clampReturnPrescription(max: number, day: TrainingDay, prescription: Prescription): Prescription | null {
  const fresh = initialPrescriptions(max)[day];
  if (!fresh) return null;
  const maxSets = day === "B" && max >= 30 ? 5 : day === "B" ? 6 : max <= 4 ? 3 : day === "solo" ? 8 : 3;
  return {
    ...prescription,
    exercises: prescription.exercises.flatMap((exercise) => {
      if (!fresh.exercises.some((candidate) => candidate.movement === exercise.movement)) return [];
      const cap = exercise.movement === "assisted" ? 8
        : exercise.movement === "rows" ? 10
          : day === "A" ? max >= 30 ? 21 : Math.min(max - 1, Math.round(max * 0.9))
            : day === "B" ? max >= 30 ? 9 : Math.round(max * 0.3)
              : max <= 4 ? Math.max(1, max - 1) : 3;
      const targets = exercise.targets.slice(0, maxSets).map((target, index) => {
        const setCap = day === "A" && exercise.movement === "strict" && index > 0
          ? max >= 30 ? 15 : Math.round(max * 0.5)
          : cap;
        return Math.max(1, Math.min(setCap, target));
      });
      return [{ ...exercise, targets }];
    }),
  };
}

function compatibleVariation(progress: Progress, max: number, nextPlan: string) {
  const variant = progress.variation;
  if (!variant) return true;
  if (nextPlan !== rangeForMax(progress.testedMax)) return false;
  if (variant.kind === "assisted-finish") return max >= 5 && max <= 14;
  if (variant.kind === "weighted") return max >= 8 && max <= 29;
  return max >= 20 && max <= 29;
}

function countComparableSinceLastRetest(progress: Progress): number {
  const lastRetestIndex = progress.history.findIndex((entry) => entry.kind === "retest");
  const sinceRetest = lastRetestIndex < 0 ? progress.history : progress.history.slice(0, lastRetestIndex);
  return sinceRetest.filter((entry) => entry.kind === "workout" && isFullConfirmedWorkout(entry)).length;
}

function summaryFor(max: number, outcome: RetestOutcome, variationEnds: boolean): string {
  let summary: string;
  if (max >= 30 && outcome !== "same") {
    summary = `Recorded ${max}. Your goal is now maintaining repeatable work: Day A uses a fresh longer set and Day B builds shorter-set volume.`;
  } else if (outcome === "same") {
    summary = `Recorded the same max of ${max}. Your workout, recovery, and variation stay in place.`;
  } else if (outcome === "higher-same-plan") {
    summary = `Recorded ${max}. Completed, comparable work carries forward within the new limits.`;
  } else if (outcome === "lower-same-plan") {
    summary = `Recorded ${max}. Your plan returns to the easier of the new entry and your current comparable dose.`;
  } else {
    summary = `Recorded ${max}. Your workout structure changes, so today’s plan starts from the new entry.`;
  }
  return variationEnds ? `${summary} The optional variation ended; your bodyweight plan remains available.` : summary;
}

function recoveryForRetest(progress: Progress, max: number, prescriptions: Progress["prescriptions"]): Progress["recovery"] {
  const recovery: Progress["recovery"] = { solo: [], A: [], B: [] };
  for (const day of ["solo", "A", "B"] as const) {
    const current = prescriptions[day];
    if (!current) continue;
    recovery[day] = progress.recovery[day].flatMap((step) => {
      const target = clampReturnPrescription(max, day, step.prescription);
      if (!target) return [];
      const setupRestores = step.assistanceLevel !== progress.assistanceLevel
        || step.rowHeightLevel !== progress.rowHeightLevel
        || step.assistanceMethod !== progress.assistance
        || step.assistanceSetup !== progress.assistanceSetups[progress.assistance]
        || step.rowSetup !== progress.rowSetup;
      if (samePrescription(target, current) && !setupRestores) return [];
      return [{ ...step, prescription: target }];
    });
  }
  return recovery;
}

function startNewStructuralRecovery(
  progress: Progress,
  fresh: Progress,
  activeDay: TrainingDay,
  prescriptions: Progress["prescriptions"],
): { prescriptions: Progress["prescriptions"]; recovery: Progress["recovery"] } {
  const entry = fresh.prescriptions[activeDay];
  if (!entry || !progress.recovery["solo"].length && !progress.recovery.A.length && !progress.recovery.B.length) {
    return { prescriptions, recovery: fresh.recovery };
  }
  for (const exercise of entry.exercises) {
    const easier = nextEasierOffer(fresh, activeDay, exercise.movement);
    if (easier?.kind !== "sets" || samePrescription(easier.prescription, entry)) continue;
    const recovery: Progress["recovery"] = {
      ...fresh.recovery,
      [activeDay]: [{
        prescription: entry,
        assistanceLevel: progress.assistanceLevel,
        rowHeightLevel: progress.rowHeightLevel,
        assistanceMethod: progress.assistance,
        assistanceSetup: progress.assistanceSetups[progress.assistance],
        rowSetup: progress.rowSetup,
        variation: null,
      }],
    };
    return { prescriptions: { ...prescriptions, [activeDay]: easier.prescription }, recovery };
  }
  return { prescriptions, recovery: fresh.recovery };
}

export function applyRetestTransition(
  progress: Progress,
  max: number,
  now: number,
  workoutId: string,
  historyId: string,
): RetestTransition {
  if (!Number.isSafeInteger(max) || max < 0 || progress.history.some((entry) => entry.id === historyId)) {
    return { progress, outcome: "same", summary: "No retest changes were applied." };
  }
  const previousMax = progress.testedMax;
  const crossed = MILESTONE_SEQUENCE.filter((milestone) => milestone > previousMax && milestone <= max).at(-1) ?? null;
  const sameMax = max === previousMax;
  const oldRange = rangeForMax(previousMax);
  const newRange = rangeForMax(max);
  const samePlan = oldRange === newRange;
  const outcome: RetestOutcome = sameMax ? "same"
    : !samePlan ? "new-plan"
      : max > previousMax ? "higher-same-plan" : "lower-same-plan";
  const variationEnds = !compatibleVariation(progress, max, newRange);
  const summary = summaryFor(max, outcome, variationEnds);
  const retest: RetestEntry = {
    kind: "retest",
    id: historyId,
    completedAt: now,
    previousMax,
    newMax: max,
    milestoneCrossed: crossed,
    summary,
  };

  if (sameMax) {
    return {
      outcome,
      summary,
      progress: {
        ...progress,
        testedAt: now,
        retestDeferredUntil: null,
        plateauRetestEligible: countComparableSinceLastRetest(progress) >= 4,
        history: [retest, ...progress.history],
      },
    };
  }

  const fresh = createProgress(max, now, workoutId);
  const higher = max > previousMax;
  const structuralChange = !samePlan;
  const prescriptions = { ...fresh.prescriptions };
  let activeDay = structuralChange ? initialDay(max) : progress.activeDay;
  const adjacentMaintenanceBoundary = previousMax >= 30 && max === 29;

  if (!structuralChange) {
    for (const day of ["solo", "A", "B"] as const) {
      const current = progress.prescriptions[day];
      const completed = latestComparableDose(progress, day)?.prescription ?? null;
      const recovering = progress.recovery[day].length > 0;
      const source = recovering ? current : higher ? completed : current;
      prescriptions[day] = carriedDayPlan(max, day, source, higher && !recovering);
    }
    activeDay = progress.activeDay;
  } else if (adjacentMaintenanceBoundary) {
    for (const day of ["A", "B"] as const) {
      const current = progress.prescriptions[day];
      const completed = latestComparableDose(progress, day)?.prescription ?? null;
      const source = progress.recovery[day].length > 0 ? current : completed ?? current;
      if (!sameStructure(fresh.prescriptions[day], source)) continue;
      prescriptions[day] = carriedDayPlan(max, day, source, higher);
    }
  } else if (max <= 4 && previousMax <= 4 && max < previousMax) {
    prescriptions.solo = carriedDayPlan(max, "solo", progress.prescriptions.solo, false);
  } else if (previousMax <= 2 && max >= 3 && max <= 4) {
    const completed = latestComparableDose(progress, "solo")?.prescription;
    const assisted = completed?.exercises.find((exercise) => exercise.movement === "assisted");
    if (assisted && prescriptions.solo) {
      prescriptions.solo = {
        ...prescriptions.solo,
        exercises: prescriptions.solo.exercises.map((exercise) =>
          exercise.movement === "assisted" ? { ...exercise, targets: [...assisted.targets] } : exercise,
        ),
      };
    }
  }

  const checkins = { ...fresh.comfortableStreaks };
  let recovery = structuralChange ? fresh.recovery : recoveryForRetest(progress, max, prescriptions);
  if (structuralChange && adjacentMaintenanceBoundary) {
    for (const day of ["A", "B"] as const) {
      const carried = prescriptions[day];
      const freshPlan = fresh.prescriptions[day];
      if (!carried || !freshPlan || samePrescription(carried, freshPlan)) continue;
      recovery = {
        ...recovery,
        [day]: [{
          prescription: freshPlan,
          assistanceLevel: progress.assistanceLevel,
          rowHeightLevel: progress.rowHeightLevel,
          assistanceMethod: progress.assistance,
          assistanceSetup: progress.assistanceSetups[progress.assistance],
          rowSetup: progress.rowSetup,
          variation: null,
        }],
      };
    }
  }
  if (structuralChange && !adjacentMaintenanceBoundary) {
    const started = startNewStructuralRecovery(progress, fresh, activeDay, prescriptions);
    Object.assign(prescriptions, started.prescriptions);
    recovery = started.recovery;
  }
  const allOffers = samePlan ? progress.offers : [];
  const survivingOffers = allOffers.filter((offer) => {
    if (offer.kind === "lighter-week") return true;
    const current = prescriptions[offer.day];
    return Boolean(current && (offer.kind === "movement-choice"
      ? offer.choices.every((choice) => samePrescription(choice.source, current))
      : samePrescription(offer.source, current)));
  });
  for (const day of ["solo", "A", "B"] as const) {
    if (!samePrescription(progress.prescriptions[day], prescriptions[day])) checkins[day] = 0;
    if (!samePlan) checkins[day] = 0;
  }

  const variation = variationEnds ? null : progress.variation;
  const lastComparableDoses = higher
    ? progress.lastComparableDoses
    : retainDosesWithinPlan(progress.lastComparableDoses, prescriptions);
  const reset: Progress = {
    ...fresh,
    testedMax: max,
    testedAt: now,
    assistance: progress.assistance,
    assistanceLevel: progress.assistanceLevel,
    rowHeightLevel: progress.rowHeightLevel,
    assistanceSetups: progress.assistanceSetups,
    rowSetup: progress.rowSetup,
    prescriptions,
    comfortableStreaks: checkins,
    ceilingStreaks: samePlan ? progress.ceilingStreaks : fresh.ceilingStreaks,
    difficultStreak: progress.difficultStreak,
    offers: survivingOffers,
    acceptedAssistance: progress.acceptedAssistance,
    recovery,
    lastComparableDoses,
    variation,
    plateauRetestEligible: false,
    lighterWeekEndsAt: progress.lighterWeekEndsAt,
    retestDeferredUntil: null,
    activeDay,
    activeWorkout: prescriptions[activeDay] ? {
      id: workoutId,
      day: activeDay,
      openedAt: now,
      displayedPrescription: progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt
        ? lighterPrescription(prescriptions[activeDay]!) : prescriptions[activeDay]!,
      wasLighterWeek: progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt,
      displayedVariation: variation?.day === activeDay ? variation : null,
      assistanceMethod: progress.assistance,
      assistanceSetup: progress.assistanceSetups[progress.assistance],
      rowSetup: progress.rowSetup,
    } : null,
    confirmedHistoryId: null,
    history: [retest, ...progress.history],
  };
  return { progress: reset, outcome, summary };
}

export function previewRetest(progress: Progress, max: number, now = progress.testedAt, revision = 0): RetestPreview {
  const transition = applyRetestTransition(progress, max, now, "retest-preview-workout", "retest-preview-history");
  const underlying = transition.progress.prescriptions[transition.progress.activeDay];
  const wasLighterWeek = transition.progress.lighterWeekEndsAt !== null && now < transition.progress.lighterWeekEndsAt;
  return {
    previousMax: progress.testedMax,
    newMax: max,
    outcome: transition.outcome,
    summary: transition.summary
      .replace(`Recorded the same max of ${max}`, `The max will remain ${max}`)
      .replace(`Recorded ${max}`, `The max will be saved as ${max}`),
    baseTestedMax: progress.testedMax,
    baseTestedAt: progress.testedAt,
    baseRevision: revision,
    previewedAt: now,
    activeDay: transition.progress.activeDay,
    prescriptions: transition.progress.prescriptions,
    displayedPrescription: underlying ? (wasLighterWeek ? lighterPrescription(underlying) : underlying) : null,
    lighterWeekEndsAt: transition.progress.lighterWeekEndsAt,
    wasLighterWeek,
    variationEnds: Boolean(progress.variation && !transition.progress.variation),
  };
}

export function retestPlanLabel(prescription: Prescription | null): string {
  if (!prescription) return "No workout available";
  return prescription.exercises.map((exercise) => `${exercise.movement}: ${formatTargets(exercise.targets)}`).join(" · ");
}
