import { z } from "zod";

export const MOVEMENTS = ["strict", "assisted", "rows"] as const;
export const ASSISTANCE_METHODS = ["foot", "band", "machine"] as const;
export const DAYS = ["solo", "A", "B"] as const;
export const FEEDBACK = ["comfortable", "about-right", "too-hard"] as const;
export const GUIDE_MOVEMENTS = ["strict", "assisted", "rows", "scapular", "negative"] as const;
export const VARIATION_KINDS = ["assisted-finish", "weighted", "timed"] as const;

export type Movement = (typeof MOVEMENTS)[number];
export type AssistanceMethod = (typeof ASSISTANCE_METHODS)[number];
export type TrainingDay = (typeof DAYS)[number];
export type Feedback = (typeof FEEDBACK)[number];
export type GuideMovement = (typeof GUIDE_MOVEMENTS)[number];
export type VariationKind = (typeof VARIATION_KINDS)[number];

const DateTimestampSchema = z.number().int().min(0).max(8_639_997_580_800_000);
const SafeCountSchema = z.number().int().safe().nonnegative();
const SetupTextSchema = z.string().trim().min(1).max(120);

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

export const VariationSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("assisted-finish"), day: z.enum(["solo", "A"]) }),
  z.object({
    kind: z.literal("weighted"),
    day: z.enum(["solo", "A"]),
    load: z.number().positive().finite(),
    unit: z.enum(["kg", "lb"]),
    previouslyPracticed: z.literal(true),
    equipmentReady: z.literal(true),
    coachSupervised: z.literal(true),
  }),
  z.object({ kind: z.literal("timed"), day: z.literal("B") }),
]);
export type Variation = z.infer<typeof VariationSchema>;

const OfferChoiceSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("sets"),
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

const OfferV2Schema = z.discriminatedUnion("kind", [
  z.object({
    id: z.string().min(1),
    kind: z.literal("sets"),
    day: z.enum(DAYS),
    prescription: PrescriptionSchema,
    reason: z.enum(["progression", "difficult"]),
    createdAt: DateTimestampSchema,
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal("assistance"),
    day: z.enum(DAYS),
    movement: z.literal("assisted"),
    method: z.enum(ASSISTANCE_METHODS),
    direction: z.enum(["more", "less"]),
    targets: z.array(z.number().int().positive()).min(1),
    createdAt: DateTimestampSchema,
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal("lighter-week"),
    durationDays: z.literal(7),
    createdAt: DateTimestampSchema,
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

const LoggedExerciseSchemaV2 = z.object({
  movement: z.enum(MOVEMENTS),
  sets: z.array(z.number().int().positive()).min(1),
});

const SetResultSchema = z.object({
  reps: SafeCountSchema,
  assistedReps: SafeCountSchema.optional(),
  skipped: z.boolean().default(false),
});
export type SetResult = z.infer<typeof SetResultSchema>;

const WeightedResultSchema = z.object({
  load: z.number().positive().finite(),
  unit: z.enum(["kg", "lb"]),
  reps: SafeCountSchema,
  completed: z.boolean(),
});

export const LoggedExerciseResultSchema = z.object({
  movement: z.enum(MOVEMENTS),
  actualSets: z.array(SetResultSchema).min(1).optional(),
  substitutedWith: z.enum(MOVEMENTS).nullable().optional(),
  supportMethod: z.enum(ASSISTANCE_METHODS).optional(),
  supportSetup: SetupTextSchema.optional(),
  rowSetup: SetupTextSchema.optional(),
  weighted: WeightedResultSchema.optional(),
  timedReps: z.array(SafeCountSchema).min(1).optional(),
  elapsedSeconds: z.number().positive().finite().optional(),
  skippedIntervals: z.array(SafeCountSchema).optional(),
  negativeSeconds: z.array(z.number().positive().finite()).max(2).optional(),
  negativeControl: z.array(z.boolean()).max(2).optional(),
});
export type LoggedExerciseResult = z.infer<typeof LoggedExerciseResultSchema>;

export const WorkoutHistoryEntryV1Schema = z.object({
  id: z.string().min(1),
  workoutId: z.string().min(1),
  completedAt: DateTimestampSchema,
  day: z.enum(DAYS),
  feedback: z.enum(FEEDBACK),
  exercises: z.array(LoggedExerciseSchemaV2),
  wasLighterWeek: z.boolean(),
});
export type WorkoutHistoryEntryV1 = z.infer<typeof WorkoutHistoryEntryV1Schema>;

export const WorkoutTargetSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("milestone"), reps: z.number().int().positive() }),
  z.object({ kind: z.literal("maintenance") }),
  z.object({ kind: z.literal("unrecorded") }),
]);
export type WorkoutTarget = z.infer<typeof WorkoutTargetSchema>;

const WorkoutEntryV2Schema = z.object({
  ...WorkoutHistoryEntryV1Schema.shape,
  kind: z.literal("workout"),
  target: WorkoutTargetSchema,
});

