import { emptyRecovery, type Progress } from "./model";
import { initialDay, initialPrescriptions } from "./program";

export function createProgress(max: number, now: number, workoutId?: string): Progress {
  const prescriptions = initialPrescriptions(max);
  const activeDay = initialDay(max);
  return {
    testedMax: max,
    testedAt: now,
    assistance: "foot",
    assistanceLevel: 1,
    rowHeightLevel: 0,
    assistanceSetups: {
      foot: "Same stable foot support",
      band: "Same band and anchor point",
      machine: "Same machine counterweight",
    },
    rowSetup: "Same safely secured bar height",
    prescriptions,
    comfortableStreaks: { solo: 0, A: 0, B: 0 },
    ceilingStreaks: { solo: 0, A: 0, B: 0 },
    difficultStreak: 0,
    offers: [],
    acceptedAssistance: null,
    recovery: emptyRecovery(),
    lastComparableDoses: { solo: null, A: null, B: null },
    variation: null,
    plateauRetestEligible: false,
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
