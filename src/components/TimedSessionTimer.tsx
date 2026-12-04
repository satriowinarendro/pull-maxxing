import { useCallback, useEffect, useState } from "react";

interface TimedSessionTimerProps {
  targets: number[];
  onSkipMinute: (index: number) => void;
  onStopEarly: (elapsedSeconds: number, currentMinute: number) => void;
  onElapsedSeconds: (seconds: number) => void;
  onRunningChange: (running: boolean) => void;
}

function clockText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function TimedSessionTimer({ targets, onSkipMinute, onStopEarly, onElapsedSeconds, onRunningChange }: TimedSessionTimerProps) {
  const limitSeconds = Math.min(targets.length * 60, 600);
  const [started, setStarted] = useState(false);
  const [running, setRunning] = useState(false);
  const [complete, setComplete] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [skipped, setSkipped] = useState<boolean[]>(() => targets.map(() => false));
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const elapsed = startedAt === null ? 0 : Math.min(limitSeconds, Math.floor((now - startedAt) / 1000));
  const currentMinute = Math.min(Math.max(0, targets.length - 1), Math.floor(elapsed / 60));
  const remaining = Math.max(0, Math.min(60, 60 - (elapsed % 60)));

  const stop = useCallback((at: number, recordElapsed = true) => {
    const seconds = Math.min(limitSeconds, Math.max(0, Math.floor((at - (startedAt ?? at)) / 1000)));
    setNow(at);
    setRunning(false);
    setComplete(true);
    onRunningChange(false);
    if (recordElapsed) onElapsedSeconds(seconds);
  }, [limitSeconds, onElapsedSeconds, onRunningChange, startedAt]);

  useEffect(() => {
    if (!running) return;
    const updateClock = () => {
      const current = Date.now();
      const seconds = Math.floor((current - (startedAt ?? current)) / 1000);
      setNow(current);
      if (seconds >= limitSeconds) stop(current);
    };
    const interval = window.setInterval(updateClock, 1000);
    document.addEventListener("visibilitychange", updateClock);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", updateClock);
    };
  }, [limitSeconds, running, startedAt, stop]);

  const start = () => {
    if (started || complete || limitSeconds <= 0) return;
    const at = Date.now();
    setStartedAt(at);
    setNow(at);
    setStarted(true);
    setRunning(true);
    onRunningChange(true);
  };

  const skipMinute = () => {
    const at = Date.now();
    const minuteAtClick = startedAt === null ? currentMinute : Math.min(Math.max(0, targets.length - 1), Math.floor((at - startedAt) / 60_000));
    if (complete || skipped[minuteAtClick]) return;
    onSkipMinute(minuteAtClick);
    setSkipped((current) => current.map((value, index) => index === minuteAtClick ? true : value));
    setNow(at);
  };

  const stopEarly = () => {
    if (complete) return;
    const at = Date.now();
    const seconds = startedAt === null ? 0 : Math.min(limitSeconds, Math.floor((at - startedAt) / 1000));
    const minuteAtClick = startedAt === null ? currentMinute : Math.min(Math.max(0, targets.length - 1), Math.floor(seconds / 60));
    onStopEarly(seconds, minuteAtClick);
    stop(at, false);
  };

  return (
    <section className="timer-panel timed-session-timer" aria-label="Timed set controls">
      <p className="eyebrow">Timed intervals</p>
      {complete ? (
        <p className="timer-complete">Timed session stopped · {elapsed} seconds recorded. Skipped minutes do not carry reps forward.</p>
      ) : (
        <>
          <p>Minute {currentMinute + 1} of {targets.length} · {targets[currentMinute]} reps</p>
          {running && <p className="timer-readout" aria-label={`${remaining} seconds remaining in this minute`}>{clockText(remaining)}</p>}
          {!started && <button className="button timer-start" type="button" onClick={start}>Start timed session</button>}
          {started && <p className="timer-remaining">{skipped[currentMinute] ? "This minute is marked skipped" : "The session clock continues through skipped minutes"}</p>}
          {started && <div className="timer-controls">
            <button className="button" type="button" disabled={skipped[currentMinute]} onClick={skipMinute}>Skip this minute</button>
            <button className="button" type="button" onClick={stopEarly}>Stop early · skip remaining minutes</button>
          </div>}
        </>
      )}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{running ? `Minute ${currentMinute + 1} timer started` : ""}</p>
    </section>
  );
}
