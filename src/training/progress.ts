import type {
  AssistanceMethod,
  Feedback,
  HistoryEntry,
  Offer,
  Prescription,
  Progress,
  TrainingDay,
  WorkoutTarget,
} from "./model";
import { isAlternatingPlan, prescriptionFor } from "./model";
import { initialDay, initialPrescriptions, lighterPrescription, MILESTONE_SEQUENCE, nextEasierOffer, nextHarderOffer, nextMilestone } from "./program";

export const DAY_MS = 24 * 60 * 60 * 1000;

export function createProgress(max: number, now: number, workoutId?: string): Progress {
  const prescriptions = initialPrescriptions(max);
  const activeDay = initialDay(max);
  return {
    testedMax: max,
    testedAt: now,
    assistance: "foot",
    assistanceLevel: 1,
    rowHeightLevel: 0,
    prescriptions,
    comfortableStreaks: { solo: 0, A: 0, B: 0 },
    difficultStreak: 0,
    offers: [],
    acceptedAssistance: null,
    lighterWeekEndsAt: null,
    retestDeferredUntil: null,
    activeDay,
    activeWorkout:
      workoutId && prescriptions[activeDay]
        ? { id: workoutId, day: activeDay, openedAt: now }
        : null,
    confirmedHistoryId: null,
    history: [],
  };
}

export type TrainingAction =
  | { type: "OPEN_WORKOUT"; id: string; now: number }
  | { type: "SWITCH_DAY"; day: TrainingDay }
  | { type: "SET_ASSISTANCE"; method: AssistanceMethod }
  | {
      type: "CHECK_IN";
      workoutId: string;
      day: TrainingDay;
      feedback: Feedback;
      now: number;
      historyId: string;
      offerId: string;
    }
  | { type: "ACCEPT_OFFER"; offerId: string; now: number }
  | { type: "DECLINE_OFFER"; offerId: string }
  | { type: "DISMISS_ASSISTANCE" }
  | { type: "DEFER_RETEST"; now: number }
  | { type: "RETEST"; max: number; now: number; workoutId: string; historyId: string };

function removeDayOffer(offers: Offer[], day: TrainingDay): Offer[] {
  return offers.filter((offer) => offer.kind === "lighter-week" || offer.day !== day);
}

function replaceOfferForDay(offers: Offer[], next: Offer): Offer[] {
  if (next.kind === "lighter-week") return [next];
  return [...removeDayOffer(offers, next.day), next];
}

function withExpiredLighterWeek(progress: Progress, now: number): Progress {
  return progress.lighterWeekEndsAt !== null && now >= progress.lighterWeekEndsAt
    ? { ...progress, lighterWeekEndsAt: null }
    : progress;
}

function currentLoggedPrescription(progress: Progress, day: TrainingDay, lighter: boolean): Prescription | null {
  const prescription = prescriptionFor(progress, day);
  if (!prescription) return null;
  if (!lighter) return prescription;
  return lighterPrescription(prescription);
}

function makeHistoryEntry(
  prescription: Prescription,
  input: Extract<TrainingAction, { type: "CHECK_IN" }>,
  wasLighterWeek: boolean,
  testedMax: number,
): HistoryEntry {
  return {
    kind: "workout",
    id: input.historyId,
    workoutId: input.workoutId,
    completedAt: input.now,
    day: input.day,
    feedback: input.feedback,
    exercises: prescription.exercises.map(({ movement, targets }) => ({ movement, sets: [...targets] })),
    wasLighterWeek,
    target: workoutTarget(testedMax),
  };
}

function workoutTarget(testedMax: number): WorkoutTarget {
  const milestone = nextMilestone(testedMax);
  return milestone === null ? { kind: "maintenance" } : { kind: "milestone", reps: milestone };
}

