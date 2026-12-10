import { z } from "zod";
import { ProgressSchema, SnapshotSchema, type Progress, type Snapshot } from "./training/model";

const V4SnapshotSchema = z.object({
  version: z.literal(4),
  revision: z.number().int().safe().nonnegative(),
  progress: ProgressSchema,
}).strict();

function containsNegativeMovement(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsNegativeMovement);
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  if (record["movement"] === "negative") return true;
  return Object.values(record).some(containsNegativeMovement);
}

function containsV5Field(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsV5Field);
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  if (["beginnerMovement", "beginnerPlans", "beginnerRowSetup", "beginnerStarterOffer"].some((key) => key in record)) return true;
  return Object.values(record).some(containsV5Field);
}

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

/** Read current v5 data and upgrade the supported v4 snapshot without altering its workouts or history. */
export function decodeSnapshotJSON(raw: string): DecodeResult {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { status: "invalid", message: "This file is not valid JSON." };
  }
  const current = SnapshotSchema.safeParse(value);
  if (current.success) return { status: "valid", snapshot: current.data };

  const legacy = V4SnapshotSchema.safeParse(value);
  if (!legacy.success || containsNegativeMovement(legacy.data.progress) || containsV5Field(value)) {
    return { status: "invalid", message: "This file has invalid or unsupported progress data." };
  }
  const progress: Progress = {
    ...legacy.data.progress,
    beginnerMovement: null,
    beginnerPlans: { negative: null, rows: null },
    beginnerRowSetup: null,
    beginnerStarterOffer: legacy.data.progress.testedMax <= 2,
  };
  return {
    status: "valid",
    snapshot: SnapshotSchema.parse({ version: 5, revision: legacy.data.revision, progress }),
  };
}

export function makeSnapshot(progress: Progress, revision: number): Snapshot {
  return SnapshotSchema.parse({ version: 5, revision, progress });
}

export function serializeSnapshot(snapshot: Snapshot): string {
  return JSON.stringify(SnapshotSchema.parse(snapshot));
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
    : { status: "invalid", message: "Saved progress can’t be opened. Clear progress to start a new plan.", raw };
}

export function writeSnapshot(storage: StorageLike, snapshot: Snapshot): WriteResult {
  try {
    storage.setItem(STORAGE_KEY, serializeSnapshot(snapshot));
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

export type ClearSnapshotResult =
  | { status: "cleared" }
  | { status: "changed"; current: ReadResult }
  | { status: "failed"; message: string };

export async function clearSnapshotIfUnchanged(
  storage: StorageLike,
  expectedRaw: string,
  expectedStatus: "valid" | "invalid",
  lockManager?: LockManager | null,
): Promise<ClearSnapshotResult> {
  const perform = (): ClearSnapshotResult => {
    const current = readSnapshot(storage);
    if (current.status !== expectedStatus || current.raw !== expectedRaw) return { status: "changed", current };
    const confirmed = readSnapshot(storage);
    if (confirmed.status !== expectedStatus || confirmed.raw !== expectedRaw) return { status: "changed", current: confirmed };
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
  expectedRaw: string,
  lockManager?: LockManager | null,
): Promise<TransactionResult> {
  const perform = (): TransactionResult => {
    const current = readSnapshot(storage);
    if (current.status === "invalid" || current.status === "unavailable") return { status: "blocked", current };
    const revision = current.status === "valid" ? current.snapshot.revision : 0;
    if (revision !== expectedRevision || current.status !== "valid" || current.raw !== expectedRaw) {
      return { status: "stale", current };
    }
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
    return written.ok ? { status: "saved", snapshot: next, raw: serializeSnapshot(next) } : { status: "write-failed", snapshot: next, message: written.message };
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
      ? { status: "saved", snapshot, raw: serializeSnapshot(snapshot) }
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
