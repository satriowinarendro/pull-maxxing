import type { HistoryEntry, Progress, Prescription, RetestEntry, TrainingDay } from "./model";
import { beginnerStarterMovement, initialDay, initialPrescriptions, MILESTONE_SEQUENCE, SHORT_SET_SEQUENCE, formatTargets, lighterPrescription, nextEasierOffer } from "./program";
import { isComparableToCurrentPlan, isComparableWorkout } from "./results";
import { createProgress } from "./initialProgress";

type ComparableDose = NonNullable<Progress["lastComparableDoses"]["solo"]>;
type RetestOutcome = "same" | "higher-same-plan" | "lower-same-plan" | "new-plan";

export interface RetestTransition {
  progress: Progress;
  outcome: RetestOutcome;
  summary: string;
  prompt?: RetestEntry["prompt"];
}

/** The small, non-persisted slice of state that a retest preview depends on. */
export interface RetestContext {
  testedMax: number;
  testedAt: number;
  testCycle: number;
  activeDay: TrainingDay;
  lighterWeekEndsAt: number | null;
  prescriptions: Progress["prescriptions"];
  assistance: Progress["assistance"];
  assistanceLevel: number;
  rowHeightLevel: number;
  assistanceSetups: Progress["assistanceSetups"];
  rowSetup: string;
  activeWorkout: Progress["activeWorkout"];
  offers: Progress["offers"];
  acceptedAssistance: Progress["acceptedAssistance"];
  recovery: Progress["recovery"];
  lastComparableDoses: Progress["lastComparableDoses"];
  acceptedHarderSetups: Progress["acceptedHarderSetups"];
  testCycleDays: Progress["testCycleDays"];
  testCycleChanged: Progress["testCycleChanged"];
  comfortableStreaks: Progress["comfortableStreaks"];
  aboutRightStreaks: Progress["aboutRightStreaks"];
  ceilingStreaks: Progress["ceilingStreaks"];
  difficultStreak: number;
  historyLength: number;
  historyHeadId: string | null;
}

export function retestContext(progress: Progress): RetestContext {
  return {
    testedMax: progress.testedMax,
    testedAt: progress.testedAt,
    testCycle: progress.testCycle,
    activeDay: progress.activeDay,
    lighterWeekEndsAt: progress.lighterWeekEndsAt,
    prescriptions: progress.prescriptions,
    assistance: progress.assistance,
    assistanceLevel: progress.assistanceLevel,
    rowHeightLevel: progress.rowHeightLevel,
    assistanceSetups: progress.assistanceSetups,
    rowSetup: progress.rowSetup,
    activeWorkout: progress.activeWorkout,
    offers: progress.offers,
    acceptedAssistance: progress.acceptedAssistance,
    recovery: progress.recovery,
    lastComparableDoses: progress.lastComparableDoses,
    acceptedHarderSetups: progress.acceptedHarderSetups,
    testCycleDays: progress.testCycleDays,
    testCycleChanged: progress.testCycleChanged,
    comfortableStreaks: progress.comfortableStreaks,
    aboutRightStreaks: progress.aboutRightStreaks,
    ceilingStreaks: progress.ceilingStreaks,
    difficultStreak: progress.difficultStreak,
    historyLength: progress.history.length,
    historyHeadId: progress.history[0]?.id ?? null,
  };
}

export function matchesRetestContext(progress: Progress, expected: RetestContext): boolean {
  return JSON.stringify(retestContext(progress)) === JSON.stringify(expected);
}

