import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from "react";
import type { Snapshot, WorkoutEntry } from "../training/model";
import { feedbackLabel } from "../training/labels";
import { decodeSnapshotJSON, serializeSnapshot } from "../storage";
import type { ProgressController } from "../useProgress";
import { WorkoutExerciseSummary } from "./WorkoutExerciseSummary";
import { workoutExerciseSummaries } from "../training/workoutSummary";

const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

interface BackupPreview {
  snapshot: Snapshot;
  fileName: string;
  expectedRaw: string | null;
  expectedSessionSnapshot: string | null;
}

interface ProgressBackupProps {
  available: boolean;
  currentSnapshot: Snapshot | null;
  currentRaw: string | null;
  sessionOnly: boolean;
  onRestore: ProgressController["restore"];
  onClearProgress: ProgressController["clearProgress"];
}

type BackupToast = { kind: "success" | "error"; message: string };

const dateFormatter = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });

function dateStamp(now: Date): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function summarize(snapshot: Snapshot) {
  let workouts = 0;
  let retests = 0;
  let latest: WorkoutEntry | null = null;
  for (const entry of snapshot.progress.history) {
    if (entry.kind === "retest") {
      retests += 1;
    } else {
      workouts += 1;
      if (!latest || entry.completedAt > latest.completedAt) latest = entry;
    }
  }
  return { workouts, retests, latest };
}

