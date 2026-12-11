import { z } from "zod";

export const MOVEMENTS = ["strict", "assisted", "rows", "negative"] as const;
export const ASSISTANCE_METHODS = ["foot", "band", "machine"] as const;
export const BEGINNER_STARTERS = ["negative", "rows"] as const;
export const DAYS = ["solo", "A", "B"] as const;
export const FEEDBACK = ["comfortable", "about-right", "difficult", "modified"] as const;
export const GUIDE_MOVEMENTS = ["strict", "assisted", "rows", "scapular", "negative"] as const;

export type Movement = (typeof MOVEMENTS)[number];
export type AssistanceMethod = (typeof ASSISTANCE_METHODS)[number];
export type BeginnerStarter = (typeof BEGINNER_STARTERS)[number];
export type TrainingDay = (typeof DAYS)[number];
export type Feedback = (typeof FEEDBACK)[number];
export type GuideMovement = (typeof GUIDE_MOVEMENTS)[number];

const DateTimestampSchema = z.number().int().min(0).max(8_639_997_580_800_000);
const SafeCountSchema = z.number().int().safe().nonnegative();
const SetupTextSchema = z.string().trim().min(1).max(120);

export const MODIFICATION_CATEGORIES = ["did-less", "changed-support", "swapped-movement", "something-else"] as const;
export type ModificationCategory = (typeof MODIFICATION_CATEGORIES)[number];

export const WorkoutOutcomeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("comfortable"), completion: z.literal("as-planned") }).strict(),
  z.object({ kind: z.literal("about-right"), completion: z.literal("as-planned") }).strict(),
  z.object({ kind: z.literal("difficult"), completion: z.literal("unspecified") }).strict(),
  z.object({
    kind: z.literal("modified"),
    completion: z.literal("unspecified"),
    category: z.enum(MODIFICATION_CATEGORIES).optional(),
  }).strict(),
]);
export type WorkoutOutcome = z.infer<typeof WorkoutOutcomeSchema>;

export const ExercisePrescriptionSchema = z.object({
  movement: z.enum(MOVEMENTS),
  targets: z.array(z.number().int().positive()).min(1),
});

export const PrescriptionSchema = z.object({
  day: z.enum(DAYS),
  exercises: z.array(ExercisePrescriptionSchema),
});

export type ExercisePrescription = z.infer<typeof ExercisePrescriptionSchema>;
export type Prescription = z.infer<typeof PrescriptionSchema>;

const OfferChoiceSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("sets"),
    choiceId: z.string().min(1),
    movement: z.enum(MOVEMENTS),
    source: PrescriptionSchema,
    prescription: PrescriptionSchema,
    assistanceLevel: SafeCountSchema.optional(),
    rowHeightLevel: SafeCountSchema.optional(),
    sourceRowSetup: SetupTextSchema.optional(),
    targetRowSetup: SetupTextSchema.optional(),
  }),
  z.object({
    kind: z.literal("assistance"),
    choiceId: z.string().min(1),
    movement: z.literal("assisted"),
    source: PrescriptionSchema,
    method: z.enum(ASSISTANCE_METHODS),
    sourceMethod: z.enum(ASSISTANCE_METHODS),
    direction: z.enum(["more", "less"]),
    targets: z.array(z.number().int().positive()).min(1),
    sourceSetup: SetupTextSchema,
    targetSetup: SetupTextSchema.optional(),
    reason: z.enum(["progression", "difficult", "restoration"]),
    assistanceLevel: SafeCountSchema,
  }),
]);

