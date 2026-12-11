import type {
  AcceptedHarderSetup,
  ActiveWorkout,
  AssistanceMethod,
  BeginnerStarter,
  Movement,
  Offer,
  Prescription,
  Progress,
  TrainingDay,
  WorkoutTarget,
  WorkoutOutcome,
  WorkoutEntry,
} from "./model";
import { isAlternatingPlan, prescriptionFor } from "./model";
import { BEGINNER_ROW_STARTER_SETUP, beginnerStarterMovement, beginnerStarterPrescription, lighterPrescription, nextEasierOffer, nextHarderOffers, nextMilestone } from "./program";
import { createProgress } from "./initialProgress";
import { applyRetestTransition, matchesRetestContext, type RetestContext } from "./retests";
import { isComparableToCurrentPlan, isComparableWorkout, recordComparableDose } from "./results";

export { createProgress };
export const DAY_MS = 24 * 60 * 60 * 1000;

export interface DisplayedWorkout {
  prescription: Prescription;
  wasLighterWeek: boolean;
  assistanceMethod: AssistanceMethod;
  assistanceSetup: string;
  rowSetup: string;
  assistanceLevel: number;
  rowHeightLevel: number;
}

type OfferChoice = Extract<Offer, { kind: "movement-choice" }>["choices"][number];

export type ApplySetupChangeAction =
  | { type: "APPLY_SETUP_CHANGE"; movement: "assisted"; method: AssistanceMethod; setup: string; expectedContext: RetestContext; sourceEventId: string; sourceDay: TrainingDay; previewedAt: number; now: number }
  | { type: "APPLY_SETUP_CHANGE"; movement: "rows"; setup: string; expectedContext: RetestContext; sourceEventId: string; sourceDay: TrainingDay; previewedAt: number; now: number };

export type TrainingAction =
  | { type: "OPEN_WORKOUT"; id: string; now: number; day?: TrainingDay }
  | { type: "SWITCH_DAY"; day: TrainingDay; now: number }
  | { type: "SET_BEGINNER_MOVEMENT"; movement: BeginnerStarter; expectedWorkoutId: string | null; now: number }
  | { type: "DISMISS_BEGINNER_STARTER_OFFER" }
  | { type: "SET_ASSISTANCE"; method: AssistanceMethod }
  | { type: "SET_ASSISTANCE_SETUP"; method: AssistanceMethod; setup: string }
  | { type: "SET_ROW_SETUP"; setup: string }
  | ApplySetupChangeAction
  | {
      type: "CHECK_IN";
      workoutId: string;
      day: TrainingDay;
      outcome: WorkoutOutcome;
      now: number;
      historyId: string;
      offerId: string;
      expected: ActiveWorkout;
    }
  | { type: "UNDO_CHECK_IN"; eventId: string }
  | { type: "ACCEPT_OFFER"; offerId: string; now: number; movement?: Movement; choiceKind?: "sets" | "assistance"; choiceId?: string; setup?: string }
  | { type: "APPLY_EASIER_PREVIEW"; offer: Offer; expectedContext: RetestContext; now: number; setup?: string }
  | { type: "DECLINE_OFFER"; offerId: string }
  | { type: "DISMISS_ASSISTANCE" }
  | { type: "DEFER_RETEST"; now: number }
  | { type: "RETEST"; max: number; now: number; previewedAt: number; workoutId: string; historyId: string; expectedRevision: number; expectedContext: RetestContext };

function removeDayOffer(offers: Offer[], day: TrainingDay): Offer[] {
  return offers.filter((offer) => offer.kind === "lighter-week" || offer.day !== day);
}

function replaceOfferForDay(offers: Offer[], next: Offer): Offer[] {
  if (next.kind === "lighter-week") return [next];
  const lighterWeek = offers.find((offer) => offer.kind === "lighter-week");
  if (lighterWeek) return [lighterWeek];
  return [...removeDayOffer(offers, next.day), next];
}

function removeMovementOffers(offers: Offer[], movement: Movement): Offer[] {
  return offers.filter((offer) => {
    if (offer.kind === "lighter-week") return true;
    if (offer.kind === "movement-choice") return !offer.choices.some((choice) => choice.movement === movement);
    return offer.movement !== movement;
  });
}

function markCycleChanged(progress: Progress, days: readonly TrainingDay[]): Progress {
  const testCycleChanged = { ...progress.testCycleChanged };
  const comfortableStreaks = { ...progress.comfortableStreaks };
  const aboutRightStreaks = { ...progress.aboutRightStreaks };
  const ceilingStreaks = { ...progress.ceilingStreaks };
  const acceptedHarderSetups = { ...progress.acceptedHarderSetups };
  for (const day of days) {
    testCycleChanged[day] = true;
    comfortableStreaks[day] = 0;
    aboutRightStreaks[day] = 0;
    ceilingStreaks[day] = 0;
    acceptedHarderSetups[day] = null;
  }
  return { ...progress, testCycleChanged, comfortableStreaks, aboutRightStreaks, ceilingStreaks, acceptedHarderSetups };
}

function markAssistancePreferenceChanged(progress: Progress, days: readonly TrainingDay[]): Progress {
  const changed = markCycleChanged(progress, days);
  return { ...changed, comfortableStreaks: progress.comfortableStreaks };
}

function clampRecoveryForSetup(progress: Progress, recovery: Progress["recovery"], movement: "assisted" | "rows"): Progress["recovery"] {
  const next = { ...recovery };
  for (const day of ["solo", "A", "B"] as const) {
    const current = progress.prescriptions[day];
    if (!current?.exercises.some((exercise) => exercise.movement === movement)) continue;
    const currentExercise = current.exercises.find((exercise) => exercise.movement === movement);
    next[day] = recovery[day].map((step) => ({
      ...step,
      prescription: {
        ...step.prescription,
        exercises: step.prescription.exercises.map((exercise) => exercise.movement === movement && currentExercise ? currentExercise : exercise),
      },
      ...(movement === "assisted" ? {
        assistanceMethod: progress.assistance,
        assistanceSetup: progress.assistanceSetups[progress.assistance],
        assistanceLevel: progress.assistanceLevel,
      } : {
        rowSetup: progress.rowSetup,
        rowHeightLevel: progress.rowHeightLevel,
      }),
    }));
  }
  return next;
}

