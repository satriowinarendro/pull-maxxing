import { useRef, useState, type ChangeEvent } from "react";
import type { Snapshot } from "../training/model";
import { decodeSnapshotJSON } from "../storage";

const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

interface BackupPreview {
  snapshot: Snapshot;
  fileName: string;
  expectedRaw: string | null;
  expectedSessionSnapshot: string | null;
}

interface ProgressBackupProps {
  currentSnapshot: Snapshot | null;
  currentRaw: string | null;
  sessionOnly: boolean;
  onRestore: (snapshot: Snapshot, expectedRaw: string | null, expectedSessionSnapshot: string | null) => Promise<{
    ok: boolean;
    message?: string;
    changed?: boolean;
    raw?: string | null;
    sessionSnapshot?: string | null;
  }>;
}

function dateLabel(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(timestamp);
}

function dateStamp(now: Date): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function counts(snapshot: Snapshot): { workouts: number; retests: number } {
  return snapshot.progress.history.reduce((total, entry) => {
    if (entry.kind === "retest") total.retests += 1;
    else total.workouts += 1;
    return total;
  }, { workouts: 0, retests: 0 });
}

function exportSnapshot(snapshot: Snapshot): boolean {
  try {
    const objectUrl = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = `pull-maxxing-progress-${dateStamp(new Date())}.json`;
    anchor.style.display = "none";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return true;
  } catch {
    return false;
  }
}

export function ProgressBackup({ currentSnapshot, currentRaw, sessionOnly, onRestore }: ProgressBackupProps) {
  const input = useRef<HTMLInputElement>(null);
  const readSequence = useRef(0);
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const selectFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const sequence = ++readSequence.current;
    const file = event.currentTarget.files?.[0];
    if (input.current) input.current.value = "";
    setPreview(null);
    setError(null);
    setNotice(null);
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      setError("Choose a backup smaller than 5 MiB.");
      return;
    }
    const expectedSessionSnapshot = sessionOnly && currentSnapshot ? JSON.stringify(currentSnapshot) : null;
    try {
      const decoded = decodeSnapshotJSON(await file.text());
      if (sequence !== readSequence.current) return;
      if (decoded.status !== "valid") {
        setError(decoded.message);
        return;
      }
      setPreview({
        snapshot: decoded.snapshot,
        fileName: file.name,
        expectedRaw: currentRaw,
        expectedSessionSnapshot,
      });
    } catch {
      if (sequence !== readSequence.current) return;
      setError("This file could not be read. Choose a readable JSON backup and try again.");
    }
  };

  const cancel = () => {
    readSequence.current += 1;
    setPreview(null);
    setError(null);
    setNotice(null);
    if (input.current) input.current.value = "";
  };

  const restore = async () => {
    if (!preview) return;
    setPending(true);
    setError(null);
    setNotice(null);
    const result = await onRestore(preview.snapshot, preview.expectedRaw, preview.expectedSessionSnapshot);
    setPending(false);
    if (result.ok) {
      setPreview(null);
      if (input.current) input.current.value = "";
      setNotice(null);
    } else {
      setError(result.message ?? "Progress could not be restored. Keep the selected backup and try again.");
      if (result.changed) {
        setPreview((current) => current ? {
          ...current,
          expectedRaw: result.raw ?? null,
          expectedSessionSnapshot: result.sessionSnapshot ?? null,
        } : current);
      }
    }
  };

  const previewCounts = preview ? counts(preview.snapshot) : null;
  const currentCounts = currentSnapshot ? counts(currentSnapshot) : null;
  const replacing = currentSnapshot !== null || currentRaw !== null;

  return (
    <section className="panel backup-card" aria-labelledby="backup-title">
      <p className="eyebrow">Local file</p>
      <h2 id="backup-title">Progress backup</h2>
      {currentSnapshot && (
        <button className="button" type="button" onClick={() => {
          setError(null);
          setNotice(exportSnapshot(currentSnapshot) ? "Backup download started." : "Backup could not be downloaded in this browser.");
        }}>
          Export current progress
        </button>
      )}
      <div className="backup-import">
        <label htmlFor="backup-file">Choose a progress backup (JSON, up to 5 MiB)</label>
        <input ref={input} id="backup-file" name="backup-file" type="file" accept=".json,application/json" disabled={pending} onChange={(event) => void selectFile(event)} />
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      {notice && <p className="backup-notice" role="status" aria-live="polite">{notice}</p>}
      {preview && previewCounts && (
        <div className="backup-preview" aria-label="Backup preview">
          <h3>Backup ready</h3>
          <p><strong>{preview.fileName}</strong></p>
          <p>Tested max: {preview.snapshot.progress.testedMax} · Test date: {dateLabel(preview.snapshot.progress.testedAt)}</p>
          <p>{previewCounts.workouts} {previewCounts.workouts === 1 ? "workout" : "workouts"} · {previewCounts.retests} {previewCounts.retests === 1 ? "retest" : "retests"}</p>
          {currentSnapshot && currentCounts && (
            <p className="backup-replacement-summary">
              Your current progress (max {currentSnapshot.progress.testedMax}, {currentCounts.workouts} {currentCounts.workouts === 1 ? "workout" : "workouts"}, {currentCounts.retests} {currentCounts.retests === 1 ? "retest" : "retests"}) will be replaced.
            </p>
          )}
          {!currentSnapshot && currentRaw !== null && (
            <p className="backup-replacement-summary">Unreadable saved data will be replaced by this backup.</p>
          )}
          <div className="button-row">
            <button className="button button-primary" type="button" disabled={pending} onClick={() => void restore()}>
              {pending ? "Restoring…" : replacing ? "Replace saved progress" : "Restore progress"}
            </button>
            <button className="button" type="button" disabled={pending} onClick={cancel}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}
