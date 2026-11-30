import { useCallback, useEffect, useState } from "react";
import type { Progress, Snapshot } from "./training/model";
import type { TrainingAction } from "./training/progress";
import { applyTrainingAction, createProgress } from "./training/progress";
import {
  clearUnreadableSnapshot,
  readSnapshot,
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
}

export interface ProgressController extends ViewState {
  progress: Progress | null;
  retry: () => void;
  clearUnreadableData: () => Promise<void>;
  createBaseline: (max: number, now: number, workoutId: string) => Promise<void>;
  dispatch: (action: TrainingAction) => Promise<void>;
}

function viewFromRead(result: ReadResult): ViewState {
  switch (result.status) {
    case "valid":
      return { health: "ready", snapshot: result.snapshot, message: null, invalidRaw: null };
    case "missing":
      return { health: "missing", snapshot: null, message: null, invalidRaw: null };
    case "invalid":
      return { health: "invalid", snapshot: null, message: result.message, invalidRaw: result.raw };
    case "unavailable":
      return { health: "unavailable", snapshot: null, message: result.message, invalidRaw: null };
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
    : { status: "unavailable", message: "Saved progress is unavailable in this browser. Your work can stay available for this visit." };
}

export function useProgress(): ProgressController {
  const [view, setView] = useState<ViewState>({
    health: "loading",
    message: null,
    snapshot: null,
    invalidRaw: null,
  });

  const retry = useCallback(() => setView(viewFromRead(readFromBrowser())), []);

  useEffect(() => {
    const timer = window.setTimeout(() => setView(viewFromRead(readFromBrowser())), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== STORAGE_KEY) return;
      if (view.health === "session-only") return;
      setView(viewFromRead(readFromBrowser()));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [view.health]);

  const clearUnreadableData = useCallback(async () => {
    if (view.health !== "invalid" || view.invalidRaw === null) return;
    const storage = browserStorage();
    if (!storage) {
      setView((current) => ({ ...current, message: "Saved progress could not be cleared." }));
      return;
    }
    const result = await clearUnreadableSnapshot(storage, view.invalidRaw, lockManager());
    if (result.status === "cleared") {
      setView({ health: "missing", snapshot: null, message: null, invalidRaw: null });
    } else if (result.status === "changed") {
      setView({ ...viewFromRead(result.current), message: "Saved progress changed in another tab. The latest version was loaded." });
    } else {
      setView((current) => ({ ...current, message: result.message }));
    }
  }, [view]);

  const createBaseline = useCallback(async (max: number, now: number, workoutId: string) => {
    if (view.health === "invalid" || view.snapshot !== null || view.health === "loading") return;
    const progress = createProgress(max, now, workoutId);
    const memorySnapshot: Snapshot = { version: 1, revision: 1, progress };
    const storage = browserStorage();
    if (!storage || view.health === "unavailable" || view.health === "session-only") {
      setView({
        health: "session-only",
        snapshot: memorySnapshot,
        message: "Progress could not be saved. Your work is available for this visit.",
        invalidRaw: null,
      });
      return;
    }
    const result = await saveInitialProgress(storage, progress, lockManager());
    if (result.status === "saved") {
      setView({ health: "ready", snapshot: result.snapshot, message: null, invalidRaw: null });
    } else if (result.status === "write-failed") {
      setView({ health: "session-only", snapshot: result.snapshot, message: result.message, invalidRaw: null });
    } else if (result.status === "stale") {
      setView({ ...viewFromRead(result.current), message: "Saved progress changed in another tab. The latest version was loaded." });
    } else if (result.status === "blocked") {
      const next = viewFromRead(result.current);
      setView(next.health === "unavailable"
        ? { health: "session-only", snapshot: memorySnapshot, message: "Progress could not be saved. Your work is available for this visit.", invalidRaw: null }
        : next);
    }
  }, [view]);

  const dispatch = useCallback(async (action: TrainingAction) => {
    const snapshot = view.snapshot;
    if (!snapshot || view.health === "invalid" || view.health === "loading" || view.health === "missing") return;
    if (view.health === "session-only" || view.health === "unavailable") {
      setView((current) => {
        if (!current.snapshot) return current;
        const progress = applyTrainingAction(current.snapshot.progress, action);
        if (progress === current.snapshot.progress) return current;
        return {
          ...current,
          health: "session-only",
          snapshot: { ...current.snapshot, revision: current.snapshot.revision + 1, progress },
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
          snapshot: { ...current.snapshot, revision: current.snapshot.revision + 1, progress },
          message: "Progress could not be saved. Your work is available for this visit.",
        };
      });
      return;
    }
    const result = await transactSnapshot(
      storage,
      snapshot.revision,
      (progress) => applyTrainingAction(progress, action),
      lockManager(),
    );
    if (result.status === "saved" || result.status === "unchanged") {
      setView({ health: "ready", snapshot: result.snapshot, message: null, invalidRaw: null });
    } else if (result.status === "stale") {
      setView({ ...viewFromRead(result.current), message: "Saved progress changed in another tab. The latest version was loaded." });
    } else if (result.status === "write-failed") {
      setView({ health: "session-only", snapshot: result.snapshot, message: result.message, invalidRaw: null });
    } else if (result.current.status === "unavailable") {
      const unavailableMessage = result.current.message;
      setView((current) => {
        if (!current.snapshot) return { ...current, health: "session-only", message: unavailableMessage };
        const progress = applyTrainingAction(current.snapshot.progress, action);
        return {
          ...current,
          health: "session-only",
          snapshot: progress === current.snapshot.progress
            ? current.snapshot
            : { ...current.snapshot, revision: current.snapshot.revision + 1, progress },
          message: unavailableMessage,
        };
      });
    } else {
      setView(viewFromRead(result.current));
    }
  }, [view]);

  return { ...view, progress: view.snapshot?.progress ?? null, retry, clearUnreadableData, createBaseline, dispatch };
}
