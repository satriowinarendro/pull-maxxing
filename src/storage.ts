import {
  SnapshotSchema,
  SnapshotV1Schema,
  SnapshotV2Schema,
  type Offer,
  type Progress,
  type Snapshot,
  type SnapshotV2,
} from "./training/model";
import { initialPrescriptions, nextEasierOffer, nextHarderOffers } from "./training/program";

export const STORAGE_KEY = "pull-maxxing:progress";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type ReadResult =
  | { status: "missing"; raw: null }
  | { status: "valid"; snapshot: Snapshot; raw: string }
  | { status: "invalid"; message: string; raw: string }
  | { status: "unavailable"; message: string; raw: null };

export type WriteResult = { ok: true } | { ok: false; message: string };
export type DecodeResult = { status: "valid"; snapshot: Snapshot } | { status: "invalid"; message: string };

function repairLegacyMilestone(progress: Progress): Progress {
  // Older saves at 25+ recorded the milestone without creating any workouts.
  if (progress.testedMax >= 25 && Object.values(progress.prescriptions).every((plan) => plan === null)) {
    return { ...progress, prescriptions: initialPrescriptions(progress.testedMax) };
  }
  return progress;
}

const DEFAULT_ASSISTANCE_SETUPS = {
  foot: "Same stable foot support",
  band: "Same band and anchor point",
  machine: "Same machine counterweight",
};

function migrateOffer(offer: SnapshotV2["progress"]["offers"][number], progress: Progress): Offer | null {
  if (offer.kind === "lighter-week") return offer;
  if (offer.day !== (offer.kind === "sets" ? offer.prescription.day : offer.day)) return null;
  const source = progress.prescriptions[offer.day];
  if (!source) return null;
  if (offer.kind === "assistance") {
    const assisted = source.exercises.find((exercise) => exercise.movement === "assisted");
    if (offer.method !== progress.assistance || !assisted || offer.targets.length !== assisted.targets.length) return null;
    const expected = offer.direction === "less"
      ? nextHarderOffers(progress, offer.day).find((candidate) => candidate.kind === "assistance")
      : nextEasierOffer(progress, offer.day, "assisted");
    if (expected?.kind !== "assistance" || expected.targets.length !== offer.targets.length
      || expected.targets.some((target, index) => target !== offer.targets[index])) return null;
    return {
      ...offer,
      source,
      sourceSetup: DEFAULT_ASSISTANCE_SETUPS[offer.method],
      sourceMethod: progress.assistance,
      reason: offer.direction === "less" ? "progression" : "difficult",
      assistanceLevel: expected.assistanceLevel,
    };
  }
  const changedExercise = offer.prescription.exercises.find((exercise) => {
    const previous = source.exercises.find((item) => item.movement === exercise.movement);
    return previous && (previous.targets.length !== exercise.targets.length || previous.targets.some((target, index) => target !== exercise.targets[index]));
  });
  if (!changedExercise || offer.prescription.exercises.some((exercise) => {
    const previous = source.exercises.find((item) => item.movement === exercise.movement);
    return !previous || (exercise.movement !== changedExercise.movement
      && (previous.targets.length !== exercise.targets.length || previous.targets.some((target, index) => target !== exercise.targets[index])));
  })) return null;
  const movement = changedExercise?.movement ?? source.exercises[0]?.movement;
  if (!movement || source.exercises.length !== offer.prescription.exercises.length) return null;
  const matchesPrescription = (expected: typeof source | null | undefined) =>
    expected !== null && expected !== undefined && expected.exercises.length === offer.prescription.exercises.length
    && !expected.exercises.some((exercise, index) => {
      const prior = offer.prescription.exercises[index];
      return prior?.movement !== exercise.movement || prior.targets.length !== exercise.targets.length
        || prior.targets.some((target, targetIndex) => target !== exercise.targets[targetIndex]);
    });
  if (offer.reason === "progression") {
    const expected = nextHarderOffers(progress, offer.day).find((candidate) => candidate.kind === "sets" && candidate.movement === movement);
    if (!expected || expected.kind !== "sets" || !matchesPrescription(expected.prescription)) return null;
    return {
      ...offer,
      movement,
      source,
      ...(expected.assistanceLevel === undefined ? {} : { assistanceLevel: expected.assistanceLevel }),
      ...(expected.rowHeightLevel === undefined ? {} : { rowHeightLevel: expected.rowHeightLevel, sourceRowSetup: progress.rowSetup }),
      reason: offer.reason,
    };
  }
  const expected = nextEasierOffer(progress, offer.day, movement);
  if (!expected || expected.kind !== "sets" || !matchesPrescription(expected.prescription)) return null;
  return { ...offer, movement, source, reason: offer.reason };
}