export const OfferSchema = z.discriminatedUnion("kind", [
  z.object({
    id: z.string().min(1),
    kind: z.literal("sets"),
    day: z.enum(DAYS),
    movement: z.enum(MOVEMENTS),
    source: PrescriptionSchema,
    prescription: PrescriptionSchema,
    reason: z.enum(["progression", "difficult", "restoration"]),
    choices: z.array(OfferChoiceSchema).min(1).optional(),
    assistanceLevel: SafeCountSchema.optional(),
    rowHeightLevel: SafeCountSchema.optional(),
    sourceRowSetup: SetupTextSchema.optional(),
    targetRowSetup: SetupTextSchema.optional(),
    createdAt: DateTimestampSchema,
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal("movement-choice"),
    day: z.enum(DAYS),
    selectedMovement: z.enum(MOVEMENTS),
    selectedChoiceId: z.string().min(1),
    choices: z.array(OfferChoiceSchema).min(2),
    reason: z.literal("progression"),
    createdAt: DateTimestampSchema,
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal("assistance"),
    day: z.enum(DAYS),
    movement: z.literal("assisted"),
    method: z.enum(ASSISTANCE_METHODS),
    direction: z.enum(["more", "less"]),
    source: PrescriptionSchema,
    sourceSetup: SetupTextSchema,
    targetSetup: SetupTextSchema.optional(),
    sourceMethod: z.enum(ASSISTANCE_METHODS),
    targets: z.array(z.number().int().positive()).min(1),
    assistanceLevel: SafeCountSchema,
    reason: z.enum(["progression", "difficult", "restoration"]),
    createdAt: DateTimestampSchema,
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal("lighter-week"),
    durationDays: z.literal(7),
    createdAt: DateTimestampSchema,
  }),
]);
export type Offer = z.infer<typeof OfferSchema>;

export const AcceptedAssistanceSchema = z.object({
  method: z.enum(ASSISTANCE_METHODS),
  direction: z.enum(["more", "less"]),
  targets: z.array(z.number().int().positive()).min(1),
  sourceSetup: SetupTextSchema.optional(),
  nextSetup: SetupTextSchema.optional(),
  acceptedAt: DateTimestampSchema,
});

export const WorkoutTargetSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("milestone"), reps: z.number().int().positive() }),
  z.object({ kind: z.literal("maintenance") }),
]);
export type WorkoutTarget = z.infer<typeof WorkoutTargetSchema>;

export const RetestEntrySchema = z.object({
  kind: z.literal("retest"),
  id: z.string().min(1),
  completedAt: DateTimestampSchema,
  previousMax: SafeCountSchema,
  newMax: SafeCountSchema,
  milestoneCrossed: z.number().int().positive().nullable(),
  summary: z.string().max(240).optional(),
  testCycle: SafeCountSchema,
  prompt: z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("repeatable-work"),
      day: z.enum(DAYS),
      before: PrescriptionSchema,
      after: PrescriptionSchema,
      evidence: z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("completed-dose-step") }).strict(),
        z.object({
          kind: z.literal("accepted-harder-setup"),
          movement: z.enum(["assisted", "rows"]),
          previousSetup: SetupTextSchema,
          newSetup: SetupTextSchema,
          previousLevel: SafeCountSchema,
          newLevel: SafeCountSchema,
        }).strict(),
      ]),
    }).strict(),
    z.object({ kind: z.literal("unchanged-workout") }).strict(),
  ]).optional(),
});

const AcceptedHarderSetupSchema = z.discriminatedUnion("movement", [
  z.object({
    movement: z.literal("assisted"),
    previousMethod: z.enum(ASSISTANCE_METHODS),
    newMethod: z.enum(ASSISTANCE_METHODS),
    previousSetup: SetupTextSchema,
    newSetup: SetupTextSchema,
    previousLevel: SafeCountSchema,
    newLevel: SafeCountSchema,
    previousPrescription: PrescriptionSchema,
    entryPrescription: PrescriptionSchema,
  }).strict(),
  z.object({
    movement: z.literal("rows"),
    previousSetup: SetupTextSchema,
    newSetup: SetupTextSchema,
    previousLevel: SafeCountSchema,
    newLevel: SafeCountSchema,
    previousPrescription: PrescriptionSchema,
    entryPrescription: PrescriptionSchema,
  }).strict(),
]);
export type AcceptedHarderSetup = z.infer<typeof AcceptedHarderSetupSchema>;

export const WorkoutEntrySchema = z.object({
  id: z.string().min(1),
  workoutId: z.string().min(1),
  completedAt: DateTimestampSchema,
  day: z.enum(DAYS),
  testedMax: SafeCountSchema,
  target: WorkoutTargetSchema,
  prescription: PrescriptionSchema,
  testCycle: SafeCountSchema,
  outcome: WorkoutOutcomeSchema,
  wasLighterWeek: z.boolean(),
  assistanceLevel: SafeCountSchema,
  rowHeightLevel: SafeCountSchema,
  assistanceMethod: z.enum(ASSISTANCE_METHODS).optional(),
  assistanceSetup: SetupTextSchema.optional(),
  rowSetup: SetupTextSchema.optional(),
  tipsEligible: z.boolean().optional(),
  capNotice: z.boolean().optional(),
  kind: z.literal("workout"),
  acceptedHarderSetup: AcceptedHarderSetupSchema.optional(),
}).strict();
export const HistoryEntrySchema = z.discriminatedUnion("kind", [WorkoutEntrySchema, RetestEntrySchema]);
export type RetestEntry = z.infer<typeof RetestEntrySchema>;
export type WorkoutEntry = z.infer<typeof WorkoutEntrySchema>;
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;

