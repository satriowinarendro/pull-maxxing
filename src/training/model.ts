import { z } from "zod";

export const MOVEMENTS = ["strict", "assisted", "rows"] as const;
export const ASSISTANCE_METHODS = ["foot", "band", "machine"] as const;
export const DAYS = ["solo", "A", "B"] as const;
export const FEEDBACK = ["comfortable", "about-right", "too-hard"] as const;

export type Movement = (typeof MOVEMENTS)[number];
export type AssistanceMethod = (typeof ASSISTANCE_METHODS)[number];
export type TrainingDay = (typeof DAYS)[number];
export type Feedback = (typeof FEEDBACK)[number];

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
    createdAt: z.number().int().nonnegative(),
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal("assistance"),
    day: z.enum(DAYS),
    method: z.enum(ASSISTANCE_METHODS),
    direction: z.enum(["more", "less"]),
    targets: z.array(z.number().int().positive()).min(1),
    createdAt: z.number().int().nonnegative(),
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal("lighter-week"),
    durationDays: z.literal(7),
    createdAt: z.number().int().nonnegative(),
  }),
]);
export type Offer = z.infer<typeof OfferSchema>;

export const AcceptedAssistanceSchema = z.object({
  method: z.enum(ASSISTANCE_METHODS),
  direction: z.enum(["more", "less"]),
  targets: z.array(z.number().int().positive()).min(1),
  acceptedAt: z.number().int().nonnegative(),
});

export const LoggedExerciseSchema = z.object({
  movement: z.enum(MOVEMENTS),
  sets: z.array(z.number().int().positive()).min(1),
});

export const HistoryEntrySchema = z.object({
  id: z.string().min(1),
  workoutId: z.string().min(1),
  completedAt: z.number().int().nonnegative(),
  day: z.enum(DAYS),
  feedback: z.enum(FEEDBACK),
  exercises: z.array(LoggedExerciseSchema),
  wasLighterWeek: z.boolean(),
});
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;

export const ActiveWorkoutSchema = z.object({
  id: z.string().min(1),
  day: z.enum(DAYS),
  openedAt: z.number().int().nonnegative(),
});

const DayValuesSchema = z.object({
  solo: PrescriptionSchema.nullable(),
  A: PrescriptionSchema.nullable(),
  B: PrescriptionSchema.nullable(),
});

export const ProgressSchema = z.object({
  testedMax: z.number().int().nonnegative(),
  testedAt: z.number().int().nonnegative(),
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
  lighterWeekEndsAt: z.number().int().nonnegative().nullable(),
  retestDeferredUntil: z.number().int().nonnegative().nullable(),
  activeDay: z.enum(DAYS),
  activeWorkout: ActiveWorkoutSchema.nullable(),
  confirmedHistoryId: z.string().min(1).nullable(),
  history: z.array(HistoryEntrySchema),
});
export type Progress = z.infer<typeof ProgressSchema>;

export const SnapshotSchema = z.object({
  version: z.literal(1),
  revision: z.number().int().nonnegative(),
  progress: ProgressSchema,
});
export type Snapshot = z.infer<typeof SnapshotSchema>;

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
