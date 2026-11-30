import { SnapshotSchema, type Progress, type Snapshot } from "./training/model";
import { initialPrescriptions } from "./training/program";

export const STORAGE_KEY = "pull-maxxing:progress";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type ReadResult =
  | { status: "missing" }
  | { status: "valid"; snapshot: Snapshot }
  | { status: "invalid"; message: string; raw: string }
  | { status: "unavailable"; message: string };

export type WriteResult = { ok: true } | { ok: false; message: string };

export function makeSnapshot(progress: Progress, revision: number): Snapshot {
  return SnapshotSchema.parse({ version: 1, revision, progress });
}

export function readSnapshot(storage: StorageLike): ReadResult {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { status: "unavailable", message: "Saved progress could not be read. Your work is available for this visit." };
  }
  if (raw === null) return { status: "missing" };
  try {
    const value: unknown = JSON.parse(raw);
    const parsed = SnapshotSchema.safeParse(value);
    if (!parsed.success) {
      return {
        status: "invalid",
        message: "Saved progress is in an unrecognized or damaged format. Retry or clear it to continue.",
        raw,
      };
    }
    const snapshot = parsed.data;
    const { progress } = snapshot;
    // Older saves at 25+ recorded the milestone without creating any workouts.
    if (progress.testedMax >= 25 && Object.values(progress.prescriptions).every((plan) => plan === null)) {
      progress.prescriptions = initialPrescriptions(progress.testedMax);
    }
    return { status: "valid", snapshot };
  } catch {
    return { status: "invalid", message: "Saved progress could not be read. Retry or clear it to continue.", raw };
  }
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
  | { status: "saved"; snapshot: Snapshot }
  | { status: "unchanged"; snapshot: Snapshot }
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
    const nextProgress = update(current.snapshot.progress);
    if (nextProgress === current.snapshot.progress) return { status: "unchanged", snapshot: current.snapshot };
    const next = makeSnapshot(nextProgress, revision + 1);
    // The browser's synchronous storage API makes this second revision check the
    // final guard when Web Locks are unavailable.
    const beforeWrite = readSnapshot(storage);
    const beforeRevision = beforeWrite.status === "valid" ? beforeWrite.snapshot.revision : 0;
    if (beforeWrite.status !== "valid" || beforeRevision !== revision) {
      return { status: "stale", current: beforeWrite };
    }
    const written = writeSnapshot(storage, next);
    return written.ok ? { status: "saved", snapshot: next } : { status: "write-failed", snapshot: next, message: written.message };
  };

  if (lockManager) {
    try {
      return await lockManager.request(STORAGE_KEY, perform);
    } catch {
      // Lock availability is an optimization. Continue with the revision check.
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
      ? { status: "saved", snapshot }
      : { status: "write-failed", snapshot, message: written.message };
  };
  if (lockManager) {
    try {
      return await lockManager.request(STORAGE_KEY, perform);
    } catch {
      // Fall through to the revision check if Web Locks are unavailable.
    }
  }
  return perform();
}