export interface RetestPreview {
  expectedContext: RetestContext;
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
  prompt?: RetestEntry["prompt"];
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

type WorkoutHistoryEntry = Extract<HistoryEntry, { kind: "workout" }>;

function workoutsSinceRetest(progress: Progress): WorkoutHistoryEntry[] {
  const lastRetestIndex = progress.history.findIndex((entry) => entry.kind === "retest");
  const sinceRetest = lastRetestIndex < 0 ? progress.history : progress.history.slice(0, lastRetestIndex);
  return sinceRetest.filter((entry): entry is WorkoutHistoryEntry => entry.kind === "workout" && entry.testCycle === progress.testCycle);
}

function sameRelevantSetup(left: WorkoutHistoryEntry | ComparableDose, right: WorkoutHistoryEntry | ComparableDose): boolean {
  const leftPrescription = left.prescription;
  const rightPrescription = right.prescription;
  const leftAssisted = leftPrescription.exercises.some((exercise) => exercise.movement === "assisted");
  const rightAssisted = rightPrescription.exercises.some((exercise) => exercise.movement === "assisted");
  if (leftAssisted !== rightAssisted) return false;
  if (leftAssisted
    && (left.assistanceMethod !== right.assistanceMethod || left.assistanceSetup !== right.assistanceSetup
      || left.assistanceLevel !== right.assistanceLevel)) return false;
  const leftRows = leftPrescription.exercises.some((exercise) => exercise.movement === "rows");
  const rightRows = rightPrescription.exercises.some((exercise) => exercise.movement === "rows");
  if (leftRows !== rightRows) return false;
  if (leftRows
    && (left.rowSetup !== right.rowSetup || left.rowHeightLevel !== right.rowHeightLevel)) return false;
  return true;
}

function doseFromEntry(progress: Progress, entry: WorkoutHistoryEntry): ComparableDose {
  return {
    prescription: entry.prescription,
    feedback: entry.outcome.kind === "about-right" ? "about-right" : "comfortable",
    completedAt: entry.completedAt,
    assistanceMethod: entry.assistanceMethod ?? progress.assistance,
    assistanceSetup: entry.assistanceSetup ?? progress.assistanceSetups[progress.assistance],
    rowSetup: entry.rowSetup ?? progress.rowSetup,
    assistanceLevel: entry.assistanceLevel,
    rowHeightLevel: entry.rowHeightLevel,
  };
}

function latestComparableDose(progress: Progress, day: TrainingDay): ComparableDose | null {
  for (const entry of workoutsSinceRetest(progress)) {
    if (entry.day === day && isComparableWorkout(entry) && isComparableToCurrentPlan(entry, progress)) {
      return doseFromEntry(progress, entry);
    }
  }
  const fallback = progress.lastComparableDoses[day];
  const current = progress.prescriptions[day];
  if (!fallback || !current || fallback.prescription.exercises.length !== current.exercises.length
    || !fallback.prescription.exercises.every((exercise, index) => current.exercises[index]?.movement === exercise.movement)) return null;
  if (current.exercises.some((exercise) => exercise.movement === "assisted")
    && (fallback.assistanceMethod !== progress.assistance || fallback.assistanceSetup !== progress.assistanceSetups[progress.assistance]
      || fallback.assistanceLevel !== progress.assistanceLevel)) return null;
  if (current.exercises.some((exercise) => exercise.movement === "rows")
    && (fallback.rowSetup !== progress.rowSetup || fallback.rowHeightLevel !== progress.rowHeightLevel)) return null;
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

function sameCycleBaseline(entry: WorkoutHistoryEntry, progress: Progress): boolean {
  const baseline = progress.testCycleDays[entry.day];
  const plan = baseline.prescription;
  if (!plan || progress.testCycleChanged[entry.day] || entry.testCycle !== progress.testCycle
    || !isComparableWorkout(entry) || !samePrescription(entry.prescription, plan)) return false;
  if (plan.exercises.some((exercise) => exercise.movement === "assisted")
    && (entry.assistanceMethod !== baseline.assistanceMethod || entry.assistanceSetup !== baseline.assistanceSetup
      || entry.assistanceLevel !== baseline.assistanceLevel)) return false;
  if (plan.exercises.some((exercise) => exercise.movement === "rows")
    && (entry.rowSetup !== baseline.rowSetup || entry.rowHeightLevel !== baseline.rowHeightLevel)) return false;
  return true;
}

function doseHasMoreWork(before: Prescription, after: Prescription): boolean {
  if (!sameStructure(before, after)) return false;
  let more = false;
  for (const [index, prior] of before.exercises.entries()) {
    const next = after.exercises[index];
    if (!next || next.targets.length < prior.targets.length) return false;
    for (const [targetIndex, reps] of prior.targets.entries()) {
      const newReps = next.targets[targetIndex];
      if (newReps === undefined || newReps < reps) return false;
      if (newReps > reps) more = true;
    }
    if (next.targets.slice(prior.targets.length).some((reps) => reps > 0)) more = true;
  }
  return more;
}

function completedDoseEvidence(progress: Progress): Extract<NonNullable<RetestEntry["prompt"]>, { kind: "repeatable-work" }> | null {
  const entries = workoutsSinceRetest(progress);
  for (let index = 0; index < entries.length; index += 1) {
    const after = entries[index]!;
    if (!isComparableWorkout(after) || !isComparableToCurrentPlan(after, progress)) continue;
    const setupProof = after.acceptedHarderSetup;
    if (setupProof && samePrescription(after.prescription, setupProof.entryPrescription)) {
      const isStillCurrent = setupProof.movement === "assisted"
        ? progress.prescriptions[after.day]?.exercises.some((exercise) => exercise.movement === "assisted") === true
          && progress.assistance === setupProof.newMethod
          && progress.assistanceSetups[progress.assistance] === setupProof.newSetup
          && progress.assistanceLevel === setupProof.newLevel
        : progress.prescriptions[after.day]?.exercises.some((exercise) => exercise.movement === "rows") === true
          && progress.rowSetup === setupProof.newSetup
          && progress.rowHeightLevel === setupProof.newLevel;
      if (isStillCurrent) {
        return {
          kind: "repeatable-work",
          day: after.day,
          before: setupProof.previousPrescription,
          after: after.prescription,
          evidence: {
            kind: "accepted-harder-setup",
            movement: setupProof.movement,
            previousSetup: setupProof.previousSetup,
            newSetup: setupProof.newSetup,
            previousLevel: setupProof.previousLevel,
            newLevel: setupProof.newLevel,
          },
        };
      }
    }
    const earlier = entries.slice(index + 1).find((candidate) => candidate.day === after.day
      && isComparableWorkout(candidate) && sameRelevantSetup(candidate, after));
    const baseline = progress.testCycleDays[after.day].completedDose;
    const before = earlier ?? (baseline && sameRelevantSetup(baseline, after) ? baseline : null);
    if (before && doseHasMoreWork(before.prescription, after.prescription)) {
      return {
        kind: "repeatable-work",
        day: after.day,
        before: before.prescription,
        after: after.prescription,
        evidence: { kind: "completed-dose-step" },
      };
    }
  }
  return null;
}

function unchangedWorkoutEvidence(progress: Progress, now: number): boolean {
  const currentCycleEntries = workoutsSinceRetest(progress);
  if (progress.testedMax >= 30 || progress.testCycleChanged.solo || progress.testCycleChanged.A || progress.testCycleChanged.B
    || progress.recovery.solo.length > 0 || progress.recovery.A.length > 0 || progress.recovery.B.length > 0
    || progress.offers.length > 0 || (progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt)
    || currentCycleEntries.some((entry) => entry.capNotice === true)) return false;
  const entries = workoutsSinceRetest(progress).filter((entry) => sameCycleBaseline(entry, progress));
  if (entries.length < 4) return false;
  const scheduledDays = (["solo", "A", "B"] as const).filter((day) => progress.testCycleDays[day].prescription !== null);
  return scheduledDays.length > 0 && scheduledDays.every((day) => entries.some((entry) => entry.day === day));
}

function retestPrompt(progress: Progress, max: number, sameMax: boolean, now: number): RetestEntry["prompt"] {
  if (!sameMax || max >= 30 || progress.offers.length > 0
    || (progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt)
    || progress.recovery.solo.length > 0 || progress.recovery.A.length > 0 || progress.recovery.B.length > 0
    || workoutsSinceRetest(progress).some((entry) => entry.capNotice === true)) return undefined;
  return completedDoseEvidence(progress) ?? (unchangedWorkoutEvidence(progress, now) ? { kind: "unchanged-workout" } : undefined);
}

function cycleBaseline(
  progress: Progress,
  prescriptions: Progress["prescriptions"],
  completedDoses: Progress["lastComparableDoses"],
): Progress["testCycleDays"] {
  return Object.fromEntries((["solo", "A", "B"] as const).map((day) => [day, {
    prescription: prescriptions[day],
    assistanceMethod: progress.assistance,
    assistanceSetup: progress.assistanceSetups[progress.assistance],
    rowSetup: progress.rowSetup,
    assistanceLevel: progress.assistanceLevel,
    rowHeightLevel: progress.rowHeightLevel,
    completedDose: completedDoses[day],
  }])) as Progress["testCycleDays"];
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

function clampReturnPrescription(
  max: number,
  day: TrainingDay,
  prescription: Prescription,
): Prescription | null {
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

function summaryFor(max: number, outcome: RetestOutcome): string {
  let summary: string;
  if (max >= 30 && outcome !== "same") {
    summary = `Recorded ${max}. Your goal is now maintaining repeatable work: Day A uses a fresh longer set and Day B builds shorter-set volume.`;
  } else if (outcome === "same") {
    summary = `Recorded the same max of ${max}. Your current workout and recovery stay in place.`;
  } else if (outcome === "higher-same-plan") {
    summary = `Recorded ${max}. Completed, comparable work carries forward within the new limits.`;
  } else if (outcome === "lower-same-plan") {
    summary = `Recorded ${max}. Your plan returns to the easier of the new entry and your current comparable dose.`;
  } else {
    summary = `Recorded ${max}. Your workout structure changes, so today’s plan starts from the new entry.`;
  }
  return summary;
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
  const summary = summaryFor(max, outcome);
  const prompt = retestPrompt(progress, max, sameMax, now);
  const nextTestCycle = progress.testCycle + 1;
  const retest: RetestEntry = {
    kind: "retest",
    id: historyId,
    completedAt: now,
    previousMax,
    newMax: max,
    milestoneCrossed: crossed,
    summary,
    testCycle: nextTestCycle,
    ...(prompt ? { prompt } : {}),
  };

  if (sameMax) {
    const testCycleDays = cycleBaseline(progress, progress.prescriptions, progress.lastComparableDoses);
    const wasLighterWeek = progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt;
    const prescription = progress.prescriptions[progress.activeDay];
    const targetReps = MILESTONE_SEQUENCE.find((milestone) => milestone > max);
    const target = targetReps === undefined ? { kind: "maintenance" as const } : { kind: "milestone" as const, reps: targetReps };
    return {
      outcome,
      summary,
      ...(prompt ? { prompt } : {}),
      progress: {
        ...progress,
        testedAt: now,
        testCycle: nextTestCycle,
        testCycleDays,
        testCycleChanged: { solo: false, A: false, B: false },
        comfortableStreaks: { solo: 0, A: 0, B: 0 },
        aboutRightStreaks: { solo: 0, A: 0, B: 0 },
        ceilingStreaks: { solo: 0, A: 0, B: 0 },
        difficultStreak: 0,
        acceptedHarderSetups: { solo: null, A: null, B: null },
        undoReceipt: null,
        activeWorkout: prescription ? {
          id: workoutId,
          day: progress.activeDay,
          openedAt: now,
          testedMax: max,
          target,
          testCycle: nextTestCycle,
          displayedPrescription: wasLighterWeek ? lighterPrescription(prescription) : prescription,
          wasLighterWeek,
          assistanceMethod: progress.assistance,
          assistanceSetup: progress.assistanceSetups[progress.assistance],
          rowSetup: progress.rowSetup,
          assistanceLevel: progress.assistanceLevel,
          rowHeightLevel: progress.rowHeightLevel,
          acceptedHarderSetup: null,
        } : null,
        confirmedHistoryId: null,
        retestDeferredUntil: null,
        history: [retest, ...progress.history],
      },
    };
  }

  const fresh = createProgress(max, now, workoutId);
  const higher = max > previousMax;
  const structuralChange = !samePlan;
  const prescriptions = { ...fresh.prescriptions };
  const selectedBeginnerPlan = samePlan && max <= 2 && beginnerStarterMovement(progress.prescriptions.solo)
    ? progress.prescriptions.solo
    : null;
  let activeDay = structuralChange ? initialDay(max) : progress.activeDay;
  const adjacentMaintenanceBoundary = previousMax >= 30 && max === 29;

  if (!structuralChange) {
    for (const day of ["solo", "A", "B"] as const) {
      const current = progress.prescriptions[day];
      const completed = latestComparableDose(progress, day)?.prescription ?? null;
      const recovering = progress.recovery[day].length > 0;
      const source = recovering ? current : higher ? completed : current;
      prescriptions[day] = day === "solo" && selectedBeginnerPlan
        ? selectedBeginnerPlan
        : carriedDayPlan(max, day, source, higher && !recovering);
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
  let recovery = structuralChange ? fresh.recovery
    : selectedBeginnerPlan ? progress.recovery
      : recoveryForRetest(progress, max, prescriptions);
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

  const lastComparableDoses = higher
    ? progress.lastComparableDoses
    : retainDosesWithinPlan(progress.lastComparableDoses, prescriptions);
  const testCycleDays = cycleBaseline(progress, prescriptions, lastComparableDoses);
  const lighterWeekEndsAt = progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt
    ? progress.lighterWeekEndsAt : null;
  const activePrescription = prescriptions[activeDay];
  const beginnerMovement = selectedBeginnerPlan
    ? beginnerStarterMovement(selectedBeginnerPlan) ?? progress.beginnerMovement
    : samePlan ? progress.beginnerMovement : fresh.beginnerMovement;
  const beginnerPlans: Progress["beginnerPlans"] = samePlan ? { ...progress.beginnerPlans } : { ...fresh.beginnerPlans };
  if (beginnerMovement && selectedBeginnerPlan) {
    beginnerPlans[beginnerMovement] = selectedBeginnerPlan;
  }
  const beginnerRowSetup = samePlan
    ? beginnerMovement === "rows" ? progress.beginnerRowSetup ?? progress.rowSetup : progress.beginnerRowSetup
    : fresh.beginnerRowSetup;
  const targetReps = MILESTONE_SEQUENCE.find((milestone) => milestone > max);
  const target = targetReps === undefined ? { kind: "maintenance" as const } : { kind: "milestone" as const, reps: targetReps };
  const wasLighterWeek = lighterWeekEndsAt !== null;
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
    aboutRightStreaks: { solo: 0, A: 0, B: 0 },
    ceilingStreaks: { solo: 0, A: 0, B: 0 },
    difficultStreak: 0,
    offers: survivingOffers,
    acceptedAssistance: progress.acceptedAssistance,
    recovery,
    lastComparableDoses,
    acceptedHarderSetups: { solo: null, A: null, B: null },
    testCycle: nextTestCycle,
    testCycleDays,
    testCycleChanged: { solo: false, A: false, B: false },
    undoReceipt: null,
    lighterWeekEndsAt,
    retestDeferredUntil: null,
    activeDay,
    activeWorkout: activePrescription ? {
      id: workoutId,
      day: activeDay,
      openedAt: now,
      testedMax: max,
      target,
      testCycle: nextTestCycle,
      displayedPrescription: wasLighterWeek ? lighterPrescription(activePrescription) : activePrescription,
      wasLighterWeek,
      assistanceMethod: progress.assistance,
      assistanceSetup: progress.assistanceSetups[progress.assistance],
      rowSetup: progress.rowSetup,
      assistanceLevel: progress.assistanceLevel,
      rowHeightLevel: progress.rowHeightLevel,
      acceptedHarderSetup: null,
    } : null,
    beginnerMovement,
    beginnerPlans,
    beginnerRowSetup,
    beginnerStarterOffer: samePlan ? progress.beginnerStarterOffer : fresh.beginnerStarterOffer,
    confirmedHistoryId: null,
    history: [retest, ...progress.history],
  };
  return { progress: reset, outcome, summary, ...(prompt ? { prompt } : {}) };
}

export function previewRetest(progress: Progress, max: number, now = progress.testedAt, revision = 0): RetestPreview {
  const transition = applyRetestTransition(progress, max, now, "retest-preview-workout", "retest-preview-history");
  const underlying = transition.progress.prescriptions[transition.progress.activeDay];
  const wasLighterWeek = transition.progress.lighterWeekEndsAt !== null && now < transition.progress.lighterWeekEndsAt;
  return {
    expectedContext: retestContext(progress),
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
    ...(transition.prompt ? { prompt: transition.prompt } : {}),
  };
}

export function retestPlanLabel(prescription: Prescription | null): string {
  if (!prescription) return "No workout available";
  return prescription.exercises.map((exercise) => `${exercise.movement}: ${formatTargets(exercise.targets)}`).join(" · ");
}