function withExpiredLighterWeek(progress: Progress, now: number): Progress {
  return progress.lighterWeekEndsAt !== null && now >= progress.lighterWeekEndsAt
    ? { ...progress, lighterWeekEndsAt: null }
    : progress;
}

function currentLoggedPrescription(progress: Progress, day: TrainingDay, lighter: boolean): Prescription | null {
  const prescription = prescriptionFor(progress, day);
  if (!prescription) return null;
  return lighter ? lighterPrescription(prescription) : prescription;
}

function workoutSnapshot(progress: Progress, day: TrainingDay, now: number) {
  const wasLighterWeek = progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt;
  return {
    testedMax: progress.testedMax,
    target: workoutTarget(progress.testedMax),
    testCycle: progress.testCycle,
    displayedPrescription: currentLoggedPrescription(progress, day, wasLighterWeek)!,
    wasLighterWeek,
    assistanceMethod: progress.assistance,
    assistanceSetup: progress.assistanceSetups[progress.assistance],
    rowSetup: progress.rowSetup,
    assistanceLevel: progress.assistanceLevel,
    rowHeightLevel: progress.rowHeightLevel,
    acceptedHarderSetup: progress.acceptedHarderSetups[day],
  };
}

function setBeginnerMovement(progress: Progress, movement: BeginnerStarter, expectedWorkoutId: string | null, now: number): Progress {
  if (progress.testedMax > 2) return progress;
  const active = progress.activeWorkout;
  if (expectedWorkoutId === null) {
    if (active !== null || !progress.beginnerStarterOffer) return progress;
  } else if (!active || active.id !== expectedWorkoutId || active.day !== "solo"
    || beginnerStarterMovement(active.displayedPrescription) === movement) {
    return progress;
  }

  const plans = { ...progress.beginnerPlans };
  const currentPlan = progress.prescriptions.solo;
  const currentMovement = active
    ? beginnerStarterMovement(active.displayedPrescription) ?? beginnerStarterMovement(currentPlan)
    : beginnerStarterMovement(currentPlan) ?? progress.beginnerMovement;
  if (currentMovement && beginnerStarterMovement(currentPlan) === currentMovement) {
    plans[currentMovement] = currentPlan!;
  }
  const savedPlan = plans[movement];
  const selectedPlan = savedPlan ?? beginnerStarterPrescription(movement);
  plans[movement] = selectedPlan;
  const beginnerRowSetup = movement === "rows"
    ? progress.beginnerRowSetup ?? (savedPlan ? progress.rowSetup : BEGINNER_ROW_STARTER_SETUP)
    : currentMovement === "rows" ? progress.rowSetup : progress.beginnerRowSetup;
  const changed = markCycleChanged(progress, ["solo"]);
  const next = {
    ...changed,
    beginnerMovement: movement,
    beginnerPlans: plans,
    beginnerRowSetup,
    rowSetup: movement === "rows" ? beginnerRowSetup ?? BEGINNER_ROW_STARTER_SETUP : progress.rowSetup,
    beginnerStarterOffer: false,
    prescriptions: { ...progress.prescriptions, solo: selectedPlan },
    recovery: { ...progress.recovery, solo: [] },
    offers: removeDayOffer(progress.offers, "solo"),
  };
  return active ? syncActiveWorkout(next, now) : next;
}

function syncActiveWorkout(progress: Progress, now: number): Progress {
  const active = progress.activeWorkout;
  if (!active) return progress;
  const snapshot = workoutSnapshot(progress, active.day, now);
  if (samePrescription(active.displayedPrescription, snapshot.displayedPrescription)
    && active.wasLighterWeek === snapshot.wasLighterWeek
    && active.testedMax === snapshot.testedMax
    && canonicalJson(active.target) === canonicalJson(snapshot.target)
    && active.testCycle === snapshot.testCycle
    && active.assistanceMethod === snapshot.assistanceMethod
    && active.assistanceSetup === snapshot.assistanceSetup
    && active.rowSetup === snapshot.rowSetup
    && active.assistanceLevel === snapshot.assistanceLevel
    && active.rowHeightLevel === snapshot.rowHeightLevel
    && canonicalJson(active.acceptedHarderSetup) === canonicalJson(snapshot.acceptedHarderSetup)) return progress;
  return { ...progress, activeWorkout: { ...active, ...snapshot } };
}

function workoutTarget(testedMax: number): WorkoutTarget {
  const milestone = nextMilestone(testedMax);
  return milestone === null ? { kind: "maintenance" } : { kind: "milestone", reps: milestone };
}

function makeHistoryEntry(
  workout: ActiveWorkout,
  action: Extract<TrainingAction, { type: "CHECK_IN" }>,
): WorkoutEntry {
  const acceptedHarderSetup = action.outcome.completion === "as-planned" && !workout.wasLighterWeek
    ? workout.acceptedHarderSetup ?? undefined : undefined;
  const entry: WorkoutEntry = {
    kind: "workout",
    id: action.historyId,
    workoutId: action.workoutId,
    completedAt: action.now,
    day: workout.day,
    testedMax: workout.testedMax,
    target: workout.target,
    prescription: workout.displayedPrescription,
    testCycle: workout.testCycle,
    outcome: action.outcome,
    wasLighterWeek: workout.wasLighterWeek,
    assistanceLevel: workout.assistanceLevel,
    rowHeightLevel: workout.rowHeightLevel,
    assistanceMethod: workout.assistanceMethod,
    assistanceSetup: workout.assistanceSetup,
    rowSetup: workout.rowSetup,
    acceptedHarderSetup,
  };
  return entry;
}

