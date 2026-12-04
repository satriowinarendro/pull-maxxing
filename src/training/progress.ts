import type {
  AssistanceMethod,
  Feedback,
  HistoryEntry,
  LoggedExerciseResult,
  Movement,
  Offer,
  Prescription,
  Progress,
  TrainingDay,
  Variation,
  WorkoutTarget,
} from "./model";
import { isAlternatingPlan, prescriptionFor } from "./model";
import { lighterPrescription, nextEasierOffer, nextHarderOffers, nextMilestone } from "./program";
import { createProgress } from "./initialProgress";
import { applyRetestTransition } from "./retests";
import { isComparableToCurrentPlan, isComparableWorkout, normalizeWorkoutResults, recordComparableDose } from "./results";
import { timedSessionPlan, variationAvailability } from "./variations";

export { createProgress };
export const DAY_MS = 24 * 60 * 60 * 1000;

export interface DisplayedWorkout {
  prescription: Prescription;
  wasLighterWeek: boolean;
  variation: Variation | null;
  assistanceMethod: AssistanceMethod;
  assistanceSetup: string;
  rowSetup: string;
}

type OfferChoice = Extract<Offer, { kind: "movement-choice" }>["choices"][number];

export type TrainingAction =
  | { type: "OPEN_WORKOUT"; id: string; now: number }
  | { type: "SWITCH_DAY"; day: TrainingDay; now: number }
  | { type: "SET_ASSISTANCE"; method: AssistanceMethod }
  | { type: "SET_ASSISTANCE_SETUP"; method: AssistanceMethod; setup: string }
  | { type: "SET_ROW_SETUP"; setup: string }
  | { type: "SET_VARIATION"; variation: Variation | null }
  | {
      type: "CHECK_IN";
      workoutId: string;
      day: TrainingDay;
      feedback: Feedback;
      now: number;
      historyId: string;
      offerId: string;
      results?: LoggedExerciseResult[];
      difficultMovement?: Movement;
      displayed?: DisplayedWorkout;
    }
  | { type: "ACCEPT_OFFER"; offerId: string; now: number; movement?: Movement; choiceKind?: "sets" | "assistance"; choiceId?: string; setup?: string }
  | { type: "DECLINE_OFFER"; offerId: string }
  | { type: "DISMISS_ASSISTANCE" }
  | { type: "DEFER_RETEST"; now: number }
  | { type: "RETEST"; max: number; now: number; workoutId: string; historyId: string; expectedMax?: number; expectedTestedAt?: number };

function removeDayOffer(offers: Offer[], day: TrainingDay): Offer[] {
  return offers.filter((offer) => offer.kind === "lighter-week" || offer.day !== day);
}

function replaceOfferForDay(offers: Offer[], next: Offer): Offer[] {
  if (next.kind === "lighter-week") return [next];
  return [...removeDayOffer(offers, next.day), next];
}

function removeMovementOffers(offers: Offer[], movement: Movement): Offer[] {
  return offers.filter((offer) => {
    if (offer.kind === "lighter-week") return true;
    if (offer.kind === "movement-choice") return !offer.choices.some((choice) => choice.movement === movement);
    return offer.movement !== movement;
  });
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
    displayedPrescription: currentLoggedPrescription(progress, day, wasLighterWeek) ?? undefined,
    wasLighterWeek,
    displayedVariation: !wasLighterWeek && progress.variation?.day === day ? progress.variation : null,
    assistanceMethod: progress.assistance,
    assistanceSetup: progress.assistanceSetups[progress.assistance],
    rowSetup: progress.rowSetup,
  };
}

function syncActiveWorkout(progress: Progress, now: number): Progress {
  const active = progress.activeWorkout;
  if (!active) return progress;
  const snapshot = workoutSnapshot(progress, active.day, now);
  if (samePrescription(active.displayedPrescription, snapshot.displayedPrescription)
    && active.wasLighterWeek === snapshot.wasLighterWeek
    && JSON.stringify(active.displayedVariation ?? null) === JSON.stringify(snapshot.displayedVariation)
    && active.assistanceMethod === snapshot.assistanceMethod
    && active.assistanceSetup === snapshot.assistanceSetup
    && active.rowSetup === snapshot.rowSetup) return progress;
  return { ...progress, activeWorkout: { ...active, ...snapshot } };
}