export const RetestEntrySchema = z.object({
  kind: z.literal("retest"),
  id: z.string().min(1),
  completedAt: DateTimestampSchema,
  previousMax: SafeCountSchema,
  newMax: SafeCountSchema,
  milestoneCrossed: z.number().int().positive().nullable(),
  summary: z.string().max(240).optional(),
});

const HistoryEntryV2Schema = z.discriminatedUnion("kind", [WorkoutEntryV2Schema, RetestEntrySchema]);

const WorkoutEntrySchema = z.object({
  ...WorkoutHistoryEntryV1Schema.shape,
  kind: z.literal("workout"),
  target: WorkoutTargetSchema,
  completionConfirmed: z.boolean(),
  assistanceMethod: z.enum(ASSISTANCE_METHODS).optional(),
  assistanceSetup: SetupTextSchema.optional(),
  rowSetup: SetupTextSchema.optional(),
  results: z.array(LoggedExerciseResultSchema).optional(),
  variation: VariationSchema.nullable().optional(),
});
export const HistoryEntrySchema = z.discriminatedUnion("kind", [WorkoutEntrySchema, RetestEntrySchema]);
export type WorkoutEntry = z.infer<typeof WorkoutEntrySchema>;
export type RetestEntry = z.infer<typeof RetestEntrySchema>;
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;

export const ActiveWorkoutSchema = z.object({
  id: z.string().min(1),
  day: z.enum(DAYS),
  openedAt: DateTimestampSchema,
  displayedPrescription: PrescriptionSchema.optional(),
  wasLighterWeek: z.boolean().optional(),
  displayedVariation: VariationSchema.nullable().optional(),
  assistanceMethod: z.enum(ASSISTANCE_METHODS).optional(),
  assistanceSetup: SetupTextSchema.optional(),
  rowSetup: SetupTextSchema.optional(),
});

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
  variation: VariationSchema.nullable(),
});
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
});
const LastComparableDosesSchema = z.object({
  solo: LastComparableDoseSchema.nullable(),
  A: LastComparableDoseSchema.nullable(),
  B: LastComparableDoseSchema.nullable(),
});

const ProgressFieldsV2 = {
  testedMax: SafeCountSchema,
  testedAt: DateTimestampSchema,
  assistance: z.enum(ASSISTANCE_METHODS),
  prescriptions: DayValuesSchema,
  comfortableStreaks: z.object({ solo: SafeCountSchema, A: SafeCountSchema, B: SafeCountSchema }),
  difficultStreak: SafeCountSchema,
  offers: z.array(OfferV2Schema),
  acceptedAssistance: z.object({
    method: z.enum(ASSISTANCE_METHODS),
    direction: z.enum(["more", "less"]),
    targets: z.array(z.number().int().positive()).min(1),
    acceptedAt: DateTimestampSchema,
  }).nullable(),
  lighterWeekEndsAt: DateTimestampSchema.nullable(),
  retestDeferredUntil: DateTimestampSchema.nullable(),
  activeDay: z.enum(DAYS),
  activeWorkout: ActiveWorkoutSchema.nullable(),
  confirmedHistoryId: z.string().min(1).nullable(),
};

export const ProgressV1Schema = z.object({
  ...ProgressFieldsV2,
  history: z.array(WorkoutHistoryEntryV1Schema),
});
export const ProgressV2Schema = z.object({
  ...ProgressFieldsV2,
  history: z.array(HistoryEntryV2Schema),
});

export const ProgressSchema = z.object({
  ...ProgressFieldsV2,
  offers: z.array(OfferSchema),
  acceptedAssistance: AcceptedAssistanceSchema.nullable(),
  assistanceLevel: SafeCountSchema,
  rowHeightLevel: SafeCountSchema,
  assistanceSetups: AssistanceSetupsSchema,
  rowSetup: SetupTextSchema,
  recovery: RecoveryValuesSchema,
  lastComparableDoses: LastComparableDosesSchema,
  variation: VariationSchema.nullable(),
  ceilingStreaks: z.object({ solo: SafeCountSchema, A: SafeCountSchema, B: SafeCountSchema }),
  plateauRetestEligible: z.boolean(),
  history: z.array(HistoryEntrySchema),
});
export type Progress = z.infer<typeof ProgressSchema>;

export const SnapshotV1Schema = z.object({
  version: z.literal(1),
  revision: z.number().int().safe().nonnegative(),
  progress: ProgressV1Schema,
});
export const SnapshotV2Schema = z.object({
  version: z.literal(2),
  revision: z.number().int().safe().nonnegative(),
  progress: ProgressV2Schema,
});
export const SnapshotSchema = z.object({
  version: z.literal(3),
  revision: z.number().int().safe().nonnegative(),
  progress: ProgressSchema,
});
export type Snapshot = z.infer<typeof SnapshotSchema>;
export type SnapshotV1 = z.infer<typeof SnapshotV1Schema>;
export type SnapshotV2 = z.infer<typeof SnapshotV2Schema>;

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

export function isRetestDue(progress: Progress, now: number): boolean {
  if (progress.retestDeferredUntil !== null && now < progress.retestDeferredUntil) return false;
  return now >= progress.testedAt + 28 * 24 * 60 * 60 * 1000;
}