function offerFromHarder(progress: Progress, day: TrainingDay, now: number, id: string): Offer | null {
  const source = progress.prescriptions[day];
  if (!source) return null;
  const candidates = nextHarderOffers(progress, day);
  if (candidates.length === 0) return null;
  const preferredMovement = progress.testedMax <= 2 ? "assisted"
    : progress.testedMax <= 4 ? "strict" : candidates[0]!.movement;
  const choices: OfferChoice[] = candidates.map((next, index) => next.kind === "sets"
    ? {
        kind: "sets",
        choiceId: `sets:${next.movement}:${index}`,
        movement: next.movement,
        source,
        prescription: next.prescription,
        ...(next.assistanceLevel === undefined ? {} : { assistanceLevel: next.assistanceLevel }),
        ...(next.rowHeightLevel === undefined ? {} : {
          rowHeightLevel: next.rowHeightLevel,
          sourceRowSetup: progress.rowSetup,
        }),
      }
    : {
        kind: "assistance",
        choiceId: `assistance:progression:${index}`,
        movement: "assisted",
        source,
        method: progress.assistance,
        sourceMethod: progress.assistance,
        direction: "less",
        targets: next.targets,
        sourceSetup: progress.assistanceSetups[progress.assistance],
        reason: "progression",
        assistanceLevel: next.assistanceLevel,
      });
  if (choices.length > 1) {
    const selected = choices.find((choice) => choice.movement === preferredMovement) ?? choices[0]!;
    return {
      id,
      kind: "movement-choice",
      day,
      selectedMovement: selected.movement,
      selectedChoiceId: selected.choiceId,
      choices,
      reason: "progression",
      createdAt: now,
    };
  }
  const choice = choices[0]!;
  if (choice.kind === "sets") {
    return {
      id,
      kind: "sets",
      day,
      movement: choice.movement,
      source,
      prescription: choice.prescription,
      reason: "progression",
      assistanceLevel: choice.assistanceLevel,
      rowHeightLevel: choice.rowHeightLevel,
      sourceRowSetup: choice.sourceRowSetup,
      createdAt: now,
    };
  }
  return { id, ...choice, day, createdAt: now };
}

function offerFromEasier(progress: Progress, day: TrainingDay, now: number, id: string, movement?: Movement): Offer | null {
  const source = progress.prescriptions[day];
  if (!source) return null;
  const next = nextEasierOffer(progress, day, movement);
  if (!next) return null;
  if (next.kind === "sets") {
    return {
      id,
      kind: "sets",
      day,
      movement: next.movement,
      source,
      prescription: next.prescription,
      reason: "difficult",
      ...(next.movement === "rows" ? { sourceRowSetup: progress.rowSetup } : {}),
      createdAt: now,
    };
  }
  return {
    id,
    kind: "assistance",
    day,
    movement: "assisted",
    method: progress.assistance,
    sourceMethod: progress.assistance,
    direction: "more",
    source,
    sourceSetup: progress.assistanceSetups[progress.assistance],
    targets: next.targets,
    assistanceLevel: next.assistanceLevel,
    reason: "difficult",
    createdAt: now,
  };
}

export function previewEasierOffer(progress: Progress, day: TrainingDay, now: number, id: string): Offer | null {
  if (progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt) return null;
  const offer = offerFromEasier(progress, day, now, id);
  return offer && offer.kind !== "lighter-week" && offer.reason === "difficult" ? offer : null;
}

function offerFromRestoration(progress: Progress, day: TrainingDay, now: number, id: string): Offer | null {
  const target = progress.recovery[day].at(-1);
  const source = progress.prescriptions[day];
  if (!target || !source) return null;
  const currentAssisted = source.exercises.find((exercise) => exercise.movement === "assisted");
  const targetAssisted = target.prescription.exercises.find((exercise) => exercise.movement === "assisted");
  if (currentAssisted && targetAssisted && (progress.assistance !== target.assistanceMethod
    || progress.assistanceLevel !== target.assistanceLevel
    || progress.assistanceSetups[progress.assistance] !== target.assistanceSetup)) {
    return {
      id,
      kind: "assistance",
      day,
      movement: "assisted",
      method: target.assistanceMethod,
      sourceMethod: progress.assistance,
      direction: target.assistanceLevel >= progress.assistanceLevel ? "less" : "more",
      source,
      sourceSetup: progress.assistanceSetups[progress.assistance],
      targetSetup: target.assistanceSetup,
      targets: [...targetAssisted.targets],
      assistanceLevel: target.assistanceLevel,
      reason: "restoration",
      createdAt: now,
    };
  }
  if (progress.rowHeightLevel !== target.rowHeightLevel || progress.rowSetup !== target.rowSetup) {
    if (source.exercises.some((exercise) => exercise.movement === "rows")) return {
      id,
      kind: "sets",
      day,
      movement: "rows",
      source,
      prescription: target.prescription,
      reason: "restoration",
      sourceRowSetup: progress.rowSetup,
      targetRowSetup: target.rowSetup,
      rowHeightLevel: target.rowHeightLevel,
      createdAt: now,
    };
  }
  const changed = target.prescription.exercises.find((exercise) => {
    const current = source.exercises.find((item) => item.movement === exercise.movement);
    return current && (current.targets.length !== exercise.targets.length
      || current.targets.some((value, index) => value !== exercise.targets[index]));
  });
  if (!changed) return null;
  return {
    id,
    kind: "sets",
    day,
    movement: changed.movement,
    source,
    prescription: target.prescription,
    reason: "restoration",
    ...(changed.movement === "rows" ? { sourceRowSetup: progress.rowSetup, targetRowSetup: target.rowSetup } : {}),
    ...(target.assistanceLevel === progress.assistanceLevel ? {} : { assistanceLevel: target.assistanceLevel }),
    ...(target.rowHeightLevel === progress.rowHeightLevel ? {} : { rowHeightLevel: target.rowHeightLevel }),
    createdAt: now,
  };
}