function offerFromHarder(progress: Progress, day: TrainingDay, now: number, id: string): Offer | null {
  const next = nextHarderOffer(progress, day);
  if (!next) return null;
  if (next.kind === "sets") {
    return { id, kind: "sets", day, prescription: next.prescription, reason: "progression", createdAt: now };
  }
  return {
    id,
    kind: "assistance",
    day,
    method: progress.assistance,
    direction: "less",
    targets: next.targets,
    createdAt: now,
  };
}

function offerFromEasier(progress: Progress, day: TrainingDay, now: number, id: string): Offer | null {
  const next = nextEasierOffer(progress, day);
  if (!next) return null;
  if (next.kind === "sets") {
    return { id, kind: "sets", day, prescription: next.prescription, reason: "difficult", createdAt: now };
  }
  return {
    id,
    kind: "assistance",
    day,
    method: progress.assistance,
    direction: "more",
    targets: next.targets,
    createdAt: now,
  };
}

function toggleActiveDay(progress: Progress, day: TrainingDay): TrainingDay {
  if (!isAlternatingPlan(progress)) return day;
  return day === "A" ? "B" : "A";
}

export function applyTrainingAction(progress: Progress, action: TrainingAction): Progress {
  switch (action.type) {
    case "OPEN_WORKOUT": {
      if (progress.activeWorkout !== null || !prescriptionFor(progress, progress.activeDay)) return progress;
      return {
        ...progress,
        activeWorkout: { id: action.id, day: progress.activeDay, openedAt: action.now },
        confirmedHistoryId: null,
      };
    }
    case "SWITCH_DAY": {
      if (!prescriptionFor(progress, action.day) || progress.activeDay === action.day) return progress;
      return {
        ...progress,
        activeDay: action.day,
        activeWorkout: progress.activeWorkout ? { ...progress.activeWorkout, day: action.day } : null,
      };
    }
    case "SET_ASSISTANCE":
      return progress.assistance === action.method ? progress : { ...progress, assistance: action.method };
    case "CHECK_IN": {
      const current = progress.activeWorkout;
      if (!current || current.id !== action.workoutId || current.day !== action.day) return progress;
      const working = withExpiredLighterWeek(progress, action.now);
      const inLighterWeek = working.lighterWeekEndsAt !== null && action.now < working.lighterWeekEndsAt;
      const prescription = currentLoggedPrescription(working, action.day, inLighterWeek);
      if (!prescription) return progress;

      const history = [makeHistoryEntry(prescription, action, inLighterWeek, working.testedMax), ...working.history];
      const base: Progress = {
        ...working,
        activeWorkout: null,
        confirmedHistoryId: action.historyId,
        activeDay: toggleActiveDay(working, action.day),
        history,
      };
      if (inLighterWeek) return base;

      const streaks = { ...base.comfortableStreaks };
      if (action.feedback === "comfortable") {
        const hasPendingForDay = base.offers.some((offer) => offer.kind !== "lighter-week" && offer.day === action.day);
        const hasGlobalLighterOffer = base.offers.some((offer) => offer.kind === "lighter-week");
        const count = hasPendingForDay || hasGlobalLighterOffer ? 0 : streaks[action.day] + 1;
        streaks[action.day] = count >= 2 ? 0 : count;
        const diffFree = { ...base, difficultStreak: 0, comfortableStreaks: streaks };
        if (count < 2) return diffFree;
        const offer = diffFree.offers.some((item) => item.kind === "lighter-week")
          ? null
          : offerFromHarder(diffFree, action.day, action.now, action.offerId);
        return offer ? { ...diffFree, offers: replaceOfferForDay(diffFree.offers, offer) } : diffFree;
      }

      streaks[action.day] = 0;
      if (action.feedback === "about-right") {
        return {
          ...base,
          difficultStreak: 0,
          comfortableStreaks: streaks,
          offers: removeDayOffer(base.offers, action.day),
        };
      }

      const difficultStreak = base.difficultStreak + 1;
      if (difficultStreak >= 2) {
        return {
          ...base,
          difficultStreak,
          comfortableStreaks: streaks,
          offers: [{ id: action.offerId, kind: "lighter-week", durationDays: 7, createdAt: action.now }],
        };
      }
      const globalLighterPending = base.offers.some((offer) => offer.kind === "lighter-week");
      const easier = globalLighterPending
        ? null
        : offerFromEasier({ ...base, comfortableStreaks: streaks }, action.day, action.now, action.offerId);
      return {
        ...base,
        difficultStreak,
        comfortableStreaks: streaks,
        offers: easier ? replaceOfferForDay(base.offers, easier) : removeDayOffer(base.offers, action.day),
      };
    }
    case "ACCEPT_OFFER": {
      const offer = progress.offers.find((candidate) => candidate.id === action.offerId);
      if (!offer) return progress;
      if (offer.kind === "lighter-week") {
        return {
          ...progress,
          offers: [],
          comfortableStreaks: { solo: 0, A: 0, B: 0 },
          difficultStreak: 0,
          lighterWeekEndsAt: action.now + offer.durationDays * DAY_MS,
        };
      }
      if (offer.kind === "sets") {
        return {
          ...progress,
          prescriptions: { ...progress.prescriptions, [offer.day]: offer.prescription },
          comfortableStreaks: { ...progress.comfortableStreaks, [offer.day]: 0 },
          offers: progress.offers.filter((candidate) => candidate.id !== offer.id),
        };
      }
      const prescription = progress.prescriptions[offer.day];
      if (!prescription) return progress;
      const updated: Prescription = {
        ...prescription,
        exercises: prescription.exercises.map((exercise) =>
          exercise.movement === "assisted" ? { ...exercise, targets: [...offer.targets] } : exercise,
        ),
      };
      return {
        ...progress,
        prescriptions: { ...progress.prescriptions, [offer.day]: updated },
        acceptedAssistance: {
          method: offer.method,
          direction: offer.direction,
          targets: [...offer.targets],
          acceptedAt: action.now,
        },
        comfortableStreaks: { ...progress.comfortableStreaks, [offer.day]: 0 },
        offers: progress.offers.filter((candidate) => candidate.id !== offer.id),
      };
    }
    case "DECLINE_OFFER": {
      if (!progress.offers.some((offer) => offer.id === action.offerId)) return progress;
      return { ...progress, offers: progress.offers.filter((offer) => offer.id !== action.offerId) };
    }
    case "DISMISS_ASSISTANCE":
      return progress.acceptedAssistance ? { ...progress, acceptedAssistance: null } : progress;
    case "DEFER_RETEST":
      return { ...progress, retestDeferredUntil: action.now + 7 * DAY_MS };
    case "RETEST": {
      if (!Number.isSafeInteger(action.max) || action.max < 0) return progress;
      if (progress.history.some((entry) => entry.kind === "retest" && entry.id === action.historyId)) return progress;
      const previousMax = progress.testedMax;
      const milestoneCrossed = MILESTONE_SEQUENCE.filter((milestone) => milestone > previousMax && milestone <= action.max).at(-1) ?? null;
      const retest: HistoryEntry = {
        kind: "retest",
        id: action.historyId,
        completedAt: action.now,
        previousMax,
        newMax: action.max,
        milestoneCrossed,
      };
      if (action.max === previousMax) {
        return { ...progress, testedAt: action.now, retestDeferredUntil: null, history: [retest, ...progress.history] };
      }
      const reset = createProgress(action.max, action.now, action.workoutId);
      return {
        ...reset,
        activeWorkout: reset.activeWorkout,
        confirmedHistoryId: null,
        assistance: progress.assistance,
        history: [retest, ...progress.history],
      };
    }
  }
}

export function currentPrescription(progress: Progress, now: number): Prescription | null {
  const prescription = prescriptionFor(progress, progress.activeDay);
  if (!prescription) return null;
  if (progress.lighterWeekEndsAt === null || now >= progress.lighterWeekEndsAt) return prescription;
  return lighterPrescription(prescription);
}
