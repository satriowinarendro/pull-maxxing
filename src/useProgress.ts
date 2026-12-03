import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Progress, Snapshot } from "./training/model";
import type { TrainingAction } from "./training/progress";
import { applyTrainingAction, createProgress } from "./training/progress";
import {
  clearUnreadableSnapshot,
  readSnapshot,
  restoreSnapshot,
  saveInitialProgress,
  STORAGE_KEY,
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
  clearUnreadableData: () => Promise<void>;
  createBaseline: (max: number, now: number, workoutId: string) => Promise<void>;
  dispatch: (action: TrainingAction) => Promise<void>;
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
  return JSON.stringify(snapshot);
}

function nextMemoryRevision(revision: number): number {
  return Math.min(Number.MAX_SAFE_INTEGER, revision + 1);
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

  const clearUnreadableData = useCallback(async () => {
    const latest = currentView.current;
    if (latest.health !== "invalid" || latest.invalidRaw === null) return;
    const storage = browserStorage();
    if (!storage) {
      setView((current) => ({ ...current, message: "Saved progress could not be cleared." }));
      return;
    }
    const result = await clearUnreadableSnapshot(storage, latest.invalidRaw, lockManager());
    if (result.status === "cleared") {
      setView({ health: "missing", snapshot: null, message: null, invalidRaw: null, raw: null });
    } else if (result.status === "changed") {
      setView({ ...viewFromRead(result.current), message: "Saved progress changed in another tab. The latest version was loaded." });
    } else {
      setView((current) => ({ ...current, message: result.message }));
    }
  }, []);

  const createBaseline = useCallback(async (max: number, now: number, workoutId: string) => {
    const latest = currentView.current;
    if (pendingRestore.current || latest.health === "invalid" || latest.snapshot !== null || latest.health === "loading") return;
    const progress = createProgress(max, now, workoutId);
    const memorySnapshot: Snapshot = { version: 2, revision: 1, progress };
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

  const dispatch = useCallback(async (action: TrainingAction) => {
    if (pendingRestore.current) return;
    const latest = currentView.current;
    const snapshot = latest.snapshot;
    if (!snapshot || latest.health === "invalid" || latest.health === "loading" || latest.health === "missing") return;
    if (latest.health === "session-only" || latest.health === "unavailable") {
      setView((current) => {
        if (!current.snapshot) return current;
        const progress = applyTrainingAction(current.snapshot.progress, action);
        if (progress === current.snapshot.progress) return current;
        return {
          ...current,
          health: "session-only",
          snapshot: { ...current.snapshot, revision: nextMemoryRevision(current.snapshot.revision), progress },
          message: "Progress could not be saved. Your work is available for this visit.",
        };
      });
      return;
    }
    const storage = browserStorage();
    if (!storage) {
      setView((current) => {
        if (!current.snapshot) return current;
        const progress = applyTrainingAction(current.snapshot.progress, action);
        return progress === current.snapshot.progress ? current : {
          ...current,
          health: "session-only",
          snapshot: { ...current.snapshot, revision: nextMemoryRevision(current.snapshot.revision), progress },
          message: "Progress could not be saved. Your work is available for this visit.",
        };
      });
      return;
    }
    const result = await transactSnapshot(storage, snapshot.revision, (progress) => applyTrainingAction(progress, action), lockManager());
    if (result.status === "saved" || result.status === "unchanged") {
      setView({ health: "ready", snapshot: result.snapshot, message: null, invalidRaw: null, raw: result.raw });
    } else if (result.status === "stale") {
      setView({ ...viewFromRead(result.current), message: "Saved progress changed in another tab. The latest version was loaded." });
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
    } else if (result.status === "blocked") {
      setView(viewFromRead(result.current));
    }
  }, []);

  const restore = useCallback(async (
    imported: Snapshot,
    expectedRaw: string | null,
    expectedSessionSnapshot: string | null,
  ): Promise<{ ok: boolean; message?: string; changed?: boolean; raw?: string | null; sessionSnapshot?: string | null }> => {
    if (pendingRestore.current) return { ok: false, message: "A restore is already in progress." };
    const latest = currentView.current;
    const currentSessionSnapshot = latest.health === "session-only" && latest.snapshot ? JSON.stringify(latest.snapshot) : null;
    if (currentSessionSnapshot !== expectedSessionSnapshot) {
      const message = "Progress changed after this preview. Review the updated replacement summary and confirm again.";
      setView((current) => ({ ...current, message }));
      return { ok: false, message, changed: true, raw: latest.raw, sessionSnapshot: currentSessionSnapshot };
    }
    if (latest.raw !== expectedRaw) {
      const message = "Saved progress changed after this preview. Review the updated replacement summary and confirm again.";
      setView({ ...latest, message });
      return { ok: false, message, changed: true, raw: latest.raw, sessionSnapshot: latest.health === "session-only" ? JSON.stringify(latest.snapshot) : null };
    }
    const storage = browserStorage();
    if (!storage) return { ok: false, message: "Saved progress could not be restored in this browser. Keep the selected backup and try again." };
    pendingRestore.current = true;
    try {
      const result = await restoreSnapshot(storage, imported, expectedRaw, lockManager());
      if (result.status === "restored") {
      setView({ health: "ready", snapshot: result.snapshot, message: "Progress restored.", invalidRaw: null, raw: serialized(result.snapshot) });
        return { ok: true };
      }
      if (result.status === "changed") {
        const message = "Saved progress changed after this preview. Review the updated replacement summary and confirm again.";
        const latestAfterRead = currentView.current;
        const restoredContext = latestAfterRead.health === "session-only" && latestAfterRead.snapshot
          ? { ...latestAfterRead, raw: result.current.raw, message }
          : { ...viewFromRead(result.current), message };
        setView(restoredContext);
        return {
          ok: false,
          message,
          changed: true,
          raw: result.current.raw,
          sessionSnapshot: restoredContext.health === "session-only" && restoredContext.snapshot ? JSON.stringify(restoredContext.snapshot) : null,
        };
      }
      setView((current) => ({ ...current, message: result.message }));
      return { ok: false, message: result.message };
    } finally {
      pendingRestore.current = false;
    }
  }, []);

  return { ...view, progress: view.snapshot?.progress ?? null, retry, clearUnreadableData, createBaseline, dispatch, restore };
}
