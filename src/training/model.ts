import { z } from "zod";

export const MOVEMENTS = ["strict", "assisted", "rows"] as const;
export const ASSISTANCE_METHODS = ["foot", "band", "machine"] as const;
export const DAYS = ["solo", "A", "B"] as const;
export const FEEDBACK = ["comfortable", "about-right", "too-hard"] as const;
export const GUIDE_MOVEMENTS = ["strict", "assisted", "rows", "scapular", "negative"] as const;

export type Movement = (typeof MOVEMENTS)[number];
export type AssistanceMethod = (typeof ASSISTANCE_METHODS)[number];
export type TrainingDay = (typeof DAYS)[number];
export type Feedback = (typeof FEEDBACK)[number];
export type GuideMovement = (typeof GUIDE_MOVEMENTS)[number];

const DateTimestampSchema = z.number().int().min(0).max(8_639_997_580_800_000);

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

export const OfferSchema = z.discriminatedUnion("kind", [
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
export type Offer = z.infer<typeof OfferSchema>;

export const AcceptedAssistanceSchema = z.object({
  method: z.enum(ASSISTANCE_METHODS),
  direction: z.enum(["more", "less"]),
  targets: z.array(z.number().int().positive()).min(1),
  acceptedAt: DateTimestampSchema,
});

export const LoggedExerciseSchema = z.object({
  movement: z.enum(MOVEMENTS),
  sets: z.array(z.number().int().positive()).min(1),
});

export const WorkoutHistoryEntryV1Schema = z.object({
  id: z.string().min(1),
  workoutId: z.string().min(1),
  completedAt: DateTimestampSchema,
  day: z.enum(DAYS),
  feedback: z.enum(FEEDBACK),
  exercises: z.array(LoggedExerciseSchema),
  wasLighterWeek: z.boolean(),
});
export type WorkoutHistoryEntryV1 = z.infer<typeof WorkoutHistoryEntryV1Schema>;

export const WorkoutTargetSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("milestone"), reps: z.number().int().positive() }),
  z.object({ kind: z.literal("maintenance") }),
  z.object({ kind: z.literal("unrecorded") }),
]);
export type WorkoutTarget = z.infer<typeof WorkoutTargetSchema>;

export const WorkoutEntrySchema = z.object({
  ...WorkoutHistoryEntryV1Schema.shape,
  kind: z.literal("workout"),
  target: WorkoutTargetSchema,
});

export const RetestEntrySchema = z.object({
  kind: z.literal("retest"),
  id: z.string().min(1),
  completedAt: DateTimestampSchema,
  previousMax: z.number().int().nonnegative(),
  newMax: z.number().int().nonnegative(),
  milestoneCrossed: z.number().int().positive().nullable(),
});
export const HistoryEntrySchema = z.discriminatedUnion("kind", [WorkoutEntrySchema, RetestEntrySchema]);
export type WorkoutEntry = z.infer<typeof WorkoutEntrySchema>;
export type RetestEntry = z.infer<typeof RetestEntrySchema>;
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;

export const ActiveWorkoutSchema = z.object({
  id: z.string().min(1),
  day: z.enum(DAYS),
  openedAt: DateTimestampSchema,
});

const DayValuesSchema = z.object({
  solo: PrescriptionSchema.nullable(),
  A: PrescriptionSchema.nullable(),
  B: PrescriptionSchema.nullable(),
});

const ProgressFields = {
  testedMax: z.number().int().nonnegative(),
  testedAt: DateTimestampSchema,
  assistance: z.enum(ASSISTANCE_METHODS),
  prescriptions: DayValuesSchema,
  comfortableStreaks: z.object({
    solo: z.number().int().nonnegative(),
    A: z.number().int().nonnegative(),
    B: z.number().int().nonnegative(),
  }),
  difficultStreak: z.number().int().nonnegative(),
  offers: z.array(OfferSchema),
  acceptedAssistance: AcceptedAssistanceSchema.nullable(),
  assistanceLevel: z.number().int().nonnegative().safe().optional(),
  rowHeightLevel: z.number().int().nonnegative().safe().optional(),
  lighterWeekEndsAt: DateTimestampSchema.nullable(),
  retestDeferredUntil: DateTimestampSchema.nullable(),
  activeDay: z.enum(DAYS),
  activeWorkout: ActiveWorkoutSchema.nullable(),
  confirmedHistoryId: z.string().min(1).nullable(),
};

export const ProgressV1Schema = z.object({
  ...ProgressFields,
  history: z.array(WorkoutHistoryEntryV1Schema),
});

export const ProgressSchema = z.object({
  ...ProgressFields,
  history: z.array(HistoryEntrySchema),
});
export type Progress = z.infer<typeof ProgressSchema>;

export const SnapshotV1Schema = z.object({
  version: z.literal(1),
  revision: z.number().int().safe().nonnegative(),
  progress: ProgressV1Schema,
});
export const SnapshotSchema = z.object({
  version: z.literal(2),
  revision: z.number().int().safe().nonnegative(),
  progress: ProgressSchema,
});
export type Snapshot = z.infer<typeof SnapshotSchema>;
export type SnapshotV1 = z.infer<typeof SnapshotV1Schema>;

export function emptyPrescriptions(): Progress["prescriptions"] {
  return { solo: null, A: null, B: null };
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
