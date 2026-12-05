import { useEffect, useRef, useState } from "react";

function displayTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

export function RestTimer({ startMinutes, compact = false }: { startMinutes: number; compact?: boolean }) {
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [announcement, setAnnouncement] = useState("");
  const announced = useRef(false);
  const remaining = deadline === null ? startMinutes * 60 : Math.max(0, Math.ceil((deadline - now) / 1000));

  useEffect(() => {
    if (deadline === null) return;
    const refresh = () => {
      const current = Date.now();
      setNow(current);
      if (current >= deadline && !announced.current) {
        announced.current = true;
        setAnnouncement("Rest complete.");
      }
    };
    const interval = window.setInterval(refresh, 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [deadline]);

  const start = () => {
    setAnnouncement("");
    announced.current = false;
    setNow(Date.now());
    setDeadline(Date.now() + startMinutes * 60_000);
  };

  const addThirty = () => {
    const current = Date.now();
    setNow(current);
    setAnnouncement("");
    announced.current = false;
    setDeadline(Math.max(deadline ?? current, current) + 30 * 1000);
  };

  const dismiss = () => {
    setDeadline(null);
    setNow(Date.now());
    setAnnouncement("");
    announced.current = false;
  };

  return (
    <section className={compact ? "timer-panel timer-panel-compact" : "timer-panel"} aria-label="Rest timer">
      {!compact && <p className="eyebrow">Rest timer</p>}
      {deadline === null ? (
        <button className="button timer-start" type="button" onClick={start}>{compact ? "Rest timer" : "Start rest timer"}</button>
      ) : (
        <>
          <p className="timer-readout" aria-label={`${Math.floor(remaining / 60)} minutes ${remaining % 60} seconds remaining`}>
            {displayTime(remaining)}
          </p>
          {remaining === 0 && <p className="timer-complete">Rest complete</p>}
          <p className="timer-remaining">remaining</p>
          <div className="timer-controls">
            <button className="button" type="button" onClick={addThirty}>+30 seconds</button>
            <button className="button" type="button" onClick={start}>Restart</button>
            <button className="button" type="button" onClick={dismiss}>Dismiss</button>
          </div>
          <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</p>
        </>
      )}
    </section>
  );
}