function migrateV2Progress(progress: SnapshotV2["progress"]): Progress {
  const migrated = {
    ...progress,
    offers: progress.offers
      .map((offer) => migrateOffer(offer, progress as Progress))
      .filter((offer): offer is Offer => offer !== null),
    acceptedAssistance: progress.acceptedAssistance
      ? {
          ...progress.acceptedAssistance,
          sourceSetup: DEFAULT_ASSISTANCE_SETUPS[progress.acceptedAssistance.method],
          nextSetup: DEFAULT_ASSISTANCE_SETUPS[progress.acceptedAssistance.method],
        }
      : null,
    assistanceLevel: 1,
    rowHeightLevel: 0,
    assistanceSetups: DEFAULT_ASSISTANCE_SETUPS,
    rowSetup: "Same safely secured bar height",
    recovery: { solo: [], A: [], B: [] },
    lastComparableDoses: { solo: null, A: null, B: null },
    variation: null,
    ceilingStreaks: { solo: 0, A: 0, B: 0 },
    plateauRetestEligible: false,
    history: progress.history.map((entry) => entry.kind === "workout"
      ? { ...entry, completionConfirmed: false, variation: null }
      : entry),
  };
  const normalized = migrated as Progress;
  const legacyEntry = initialPrescriptions(progress.testedMax);
  if (progress.testedMax >= 7 && progress.testedMax <= 9) {
    legacyEntry.solo = { day: "solo", exercises: [{ movement: "strict", targets: [3, 3, 3, 3] }] };
  }
  for (const day of ["solo", "A", "B"] as const) {
    const current = normalized.prescriptions[day];
    const entry = legacyEntry[day];
    if (!current || !entry) continue;
    const currentTotals = new Map(current.exercises.map((exercise) => [exercise.movement, exercise.targets.reduce((sum, value) => sum + value, 0)]));
    const entryTotals = new Map(entry.exercises.map((exercise) => [exercise.movement, exercise.targets.reduce((sum, value) => sum + value, 0)]));
    const reducedMovement = [...currentTotals].find(([movement, reps]) => (entryTotals.get(movement) ?? reps) > reps)?.[0];
    if (!reducedMovement) continue;
    const restore = nextHarderOffers(normalized, day).find((candidate) => {
      if (candidate.kind !== "sets" || candidate.movement !== reducedMovement) return false;
      const targets = candidate.prescription.exercises.find((exercise) => exercise.movement === reducedMovement)?.targets ?? [];
      const total = targets.reduce((sum, value) => sum + value, 0);
      return total > (currentTotals.get(reducedMovement) ?? 0) && total <= (entryTotals.get(reducedMovement) ?? 0);
    });
    if (!restore || restore.kind !== "sets") continue;
    normalized.recovery[day] = [{
      prescription: restore.prescription,
      assistanceLevel: normalized.assistanceLevel,
      rowHeightLevel: normalized.rowHeightLevel,
      assistanceMethod: normalized.assistance,
      assistanceSetup: normalized.assistanceSetups[normalized.assistance],
      rowSetup: normalized.rowSetup,
      variation: null,
    }];
  }
  return normalized;
}

function migrateV1(value: unknown): Snapshot | null {
  const parsed = SnapshotV1Schema.safeParse(value);
  if (!parsed.success) return null;
  const v2: SnapshotV2 = {
    version: 2,
    revision: parsed.data.revision,
    progress: {
      ...parsed.data.progress,
      history: parsed.data.progress.history.map((entry) => ({
        kind: "workout" as const,
        ...entry,
        target: { kind: "unrecorded" as const },
      })),
    },
  };
  const migrated: Snapshot = {
    version: 3,
    revision: v2.revision,
    progress: repairLegacyMilestone(migrateV2Progress(v2.progress)),
  };
  const checked = SnapshotSchema.safeParse(migrated);
  return checked.success ? checked.data : null;
}

