import { emptyRecovery, type Progress, type TrainingDay } from "./model";
import { initialDay, initialPrescriptions, nextMilestone } from "./program";

export function createProgress(max: number, now: number, workoutId?: string): Progress {
  const prescriptions = initialPrescriptions(max);
  const activeDay = initialDay(max);
  const milestone = nextMilestone(max);
  const target = milestone === null ? { kind: "maintenance" as const } : { kind: "milestone" as const, reps: milestone };
  const testCycleDays = Object.fromEntries((['solo', 'A', 'B'] as const).map((day: TrainingDay) => [day, {
    prescription: prescriptions[day],
    assistanceMethod: "foot" as const,
    assistanceSetup: "Same stable foot support",
    rowSetup: "Same safely secured bar height",
    assistanceLevel: 1,
    rowHeightLevel: 0,
    completedDose: null,
  }])) as Progress["testCycleDays"];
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
    aboutRightStreaks: { solo: 0, A: 0, B: 0 },
    ceilingStreaks: { solo: 0, A: 0, B: 0 },
    difficultStreak: 0,
    offers: [],
    acceptedAssistance: null,
    acceptedHarderSetups: { solo: null, A: null, B: null },
    recovery: emptyRecovery(),
    lastComparableDoses: { solo: null, A: null, B: null },
    lighterWeekEndsAt: null,
    retestDeferredUntil: null,
    activeDay,
    activeWorkout:
      workoutId && prescriptions[activeDay]
        ? {
            id: workoutId,
            day: activeDay,
            openedAt: now,
            testedMax: max,
            target,
            testCycle: 0,
            displayedPrescription: prescriptions[activeDay]!,
            wasLighterWeek: false,
            assistanceMethod: "foot",
            assistanceSetup: "Same stable foot support",
            rowSetup: "Same safely secured bar height",
            assistanceLevel: 1,
            rowHeightLevel: 0,
            acceptedHarderSetup: null,
          }
        : null,
    confirmedHistoryId: null,
    testCycle: 0,
    testCycleDays,
    testCycleChanged: { solo: false, A: false, B: false },
    undoReceipt: null,
    history: [],
    beginnerMovement: max <= 2 ? "negative" : null,
    beginnerPlans: {
      negative: max <= 2 ? prescriptions.solo : null,
      rows: null,
    },
    beginnerRowSetup: null,
    beginnerStarterOffer: false,
  };
}
