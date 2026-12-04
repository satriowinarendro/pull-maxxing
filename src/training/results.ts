import {
  LoggedExerciseResultSchema,
  type LoggedExerciseResult,
  type Progress,
  type Prescription,
  type WorkoutEntry,
} from "./model";

export function normalizeWorkoutResults(
  prescription: Prescription,
  results: readonly LoggedExerciseResult[] | undefined,
): LoggedExerciseResult[] | undefined {
  if (!results) return undefined;
  const allowed = new Set(prescription.exercises.map((exercise) => exercise.movement));
  const seen = new Set<string>();
  const normalized: LoggedExerciseResult[] = [];
  for (const result of results) {
    const parsed = LoggedExerciseResultSchema.safeParse(result);
    if (!parsed.success || !allowed.has(parsed.data.movement) || seen.has(parsed.data.movement)) return undefined;
    seen.add(parsed.data.movement);
    normalized.push(parsed.data);
  }
  return normalized.length > 0 ? normalized : undefined;
}

export function isComparableWorkout(entry: WorkoutEntry, progress: Progress): boolean {
  if (!entry.completionConfirmed || entry.wasLighterWeek || entry.variation || !["comfortable", "about-right"].includes(entry.feedback)) return false;
  if (!entry.results) return true;

  for (const result of entry.results) {
    const exercise = entry.exercises.find((candidate) => candidate.movement === result.movement);
    if (!exercise || result.substitutedWith) return false;
    if (result.actualSets) {
      if (result.actualSets.length !== exercise.sets.length) return false;
      const matches = result.actualSets.every((set, index) =>
        !set.skipped && set.reps === exercise.sets[index] && (set.assistedReps ?? 0) === 0,
      );
      if (!matches) return false;
    }
    if (exercise.movement === "assisted") {
      if (result.supportMethod && result.supportMethod !== (entry.assistanceMethod ?? progress.assistance)) return false;
      if (result.supportSetup && result.supportSetup !== (entry.assistanceSetup ?? progress.assistanceSetups[progress.assistance])) return false;
    }
    if (exercise.movement === "rows" && result.rowSetup && result.rowSetup !== (entry.rowSetup ?? progress.rowSetup)) return false;
    if (result.weighted || result.timedReps) return false;
    if (result.negativeControl?.some((controlled) => !controlled)) return false;
  }
  return true;
}

export function isComparableToCurrentPlan(entry: WorkoutEntry, progress: Progress): boolean {
  const current = progress.prescriptions[entry.day];
  if (!current || current.exercises.length !== entry.exercises.length) return false;
  const sameDose = current.exercises.every((exercise, index) => {
    const logged = entry.exercises[index];
    return logged?.movement === exercise.movement
      && logged.sets.length === exercise.targets.length
      && logged.sets.every((target, targetIndex) => target === exercise.targets[targetIndex]);
  });
  if (!sameDose) return false;
  if (current.exercises.some((exercise) => exercise.movement === "assisted")) {
    if ((entry.assistanceMethod ?? progress.assistance) !== progress.assistance) return false;
    if ((entry.assistanceSetup ?? progress.assistanceSetups[entry.assistanceMethod ?? progress.assistance])
      !== progress.assistanceSetups[progress.assistance]) return false;
  }
  if (current.exercises.some((exercise) => exercise.movement === "rows")
    && (entry.rowSetup ?? progress.rowSetup) !== progress.rowSetup) return false;
  return true;
}

export function isFullConfirmedWorkout(entry: WorkoutEntry): boolean {
  if (!entry.completionConfirmed || entry.wasLighterWeek || !["comfortable", "about-right"].includes(entry.feedback)) return false;
  for (const result of entry.results ?? []) {
    const exercise = entry.exercises.find((candidate) => candidate.movement === result.movement);
    if (!exercise || result.substitutedWith) return false;
    if (result.actualSets && (result.actualSets.length !== exercise.sets.length
      || result.actualSets.some((set, index) => set.skipped || set.reps + (set.assistedReps ?? 0) !== exercise.sets[index]))) return false;
    if (result.weighted && !result.weighted.completed) return false;
    if (result.timedReps?.some((reps, index) => reps !== null && reps < (exercise.sets[index] ?? 0))) return false;
    if (result.skippedIntervals?.some((count) => count > 0)) return false;
    if (result.negativeControl?.some((controlled) => !controlled)) return false;
  }
  return true;
}

export function recordComparableDose(progress: Progress, entry: WorkoutEntry): Progress["lastComparableDoses"]["solo"] {
  if (!isComparableWorkout(entry, progress)) return null;
  return {
    prescription: {
      day: entry.day,
      exercises: entry.exercises.map(({ movement, sets }) => ({ movement, targets: [...sets] })),
    },
    feedback: entry.feedback as "comfortable" | "about-right",
    completedAt: entry.completedAt,
    assistanceMethod: entry.assistanceMethod ?? progress.assistance,
    assistanceSetup: entry.assistanceSetup ?? progress.assistanceSetups[progress.assistance],
    rowSetup: entry.rowSetup ?? progress.rowSetup,
  };
}