function workoutTarget(testedMax: number): WorkoutTarget {
  const milestone = nextMilestone(testedMax);
  return milestone === null ? { kind: "maintenance" } : { kind: "milestone", reps: milestone };
}

function makeHistoryEntry(
  prescription: Prescription,
  results: LoggedExerciseResult[] | undefined,
  action: Extract<TrainingAction, { type: "CHECK_IN" }>,
  wasLighterWeek: boolean,
  progress: Progress,
  displayed?: DisplayedWorkout,
): Extract<HistoryEntry, { kind: "workout" }> {
  const entry: Extract<HistoryEntry, { kind: "workout" }> = {
    kind: "workout",
    id: action.historyId,
    workoutId: action.workoutId,
    completedAt: action.now,
    day: action.day,
    feedback: action.feedback,
    exercises: prescription.exercises.map(({ movement, targets }) => ({ movement, sets: [...targets] })),
    wasLighterWeek: displayed?.wasLighterWeek ?? progress.activeWorkout?.wasLighterWeek ?? wasLighterWeek,
    target: workoutTarget(progress.testedMax),
    completionConfirmed: action.feedback !== "too-hard" && (!action.results?.length || results !== undefined),
    assistanceMethod: displayed?.assistanceMethod ?? progress.activeWorkout?.assistanceMethod ?? progress.assistance,
    assistanceSetup: displayed?.assistanceSetup ?? progress.activeWorkout?.assistanceSetup ?? progress.assistanceSetups[progress.assistance],
    rowSetup: displayed?.rowSetup ?? progress.activeWorkout?.rowSetup ?? progress.rowSetup,
    variation: displayed ? displayed.variation : progress.activeWorkout?.displayedVariation ?? (progress.variation?.day === action.day ? progress.variation : null),
  };
  if (results) entry.results = results;
  return entry;
}

