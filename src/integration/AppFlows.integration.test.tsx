// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { App } from "../App";
import { WorkoutCheckIn } from "../components/WorkoutCheckIn";
import { decodeSnapshotJSON, makeSnapshot, STORAGE_KEY } from "../storage";
import { applyTrainingAction, createProgress, currentPrescription, DAY_MS } from "../training/progress";

const MAX_LABEL = "How many clean pull-ups can you do in one set?";

function setupDialogMethods() {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute("open", "");
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute("open");
    };
  }
  if (typeof File.prototype.text !== "function") {
    Object.defineProperty(File.prototype, "text", {
      configurable: true,
      value: function text(this: File) {
        return new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.addEventListener("load", () => resolve(String(reader.result ?? "")), { once: true });
          reader.addEventListener("error", () => reject(reader.error), { once: true });
          reader.readAsText(this);
        });
      },
    });
  }
}

function seedProgress(progress: ReturnType<typeof createProgress>, revision = 1) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSnapshot(progress, revision)));
}

async function enterMax(user: ReturnType<typeof userEvent.setup>, max: number) {
  const input = await screen.findByLabelText(MAX_LABEL);
  await user.type(input, String(max));
  await user.click(screen.getByRole("button", { name: "Build my workout" }));
  return screen.findByRole("heading", { name: "Today’s workout" });
}

async function saveCheckIn(user: ReturnType<typeof userEvent.setup>, feedback: "Comfortable" | "About right" | "Too hard") {
  await user.click(screen.getByRole("button", { name: new RegExp(`^${feedback}`) }));
  await screen.findByText("Workout saved", { exact: true });
}

async function openDayBAfterCheckIn(user: ReturnType<typeof userEvent.setup>) {
  const dayB = screen.getByRole("button", { name: "Day B" });
  if (dayB.getAttribute("aria-pressed") !== "true") await user.click(dayB);
  await user.click(await screen.findByRole("button", { name: "Open Day B workout" }));
  return screen.findByRole("heading", { name: "Today’s workout" });
}

function savedSnapshot() {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) throw new Error("Expected the app to save a progress snapshot");
  const decoded = decodeSnapshotJSON(raw);
  if (decoded.status !== "valid") throw new Error("Expected the saved snapshot to be valid");
  return decoded.snapshot;
}

beforeEach(() => {
  setupDialogMethods();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.useRealTimers();
});