export const ActiveWorkoutSchema = z.object({
  id: z.string().min(1),
  day: z.enum(DAYS),
  openedAt: DateTimestampSchema,
  testedMax: SafeCountSchema,
  target: WorkoutTargetSchema,
  testCycle: SafeCountSchema,
  displayedPrescription: PrescriptionSchema,
  wasLighterWeek: z.boolean(),
  assistanceMethod: z.enum(ASSISTANCE_METHODS),
  assistanceSetup: SetupTextSchema,
  rowSetup: SetupTextSchema,
  assistanceLevel: SafeCountSchema,
  rowHeightLevel: SafeCountSchema,
  acceptedHarderSetup: AcceptedHarderSetupSchema.nullable(),
}).strict();
export type ActiveWorkout = z.infer<typeof ActiveWorkoutSchema>;

const DayValuesSchema = z.object({
  solo: PrescriptionSchema.nullable(),
  A: PrescriptionSchema.nullable(),
  B: PrescriptionSchema.nullable(),
});

const RecoveryStepSchema = z.object({
  prescription: PrescriptionSchema,
  assistanceLevel: SafeCountSchema,
  rowHeightLevel: SafeCountSchema,
  assistanceMethod: z.enum(ASSISTANCE_METHODS),
  assistanceSetup: SetupTextSchema,
  rowSetup: SetupTextSchema,
});
export type RecoveryStep = z.infer<typeof RecoveryStepSchema>;
const RecoveryValuesSchema = z.object({
  solo: z.array(RecoveryStepSchema),
  A: z.array(RecoveryStepSchema),
  B: z.array(RecoveryStepSchema),
});

const AssistanceSetupsSchema = z.object({
  foot: SetupTextSchema,
  band: SetupTextSchema,
  machine: SetupTextSchema,
});

const LastComparableDoseSchema = z.object({
  prescription: PrescriptionSchema,
  feedback: z.enum(["comfortable", "about-right"]),
  completedAt: DateTimestampSchema,
  assistanceMethod: z.enum(ASSISTANCE_METHODS),
  assistanceSetup: SetupTextSchema,
  rowSetup: SetupTextSchema,
  assistanceLevel: SafeCountSchema,
  rowHeightLevel: SafeCountSchema,
}).strict();
const LastComparableDosesSchema = z.object({
  solo: LastComparableDoseSchema.nullable(),
  A: LastComparableDoseSchema.nullable(),
  B: LastComparableDoseSchema.nullable(),
}).strict();

const TestCycleDaySchema = z.object({
  prescription: PrescriptionSchema.nullable(),
  assistanceMethod: z.enum(ASSISTANCE_METHODS),
  assistanceSetup: SetupTextSchema,
  rowSetup: SetupTextSchema,
  assistanceLevel: SafeCountSchema,
  rowHeightLevel: SafeCountSchema,
  completedDose: LastComparableDoseSchema.nullable(),
}).strict();
const TestCycleDaysSchema = z.object({
  solo: TestCycleDaySchema,
  A: TestCycleDaySchema,
  B: TestCycleDaySchema,
}).strict();
const DayFlagsSchema = z.object({ solo: z.boolean(), A: z.boolean(), B: z.boolean() }).strict();

