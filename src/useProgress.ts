import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Progress, Snapshot } from "./training/model";
import type { TrainingAction } from "./training/progress";
import { applyTrainingAction, createProgress } from "./training/progress";
import {
  clearSnapshotIfUnchanged,
  makeSnapshot,
  readSnapshot,
  restoreSnapshot,
  saveInitialProgress,
  STORAGE_KEY,
  serializeSnapshot,
  transactSnapshot,
  type ReadResult,
} from "./storage";

export type StorageHealth = "loading" | "ready" | "missing" | "invalid" | "unavailable" | "session-only";

interface ViewState {
  health: StorageHealth;
  message: string | null;
  snapshot: Snapshot | null;
  invalidRaw: string | null;
  raw: string | null;
}

export interface ProgressController extends ViewState {
  progress: Progress | null;
  retry: () => void;
  clearUnreadableData: (expectedRaw: string) => Promise<boolean>;
  clearProgress: (expectedRaw: string | null, expectedSessionSnapshot: string | null) => Promise<{ ok: boolean; message?: string; changed?: boolean; raw?: string | null; sessionSnapshot?: string | null }>;
  createBaseline: (max: number, now: number, workoutId: string) => Promise<void>;
  dispatch: (action: TrainingAction) => Promise<boolean>;
  restore: (
    snapshot: Snapshot,
    expectedRaw: string | null,
    expectedSessionSnapshot: string | null,
  ) => Promise<{ ok: boolean; message?: string; changed?: boolean; raw?: string | null; sessionSnapshot?: string | null }>;
}

function viewFromRead(result: ReadResult): ViewState {
  switch (result.status) {
    case "valid":
      return { health: "ready", snapshot: result.snapshot, message: null, invalidRaw: null, raw: result.raw };
    case "missing":
      return { health: "missing", snapshot: null, message: null, invalidRaw: null, raw: null };
    case "invalid":
      return { health: "invalid", snapshot: null, message: result.message, invalidRaw: result.raw, raw: result.raw };
    case "unavailable":
      return { health: "unavailable", snapshot: null, message: result.message, invalidRaw: null, raw: null };
  }
}

