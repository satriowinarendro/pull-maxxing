// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { App } from "../App";
import { makeSnapshot, STORAGE_KEY } from "../storage";
import { applyTrainingAction, createProgress } from "../training/progress";

function progressWithWorkoutRecap() {
  const now = Date.now();
  const progress = createProgress(4, now, "retest-flow-workout");
  const workout = progress.activeWorkout;
  if (!workout) throw new Error("Expected a workout to prepare the recap");
  return applyTrainingAction(progress, {
    type: "CHECK_IN",
    workoutId: workout.id,
    day: workout.day,
    outcome: { kind: "comfortable", completion: "as-planned" },
    now: now + 1,
    historyId: "retest-flow-check-in",
    offerId: "retest-flow-offer",
    expected: workout,
  });
}

function seedProgress() {
  const progress = progressWithWorkoutRecap();
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSnapshot(progress, 1)));
  return progress;
}

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("retest flow", () => {
  it("keeps a typed result through the preparation cross-link and saves a reviewed result", async () => {
    seedProgress();
    const before = window.localStorage.getItem(STORAGE_KEY);
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("link", { name: "Progress" }));
    const reminder = screen.getByRole("region", { name: "Next retest" });
    await user.click(within(reminder).getByRole("button", { name: "Record retest result" }));

    const entryTitle = await screen.findByRole("heading", { name: "Enter your retest result" });
    expect(entryTitle).toHaveFocus();
    expect(screen.getByText("Last test · 4 clean reps")).toBeInTheDocument();
    const field = screen.getByLabelText("Clean reps in one set");
    expect(field).toHaveValue("");
    expect(screen.getByText("Count unassisted reps only. Enter 0 if you did none.")).toBeInTheDocument();
    await user.type(field, "4");

    await user.click(screen.getByRole("button", { name: "How to prepare" }));
    expect(await screen.findByRole("heading", { name: "Prepare for your retest" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "When to test" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Warm up" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "What counts as one clean rep" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Record retest result" }));
    expect(screen.getByLabelText("Clean reps in one set")).toHaveValue("4");

    await user.click(screen.getByRole("button", { name: "Review result" }));
    expect(await screen.findByRole("heading", { name: "Review your retest" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Same max" })).toBeInTheDocument();
    const workout = screen.getByRole("region", { name: "Workout after saving" });
    expect(within(workout).getByText("Strict pull-ups")).toBeInTheDocument();
    expect(within(workout).getByText("Assisted pull-ups")).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(before);

    await user.click(screen.getByRole("button", { name: /Edit result/ }));
    expect(screen.getByLabelText("Clean reps in one set")).toHaveValue("4");
    expect(screen.getByLabelText("Clean reps in one set")).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Review result" }));
    await user.click(await screen.findByRole("button", { name: "Save 4 clean reps" }));

    expect(await screen.findByRole("heading", { name: "Retest saved" })).toBeInTheDocument();
    expect(screen.getByText("4 clean reps recorded.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open workout" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back to Progress" })).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBe(before);
    await user.click(screen.getByRole("button", { name: "Back to Progress" }));
    const progressHeading = await screen.findByRole("heading", { name: "Your progress" });
    await waitFor(() => expect(progressHeading).toHaveFocus());
    expect(screen.getByRole("button", { name: "Manage progress backups" })).toBeInTheDocument();
  });

  it("starts a fresh draft after returning to a reminder and opening another retest", async () => {
    seedProgress();
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("link", { name: "Progress" }));
    const reminder = screen.getByRole("region", { name: "Next retest" });
    const trigger = within(reminder).getByRole("button", { name: "Record retest result" });
    await user.click(trigger);
    const field = await screen.findByLabelText("Clean reps in one set");
    await user.type(field, "8");

    act(() => window.history.back());
    expect(await screen.findByRole("heading", { name: "Your progress" })).toBeInTheDocument();
    await user.click(trigger);

    expect(await screen.findByRole("heading", { name: "Enter your retest result" })).toBeInTheDocument();
    expect(screen.getByLabelText("Clean reps in one set")).toHaveValue("");
  });

  it("retains drafts through browser Back and Forward from both reminder origins", async () => {
    seedProgress();
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Workout saved" });
    const workoutReminder = screen.getByRole("region", { name: "Next retest" });
    const workoutTrigger = within(workoutReminder).getByRole("button", { name: "Record retest result" });
    await user.click(workoutTrigger);
    expect(await screen.findByRole("heading", { name: "Enter your retest result" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#progress");
    await user.type(screen.getByLabelText("Clean reps in one set"), "6");
    act(() => window.history.back());
    expect(await screen.findByRole("heading", { name: "Workout saved" })).toBeInTheDocument();
    await waitFor(() => expect(workoutTrigger).toHaveFocus());

    act(() => window.history.forward());
    expect(await screen.findByRole("heading", { name: "Enter your retest result" })).toBeInTheDocument();
    expect(screen.getByLabelText("Clean reps in one set")).toHaveValue("6");
    await user.click(screen.getByRole("link", { name: "Progress" }));
    expect(await screen.findByRole("heading", { name: "Your progress" })).toBeInTheDocument();

    const progressReminder = screen.getByRole("region", { name: "Next retest" });
    const progressTrigger = within(progressReminder).getByRole("button", { name: "Record retest result" });
    await user.click(progressTrigger);
    expect(await screen.findByRole("heading", { name: "Enter your retest result" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Clean reps in one set"), "7");
    act(() => window.history.back());
    expect(await screen.findByRole("heading", { name: "Your progress" })).toBeInTheDocument();
    await waitFor(() => expect(progressTrigger).toHaveFocus());
    act(() => window.history.forward());
    expect(await screen.findByRole("heading", { name: "Enter your retest result" })).toBeInTheDocument();
    expect(screen.getByLabelText("Clean reps in one set")).toHaveValue("7");
    await user.click(screen.getByRole("link", { name: "Workout" }));
    expect(await screen.findByRole("heading", { name: "Workout saved" })).toBeInTheDocument();
    act(() => window.history.back());
    expect(await screen.findByRole("heading", { name: "Your progress" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Enter your retest result" })).not.toBeInTheDocument();
  });
});