function hasTwoSmoothDescentCheckIns(progress: Progress, day: TrainingDay): boolean {
  const lastRetestIndex = progress.history.findIndex((entry) => entry.kind === "retest");
  const sinceRetest = lastRetestIndex < 0 ? progress.history : progress.history.slice(0, lastRetestIndex);
  const recent = sinceRetest.filter((entry) => entry.kind === "workout" && entry.day === day
    && isComparableWorkout(entry, progress) && isComparableToCurrentPlan(entry, progress)
    && entry.results?.some((result) => result.negativeControl?.length === 2 && result.negativeControl.every(Boolean)))
    .slice(0, 2);
  return recent.length === 2;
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
  const assisted = source.exercises.find((exercise) => exercise.movement === "assisted");
  if (progress.testedMax <= 4 && assisted && hasTwoSmoothDescentCheckIns(progress, day)
    && !choices.some((choice) => choice.kind === "assistance" && choice.movement === "assisted")) {
    choices.push({
      kind: "assistance",
      choiceId: "assistance:descent",
      movement: "assisted",
      source,
      method: progress.assistance,
      sourceMethod: progress.assistance,
      direction: "less",
      targets: [...assisted.targets],
      sourceSetup: progress.assistanceSetups[progress.assistance],
      reason: "progression",
      assistanceLevel: progress.assistanceLevel + 1,
    });
  }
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

function offerForMoreAssistance(progress: Progress, day: TrainingDay, now: number, id: string): Offer | null {
  const source = progress.prescriptions[day];
  const assisted = source?.exercises.find((exercise) => exercise.movement === "assisted");
  if (!source || !assisted) return null;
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
    targets: [...assisted.targets],
    assistanceLevel: Math.max(0, progress.assistanceLevel - 1),
    reason: "difficult",
    createdAt: now,
  };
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
    // A reduction during an optional block returns to the ordinary bodyweight day.
    variation: null,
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
    return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(",")}}`;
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
  const setupChanged = rowHeightLevel !== undefined && (rowHeightLevel !== progress.rowHeightLevel
    || Boolean(requestedRowSetup && requestedRowSetup !== progress.rowSetup));
  const nextRowSetup = targetRowSetup ?? actionSetup?.trim();
  if (setupChanged && (!validSetup(nextRowSetup) || nextRowSetup === progress.rowSetup)) return progress;
  let recovery = progress.recovery;
  if (reason === "difficult") recovery = withRecoveryStep(progress, day, currentRecoveryStep(progress, day));
  if (reason === "restoration" && recovery[day].length > 0) {
    recovery = { ...recovery, [day]: recovery[day].slice(0, -1) };
  }
  const next = {
    ...progress,
    prescriptions: { ...progress.prescriptions, [day]: prescription },
    assistanceLevel: assistanceLevel ?? progress.assistanceLevel,
    rowHeightLevel: rowHeightLevel ?? progress.rowHeightLevel,
    rowSetup: setupChanged ? nextRowSetup! : progress.rowSetup,
    recovery,
    variation: reason === "difficult" && progress.variation?.day === day ? null : progress.variation,
    comfortableStreaks: { ...progress.comfortableStreaks, [day]: 0 },
    ceilingStreaks: { ...progress.ceilingStreaks, [day]: 0 },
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
  return syncActiveWorkout({
    ...progress,
    assistance: method,
    assistanceLevel,
    assistanceSetups: { ...progress.assistanceSetups, [method]: setup },
    prescriptions: { ...progress.prescriptions, [day]: updated },
    acceptedAssistance: { method, direction, targets: [...targets], sourceSetup, nextSetup: setup, acceptedAt: now },
    recovery,
    variation: reason === "difficult" && progress.variation?.day === day ? null : progress.variation,
    comfortableStreaks: { ...progress.comfortableStreaks, [day]: 0 },
    ceilingStreaks: { ...progress.ceilingStreaks, [day]: 0 },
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

function applyCheckIn(progress: Progress, action: Extract<TrainingAction, { type: "CHECK_IN" }>): Progress {
  if (progress.history.some((entry) => entry.id === action.historyId || (entry.kind === "workout" && entry.workoutId === action.workoutId))) return progress;
  const current = progress.activeWorkout;
  if (!current || current.id !== action.workoutId || current.day !== action.day) return progress;
  const working = withExpiredLighterWeek(progress, action.now);
  const displayed = working.activeWorkout;
  const inLighterWeek = action.displayed?.wasLighterWeek ?? displayed?.wasLighterWeek ?? (working.lighterWeekEndsAt !== null && action.now < working.lighterWeekEndsAt);
  const prescription = action.displayed?.prescription ?? displayed?.displayedPrescription ?? currentLoggedPrescription(working, action.day, inLighterWeek);
  if (!prescription) return progress;
  const results = normalizeWorkoutResults(prescription, action.results);
  const entry = makeHistoryEntry(prescription, results, action, inLighterWeek, working, action.displayed);
  const updatedDose = recordComparableDose(working, entry);
  const latestDoses = updatedDose
    ? { ...working.lastComparableDoses, [action.day]: updatedDose }
    : working.lastComparableDoses;
  const base: Progress = {
    ...working,
    activeWorkout: null,
    confirmedHistoryId: action.historyId,
    activeDay: toggleActiveDay(working, action.day),
    history: [entry, ...working.history],
    lastComparableDoses: latestDoses,
  };
  if (inLighterWeek) return base;

  const uncontrolledDescent = action.results?.some((result) => result.negativeControl?.some((controlled) => !controlled)) ?? false;
  if (uncontrolledDescent && action.feedback !== "too-hard" && working.testedMax <= 4) {
    const saferSetup = offerForMoreAssistance(base, action.day, action.now, action.offerId);
    return {
      ...base,
      comfortableStreaks: { ...base.comfortableStreaks, [action.day]: 0 },
      ceilingStreaks: { ...base.ceilingStreaks, [action.day]: 0 },
      offers: saferSetup ? replaceOfferForDay(base.offers, saferSetup) : base.offers,
    };
  }

  const activeVariation = working.variation?.day === action.day;
  const comparable = isComparableWorkout(entry, working) && isComparableToCurrentPlan(entry, working);
  const streaks = { ...base.comfortableStreaks };
  const ceilings = { ...base.ceilingStreaks };
  if (action.feedback === "comfortable") {
    const eligible = comparable && !activeVariation;
    const candidates = eligible ? nextHarderOffers(base, action.day) : [];
    if (eligible && candidates.length === 0) ceilings[action.day] += 1;
    else ceilings[action.day] = 0;
    const pending = base.offers.some((offer) => offer.kind === "lighter-week" || offer.day === action.day);
    const count = eligible && !pending ? streaks[action.day] + 1 : 0;
    streaks[action.day] = count >= 2 || !eligible ? 0 : count;
    const diffFree = { ...base, difficultStreak: 0, comfortableStreaks: streaks, ceilingStreaks: ceilings };
    if (count < 2) return diffFree;
    const restoration = eligible ? offerFromRestoration(diffFree, action.day, action.now, action.offerId) : null;
    if (restoration) return { ...diffFree, offers: replaceOfferForDay(diffFree.offers, restoration) };
    if (candidates.length === 0) return diffFree;
    const offer = offerFromHarder(diffFree, action.day, action.now, action.offerId);
    return offer ? { ...diffFree, offers: replaceOfferForDay(diffFree.offers, offer) } : diffFree;
  }

  streaks[action.day] = 0;
  ceilings[action.day] = 0;
  if (action.feedback === "about-right") {
    return {
      ...base,
      difficultStreak: 0,
      comfortableStreaks: streaks,
      ceilingStreaks: ceilings,
      offers: removeDayOffer(base.offers, action.day),
    };
  }

  const difficultStreak = base.difficultStreak + 1;
  if (difficultStreak >= 2) {
    return {
      ...base,
      difficultStreak,
      comfortableStreaks: streaks,
      ceilingStreaks: ceilings,
      offers: [{ id: action.offerId, kind: "lighter-week", durationDays: 7, createdAt: action.now }],
    };
  }
  const lighterPending = base.offers.some((offer) => offer.kind === "lighter-week");
  const easier = lighterPending ? null : offerFromEasier(
    { ...base, comfortableStreaks: streaks }, action.day, action.now, action.offerId, action.difficultMovement,
  );
  return {
    ...base,
    difficultStreak,
    comfortableStreaks: streaks,
    ceilingStreaks: ceilings,
    offers: easier ? replaceOfferForDay(base.offers, easier) : removeDayOffer(base.offers, action.day),
  };
}

function applyVariation(progress: Progress, variation: Variation | null): Progress {
  if (variation && variationAvailability(progress, variation) !== null) return progress;
  if (progress.variation?.kind === variation?.kind && progress.variation?.day === variation?.day) return progress;
  const affected = new Set<TrainingDay>([variation?.day, progress.variation?.day].filter((day): day is TrainingDay => day !== undefined));
  const offers = progress.offers.filter((offer) => offer.kind === "lighter-week" || !affected.has(offer.day));
  const comfortableStreaks = { ...progress.comfortableStreaks };
  const ceilingStreaks = { ...progress.ceilingStreaks };
  for (const day of affected) {
    comfortableStreaks[day] = 0;
    ceilingStreaks[day] = 0;
  }
  return {
    ...progress,
    variation,
    activeWorkout: progress.activeWorkout
      ? { ...progress.activeWorkout, displayedVariation: variation?.day === progress.activeWorkout.day ? variation : null }
      : null,
    offers,
    comfortableStreaks,
    ceilingStreaks,
  };
}

export function applyTrainingAction(progress: Progress, action: TrainingAction): Progress {
  switch (action.type) {
    case "OPEN_WORKOUT": {
      if (progress.activeWorkout !== null || !prescriptionFor(progress, progress.activeDay)
        || progress.history.some((entry) => entry.kind === "workout" && entry.workoutId === action.id)) return progress;
      return {
        ...progress,
        activeWorkout: { id: action.id, day: progress.activeDay, openedAt: action.now, ...workoutSnapshot(progress, progress.activeDay, action.now) },
        confirmedHistoryId: null,
      };
    }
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
      const affected = ["solo", "A", "B"] as const;
      const comfortableStreaks = { ...progress.comfortableStreaks };
      const offers = progress.offers.filter((offer) => offer.kind === "lighter-week"
        || (offer.kind !== "movement-choice" && offer.movement !== "assisted")
        || (offer.kind === "movement-choice" && !offer.choices.some((choice) => choice.movement === "assisted")));
      for (const day of affected) if (progress.prescriptions[day]?.exercises.some((exercise) => exercise.movement === "assisted")) comfortableStreaks[day] = 0;
      return {
        ...progress,
        assistance: action.method,
        comfortableStreaks,
        offers,
        activeWorkout: progress.activeWorkout ? {
          ...progress.activeWorkout,
          assistanceMethod: action.method,
          assistanceSetup: progress.assistanceSetups[action.method],
        } : null,
      };
    }
    case "SET_ASSISTANCE_SETUP": {
      if (!action.setup.trim() || action.setup.trim().length > 120) return progress;
      const setup = action.setup.trim();
      if (progress.assistanceSetups[action.method] === setup) return progress;
      const streaks = { ...progress.comfortableStreaks };
      for (const day of ["solo", "A", "B"] as const) {
        if (progress.prescriptions[day]?.exercises.some((exercise) => exercise.movement === "assisted")) streaks[day] = 0;
      }
      return {
        ...progress,
        assistanceSetups: { ...progress.assistanceSetups, [action.method]: setup },
        comfortableStreaks: streaks,
        offers: removeMovementOffers(progress.offers, "assisted"),
        activeWorkout: progress.activeWorkout ? {
          ...progress.activeWorkout,
          ...(progress.activeWorkout.assistanceMethod === action.method ? { assistanceSetup: setup } : {}),
        } : null,
      };
    }
    case "SET_ROW_SETUP": {
      if (!action.setup.trim() || action.setup.trim().length > 120) return progress;
      const setup = action.setup.trim();
      if (progress.rowSetup === setup) return progress;
      return {
        ...progress,
        rowSetup: setup,
        comfortableStreaks: { ...progress.comfortableStreaks, solo: 0 },
        offers: removeMovementOffers(progress.offers, "rows"),
        activeWorkout: progress.activeWorkout ? { ...progress.activeWorkout, rowSetup: setup } : null,
      };
    }
    case "SET_VARIATION":
      return applyVariation(progress, action.variation);
    case "CHECK_IN":
      return applyCheckIn(progress, action);
    case "ACCEPT_OFFER":
      return acceptOffer(progress, action);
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
        || (action.expectedMax !== undefined && action.expectedMax !== progress.testedMax)
        || (action.expectedTestedAt !== undefined && action.expectedTestedAt !== progress.testedAt)
        || progress.history.some((entry) => entry.id === action.historyId
          || (entry.kind === "workout" && entry.workoutId === action.workoutId))) return progress;
      return applyRetestTransition(progress, action.max, action.now, action.workoutId, action.historyId).progress;
    }
  }
}

export function currentPrescription(progress: Progress, now: number): Prescription | null {
  const prescription = prescriptionFor(progress, progress.activeDay);
  if (!prescription) return null;
  const activeLighterWeek = progress.lighterWeekEndsAt !== null && now < progress.lighterWeekEndsAt;
  const base = activeLighterWeek ? lighterPrescription(prescription) : prescription;
  const variation = !activeLighterWeek && progress.variation?.day === progress.activeDay ? progress.variation : null;
  if (variation?.kind === "timed") {
    return {
      day: progress.activeDay,
      exercises: [{ movement: "strict", targets: timedSessionPlan(progress.testedMax, base).targets }],
    };
  }
  return base;
}