function browserStorage() {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function lockManager(): LockManager | null {
  try {
    return typeof navigator !== "undefined" ? navigator.locks ?? null : null;
  } catch {
    return null;
  }
}

function readFromBrowser(): ReadResult {
  const storage = browserStorage();
  return storage
    ? readSnapshot(storage)
    : { status: "unavailable", message: "Saved progress is unavailable in this browser. Your work can stay available for this visit.", raw: null };
}

function serialized(snapshot: Snapshot): string {
  return serializeSnapshot(snapshot);
}

function nextMemoryRevision(revision: number): number {
  return Math.min(Number.MAX_SAFE_INTEGER, revision + 1);
}

function requiresAppliedChange(action: TrainingAction): boolean {
  return action.type === "RETEST" || action.type === "ACCEPT_OFFER" || action.type === "APPLY_EASIER_PREVIEW"
    || action.type === "APPLY_SETUP_CHANGE"
    || action.type === "SET_ASSISTANCE" || action.type === "SET_ASSISTANCE_SETUP" || action.type === "SET_ROW_SETUP";
}

export function useProgress(): ProgressController {
  const [view, setView] = useState<ViewState>({
    health: "loading",
    message: null,
    snapshot: null,
    invalidRaw: null,
    raw: null,
  });
  const pendingRestore = useRef(false);
  const currentView = useRef(view);
  useLayoutEffect(() => {
    currentView.current = view;
  }, [view]);

  const retry = useCallback(() => setView(viewFromRead(readFromBrowser())), []);

  useEffect(() => {
    const timer = window.setTimeout(() => setView(viewFromRead(readFromBrowser())), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== STORAGE_KEY) return;
      if (currentView.current.health === "session-only") return;
      setView(viewFromRead(readFromBrowser()));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const clearUnreadableData = useCallback(async (expectedRaw: string): Promise<boolean> => {
    const latest = currentView.current;
    if (latest.health !== "invalid" || latest.invalidRaw !== expectedRaw) return false;
    const storage = browserStorage();
    if (!storage) {
      setView((current) => ({ ...current, message: "Saved progress could not be cleared." }));
      return false;
    }
    const result = await clearSnapshotIfUnchanged(storage, expectedRaw, "invalid", lockManager());
    if (result.status === "cleared") {
      setView({ health: "missing", snapshot: null, message: null, invalidRaw: null, raw: null });
      return true;
    } else if (result.status === "changed") {
      setView({ ...viewFromRead(result.current), message: "Saved progress changed in another tab. The latest version was loaded." });
    } else {
      setView((current) => ({ ...current, message: result.message }));
    }
    return false;
  }, []);

  const clearProgress = useCallback(async (
    expectedRaw: string | null,
    expectedSessionSnapshot: string | null,
  ): Promise<{ ok: boolean; message?: string; changed?: boolean; raw?: string | null; sessionSnapshot?: string | null }> => {
    if (pendingRestore.current) return { ok: false, message: "Another progress change is in progress. Try again." };
    const latest = currentView.current;
    if (!latest.snapshot || latest.health === "loading" || latest.health === "missing" || latest.health === "invalid") {
      return { ok: false, message: "There is no readable saved progress to clear." };
    }
    const currentSessionSnapshot = latest.health === "session-only" ? serialized(latest.snapshot) : null;
    if (latest.raw !== expectedRaw || currentSessionSnapshot !== expectedSessionSnapshot) {
      return { ok: false, message: "Progress changed after you opened this confirmation. Review the latest progress and confirm again.", changed: true, raw: latest.raw, sessionSnapshot: currentSessionSnapshot };
    }
    pendingRestore.current = true;
    try {
      if (latest.health === "session-only" || latest.health === "unavailable") {
        if (currentView.current.snapshot !== latest.snapshot || currentView.current.raw !== expectedRaw) {
          const newest = currentView.current;
          return { ok: false, message: "Progress changed after you opened this confirmation. Review the latest progress and confirm again.", changed: true, raw: newest.raw, sessionSnapshot: newest.snapshot ? serialized(newest.snapshot) : null };
        }
        const storage = browserStorage();
        if (storage) {
          const saved = readSnapshot(storage);
          if (saved.status === "unavailable") {
            return { ok: false, message: "Browser storage is unavailable. Your progress for this visit is still available, but a saved copy could not be checked." };
          }
          if (expectedRaw === null && saved.status === "missing") {
            // There is no disk copy to protect; clear only the current in-memory session.
          } else if (saved.status !== "missing" && saved.raw === expectedRaw) {
            const result = await clearSnapshotIfUnchanged(storage, expectedRaw!, saved.status, lockManager());
            if (result.status === "changed") {
              const message = "Saved progress changed in another tab. Your session progress is still available; review it and confirm the clear again.";
              setView({ ...latest, raw: result.current.raw, message });
              return { ok: false, message, changed: true, raw: result.current.raw, sessionSnapshot: currentSessionSnapshot };
            }
            if (result.status === "failed") return { ok: false, message: result.message };
          } else if (saved.status !== "missing") {
            const message = "Saved progress changed in another tab. Your session progress is still available; review it and confirm the clear again.";
            setView({ ...latest, raw: saved.raw, message });
            return { ok: false, message, changed: true, raw: saved.raw, sessionSnapshot: currentSessionSnapshot };
          }
        }
        setView({ health: "missing", snapshot: null, message: null, invalidRaw: null, raw: null });
        return { ok: true };
      }
      const storage = browserStorage();
      if (!storage || expectedRaw === null) return { ok: false, message: "Saved progress could not be checked. Retry the clear." };
      const result = await clearSnapshotIfUnchanged(storage, expectedRaw, "valid", lockManager());
      if (result.status === "cleared") {
        setView({ health: "missing", snapshot: null, message: null, invalidRaw: null, raw: null });
        return { ok: true };
      }
      if (result.status === "changed") {
        const message = "Saved progress changed in another tab. The latest version was loaded.";
        const newest = viewFromRead(result.current);
        setView({ ...newest, message });
        return { ok: false, message, changed: true, raw: result.current.raw, sessionSnapshot: null };
      }
      return { ok: false, message: result.message };
    } finally {
      pendingRestore.current = false;
    }
  }, []);

  const createBaseline = useCallback(async (max: number, now: number, workoutId: string) => {
    const latest = currentView.current;
    if (pendingRestore.current || latest.health === "invalid" || latest.snapshot !== null || latest.health === "loading") return;
    const progress = createProgress(max, now, workoutId);
    const memorySnapshot = makeSnapshot(progress, 1);
    const storage = browserStorage();
    if (!storage || latest.health === "unavailable" || latest.health === "session-only") {
      setView({
        health: "session-only",
        snapshot: memorySnapshot,
        message: "Progress could not be saved. Your work is available for this visit.",
        invalidRaw: null,
        raw: latest.raw,
      });
      return;
    }
    const result = await saveInitialProgress(storage, progress, lockManager());
    if (result.status === "saved") {
      setView({ health: "ready", snapshot: result.snapshot, message: null, invalidRaw: null, raw: result.raw });
    } else if (result.status === "write-failed") {
      setView({ health: "session-only", snapshot: result.snapshot, message: result.message, invalidRaw: null, raw: latest.raw });
    } else if (result.status === "stale") {
      setView({ ...viewFromRead(result.current), message: "Saved progress changed in another tab. The latest version was loaded." });
    } else if (result.status === "blocked" && result.current.status === "unavailable") {
      const next = viewFromRead(result.current);
      setView(next.health === "unavailable"
        ? { health: "session-only", snapshot: memorySnapshot, message: "Progress could not be saved. Your work is available for this visit.", invalidRaw: null, raw: latest.raw }
        : next);
    } else if (result.status === "blocked") {
      setView(viewFromRead(result.current));
    }
  }, []);

  const dispatch = useCallback(async (action: TrainingAction): Promise<boolean> => {
    const mustChange = requiresAppliedChange(action);
    if (pendingRestore.current) return false;
    const latest = currentView.current;
    const snapshot = latest.snapshot;
    if (!snapshot || latest.health === "invalid" || latest.health === "loading" || latest.health === "missing") return false;
    if (action.type === "RETEST" && snapshot.revision !== action.expectedRevision) return false;
    if (latest.health === "session-only" || latest.health === "unavailable") {
      const progress = applyTrainingAction(snapshot.progress, action);
      if (progress === snapshot.progress) return !mustChange;
      setView({
        ...latest,
        health: "session-only",
        snapshot: { ...snapshot, revision: nextMemoryRevision(snapshot.revision), progress },
        message: "Progress could not be saved. Your work is available for this visit.",
      });
      return true;
    }
    const storage = browserStorage();
    if (!storage) {
      const progress = applyTrainingAction(snapshot.progress, action);
      if (progress === snapshot.progress) return !mustChange;
      setView({
        ...latest,
        health: "session-only",
        snapshot: { ...snapshot, revision: nextMemoryRevision(snapshot.revision), progress },
        message: "Progress could not be saved. Your work is available for this visit.",
      });
      return true;
    }
    if (latest.raw === null) return false;
    const result = await transactSnapshot(storage, snapshot.revision, (progress) => applyTrainingAction(progress, action), latest.raw, lockManager());
    if (result.status === "saved" || result.status === "unchanged") {
      setView({ health: "ready", snapshot: result.snapshot, message: null, invalidRaw: null, raw: result.raw });
      return mustChange ? result.status === "saved" : true;
    } else if (result.status === "stale") {
      setView({ ...viewFromRead(result.current), message: "Saved progress changed in another tab. The latest version was loaded." });
      return false;
    } else if (result.status === "write-failed") {
      const memoryProgress = result.snapshot.revision === snapshot.revision
        ? applyTrainingAction(snapshot.progress, action)
        : result.snapshot.progress;
      setView({
        health: "session-only",
        snapshot: { ...result.snapshot, revision: nextMemoryRevision(result.snapshot.revision), progress: memoryProgress },
        message: result.message,
        invalidRaw: null,
        raw: latest.raw,
      });
      return !mustChange || result.snapshot.revision > snapshot.revision;
    } else if (result.status === "blocked" && result.current.status === "unavailable") {
      const unavailableMessage = result.current.message;
      setView((current) => {
        if (!current.snapshot) return { ...current, health: "session-only", message: unavailableMessage };
        const progress = applyTrainingAction(current.snapshot.progress, action);
        return {
          ...current,
          health: "session-only",
          snapshot: progress === current.snapshot.progress
            ? current.snapshot
            : { ...current.snapshot, revision: nextMemoryRevision(current.snapshot.revision), progress },
          message: unavailableMessage,
        };
      });
      return !mustChange || applyTrainingAction(snapshot.progress, action) !== snapshot.progress;
    } else if (result.status === "blocked") {
      setView(viewFromRead(result.current));
      return false;
    }
    return false;
  }, []);

  const restore = useCallback(async (
    imported: Snapshot,
    expectedRaw: string | null,
    expectedSessionSnapshot: string | null,
  ): Promise<{ ok: boolean; message?: string; changed?: boolean; raw?: string | null; sessionSnapshot?: string | null }> => {
    if (pendingRestore.current) return { ok: false, message: "A restore is already in progress." };
    const latest = currentView.current;
    const currentSessionSnapshot = latest.health === "session-only" && latest.snapshot ? serialized(latest.snapshot) : null;
    if (currentSessionSnapshot !== expectedSessionSnapshot) {
      const message = "Progress changed after this preview. Review the updated replacement summary and confirm again.";
      return { ok: false, message, changed: true, raw: latest.raw, sessionSnapshot: currentSessionSnapshot };
    }
    if (latest.raw !== expectedRaw) {
      const message = "Saved progress changed after this preview. Review the updated replacement summary and confirm again.";
      return { ok: false, message, changed: true, raw: latest.raw, sessionSnapshot: currentSessionSnapshot };
    }
    const storage = browserStorage();
    if (!storage) return { ok: false, message: "Saved progress could not be restored in this browser. Keep the selected backup and try again." };
    pendingRestore.current = true;
    try {
      const result = await restoreSnapshot(storage, imported, expectedRaw, lockManager());
      if (result.status === "restored") {
        setView({ health: "ready", snapshot: result.snapshot, message: null, invalidRaw: null, raw: serialized(result.snapshot) });
        return { ok: true };
      }
      if (result.status === "changed") {
        const message = "Saved progress changed after this preview. Review the updated replacement summary and confirm again.";
        const latestAfterRead = currentView.current;
        const restoredContext = latestAfterRead.health === "session-only" && latestAfterRead.snapshot
          ? { ...latestAfterRead, raw: result.current.raw }
          : viewFromRead(result.current);
        setView(restoredContext);
        return {
          ok: false,
          message,
          changed: true,
          raw: result.current.raw,
          sessionSnapshot: restoredContext.health === "session-only" && restoredContext.snapshot ? serialized(restoredContext.snapshot) : null,
        };
      }
      return { ok: false, message: result.message };
    } finally {
      pendingRestore.current = false;
    }
  }, []);

  return { ...view, progress: view.snapshot?.progress ?? null, retry, clearUnreadableData, clearProgress, createBaseline, dispatch, restore };
}