describe("application training flows", () => {
  it("builds a workout, saves partial and skipped actuals, and shows them in history", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 10);

    expect(screen.getByText("7 / 5 / 5", { exact: true })).toBeInTheDocument();
    await user.click(screen.getByText("Log actual reps or other details (optional)"));
    await user.type(screen.getByLabelText("Set 1 actual reps"), "6");
    await user.click(screen.getAllByLabelText("Skip this set")[1]!);
    await saveCheckIn(user, "About right");

    await user.click(screen.getByRole("link", { name: "Progress" }));
    expect(await screen.findByRole("heading", { name: "Workout history" })).toBeInTheDocument();
    const actuals = screen.getByRole("list", { name: "Strict pull-ups actual results" });
    expect(actuals).toHaveTextContent("Set 1: 6 reps");
    expect(actuals).toHaveTextContent("Set 2: skipped");
    expect(actuals).toHaveTextContent("Set 3: 5 reps");
    expect(savedSnapshot().progress.history[0]).toMatchObject({ kind: "workout", completionConfirmed: true });
  });

  it("offers the suggested beginner path and accepts a distinct row choice", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 0);
    await saveCheckIn(user, "Comfortable");
    await user.click(screen.getByRole("button", { name: "Open workout" }));
    await saveCheckIn(user, "Comfortable");

    const offer = await screen.findByRole("region", { name: "Choose a movement to progress" });
    expect(within(offer).getByText("Suggested starting choice")).toBeInTheDocument();
    await user.click(within(offer).getByRole("button", { name: /Try Inverted rows/ }));
    await user.click(await screen.findByRole("button", { name: "Open workout" }));
    expect(screen.getByRole("heading", { name: "Today’s workout" })).toBeInTheDocument();
    expect(screen.getByText("7 / 6", { exact: true })).toBeInTheDocument();
    expect(screen.getByText(/Current setup:/)).toBeInTheDocument();
    expect(savedSnapshot().progress.prescriptions.solo?.exercises.find((exercise) => exercise.movement === "rows")?.targets).toEqual([7, 6]);

    cleanup();
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Today’s workout" })).toBeInTheDocument();
    expect(await screen.findByText("7 / 6", { exact: true })).toBeInTheDocument();
    expect(screen.getByText(/Current setup:/)).toBeInTheDocument();
  });

  it("reduces Day B, restores each set step, then offers a sixth set", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 10);
    await user.click(screen.getByRole("button", { name: "Day B" }));
    await saveCheckIn(user, "Too hard");
    await user.click(await screen.findByRole("button", { name: "Try it" }));
    await openDayBAfterCheckIn(user);
    expect(screen.getByText("2 / 3 / 3 / 3 / 3", { exact: true })).toBeInTheDocument();

    await saveCheckIn(user, "Comfortable");
    await openDayBAfterCheckIn(user);
    await saveCheckIn(user, "Comfortable");
    expect(await screen.findByRole("heading", { name: "Restore one step?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try it" }));
    await openDayBAfterCheckIn(user);
    expect(screen.getAllByText("5 sets of 3", { exact: true })).not.toHaveLength(0);

    await saveCheckIn(user, "Comfortable");
    await openDayBAfterCheckIn(user);
    await saveCheckIn(user, "Comfortable");
    expect(await screen.findByRole("heading", { name: "Try one more set?" })).toBeInTheDocument();
    expect(screen.getByText("3 / 3 / 3 / 3 / 3 / 1", { exact: true })).toBeInTheDocument();
  });

  it("previews and records a changed retest before opening the new plan", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 7);
    await user.click(screen.getByRole("link", { name: "Progress" }));
    const max = await screen.findByLabelText("New clean pull-up max");
    await user.clear(max);
    await user.type(max, "10");
    await user.click(screen.getByRole("button", { name: "Preview retest plan" }));
    expect(await screen.findByRole("heading", { name: "Review the new plan" })).toBeInTheDocument();
    expect(screen.getByText(/Day A workout:/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirm retest" }));

    expect(screen.getByText("10", { exact: true, selector: "p" })).toBeInTheDocument();
    expect(screen.getByText(/7 → 10/)).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Training" }));
    expect(await screen.findByText("7 / 5 / 5", { exact: true })).toBeInTheDocument();
  });

  it("routes a keyboard-activated form guide", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 0);

    const firstGuide = screen.getAllByRole("button", { name: "View form" })[0]!;
    let reachedGuide = false;
    for (let index = 0; index < 40 && !reachedGuide; index += 1) {
      await user.tab();
      reachedGuide = document.activeElement === firstGuide;
    }
    expect(reachedGuide).toBe(true);
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "Move with control" })).toHaveFocus();
    expect(screen.getByText("Assisted pull-ups · foot support")).toBeInTheDocument();
  });

  it("defers a due retest reminder by a week", async () => {
    const now = Date.now();
    seedProgress(createProgress(0, now - 28 * DAY_MS, "due-reminder"));
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("link", { name: "Progress" }));
    expect(await screen.findByRole("heading", { name: "Ready to retest?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remind me in a week" }));
    expect(screen.getByRole("heading", { name: "Record a retest" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remind me in a week" })).not.toBeInTheDocument();
    expect(savedSnapshot().progress.retestDeferredUntil).toBeGreaterThan(now);
  });

  it("selects a timed Day B variation and returns to ordinary rest", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 20);
    await user.click(screen.getByRole("button", { name: "Day B" }));
    await user.click(screen.getByText("Optional ways to train at a plateau"));
    await user.click(screen.getByRole("button", { name: "Use timed short sets" }));
    expect(screen.getByText("4 / 4 / 4 / 4 / 4 / 4 / 4 / 2", { exact: true })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Return to ordinary Day B with rest timer" }));
    expect(screen.getAllByText("5 sets of 6", { exact: true })).not.toHaveLength(0);
    expect(screen.getByRole("button", { name: "Start rest timer" })).toBeInTheDocument();
  });

  it("logs timed skips and actual reps from the wall-clock check-in", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-30T12:00:00.000Z"));
    const startedAt = Date.now();
    let progress = createProgress(20, startedAt, "timed-workout");
    progress = applyTrainingAction(progress, { type: "SWITCH_DAY", day: "B", now: startedAt });
    progress = applyTrainingAction(progress, { type: "SET_VARIATION", variation: { kind: "timed", day: "B" } });
    const prescription = currentPrescription(progress, startedAt);
    expect(prescription?.exercises[0]?.targets).toEqual([4, 4, 4, 4, 4, 4, 4, 2]);
    const onFeedback = vi.fn();
    render(<WorkoutCheckIn
      progress={progress}
      workoutId="timed-workout"
      day="B"
      prescription={prescription!}
      variation={progress.variation}
      wasLighterWeek={false}
      onFeedback={onFeedback}
      onOpenGuide={vi.fn()}
    />);

    fireEvent.click(screen.getByRole("button", { name: "Start timed session" }));
    const advanceOneMinute = () => {
      act(() => {
        vi.setSystemTime(Date.now() + 60_000);
        document.dispatchEvent(new Event("visibilitychange"));
      });
    };
    advanceOneMinute();
    expect(screen.getByText("Minute 2 of 8 · 4 reps", { exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Skip this minute" }));
    advanceOneMinute();
    expect(screen.getByText("Minute 3 of 8 · 4 reps", { exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getByText("Log actual reps or other details (optional)"));
    fireEvent.change(screen.getByLabelText("Minute 3 reps"), { target: { value: "3" } });
    advanceOneMinute();
    expect(screen.getByText("Minute 4 of 8 · 4 reps", { exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop early · skip remaining minutes" }));
    expect(screen.getByText(/Timed session stopped · 180 seconds recorded/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^About right/ }));
    expect(onFeedback).toHaveBeenCalledTimes(1);
    expect(onFeedback.mock.calls[0]?.[0]).toBe("about-right");
    expect(onFeedback.mock.calls[0]?.[4]).toEqual([{
      movement: "strict",
      timedReps: [null, null, 3, null, null, null, null, null],
      skippedIntervals: [2, 4, 5, 6, 7, 8],
      elapsedSeconds: 180,
    }]);
  });

  it("warns before clearing and restores a v3 backup", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 10);
    await saveCheckIn(user, "About right");
    await user.click(screen.getByRole("link", { name: "Progress" }));
    const backup = window.localStorage.getItem(STORAGE_KEY);
    expect(backup).not.toBeNull();

    await user.click(await screen.findByRole("button", { name: "Manage progress backups" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Clear all saved progress" }));
    expect(within(dialog).getByRole("heading", { name: "Clear all saved progress?" })).toBeInTheDocument();
    expect(within(dialog).getByText(/It cannot be undone/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Keep progress" }));
    await user.click(within(dialog).getByRole("button", { name: "Clear all saved progress" }));
    await user.click(within(dialog).getByRole("button", { name: "Confirm and clear progress" }));
    expect(await screen.findByText(/Saved progress cleared/)).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    await user.click(await screen.findByRole("button", { name: "Manage progress backups" }));
    await user.upload(screen.getByLabelText("Progress backup file"), new File([backup!], "progress.json", { type: "application/json" }));
    expect(await screen.findByRole("heading", { name: "Review backup" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Restore progress" }));
    expect(await screen.findByRole("heading", { name: "Your progress" })).toBeInTheDocument();
    expect(savedSnapshot().progress.history).toHaveLength(1);
  });

  it("refuses to clear progress after another tab changes the saved snapshot", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 7);
    await user.click(screen.getByRole("link", { name: "Progress" }));
    await user.click(screen.getByRole("button", { name: "Manage progress backups" }));
    const changedDialog = screen.getByRole("dialog");
    await user.click(within(changedDialog).getByRole("button", { name: "Clear all saved progress" }));
    const changed = JSON.parse(window.localStorage.getItem(STORAGE_KEY)!) as { revision: number; progress: { testedMax: number } };
    changed.revision += 1;
    changed.progress.testedMax = 9;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(changed));
    await user.click(within(changedDialog).getByRole("button", { name: "Confirm and clear progress" }));

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("changed in another tab"));
    expect(savedSnapshot().progress.testedMax).toBe(9);
  });
});