function migrateV2(value: unknown): Snapshot | null {
  const parsed = SnapshotV2Schema.safeParse(value);
  if (!parsed.success) return null;
  const migrated: Snapshot = {
    version: 3,
    revision: parsed.data.revision,
    progress: repairLegacyMilestone(migrateV2Progress(parsed.data.progress)),
  };
  const checked = SnapshotSchema.safeParse(migrated);
  return checked.success ? checked.data : null;
}

/** Decode both supported on-disk and backup formats with the same validation path. */
export function decodeSnapshotJSON(raw: string): DecodeResult {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { status: "invalid", message: "This file is not valid JSON." };
  }

  if (typeof value === "object" && value !== null && "version" in value && (value.version === 1 || value.version === 2)) {
    const snapshot = value.version === 1 ? migrateV1(value) : migrateV2(value);
    return snapshot
      ? { status: "valid", snapshot }
      : { status: "invalid", message: "This file has invalid or unsupported progress data." };
  }
  const parsed = SnapshotSchema.safeParse(value);
  return parsed.success
    ? { status: "valid", snapshot: { ...parsed.data, progress: repairLegacyMilestone(parsed.data.progress) } }
    : { status: "invalid", message: "This file has invalid or unsupported progress data." };
}

export function makeSnapshot(progress: Progress, revision: number): Snapshot {
  return SnapshotSchema.parse({ version: 3, revision, progress });
}

export function readSnapshot(storage: StorageLike): ReadResult {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { status: "unavailable", message: "Saved progress could not be read. Your work is available for this visit.", raw: null };
  }
  if (raw === null) return { status: "missing", raw: null };
  const decoded = decodeSnapshotJSON(raw);
  return decoded.status === "valid"
    ? { status: "valid", snapshot: decoded.snapshot, raw }
    : { status: "invalid", message: "Saved progress is in an unrecognized or damaged format. Retry or restore a backup to continue.", raw };
}

export function writeSnapshot(storage: StorageLike, snapshot: Snapshot): WriteResult {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(SnapshotSchema.parse(snapshot)));
    return { ok: true };
  } catch {
    return { ok: false, message: "Progress could not be saved. Your work is available for this visit." };
  }
}

export function clearSnapshot(storage: StorageLike): WriteResult {
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, message: "Saved progress could not be cleared." };
  }
}

export type ClearInvalidResult =
  | { status: "cleared" }
  | { status: "changed"; current: ReadResult }
  | { status: "failed"; message: string };

export async function clearUnreadableSnapshot(
  storage: StorageLike,
  expectedRaw: string,
  lockManager?: LockManager | null,
): Promise<ClearInvalidResult> {
  const perform = (): ClearInvalidResult => {
    const current = readSnapshot(storage);
    if (current.status !== "invalid" || current.raw !== expectedRaw) return { status: "changed", current };
    const confirmed = readSnapshot(storage);
    if (confirmed.status !== "invalid" || confirmed.raw !== expectedRaw) return { status: "changed", current: confirmed };
    const result = clearSnapshot(storage);
    return result.ok ? { status: "cleared" } : { status: "failed", message: result.message };
  };
  if (lockManager) {
    try {
      return await lockManager.request(STORAGE_KEY, perform);
    } catch {
      // Preserve the read-before-clear guard if Web Locks cannot be used.
    }
  }
  return perform();
}

export type TransactionResult =
  | { status: "saved"; snapshot: Snapshot; raw: string }
  | { status: "unchanged"; snapshot: Snapshot; raw: string }
  | { status: "stale"; current: ReadResult }
  | { status: "blocked"; current: ReadResult }
  | { status: "write-failed"; snapshot: Snapshot; message: string };