function BackupSummary({ label, snapshot, empty }: {
  label: string;
  snapshot: Snapshot | null;
  empty?: string;
}) {
  const summary = snapshot ? summarize(snapshot) : null;
  const latest = summary?.latest;
  return (
    <section className="backup-summary" aria-label={label}>
      <h3>{label}</h3>
      {snapshot && summary ? (
        <>
          <dl className="backup-facts">
            <div><dt>Tested max</dt><dd>{snapshot.progress.testedMax}</dd></div>
            <div><dt>Test date</dt><dd>{dateFormatter.format(snapshot.progress.testedAt)}</dd></div>
            <div><dt>Workouts</dt><dd>{summary.workouts}</dd></div>
            <div><dt>Retests</dt><dd>{summary.retests}</dd></div>
          </dl>
          <div className="backup-latest">
            <h4>Latest workout</h4>
            {latest ? (
              <>
                <p>{dateFormatter.format(latest.completedAt)}</p>
                <p>Check-in <strong>{feedbackLabel[latest.outcome.kind]}</strong></p>
                <p>No exact reps recorded.</p>
                {latest.prescription.exercises.some((exercise) => exercise.movement === "assisted") && latest.assistanceSetup && <p>Assistance setup: {latest.assistanceSetup}</p>}
                {latest.prescription.exercises.some((exercise) => exercise.movement === "rows") && latest.rowSetup && <p>Row setup: {latest.rowSetup}</p>}
                {latest.prescription.exercises.length > 0 && (
                  <ul>
                    {workoutExerciseSummaries(latest).map((exercise) => (
                      <li key={`${exercise.movement}`}>
                        <WorkoutExerciseSummary exercise={exercise} />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : <p>No workouts logged yet.</p>}
          </div>
        </>
      ) : <p>{empty}</p>}
    </section>
  );
}

function exportSnapshot(snapshot: Snapshot) {
  const objectUrl = URL.createObjectURL(new Blob([JSON.stringify(JSON.parse(serializeSnapshot(snapshot)), null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = `pull-maxxing-progress-${dateStamp(new Date())}.json`;
  anchor.hidden = true;
  document.body.append(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

function Toast({ toast, onDismiss }: { toast: BackupToast | null; onDismiss: () => void }) {
  return (
    <div className={toast ? `backup-toast backup-toast--${toast.kind}` : "sr-only"}>
      <div role="status">{toast?.kind === "success" ? toast.message : ""}</div>
      <div role="alert">{toast?.kind === "error" ? toast.message : ""}</div>
      {toast && <button type="button" className="backup-toast-dismiss" onClick={onDismiss} aria-label="Dismiss backup notification">×</button>}
    </div>
  );
}

export function ProgressBackup({ available, currentSnapshot, currentRaw, sessionOnly, onRestore, onClearProgress }: ProgressBackupProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const returnFocus = useRef(false);
  const readSequence = useRef(0);
  const restoring = useRef(false);
  const clearing = useRef(false);
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [toast, setToast] = useState<BackupToast | null>(null);
  const [pending, setPending] = useState(false);
  const [clearConfirmation, setClearConfirmation] = useState<{ expectedRaw: string | null; expectedSessionSnapshot: string | null } | null>(null);
  const comparing = preview !== null;

  useEffect(() => {
    if (toast?.kind !== "success") return;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useLayoutEffect(() => {
    if (open && comparing) title.current?.focus();
  }, [open, comparing]);

  useLayoutEffect(() => {
    if (open || !returnFocus.current) return;
    returnFocus.current = false;
    if (available) trigger.current?.focus({ preventScroll: true });
    else document.getElementById("app-main")?.focus({ preventScroll: true });
  }, [open, available]);

  const openSheet = () => {
    setToast(null);
    dialog.current?.showModal();
    setOpen(true);
    title.current?.focus();
  };

  const closeSheet = () => {
    readSequence.current += 1;
    returnFocus.current = true;
    setPreview(null);
    setClearConfirmation(null);
    setOpen(false);
    dialog.current?.close();
  };

  const selectFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const sequence = ++readSequence.current;
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setToast(null);
    if (file.size > MAX_BACKUP_BYTES) {
      setToast({ kind: "error", message: "Choose a backup of 5 MiB or less." });
      return;
    }
    const expectedSessionSnapshot = sessionOnly && currentSnapshot ? serializeSnapshot(currentSnapshot) : null;
    try {
      const decoded = decodeSnapshotJSON(await file.text());
      if (sequence !== readSequence.current) return;
      if (decoded.status !== "valid") {
        setToast({ kind: "error", message: decoded.message });
        return;
      }
      setPreview({ snapshot: decoded.snapshot, fileName: file.name, expectedRaw: currentRaw, expectedSessionSnapshot });
    } catch {
      if (sequence === readSequence.current) {
        setToast({ kind: "error", message: "Couldn’t read the file. Choose a readable JSON backup and try again." });
      }
    }
  };

  const download = () => {
    if (!currentSnapshot) return;
    try {
      exportSnapshot(currentSnapshot);
      setToast({ kind: "success", message: "Backup download started." });
    } catch {
      setToast({ kind: "error", message: "Couldn’t download your backup. Try again." });
    }
  };

  const restore = async () => {
    if (!preview || restoring.current) return;
    restoring.current = true;
    setPending(true);
    setToast(null);
    try {
      const result = await onRestore(preview.snapshot, preview.expectedRaw, preview.expectedSessionSnapshot);
      if (result.ok) {
        closeSheet();
        setToast({ kind: "success", message: "Progress restored." });
      } else {
        setToast({ kind: "error", message: result.message ?? "Couldn’t restore progress. Try again." });
        if (result.changed) {
          setPreview({
            ...preview,
            expectedRaw: result.raw ?? null,
            expectedSessionSnapshot: result.sessionSnapshot ?? null,
          });
        }
      }
    } catch {
      setToast({ kind: "error", message: "Couldn’t restore progress. Try again." });
    } finally {
      restoring.current = false;
      setPending(false);
    }
  };

  const clearProgress = async () => {
    if (!clearConfirmation || clearing.current) return;
    clearing.current = true;
    setPending(true);
    setToast(null);
    try {
      const result = await onClearProgress(clearConfirmation.expectedRaw, clearConfirmation.expectedSessionSnapshot);
      if (result.ok) {
        closeSheet();
        setToast({ kind: "success", message: "Saved progress cleared. You can set a new baseline when you’re ready." });
      } else {
        setToast({ kind: "error", message: result.message ?? "Couldn’t clear saved progress. Try again." });
        setClearConfirmation(null);
      }
    } catch {
      setToast({ kind: "error", message: "Couldn’t clear saved progress. Try again." });
      setClearConfirmation(null);
    } finally {
      clearing.current = false;
      setPending(false);
    }
  };

  const replacing = currentSnapshot !== null || currentRaw !== null;
  return (
    <>
      <section className="panel backup-card backup-location" aria-labelledby="backup-title" hidden={!available}>
        <h2 id="backup-title">Progress backup</h2>
        <button ref={trigger} className="button" type="button" onClick={openSheet}>Manage progress backups</button>
      </section>
      <dialog
        className="backup-sheet"
        ref={dialog}
        aria-labelledby="backup-sheet-title"
        onCancel={(event) => {
          event.preventDefault();
          if (!restoring.current) closeSheet();
        }}
      >
        <div className="backup-sheet-content">
          <header className="backup-sheet-header">
            <h2 id="backup-sheet-title" ref={title} tabIndex={-1}>{preview ? "Review backup" : "Progress backups"}</h2>
            <button className="button" type="button" onClick={closeSheet} disabled={pending}>
              {preview ? "Cancel" : "Close"}
            </button>
          </header>
          <div className="backup-sheet-body">
            {preview ? (
              <>
                <p className="backup-file-name">{preview.fileName}</p>
                {replacing && <p>Restoring this file replaces the progress on this device.</p>}
                <div className="backup-comparison">
                  <BackupSummary label="Before · Current progress" snapshot={currentSnapshot} empty={currentRaw === null ? "No saved progress on this device." : "Saved progress couldn’t be read."} />
                  <BackupSummary label="After · From backup" snapshot={preview.snapshot} />
                </div>
              </>
            ) : (
              <div className="backup-import">
                <button className="button button-primary" type="button" aria-describedby="backup-file-hint" onClick={() => fileInput.current?.click()}>
                  Choose backup file
                </button>
                <p id="backup-file-hint">JSON files up to 5 MiB.</p>
                <input ref={fileInput} name="backup-file" aria-label="Progress backup file" type="file" accept=".json,application/json" hidden onChange={(event) => void selectFile(event)} />
                {currentSnapshot && (
                  <div className="clear-progress-action">
                    {!clearConfirmation ? (
                      <button className="button button-danger" type="button" disabled={pending} onClick={() => setClearConfirmation({
                        expectedRaw: currentRaw,
                        expectedSessionSnapshot: sessionOnly ? serializeSnapshot(currentSnapshot) : null,
                      })}>Clear all saved progress</button>
                    ) : (
                      <div className="clear-confirm" role="group" aria-labelledby="clear-progress-title" aria-describedby="clear-progress-copy">
                        <h3 id="clear-progress-title">Clear all saved progress?</h3>
                        <p id="clear-progress-copy">This deletes your tested max, workouts, check-ins, progression settings and current plan from this browser. It cannot be undone. Export a backup first if you want to keep a copy.{sessionOnly && " If browser storage is unavailable, this clears progress for this visit only; any matching saved copy is removed only when it has not changed."}</p>
                        <div className="button-row">
                          <button className="button button-danger" type="button" disabled={pending} onClick={() => void clearProgress()}>{pending ? "Clearing…" : "Confirm and clear progress"}</button>
                          <button className="button" type="button" disabled={pending} onClick={() => setClearConfirmation(null)}>Keep progress</button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
          {(currentSnapshot || preview) && (
            <div className="backup-sheet-actions">
              {currentSnapshot && <button className="button" type="button" onClick={download} disabled={pending}>Export current progress</button>}
              {preview && (
                <button className="button button-primary" type="button" disabled={pending} onClick={() => void restore()}>
                  {pending ? "Restoring…" : replacing ? "Replace saved progress" : "Restore progress"}
                </button>
              )}
            </div>
          )}
        </div>
        {open && <Toast toast={toast} onDismiss={() => { setToast(null); title.current?.focus(); }} />}
      </dialog>
      {!open && <Toast toast={toast} onDismiss={() => setToast(null)} />}
    </>
  );
}