function toggleActiveDay(progress: Progress, day: TrainingDay): TrainingDay {
  if (!isAlternatingPlan(progress)) return day;
  return day === "A" ? "B" : "A";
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

function currentRecoveryStep(progress: Progress, day: TrainingDay) {
  const prescription = progress.prescriptions[day];
  if (!prescription) return null;
  return {
    prescription,
    assistanceLevel: progress.assistanceLevel,
    rowHeightLevel: progress.rowHeightLevel,
    assistanceMethod: progress.assistance,
    assistanceSetup: progress.assistanceSetups[progress.assistance],
    rowSetup: progress.rowSetup,
  };
}

function withRecoveryStep(progress: Progress, day: TrainingDay, step: ReturnType<typeof currentRecoveryStep>): Progress["recovery"] {
  if (!step) return progress.recovery;
  return { ...progress.recovery, [day]: [...progress.recovery[day], step] };
}

function validSetup(text: string | undefined): text is string {
  return typeof text === "string" && text.trim().length > 0 && text.trim().length <= 120;
}

function invalidateStaleOffer(progress: Progress, offer: Offer): Progress {
  return { ...progress, offers: progress.offers.filter((candidate) => candidate.id !== offer.id) };
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).filter((key) => record[key] !== undefined).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function offerMatchesCurrent(progress: Progress, offer: Offer): boolean {
  if (offer.kind === "lighter-week") return true;
  if (offer.kind === "movement-choice") {
    const expected = offerFromHarder(progress, offer.day, offer.createdAt, offer.id);
    return expected !== null && canonicalJson(expected) === canonicalJson(offer);
  }
  const expected = offer.reason === "progression"
    ? offerFromHarder(progress, offer.day, offer.createdAt, offer.id)
    : offer.reason === "difficult"
      ? offerFromEasier(progress, offer.day, offer.createdAt, offer.id, offer.movement)
      : offerFromRestoration(progress, offer.day, offer.createdAt, offer.id);
  return expected !== null && canonicalJson(expected) === canonicalJson(offer);
}

function offerSourceMatches(
  progress: Progress,
  day: TrainingDay,
  source: Prescription,
  movement?: Movement,
  sourceRowSetup?: string,
  assistance?: { method: AssistanceMethod; setup: string },
): boolean {
  if (!samePrescription(progress.prescriptions[day], source)) return false;
  if (movement === "rows" && sourceRowSetup && sourceRowSetup !== progress.rowSetup) return false;
  return !assistance || (progress.assistance === assistance.method
    && progress.assistanceSetups[assistance.method] === assistance.setup);
}

function applySetChoice(
  progress: Progress,
  offerId: string,
  day: TrainingDay,
  movement: Movement,
  source: Prescription,
  prescription: Prescription,
  reason: "progression" | "difficult" | "restoration",
  now: number,
  actionSetup?: string,
  assistanceLevel?: number,
  rowHeightLevel?: number,
  sourceRowSetup?: string,
  targetRowSetup?: string,
): Progress {
  if (!offerSourceMatches(progress, day, source, movement, sourceRowSetup)) {
    const offer = progress.offers.find((candidate) => candidate.id === offerId);
    return offer ? invalidateStaleOffer(progress, offer) : progress;
  }
  const requestedRowSetup = targetRowSetup ?? actionSetup?.trim();
  const harderRowStep = rowHeightLevel !== undefined && rowHeightLevel !== progress.rowHeightLevel;
  const setupChanged = harderRowStep || Boolean(requestedRowSetup && requestedRowSetup !== progress.rowSetup);
  const nextRowSetup = requestedRowSetup ?? progress.rowSetup;
  if (setupChanged && (!validSetup(nextRowSetup) || (!harderRowStep && requestedRowSetup === progress.rowSetup))) return progress;
  let recovery = progress.recovery;
  if (reason === "difficult") recovery = withRecoveryStep(progress, day, currentRecoveryStep(progress, day));
  if (reason === "restoration" && recovery[day].length > 0) {
    recovery = { ...recovery, [day]: recovery[day].slice(0, -1) };
  }
  const changedDays = rowHeightLevel !== undefined && rowHeightLevel !== progress.rowHeightLevel
    ? (["solo", "A", "B"] as const).filter((candidate) => progress.prescriptions[candidate]?.exercises.some((exercise) => exercise.movement === "rows"))
    : [day];
  const changed = markCycleChanged(progress, changedDays.includes(day) ? changedDays : [...changedDays, day]);
  let acceptedHarderSetup: AcceptedHarderSetup | null = null;
  if (reason === "progression" && movement === "rows" && rowHeightLevel !== undefined
    && rowHeightLevel !== progress.rowHeightLevel && validSetup(nextRowSetup)) {
    acceptedHarderSetup = {
      movement: "rows",
      previousSetup: progress.rowSetup,
      newSetup: nextRowSetup,
      previousLevel: progress.rowHeightLevel,
      newLevel: rowHeightLevel,
      previousPrescription: source,
      entryPrescription: prescription,
    };
  }
  const next = {
    ...changed,
    prescriptions: { ...progress.prescriptions, [day]: prescription },
    assistanceLevel: assistanceLevel ?? progress.assistanceLevel,
    rowHeightLevel: rowHeightLevel ?? progress.rowHeightLevel,
    rowSetup: setupChanged ? nextRowSetup! : progress.rowSetup,
    acceptedHarderSetups: acceptedHarderSetup ? { ...changed.acceptedHarderSetups, [day]: acceptedHarderSetup } : changed.acceptedHarderSetups,
    recovery,
    offers: progress.offers.filter((candidate) => candidate.id !== offerId && (candidate.kind === "lighter-week" || candidate.day !== day)),
  };
  return syncActiveWorkout(next, now);
}

function applyAssistanceChoice(
  progress: Progress,
  offerId: string,
  day: TrainingDay,
  source: Prescription,
  method: AssistanceMethod,
  sourceMethod: AssistanceMethod,
  sourceSetup: string,
  targets: number[],
  assistanceLevel: number,
  direction: "more" | "less",
  reason: "progression" | "difficult" | "restoration",
  now: number,
  actionSetup?: string,
  targetSetup?: string,
): Progress {
  if (!offerSourceMatches(progress, day, source, "assisted", undefined, { method: sourceMethod, setup: sourceSetup })) {
    const offer = progress.offers.find((candidate) => candidate.id === offerId);
    return offer ? invalidateStaleOffer(progress, offer) : progress;
  }
  const setup = targetSetup ?? actionSetup?.trim();
  if (!validSetup(setup) || (reason !== "restoration" && setup === sourceSetup)) return progress;
  const prescription = progress.prescriptions[day];
  if (!prescription || !prescription.exercises.some((exercise) => exercise.movement === "assisted")) return invalidateStaleOffer(progress, {
    id: offerId,
    kind: "assistance",
    day,
    movement: "assisted",
    method,
    sourceMethod,
    direction,
    source,
    sourceSetup,
    targets,
    assistanceLevel,
    reason,
    createdAt: now,
  });
  let recovery = progress.recovery;
  if (reason === "difficult") recovery = withRecoveryStep(progress, day, currentRecoveryStep(progress, day));
  if (reason === "restoration" && recovery[day].length > 0) recovery = { ...recovery, [day]: recovery[day].slice(0, -1) };
  const updated: Prescription = {
    ...prescription,
    exercises: prescription.exercises.map((exercise) =>
      exercise.movement === "assisted" ? { ...exercise, targets: [...targets] } : exercise,
    ),
  };
  const affectedDays = (["solo", "A", "B"] as const).filter((candidate) =>
    progress.prescriptions[candidate]?.exercises.some((exercise) => exercise.movement === "assisted"),
  );
  const changed = markCycleChanged(progress, affectedDays.includes(day) ? affectedDays : [...affectedDays, day]);
  const acceptedHarderSetup = reason === "progression" && direction === "less"
    && (assistanceLevel > progress.assistanceLevel || method !== progress.assistance || setup !== sourceSetup)
    ? {
        movement: "assisted" as const,
        previousMethod: sourceMethod,
        newMethod: method,
        previousSetup: sourceSetup,
        newSetup: setup,
        previousLevel: progress.assistanceLevel,
        newLevel: assistanceLevel,
        previousPrescription: source,
        entryPrescription: updated,
      }
    : null;
  return syncActiveWorkout({
    ...changed,
    assistance: method,
    assistanceLevel,
    assistanceSetups: { ...progress.assistanceSetups, [method]: setup },
    prescriptions: { ...progress.prescriptions, [day]: updated },
    acceptedAssistance: { method, direction, targets: [...targets], sourceSetup, nextSetup: setup, acceptedAt: now },
    acceptedHarderSetups: acceptedHarderSetup ? { ...changed.acceptedHarderSetups, [day]: acceptedHarderSetup } : changed.acceptedHarderSetups,
    recovery,
    offers: progress.offers.filter((candidate) => candidate.id !== offerId && (candidate.kind === "lighter-week" || candidate.day !== day)),
  }, now);
}

function acceptOffer(progress: Progress, action: Extract<TrainingAction, { type: "ACCEPT_OFFER" }>): Progress {
  const offer = progress.offers.find((candidate) => candidate.id === action.offerId);
  if (!offer) return progress;
  if (!offerMatchesCurrent(progress, offer)) return invalidateStaleOffer(progress, offer);
  if (offer.kind === "lighter-week") {
    return {
      ...progress,
      offers: [],
      comfortableStreaks: { solo: 0, A: 0, B: 0 },
      aboutRightStreaks: { solo: 0, A: 0, B: 0 },
      ceilingStreaks: { solo: 0, A: 0, B: 0 },
      difficultStreak: 0,
      lighterWeekEndsAt: action.now + offer.durationDays * DAY_MS,
    };
  }
  if (offer.kind === "movement-choice") {
    const selectedMovement = action.movement ?? offer.selectedMovement;
    const matchingChoices = offer.choices.filter((candidate) => candidate.movement === selectedMovement
      && (action.choiceKind === undefined || candidate.kind === action.choiceKind));
    const choice = action.choiceId
      ? matchingChoices.find((candidate) => candidate.choiceId === action.choiceId)
      : matchingChoices.length === 1 ? matchingChoices[0] : undefined;
    if (!choice) return progress;
    if (choice.kind === "sets") {
      return applySetChoice(progress, offer.id, offer.day, choice.movement, choice.source, choice.prescription,
        "progression", action.now, action.setup, choice.assistanceLevel, choice.rowHeightLevel, choice.sourceRowSetup, choice.targetRowSetup);
    }
    return applyAssistanceChoice(progress, offer.id, offer.day, choice.source, choice.method, choice.sourceMethod,
      choice.sourceSetup, choice.targets, choice.assistanceLevel, choice.direction, choice.reason,
      action.now, action.setup, choice.targetSetup);
  }
  if (offer.kind === "sets") {
    return applySetChoice(progress, offer.id, offer.day, offer.movement, offer.source, offer.prescription,
      offer.reason, action.now, action.setup, offer.assistanceLevel, offer.rowHeightLevel,
      offer.sourceRowSetup, offer.targetRowSetup);
  }
  return applyAssistanceChoice(progress, offer.id, offer.day, offer.source, offer.method, offer.sourceMethod,
    offer.sourceSetup, offer.targets, offer.assistanceLevel, offer.direction, offer.reason,
    action.now, action.setup, offer.targetSetup);
}

function undoReceipt(progress: Progress, eventId: string): NonNullable<Progress["undoReceipt"]> {
  return {
    eventId,
    workoutId: progress.activeWorkout!.id,
    day: progress.activeWorkout!.day,
    activeDay: progress.activeDay,
    activeWorkout: progress.activeWorkout,
    confirmedHistoryId: progress.confirmedHistoryId,
    comfortableStreaks: progress.comfortableStreaks,
    aboutRightStreaks: progress.aboutRightStreaks,
    ceilingStreaks: progress.ceilingStreaks,
    difficultStreak: progress.difficultStreak,
    lighterWeekEndsAt: progress.lighterWeekEndsAt,
    offers: progress.offers,
    lastComparableDoses: progress.lastComparableDoses,
    acceptedHarderSetups: progress.acceptedHarderSetups,
    testCycleDays: progress.testCycleDays,
    testCycleChanged: progress.testCycleChanged,
  };
}

function putLatestWorkout(progress: Progress, entry: WorkoutEntry): Progress {
  return { ...progress, history: [entry, ...progress.history.slice(1)] };
}

function applyCheckIn(progress: Progress, action: Extract<TrainingAction, { type: "CHECK_IN" }>): Progress {
  if (progress.history.some((entry) => entry.id === action.historyId || (entry.kind === "workout" && entry.workoutId === action.workoutId))) return progress;
  if (!progress.activeWorkout || progress.activeWorkout.id !== action.workoutId || progress.activeWorkout.day !== action.day) return progress;
  const working = syncActiveWorkout(withExpiredLighterWeek(progress, action.now), action.now);
  const displayed = working.activeWorkout;
  if (!displayed || canonicalJson(displayed) !== canonicalJson(action.expected)) return working;
  const entry = makeHistoryEntry(displayed, action);
  const comparable = isComparableWorkout(entry) && isComparableToCurrentPlan(entry, working);
  const updatedDose = recordComparableDose(working, entry);
  const base: Progress = {
    ...working,
    activeWorkout: null,
    confirmedHistoryId: action.historyId,
    activeDay: toggleActiveDay(working, action.day),
    history: [entry, ...working.history],
    lastComparableDoses: updatedDose ? { ...working.lastComparableDoses, [action.day]: updatedDose } : working.lastComparableDoses,
    acceptedHarderSetups: action.outcome.completion === "as-planned" && !displayed.wasLighterWeek
      ? { ...working.acceptedHarderSetups, [action.day]: null }
      : working.acceptedHarderSetups,
    undoReceipt: null,
  };
  const receipt = undoReceipt(working, action.historyId);
  const withReceipt = (next: Progress, finalEntry = next.history[0] as WorkoutEntry): Progress => ({
    ...putLatestWorkout(next, finalEntry),
    undoReceipt: receipt,
  });
  if (displayed.wasLighterWeek) return withReceipt(base);

  const comfortableStreaks = { ...base.comfortableStreaks };
  const aboutRightStreaks = { ...base.aboutRightStreaks };
  const ceilingStreaks = { ...base.ceilingStreaks };
  let savedEntry = entry;
  const pendingHarder = { ...base.acceptedHarderSetups };
  const nextCycleDays = base.testCycleDays;
  if (action.outcome.kind === "comfortable") {
    aboutRightStreaks[action.day] = 0;
    const eligible = comparable;
    const candidates = eligible ? nextHarderOffers(base, action.day) : [];
    const restoration = eligible && base.recovery[action.day].length > 0
      ? offerFromRestoration(base, action.day, action.now, action.offerId) : null;
    const noCurrentOffer = !base.offers.some((offer) => offer.kind === "lighter-week" || offer.day === action.day);
    const nextStreak = eligible && noCurrentOffer ? comfortableStreaks[action.day] + 1 : 0;
    const hasLighterOffer = base.offers.some((offer) => offer.kind === "lighter-week");
    const strictAtCap = base.testedMax >= 3 && base.testedMax <= 4
      && Boolean(base.prescriptions[action.day]?.exercises.some((exercise) => exercise.movement === "strict"))
      && !candidates.some((candidate) => candidate.movement === "strict");
    const programmedAtCap = base.testedMax >= 5 && base.testedMax < 30 && candidates.length === 0;
    const atCap = eligible && (strictAtCap || programmedAtCap) && noCurrentOffer
      && !restoration && base.recovery[action.day].length === 0 && !hasLighterOffer;
    ceilingStreaks[action.day] = atCap ? ceilingStreaks[action.day] + 1 : 0;
    comfortableStreaks[action.day] = nextStreak >= 2 ? 0 : nextStreak;
    const diffFree: Progress = {
      ...base,
      comfortableStreaks,
      aboutRightStreaks,
      ceilingStreaks,
      difficultStreak: 0,
      testCycleDays: nextCycleDays,
      acceptedHarderSetups: pendingHarder,
    };
    if ((strictAtCap || programmedAtCap) && ceilingStreaks[action.day] >= 2) {
      const alreadyNoticed = base.history.some((candidate) => candidate.kind === "workout"
        && candidate.day === action.day && candidate.testCycle === entry.testCycle && candidate.capNotice === true
        && samePrescription(candidate.prescription, entry.prescription));
      if (!alreadyNoticed) savedEntry = { ...entry, capNotice: true };
    }
    if (nextStreak < 2) return withReceipt(diffFree, savedEntry);
    if (restoration) return withReceipt({ ...diffFree, offers: replaceOfferForDay(diffFree.offers, restoration) }, savedEntry);
    if (candidates.length === 0) return withReceipt(diffFree, savedEntry);
    const offer = offerFromHarder(diffFree, action.day, action.now, action.offerId);
    return withReceipt(offer ? { ...diffFree, offers: replaceOfferForDay(diffFree.offers, offer) } : diffFree, savedEntry);
  }

  comfortableStreaks[action.day] = 0;
  ceilingStreaks[action.day] = 0;
  if (action.outcome.kind === "about-right") {
    const count = comparable ? aboutRightStreaks[action.day] + 1 : 0;
    aboutRightStreaks[action.day] = count;
    const next = {
      ...base,
      difficultStreak: 0,
      comfortableStreaks,
      aboutRightStreaks,
      ceilingStreaks,
      offers: removeDayOffer(base.offers, action.day),
    };
    const hasPriority = next.recovery[action.day].length > 0 || next.offers.length > 0;
    if (count >= 2 && !hasPriority) savedEntry = { ...entry, tipsEligible: true };
    return withReceipt(next, savedEntry);
  }

  aboutRightStreaks[action.day] = 0;
  if (action.outcome.kind === "modified") {
    const next = {
      ...base,
      difficultStreak: 0,
      comfortableStreaks,
      aboutRightStreaks,
      ceilingStreaks,
      offers: removeDayOffer(base.offers, action.day),
    };
    return withReceipt(next);
  }

  const difficultStreak = base.difficultStreak + 1;
  if (difficultStreak >= 2) {
    return withReceipt({
      ...base,
      difficultStreak,
      comfortableStreaks,
      aboutRightStreaks,
      ceilingStreaks,
      offers: [{ id: action.offerId, kind: "lighter-week", durationDays: 7, createdAt: action.now }],
    });
  }
  const lighterPending = base.offers.some((offer) => offer.kind === "lighter-week");
  const easier = lighterPending ? null : offerFromEasier(
    { ...base, comfortableStreaks, aboutRightStreaks }, action.day, action.now, action.offerId,
  );
  return withReceipt({
    ...base,
    difficultStreak,
    comfortableStreaks,
    aboutRightStreaks,
    ceilingStreaks,
    offers: easier ? replaceOfferForDay(base.offers, easier) : removeDayOffer(base.offers, action.day),
  });
}

export function applyTrainingAction(progress: Progress, action: TrainingAction): Progress {
  if (action.type === "UNDO_CHECK_IN") {
    const receipt = progress.undoReceipt;
    const latest = progress.history[0];
    if (!receipt || receipt.eventId !== action.eventId || latest?.kind !== "workout" || latest.id !== action.eventId) return progress;
    return {
      ...progress,
      activeDay: receipt.activeDay,
      activeWorkout: receipt.activeWorkout,
      confirmedHistoryId: receipt.confirmedHistoryId,
      comfortableStreaks: receipt.comfortableStreaks,
      aboutRightStreaks: receipt.aboutRightStreaks,
      ceilingStreaks: receipt.ceilingStreaks,
      difficultStreak: receipt.difficultStreak,
      lighterWeekEndsAt: receipt.lighterWeekEndsAt,
      offers: receipt.offers,
      lastComparableDoses: receipt.lastComparableDoses,
      acceptedHarderSetups: receipt.acceptedHarderSetups,
      testCycleDays: receipt.testCycleDays,
      testCycleChanged: receipt.testCycleChanged,
      history: progress.history.filter((entry) => entry.id !== action.eventId),
      undoReceipt: null,
    };
  }
  const next = (() => {
  switch (action.type) {
    case "OPEN_WORKOUT": {
      const day = action.day ?? progress.activeDay;
      if (progress.beginnerStarterOffer || progress.activeWorkout !== null || !prescriptionFor(progress, day)
        || progress.history.some((entry) => entry.kind === "workout" && entry.workoutId === action.id)) return progress;
      return {
        ...progress,
        activeDay: day,
        activeWorkout: { id: action.id, day, openedAt: action.now, ...workoutSnapshot(progress, day, action.now) },
        confirmedHistoryId: null,
      };
    }
    case "SET_BEGINNER_MOVEMENT":
      return setBeginnerMovement(progress, action.movement, action.expectedWorkoutId, action.now);
    case "DISMISS_BEGINNER_STARTER_OFFER":
      return progress.beginnerStarterOffer && progress.activeWorkout === null
        ? { ...progress, beginnerStarterOffer: false }
        : progress;
    case "SWITCH_DAY": {
      if (!prescriptionFor(progress, action.day) || progress.activeDay === action.day) return progress;
      return {
        ...progress,
        activeDay: action.day,
        activeWorkout: progress.activeWorkout
          ? { ...progress.activeWorkout, day: action.day, ...workoutSnapshot(progress, action.day, action.now) }
          : null,
      };
    }
    case "SET_ASSISTANCE": {
      if (progress.assistance === action.method) return progress;
      const affected = (["solo", "A", "B"] as const).filter((day) =>
        progress.prescriptions[day]?.exercises.some((exercise) => exercise.movement === "assisted"),
      );
      const changed = markAssistancePreferenceChanged(progress, affected);
      const next = {
        ...changed,
        assistance: action.method,
      };
      const updated = {
        ...next,
        recovery: clampRecoveryForSetup(next, progress.recovery, "assisted"),
      };
      return syncActiveWorkout({
        ...updated,
        offers: progress.offers.filter((offer) => offerMatchesCurrent(updated, offer)),
      }, progress.activeWorkout?.openedAt ?? progress.testedAt);
    }
    case "SET_ASSISTANCE_SETUP": {
      if (!action.setup.trim() || action.setup.trim().length > 120) return progress;
      const setup = action.setup.trim();
      if (progress.assistanceSetups[action.method] === setup) return progress;
      const affected = action.method === progress.assistance
        ? (["solo", "A", "B"] as const).filter((day) => progress.prescriptions[day]?.exercises.some((exercise) => exercise.movement === "assisted"))
        : [];
      const changed = markAssistancePreferenceChanged(progress, affected);
      const next = {
        ...changed,
        assistanceSetups: { ...progress.assistanceSetups, [action.method]: setup },
      };
      const updated = {
        ...next,
        recovery: affected.length && action.method === progress.assistance
          ? clampRecoveryForSetup(next, progress.recovery, "assisted")
          : progress.recovery,
      };
      return syncActiveWorkout({
        ...updated,
        offers: progress.offers.filter((offer) => offerMatchesCurrent(updated, offer)),
      }, progress.activeWorkout?.openedAt ?? progress.testedAt);
    }
    case "SET_ROW_SETUP": {
      if (!action.setup.trim() || action.setup.trim().length > 120) return progress;
      const setup = action.setup.trim();
      if (progress.rowSetup === setup) return progress;
      const affected = (["solo", "A", "B"] as const).filter((day) =>
        progress.prescriptions[day]?.exercises.some((exercise) => exercise.movement === "rows"),
      );
      const changed = markCycleChanged(progress, affected);
      const next = {
        ...changed,
        rowSetup: setup,
        beginnerRowSetup: progress.testedMax <= 2 ? setup : progress.beginnerRowSetup,
        offers: affected.length ? removeMovementOffers(progress.offers, "rows") : progress.offers,
      };
      return syncActiveWorkout({
        ...next,
        recovery: affected.length ? clampRecoveryForSetup(next, progress.recovery, "rows") : progress.recovery,
      }, progress.activeWorkout?.openedAt ?? progress.testedAt);
    }
    case "APPLY_SETUP_CHANGE": {
      const origin = progress.history.find((entry) => entry.id === action.sourceEventId);
      const lighterAtPreview = progress.lighterWeekEndsAt !== null && action.previewedAt < progress.lighterWeekEndsAt;
      const lighterNow = progress.lighterWeekEndsAt !== null && action.now < progress.lighterWeekEndsAt;
      if (!matchesRetestContext(progress, action.expectedContext) || !validSetup(action.setup)
        || !Number.isSafeInteger(action.now) || !Number.isSafeInteger(action.previewedAt) || action.previewedAt > action.now
        || lighterAtPreview !== lighterNow || progress.confirmedHistoryId !== action.sourceEventId
        || origin?.kind !== "workout" || origin.day !== action.sourceDay
        || !origin.prescription.exercises.some((exercise) => exercise.movement === action.movement)) return progress;
      const setup = action.setup.trim();
      if (action.movement === "assisted") {
        if (progress.assistance === action.method && progress.assistanceSetups[action.method] === setup) return progress;
        const affected = (["solo", "A", "B"] as const).filter((day) =>
          progress.prescriptions[day]?.exercises.some((exercise) => exercise.movement === "assisted"),
        );
        const changed = markCycleChanged(progress, affected);
        const offers = progress.offers.filter((offer) => offer.kind === "lighter-week"
          || (offer.kind !== "movement-choice" && offer.movement !== "assisted")
          || (offer.kind === "movement-choice" && !offer.choices.some((choice) => choice.movement === "assisted")));
        const next = {
          ...changed,
          assistance: action.method,
          assistanceSetups: { ...progress.assistanceSetups, [action.method]: setup },
          offers,
        };
        return syncActiveWorkout({ ...next, recovery: clampRecoveryForSetup(next, progress.recovery, "assisted") }, action.now);
      }
      if (progress.rowSetup === setup) return progress;
      const affected = (["solo", "A", "B"] as const).filter((day) =>
        progress.prescriptions[day]?.exercises.some((exercise) => exercise.movement === "rows"),
      );
      const changed = markCycleChanged(progress, affected);
      const next = {
        ...changed,
        rowSetup: setup,
        beginnerRowSetup: progress.testedMax <= 2 ? setup : progress.beginnerRowSetup,
        offers: affected.length ? removeMovementOffers(progress.offers, "rows") : progress.offers,
      };
      return syncActiveWorkout({ ...next, recovery: clampRecoveryForSetup(next, progress.recovery, "rows") }, action.now);
    }
    case "CHECK_IN":
      return applyCheckIn(progress, action);
    case "ACCEPT_OFFER":
      return acceptOffer(progress, action);
    case "APPLY_EASIER_PREVIEW": {
      if (!(action.offer.kind === "sets" || action.offer.kind === "assistance") || action.offer.reason !== "difficult"
        || !matchesRetestContext(progress, action.expectedContext)
        || progress.offers.some((offer) => offer.id === action.offer.id)
        || (progress.lighterWeekEndsAt !== null
          && (action.now < progress.lighterWeekEndsAt || action.offer.createdAt < progress.lighterWeekEndsAt))) return progress;
      const recomputed = offerFromEasier(progress, action.offer.day, action.offer.createdAt, action.offer.id, action.offer.movement);
      if (!recomputed || canonicalJson(recomputed) !== canonicalJson(action.offer)) return progress;
      const withPreviewOffer = { ...progress, offers: [...progress.offers, action.offer] };
      const accepted = acceptOffer(withPreviewOffer, {
        type: "ACCEPT_OFFER",
        offerId: action.offer.id,
        now: action.now,
        movement: action.offer.movement,
        choiceKind: action.offer.kind,
        setup: action.setup,
      });
      return accepted === withPreviewOffer ? progress : accepted;
    }
    case "DECLINE_OFFER":
      return progress.offers.some((offer) => offer.id === action.offerId)
        ? { ...progress, offers: progress.offers.filter((offer) => offer.id !== action.offerId) }
        : progress;
    case "DISMISS_ASSISTANCE":
      return progress.acceptedAssistance ? { ...progress, acceptedAssistance: null } : progress;
    case "DEFER_RETEST":
      return { ...progress, retestDeferredUntil: action.now + 7 * DAY_MS };
    case "RETEST": {
      if (!Number.isSafeInteger(action.max) || action.max < 0 || !action.historyId || !action.workoutId
        || !matchesRetestContext(progress, action.expectedContext)
        || (progress.lighterWeekEndsAt !== null && action.previewedAt < progress.lighterWeekEndsAt)
          !== (progress.lighterWeekEndsAt !== null && action.now < progress.lighterWeekEndsAt)
        || progress.history.some((entry) => entry.id === action.historyId
          || (entry.kind === "workout" && entry.workoutId === action.workoutId))) return progress;
      return applyRetestTransition(progress, action.max, action.now, action.workoutId, action.historyId).progress;
    }
  }
  })();
  if (next === progress || action.type === "CHECK_IN") return next;
  return progress.undoReceipt === null ? next : { ...next, undoReceipt: null };
}

export function currentPrescription(progress: Progress, now: number): Prescription | null {
  const prescription = prescriptionFor(progress, progress.activeDay);
  if (!prescription) return null;
  const activeLighterWeek = progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt;
  const base = activeLighterWeek ? lighterPrescription(prescription) : prescription;
  return base;
}