export async function transactSnapshot(
  storage: StorageLike,
  expectedRevision: number,
  update: (progress: Progress) => Progress,
  lockManager?: LockManager | null,
): Promise<TransactionResult> {
  const perform = (): TransactionResult => {
    const current = readSnapshot(storage);
    if (current.status === "invalid" || current.status === "unavailable") return { status: "blocked", current };
    const revision = current.status === "valid" ? current.snapshot.revision : 0;
    if (revision !== expectedRevision || (current.status === "missing" && expectedRevision !== 0)) {
      return { status: "stale", current };
    }
    if (current.status !== "valid") return { status: "blocked", current };
    if (revision >= Number.MAX_SAFE_INTEGER) return { status: "write-failed", snapshot: current.snapshot, message: "Progress could not be saved because its revision limit was reached." };
    const nextProgress = update(current.snapshot.progress);
    if (nextProgress === current.snapshot.progress) return { status: "unchanged", snapshot: current.snapshot, raw: current.raw };
    const next = makeSnapshot(nextProgress, revision + 1);
    // The browser's synchronous storage API makes this second raw check the
    // final guard when Web Locks are unavailable.
    const beforeWrite = readSnapshot(storage);
    if (beforeWrite.status !== "valid" || beforeWrite.raw !== current.raw) {
      return { status: "stale", current: beforeWrite };
    }
    const written = writeSnapshot(storage, next);
    return written.ok ? { status: "saved", snapshot: next, raw: JSON.stringify(next) } : { status: "write-failed", snapshot: next, message: written.message };
  };

  if (lockManager) {
    try {
      return await lockManager.request(STORAGE_KEY, perform);
    } catch {
      // Lock availability is an optimization. Continue with the raw-value check.
    }
  }
  return perform();
}

export async function saveInitialProgress(
  storage: StorageLike,
  progress: Progress,
  lockManager?: LockManager | null,
): Promise<TransactionResult> {
  const perform = (): TransactionResult => {
    const current = readSnapshot(storage);
    if (current.status === "invalid" || current.status === "unavailable") return { status: "blocked", current };
    if (current.status === "valid") return { status: "stale", current };
    const beforeWrite = readSnapshot(storage);
    if (beforeWrite.status !== "missing") return { status: "stale", current: beforeWrite };
    const snapshot = makeSnapshot(progress, 1);
    const written = writeSnapshot(storage, snapshot);
    return written.ok
      ? { status: "saved", snapshot, raw: JSON.stringify(snapshot) }
      : { status: "write-failed", snapshot, message: written.message };
  };
  if (lockManager) {
    try {
      return await lockManager.request(STORAGE_KEY, perform);
    } catch {
      // Fall through to the read-before-write check if Web Locks are unavailable.
    }
  }
  return perform();
}

export type RestoreResult =
  | { status: "restored"; snapshot: Snapshot }
  | { status: "changed"; current: ReadResult }
  | { status: "failed"; message: string };

export async function restoreSnapshot(
  storage: StorageLike,
  imported: Snapshot,
  expectedRaw: string | null,
  lockManager?: LockManager | null,
): Promise<RestoreResult> {
  const perform = (): RestoreResult => {
    let raw: string | null;
    try {
      raw = storage.getItem(STORAGE_KEY);
    } catch {
      return { status: "failed", message: "Saved progress could not be checked. Retry the restore." };
    }
    if (raw !== expectedRaw) return { status: "changed", current: readSnapshot(storage) };
    const decodedCurrent = raw === null ? null : decodeSnapshotJSON(raw);
    const destinationRevision = decodedCurrent?.status === "valid" ? decodedCurrent.snapshot.revision : 0;
    if (destinationRevision >= Number.MAX_SAFE_INTEGER) {
      return { status: "failed", message: "Saved progress has reached its revision limit and could not be replaced." };
    }
    let snapshot: Snapshot;
    try {
      // The source revision is intentionally ignored; only the destination advances.
      snapshot = makeSnapshot(imported.progress, destinationRevision + 1);
    } catch {
      return { status: "failed", message: "This backup could not be prepared for restore." };
    }
    let beforeWrite: string | null;
    try {
      beforeWrite = storage.getItem(STORAGE_KEY);
    } catch {
      return { status: "failed", message: "Saved progress could not be checked. Retry the restore." };
    }
    if (beforeWrite !== expectedRaw) return { status: "changed", current: readSnapshot(storage) };
    const written = writeSnapshot(storage, snapshot);
    return written.ok ? { status: "restored", snapshot } : { status: "failed", message: written.message };
  };
  if (lockManager) {
    try {
      return await lockManager.request(STORAGE_KEY, perform);
    } catch {
      // Keep the same raw-value check when Web Locks cannot be used.
    }
  }
  return perform();
}