const UndoReceiptSchema = z.object({
  eventId: z.string().min(1),
  workoutId: z.string().min(1),
  day: z.enum(DAYS),
  activeDay: z.enum(DAYS),
  activeWorkout: ActiveWorkoutSchema.nullable(),
  confirmedHistoryId: z.string().min(1).nullable(),
  comfortableStreaks: z.object({ solo: SafeCountSchema, A: SafeCountSchema, B: SafeCountSchema }).strict(),
  aboutRightStreaks: z.object({ solo: SafeCountSchema, A: SafeCountSchema, B: SafeCountSchema }).strict(),
  ceilingStreaks: z.object({ solo: SafeCountSchema, A: SafeCountSchema, B: SafeCountSchema }).strict(),
  difficultStreak: SafeCountSchema,
  lighterWeekEndsAt: DateTimestampSchema.nullable(),
  offers: z.array(OfferSchema),
  lastComparableDoses: LastComparableDosesSchema,
  acceptedHarderSetups: z.object({ solo: AcceptedHarderSetupSchema.nullable(), A: AcceptedHarderSetupSchema.nullable(), B: AcceptedHarderSetupSchema.nullable() }).strict(),
  testCycleDays: TestCycleDaysSchema,
  testCycleChanged: DayFlagsSchema,
}).strict();
export type UndoReceipt = z.infer<typeof UndoReceiptSchema>;

const ProgressCoreFields = {
  testedMax: SafeCountSchema,
  testedAt: DateTimestampSchema,
  assistance: z.enum(ASSISTANCE_METHODS),
  prescriptions: DayValuesSchema,
  comfortableStreaks: z.object({ solo: SafeCountSchema, A: SafeCountSchema, B: SafeCountSchema }),
  aboutRightStreaks: z.object({ solo: SafeCountSchema, A: SafeCountSchema, B: SafeCountSchema }).strict(),
  difficultStreak: SafeCountSchema,
  lighterWeekEndsAt: DateTimestampSchema.nullable(),
  retestDeferredUntil: DateTimestampSchema.nullable(),
  activeDay: z.enum(DAYS),
  activeWorkout: ActiveWorkoutSchema.nullable(),
  confirmedHistoryId: z.string().min(1).nullable(),
  testCycle: SafeCountSchema,
  testCycleDays: TestCycleDaysSchema,
  testCycleChanged: DayFlagsSchema,
};

export const ProgressSchema = z.object({
  ...ProgressCoreFields,
  offers: z.array(OfferSchema),
  acceptedAssistance: AcceptedAssistanceSchema.nullable(),
  acceptedHarderSetups: z.object({ solo: AcceptedHarderSetupSchema.nullable(), A: AcceptedHarderSetupSchema.nullable(), B: AcceptedHarderSetupSchema.nullable() }).strict(),
  assistanceLevel: SafeCountSchema,
  rowHeightLevel: SafeCountSchema,
  assistanceSetups: AssistanceSetupsSchema,
  rowSetup: SetupTextSchema,
  recovery: RecoveryValuesSchema,
  lastComparableDoses: LastComparableDosesSchema,
  ceilingStreaks: z.object({ solo: SafeCountSchema, A: SafeCountSchema, B: SafeCountSchema }),
  history: z.array(HistoryEntrySchema),
  undoReceipt: UndoReceiptSchema.nullable(),
  beginnerMovement: z.enum(BEGINNER_STARTERS).nullable().default(null),
  beginnerPlans: z.object({
    negative: PrescriptionSchema.nullable(),
    rows: PrescriptionSchema.nullable(),
  }).strict().default({ negative: null, rows: null }),
  beginnerRowSetup: SetupTextSchema.nullable().default(null),
  beginnerStarterOffer: z.boolean().default(false),
});
export type Progress = z.infer<typeof ProgressSchema>;

export const SnapshotSchema = z.object({
  version: z.literal(5),
  revision: z.number().int().safe().nonnegative(),
  progress: ProgressSchema,
}).strict();
export type Snapshot = z.infer<typeof SnapshotSchema>;

export function emptyPrescriptions(): Progress["prescriptions"] {
  return { solo: null, A: null, B: null };
}

export function emptyRecovery(): Progress["recovery"] {
  return { solo: [], A: [], B: [] };
}

export function prescriptionFor(progress: Progress, day: TrainingDay): Prescription | null {
  return progress.prescriptions[day];
}

export function isAlternatingPlan(progress: Progress): boolean {
  return progress.prescriptions.A !== null && progress.prescriptions.B !== null;
}

export function retestDueAt(testedAt: number): number {
  const testedDate = new Date(testedAt);
  return new Date(testedDate.getFullYear(), testedDate.getMonth(), testedDate.getDate() + 28).getTime();
}

export function isRetestDue(progress: Progress, now: number): boolean {
  return now >= retestDueAt(progress.testedAt);
}
