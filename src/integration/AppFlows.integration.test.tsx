// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { App } from "../App";
import { decodeSnapshotJSON, makeSnapshot, STORAGE_KEY } from "../storage";
import { retestDueAt } from "../training/model";
import { applyTrainingAction, createProgress, DAY_MS } from "../training/progress";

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

function setMobileViewport() {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation((media: string) => ({
      matches: media.includes("max-width: 760px"),
      media,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  });
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
}

function seedProgress(progress: ReturnType<typeof createProgress>, revision = 1) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSnapshot(progress, revision)));
}

async function enterMax(user: ReturnType<typeof userEvent.setup>, max: number) {
  const input = await screen.findByLabelText(MAX_LABEL);
  await user.type(input, String(max));
  await user.click(screen.getByRole("button", { name: "Build my workout" }));
  expect(await screen.findByRole("heading", { name: "Warm up" })).toBeInTheDocument();
  return goToCheckIn(user);
}

async function goToRouteStep(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  if (/Warm up/i.test(name.source)) {
    for (let index = 0; index < 4 && !screen.queryByRole("heading", { name: "Warm up" }); index += 1) {
      await user.click(screen.getByRole("button", { name: "Back" }));
    }
    expect(screen.getByRole("heading", { name: "Warm up" })).toBeInTheDocument();
  } else if (/Check in/i.test(name.source)) {
    if (!screen.queryByRole("region", { name: "Workout check-in" })) {
      await user.click(screen.getByRole("button", { name: "Go to check-in" }));
    }
  }
}

async function goToCheckIn(user: ReturnType<typeof userEvent.setup>) {
  await goToRouteStep(user, /Check in/);
  return screen.findByRole("region", { name: "Workout check-in" });
}

async function goToWorkingSets(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole("list", { name: "Workout progress" });
  if (!screen.queryByRole("button", { name: /^View .* form$/ })) {
    if (screen.queryByRole("region", { name: "Workout check-in" })) await user.click(screen.getByRole("button", { name: "Back" }));
    if (!screen.queryByRole("button", { name: /^View .* form$/ })) {
      await user.click(screen.getByRole("button", { name: /^Go to (strict pull-ups|assisted pull-ups|foot-supported negatives|inverted rows)$/ }));
    }
  }
  return screen.findByRole("button", { name: /View .* form/ });
}

async function saveCheckIn(user: ReturnType<typeof userEvent.setup>, feedback: "Comfortable" | "About right" | "Difficult") {
  await user.click(screen.getByRole("button", { name: new RegExp(`^${feedback}`) }));
  await screen.findByRole("heading", { name: "Workout saved" });
}

async function repeatSavedWorkout(user: ReturnType<typeof userEvent.setup>) {
  let start = screen.queryByRole("button", { name: /^Start next workout$/ })
    ?? screen.queryByRole("button", { name: /^Start Day [AB] workout$/ })
    ?? null;
  if (!start) {
    await user.click(screen.getByRole("button", { name: "Keep current plan" }));
    start = screen.queryByRole("button", { name: /^Start next workout$/ })
      ?? screen.queryByRole("button", { name: /^Start Day [AB] workout$/ });
  }
  if (!start) throw new Error("Expected a start workout action after the saved choice");
  await user.click(start);
  await screen.findByRole("heading", { name: "Warm up" });
}

async function chooseLearnAssistance(user: ReturnType<typeof userEvent.setup>, method: "foot" | "band" | "machine") {
  await user.click(screen.getByRole("link", { name: "Learn" }));
  await user.click(screen.getByRole("button", { name: "Assisted pull-up" }));
  await user.selectOptions(screen.getByLabelText("Assistance"), method);
}

async function earnMaxFourStrictIncrease(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole("heading", { name: "Warm up" });
  await goToCheckIn(user);
  await saveCheckIn(user, "Comfortable");
  await repeatSavedWorkout(user);
  await goToCheckIn(user);
  await saveCheckIn(user, "Comfortable");
  await user.click(screen.getByRole("button", { name: "Try Strict pull-ups · 3 / 2 / 2" }));
  await repeatSavedWorkout(user);
  await goToCheckIn(user);
  await saveCheckIn(user, "Comfortable");
}

async function openDayBAfterCheckIn(user: ReturnType<typeof userEvent.setup>) {
  const keepCurrent = screen.queryByRole("button", { name: "Keep current plan" });
  if (keepCurrent) await user.click(keepCurrent);
  const scheduledWorkout = screen.queryByRole("button", { name: /^Start Day [AB] workout$/ })
    ?? screen.queryByRole("button", { name: "Start next workout" });
  if (scheduledWorkout) await user.click(scheduledWorkout);
  await screen.findByRole("heading", { name: "Warm up" });
  const dayB = screen.getByRole("button", { name: /^Day B/ });
  if (dayB.getAttribute("aria-pressed") !== "true") await user.click(dayB);
  return goToCheckIn(user);
}

function savedSnapshot() {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) throw new Error("Expected the app to save a progress snapshot");
  const decoded = decodeSnapshotJSON(raw);
  if (decoded.status !== "valid") throw new Error("Expected the saved snapshot to be valid");
  return decoded.snapshot;
}

function strictCapProgress() {
  const now = Date.now();
  let progress = createProgress(3, now, "strict-cap");
  const capPlan = {
    day: "solo" as const,
    exercises: [
      { movement: "strict" as const, targets: [2, 2, 2] },
      { movement: "assisted" as const, targets: [5, 5] },
    ],
  };
  progress = {
    ...progress,
    prescriptions: { ...progress.prescriptions, solo: capPlan },
    activeWorkout: null,
  };

  for (let index = 1; index <= 2; index += 1) {
    progress = applyTrainingAction(progress, { type: "OPEN_WORKOUT", id: `strict-cap-workout-${index}`, now: now + index });
    const workout = progress.activeWorkout;
    if (!workout) throw new Error("Expected a strict-cap workout");
    progress = applyTrainingAction(progress, {
      type: "CHECK_IN",
      workoutId: workout.id,
      day: workout.day,
      outcome: { kind: "comfortable", completion: "as-planned" },
      now: now + index + 1,
      historyId: `strict-cap-history-${index}`,
      offerId: `strict-cap-offer-${index}`,
      expected: workout,
    });
  }
  if (progress.history[0]?.kind !== "workout" || progress.history[0].capNotice !== true) {
    throw new Error("Expected the two check-ins to reach the strict-work cap");
  }
  return progress;
}

function progressionCapOfferProgress() {
  const now = Date.now();
  let progress = createProgress(4, now, "cap-offer-workout-1");
  for (let index = 1; index <= 2; index += 1) {
    if (!progress.activeWorkout) {
      progress = applyTrainingAction(progress, { type: "OPEN_WORKOUT", id: `cap-offer-workout-${index}`, now: now + index * 2 });
    }
    const workout = progress.activeWorkout;
    if (!workout) throw new Error("Expected the capped workout to be active");
    progress = applyTrainingAction(progress, {
      type: "CHECK_IN",
      workoutId: workout.id,
      day: workout.day,
      outcome: { kind: "comfortable", completion: "as-planned" },
      now: now + index * 2 + 1,
      historyId: `cap-offer-history-${index}`,
      offerId: `cap-offer-offer-${index}`,
      expected: workout,
    });
  }
  return progress;
}

function savedCheckInProgress(testedAt: number) {
  const progress = createProgress(8, testedAt, "saved-retest-workout");
  const workout = progress.activeWorkout;
  if (!workout) throw new Error("Expected an active workout to save");
  return applyTrainingAction(progress, {
    type: "CHECK_IN",
    workoutId: workout.id,
    day: workout.day,
    outcome: { kind: "comfortable", completion: "as-planned" },
    now: testedAt + 1,
    historyId: "saved-retest-check-in",
    offerId: "saved-retest-offer",
    expected: workout,
  });
}

beforeEach(() => {
  setupDialogMethods();
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  Reflect.deleteProperty(window, "matchMedia");
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("application training flows", () => {
  it("pairs the tested max with singular or plural clean reps and preserves the final milestone state", async () => {
    const cases = [
      { max: 0, score: "0 clean reps", milestone: "1 clean rep" },
      { max: 1, score: "1 clean rep", milestone: "3 clean reps" },
      { max: 10, score: "10 clean reps", milestone: "15 clean reps" },
      { max: 30, score: "30 clean reps", milestone: "30-rep milestone reached" },
      { max: 31, score: "31 clean reps", milestone: "30-rep milestone reached" },
      { max: Number.MAX_SAFE_INTEGER, score: `${Number.MAX_SAFE_INTEGER} clean reps`, milestone: "30-rep milestone reached" },
    ];
    const user = userEvent.setup();

    for (const { max, score, milestone } of cases) {
      cleanup();
      seedProgress(createProgress(max, new Date(2026, 1, 14, 12).getTime(), `tested-max-${max}`));
      render(<App />);
      await user.click(screen.getByRole("link", { name: "Progress" }));

      const card = screen.getByRole("region", { name: "Tested max and next milestone" });
      const scoreElement = card.querySelector(".tested-max-score");
      expect(scoreElement).not.toBeNull();
      expect(scoreElement).toHaveTextContent(score);
      const milestoneElement = card.querySelector(".next-milestone-value, .milestone-reached-label");
      expect(milestoneElement).toHaveTextContent(milestone);
      const testedDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" })
        .format(new Date(2026, 1, 14, 12));
      expect(within(card).getByText(`Tested ${testedDate}`)).toBeInTheDocument();
    }
  });

  it("moves through a named workout progress line and returns from an early check-in", async () => {
    seedProgress(createProgress(4, Date.now(), "v1.6-named-progress"));
    const user = userEvent.setup();
    render(<App />);

    const progress = await screen.findByRole("list", { name: "Workout progress" });
    expect(Array.from(progress.querySelectorAll(".workout-progress-label"), (label) => label.textContent)).toEqual([
      "Warm up", "Strict", "Assisted", "Check in",
    ]);
    expect(within(progress).queryByRole("button")).not.toBeInTheDocument();
    expect(within(progress).getAllByRole("listitem")[1]).toHaveAccessibleName("Strict pull-ups");
    expect(within(progress).getAllByRole("listitem")[0]).toHaveAttribute("aria-current", "step");
    expect(screen.getByRole("button", { name: "Go to strict pull-ups" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go to check-in" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Go to check-in" }));
    expect(await screen.findByRole("region", { name: "Workout check-in" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Warm up" })).toHaveFocus());

    await user.click(screen.getByRole("button", { name: "Go to strict pull-ups" }));
    const strictHeading = screen.getByRole("heading", { name: "Strict pull-ups" });
    await waitFor(() => expect(strictHeading).toHaveFocus());
    expect(within(progress).getAllByRole("listitem")[1]).toHaveAttribute("aria-current", "step");
    expect(screen.getAllByText("Rest 2–3 min")).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Go to check-in" }));
    expect(await screen.findByRole("region", { name: "Workout check-in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /About right/ })).toBeInTheDocument();
    expect(within(progress).getAllByRole("listitem")[3]).toHaveAttribute("aria-current", "step");
    await user.click(screen.getByRole("button", { name: "Back" }));
    await waitFor(() => expect(strictHeading).toHaveFocus());
    expect(within(progress).getAllByRole("listitem")[1]).toHaveAttribute("aria-current", "step");
  });

  it("lets the skip link focus main content without changing the current tab hash", async () => {
    seedProgress(createProgress(4, Date.now(), "v1.8-skip-link"));
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { name: "Warm up" });

    await user.click(screen.getByRole("link", { name: "Skip to content" }));

    expect(screen.getByRole("main")).toHaveFocus();
    expect(window.location.hash).toBe("");
  });

  it("restores the current workout step and scroll after switching tabs", async () => {
    seedProgress(createProgress(4, Date.now(), "v1.8-tab-round-trip"));
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Warm up" });
    await user.click(screen.getByRole("button", { name: "Go to strict pull-ups" }));
    const strictHeading = await screen.findByRole("heading", { name: "Strict pull-ups" });
    Object.defineProperty(window, "scrollY", { configurable: true, value: 360 });
    window.dispatchEvent(new Event("scroll"));

    await user.click(screen.getByRole("link", { name: "Learn" }));
    expect(await screen.findByRole("heading", { name: "Move with control" })).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Progress" }));
    expect(await screen.findByRole("heading", { name: "Your progress" })).toBeInTheDocument();
    const scrollTo = vi.mocked(window.scrollTo);
    scrollTo.mockClear();

    await user.click(screen.getByRole("link", { name: "Workout" }));
    expect(await screen.findByRole("heading", { name: "Strict pull-ups" })).toBe(strictHeading);
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith({ top: 360, behavior: "auto" }));

    scrollTo.mockClear();
    await act(async () => {
      window.history.replaceState(null, "", "/#guide");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(await screen.findByRole("heading", { name: "Move with control" })).toBeInTheDocument();
    await act(async () => {
      window.history.replaceState(null, "", "/");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(await screen.findByRole("heading", { name: "Strict pull-ups" })).toBe(strictHeading);
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith({ top: 360, behavior: "auto" }));
  });

  it("puts workout actions above mobile tabs and keeps early check-in Back at its source step", async () => {
    setMobileViewport();
    seedProgress(createProgress(4, Date.now(), "v1.8-mobile-dock"));
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Warm up" });
    const navigation = screen.getByRole("navigation", { name: "Main navigation" });
    const actionGroup = screen.getByRole("group", { name: "Workout step actions" });
    expect(within(navigation).getAllByRole("link").map((link) => link.textContent?.trim())).toEqual([
      "Workout", "Learn", "Progress",
    ]);
    expect(within(actionGroup).getByRole("button", { name: "Go to strict pull-ups" })).toBeInTheDocument();
    expect(within(actionGroup).queryByRole("button", { name: "Back" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Go to strict pull-ups" }));
    await screen.findByRole("heading", { name: "Strict pull-ups" });
    const earlyCheckIn = screen.getByRole("button", { name: "Go to check-in" });
    expect(earlyCheckIn.closest(".workout-page-links")).not.toBeNull();
    expect(within(earlyCheckIn.closest(".workout-page-links") as HTMLElement).getAllByRole("button").map((button) => button.textContent?.trim())).toEqual([
      "Form and rest tips", "Go to check-in",
    ]);
    await user.click(earlyCheckIn);
    await screen.findByRole("heading", { name: "Check in" });
    await user.click(within(actionGroup).getByRole("button", { name: "Back" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Strict pull-ups" })).toHaveFocus());
  });

  it("updates the beginner step label and restarts Day B at warm-up", async () => {
    seedProgress(createProgress(0, Date.now(), "v1.6-beginner-progress"));
    const user = userEvent.setup();
    render(<App />);

    const progress = await screen.findByRole("list", { name: "Workout progress" });
    expect(Array.from(progress.querySelectorAll(".workout-progress-label"), (label) => label.textContent)).toEqual([
      "Warm up", "Negatives", "Check in",
    ]);
    await user.click(screen.getByRole("button", { name: "Go to foot-supported negatives" }));
    await user.click(screen.getByRole("button", { name: "Use easy rows" }));
    expect(Array.from(progress.querySelectorAll(".workout-progress-label"), (label) => label.textContent)).toEqual([
      "Warm up", "Rows", "Check in",
    ]);
    expect(screen.getByRole("heading", { name: "Inverted rows" })).toBeInTheDocument();
    expect(screen.getByText("2 sets of 4", { exact: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go to check-in" })).toBeInTheDocument();

    cleanup();
    seedProgress(createProgress(10, Date.now(), "v1.6-day-reset"));
    render(<App />);
    const dayProgress = await screen.findByRole("list", { name: "Workout progress" });
    await user.click(screen.getByRole("button", { name: "Go to strict pull-ups" }));
    expect(screen.getByText("Rest 3–5 min")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Day B/ }));
    expect(screen.getByRole("heading", { name: "Warm up" })).toBeInTheDocument();
    expect(Array.from(dayProgress.querySelectorAll(".workout-progress-label"), (label) => label.textContent)).toEqual([
      "Warm up", "Strict", "Check in",
    ]);
    expect(within(dayProgress).getAllByRole("listitem")[0]).toHaveAttribute("aria-current", "step");
    await user.click(screen.getByRole("button", { name: "Go to strict pull-ups" }));
    expect(screen.getByText("Rest 2–3 min")).toBeInTheDocument();
  });

  it("keeps a selected row starter across 0→1 retest without offering the displayed movement", async () => {
    const now = Date.now();
    let progress = createProgress(0, now, "row-retest");
    progress = applyTrainingAction(progress, {
      type: "SET_BEGINNER_MOVEMENT", movement: "rows", expectedWorkoutId: "row-retest", now,
    });
    progress.rowSetup = "Saved upright bar setup";
    progress.beginnerRowSetup = "Saved upright bar setup";
    progress.beginnerPlans.rows = { day: "solo", exercises: [{ movement: "rows", targets: [5, 4] }] };
    progress.prescriptions.solo = progress.beginnerPlans.rows;
    progress.activeWorkout!.displayedPrescription = progress.prescriptions.solo!;
    progress.activeWorkout!.rowSetup = "Saved upright bar setup";
    seedProgress(progress);
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Warm up" });
    const easyRowsWarmup = "A few easy inverted rows at a more upright angle.";
    const warmupStep = screen.getByRole("heading", { name: "Warm up" }).parentElement;
    expect(within(warmupStep!).getByText(easyRowsWarmup)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Warm-up guide" }));
    const expandedWarmup = await screen.findByRole("heading", { name: "Warm up with easy movement." });
    expect(within(expandedWarmup.closest(".warmup-screen")!).getByText(easyRowsWarmup)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to workout" }));
    await goToWorkingSets(user);
    expect(screen.getByRole("heading", { name: "Inverted rows" })).toBeInTheDocument();
    expect(screen.getByText("5 / 4", { exact: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use supported negatives" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Use easy rows" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Progress" }));
    await user.click(screen.getByRole("button", { name: "Record retest result" }));
    const max = await screen.findByLabelText("Clean reps in one set");
    await user.clear(max);
    await user.type(max, "1");
    await user.click(screen.getByRole("button", { name: "Review result" }));
    expect(await screen.findByRole("heading", { name: "Review your retest" })).toBeInTheDocument();
    const plan = screen.getByRole("region", { name: "Workout after saving" });
    expect(within(plan).getByText("Inverted rows")).toBeInTheDocument();
    expect(within(plan).getByText("5 / 4", { exact: true })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save 1 clean rep" }));

    expect(await screen.findByRole("heading", { name: "Retest saved" })).toBeInTheDocument();
    expect(screen.getByText("1 clean rep recorded.")).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Workout" }));
    await goToWorkingSets(user);
    expect(screen.getByRole("heading", { name: "Inverted rows" })).toBeInTheDocument();
    expect(screen.getByText("5 / 4", { exact: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use supported negatives" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Use easy rows" })).not.toBeInTheDocument();
    expect(savedSnapshot().progress.rowSetup).toBe("Saved upright bar setup");
  });

  it("keeps a displayed starter swap actionable when the remembered choice is stale", async () => {
    const now = Date.now();
    let progress = createProgress(1, now, "stale-beginner-choice");
    progress = applyTrainingAction(progress, {
      type: "SET_BEGINNER_MOVEMENT", movement: "rows", expectedWorkoutId: "stale-beginner-choice", now,
    });
    // Reproduce a v1.6 mismatch: the active workout shows rows, while older
    // remembered metadata still says negatives.
    progress.beginnerMovement = "negative";
    seedProgress(progress);
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Warm up" });
    await goToWorkingSets(user);
    expect(screen.getByRole("heading", { name: "Inverted rows" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use supported negatives" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Use easy rows" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Use supported negatives" }));

    expect(screen.getByRole("heading", { name: "Foot-supported negatives" })).toBeInTheDocument();
    expect(screen.getByText("2 sets of 2", { exact: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use easy rows" })).toBeInTheDocument();
    expect(savedSnapshot().progress.prescriptions.solo?.exercises[0]?.movement).toBe("negative");
  });

  it("keeps a standalone Day A increase across reload and preserves Day B", async () => {
    seedProgress(createProgress(20, Date.now(), "day-a-first"));
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Warm up" });
    await goToCheckIn(user);
    await saveCheckIn(user, "Comfortable");
    await user.click(screen.getByRole("button", { name: "Start Day B workout" }));
    await screen.findByRole("heading", { name: "Warm up" });
    await user.click(screen.getByRole("button", { name: /^Day A/ }));
    await goToCheckIn(user);
    await saveCheckIn(user, "Comfortable");
    await user.click(await screen.findByRole("button", { name: "Try it" }));

    expect(screen.getByRole("heading", { name: "Completed workout · Day A" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Next workout · Day B" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Next workout · Day B" })).toHaveFocus());
    expect(screen.getByText("Next Day A")).toBeInTheDocument();
    const nextDayANote = screen.getByRole("complementary", { name: "Accepted Day A change" });
    expect(within(nextDayANote).getByText("Strict pull-ups").parentElement).toHaveTextContent("15 / 10 / 10");
    expect(savedSnapshot().progress.prescriptions.A?.exercises[0]?.targets).toEqual([15, 10, 10]);
    expect(savedSnapshot().progress.prescriptions.B?.exercises[0]?.targets).toEqual([6, 6, 6, 6, 6]);

    cleanup();
    render(<App />);
    await screen.findByRole("heading", { name: "Workout saved" });
    await user.click(screen.getByRole("button", { name: "Start Day B workout" }));
    await goToWorkingSets(user);
    expect(screen.getByText("5 sets of 6", { exact: true })).toBeInTheDocument();
    await goToCheckIn(user);
    expect(screen.getByText("Strict pull-ups · 5 sets of 6")).toBeInTheDocument();
    await saveCheckIn(user, "Comfortable");

    const saved = savedSnapshot().progress;
    expect(saved.prescriptions.A?.exercises[0]?.targets).toEqual([15, 10, 10]);
    expect(saved.prescriptions.B?.exercises[0]?.targets).toEqual([6, 6, 6, 6, 6]);
    expect(saved.history.filter((entry) => entry.kind === "workout" && entry.day === "A").map((entry) => entry.kind === "workout" ? entry.prescription.exercises[0]?.targets : null))
      .toEqual([[14, 10, 10], [14, 10, 10]]);
    expect(saved.history[0]).toMatchObject({ day: "B", prescription: { exercises: [{ movement: "strict", targets: [6, 6, 6, 6, 6] }] } });

    await user.click(screen.getByRole("button", { name: "Start Day A workout" }));
    await goToWorkingSets(user);
    expect(screen.getByText("15 / 10 / 10", { exact: true })).toBeInTheDocument();
  });

  it("explains max-three support and keeps the scapular guide in Learn", async () => {
    seedProgress(createProgress(3, Date.now(), "max-three-guidance"));
    const user = userEvent.setup();
    render(<App />);

    await goToWorkingSets(user);
    expect(screen.getByText("Keep each single smooth. If a strict rep stops being smooth, continue to assisted work.")).toBeInTheDocument();
    const steps = screen.getByRole("list", { name: "Workout progress" });
    expect(within(steps).queryByRole("listitem", { name: /Scapular pull-up/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Go to assisted pull-ups" }));
    expect(screen.getByText(/Use enough support to keep the full range smooth and repeatable/)).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Learn" }));
    await user.click(await screen.findByRole("button", { name: "Scapular pull-up" }));
    expect(screen.getByRole("heading", { name: "Scapular pull-ups" })).toBeInTheDocument();
    await user.click(screen.getByText("Why this plan?"));
    expect(screen.getByText(/Easier variations build pulling strength on your way to a first clean pull-up/)).toBeInTheDocument();
    expect(screen.getByText(/A retest counts clean reps in one set/)).toBeInTheDocument();
    await user.click(screen.getByText("Other methods"));
    expect(screen.getByText(/Weighted pull-ups add load for strength work/)).toBeInTheDocument();
    expect(screen.getByText(/Learn them with a qualified coach/)).toBeInTheDocument();
    expect(screen.getByText(/EMOM/)).toBeInTheDocument();
    expect(Array.from(document.querySelectorAll("a")).some((link) => link.href.includes("github.com"))).toBe(false);
    expect(screen.queryByText(/transcripts provide|app defaults|coaching guides/i)).not.toBeInTheDocument();
  });

  it("labels 9→10 and progressed 29→30 retest previews by their separate day purposes", async () => {
    const user = userEvent.setup();
    seedProgress(createProgress(9, Date.now(), "preview-nine"));
    render(<App />);
    await user.click(screen.getByRole("link", { name: "Progress" }));
    await user.click(screen.getByRole("button", { name: "Record retest result" }));
    const maxNine = await screen.findByLabelText("Clean reps in one set");
    await user.clear(maxNine);
    await user.type(maxNine, "10");
    await user.click(screen.getByRole("button", { name: "Review result" }));
    expect(await screen.findByRole("heading", { name: "Review your retest" })).toBeInTheDocument();
    const tenRepPlan = screen.getByRole("region", { name: "Workout after saving" });
    expect(within(tenRepPlan).getByRole("heading", { name: /Day A · Longer first set/ })).toBeInTheDocument();
    expect(within(tenRepPlan).getByText("7 / 5 / 5", { exact: true })).toBeInTheDocument();
    expect(within(tenRepPlan).getByRole("heading", { name: /Day B · Repeatable short sets/ })).toBeInTheDocument();
    expect(within(tenRepPlan).getByText("5 sets of 3", { exact: true })).toBeInTheDocument();

    cleanup();
    const progressedTwentyNine = createProgress(29, Date.now(), "preview-twenty-nine");
    progressedTwentyNine.prescriptions.A = { day: "A", exercises: [{ movement: "strict", targets: [26, 15, 15] }] };
    progressedTwentyNine.prescriptions.B = { day: "B", exercises: [{ movement: "strict", targets: [9, 9, 9, 9, 9, 8] }] };
    progressedTwentyNine.activeWorkout = null;
    seedProgress(progressedTwentyNine);
    render(<App />);
    await user.click(screen.getByRole("link", { name: "Progress" }));
    await user.click(screen.getByRole("button", { name: "Record retest result" }));
    const maxTwentyNine = await screen.findByLabelText("Clean reps in one set");
    await user.clear(maxTwentyNine);
    await user.type(maxTwentyNine, "30");
    await user.click(screen.getByRole("button", { name: "Review result" }));
    expect(await screen.findByRole("heading", { name: "Review your retest" })).toBeInTheDocument();
    const maintenancePlan = screen.getByRole("region", { name: "Workout after saving" });
    expect(within(maintenancePlan).getByRole("heading", { name: /Maintenance Day A · Longer first set/ })).toBeInTheDocument();
    expect(within(maintenancePlan).getByText("21 / 15 / 15", { exact: true })).toBeInTheDocument();
    expect(within(maintenancePlan).getByRole("heading", { name: /Maintenance Day B · Repeatable short sets/ })).toBeInTheDocument();
    expect(within(maintenancePlan).getByText("5 sets of 9", { exact: true })).toBeInTheDocument();
  });

  it("returns from warm-up guidance to the same step and originating control", async () => {
    seedProgress(createProgress(0, Date.now(), "v1.6-warmup-return"));
    const user = userEvent.setup();
    render(<App />);

    const trigger = await screen.findByRole("button", { name: "Warm-up guide" });
    Object.defineProperty(window, "scrollY", { configurable: true, value: 120 });
    const scrollTo = vi.mocked(window.scrollTo);
    await user.click(trigger);
    expect(await screen.findByRole("heading", { name: "Warm up with easy movement." })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to workout" }));

    expect(await screen.findByRole("heading", { name: "Warm up" })).toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(scrollTo).toHaveBeenCalledWith({ top: 120, behavior: "auto" });
    expect(within(screen.getByRole("list", { name: "Workout progress" })).getAllByRole("listitem")[0]).toHaveAttribute("aria-current", "step");
  });

  it("saves a qualitative max-7 check-in with undo and lets the user save it again", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 7);

    expect(screen.getByRole("heading", { name: "Strict pull-ups." })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Workout check-in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Comfortable/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /About right/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Difficult/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Changed today/ })).toBeInTheDocument();
    expect(screen.queryByText(/Log actual reps or other details/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/actual reps|elapsed seconds|weighted reps/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /About right/ }));
    const savedHeading = await screen.findByRole("heading", { name: "Workout saved" });
    expect(savedHeading).toBeInTheDocument();
    await waitFor(() => expect(savedHeading).toHaveFocus());
    const first = savedSnapshot();
    expect(first.progress.history[0]).toMatchObject({
      kind: "workout",
      testedMax: 7,
      testCycle: 0,
      prescription: { day: "solo", exercises: [{ movement: "strict", targets: [2, 2, 2, 2, 2, 2] }] },
      outcome: { kind: "about-right", completion: "as-planned" },
    });
    expect(first.progress.history[0]).not.toHaveProperty("results");
    expect(first.progress.undoReceipt?.eventId).toBe(first.progress.history[0]?.id);

    await user.click(screen.getByRole("button", { name: "Undo check-in" }));
    const undone = savedSnapshot();
    expect(undone.progress.history).toHaveLength(0);
    expect(undone.progress.activeWorkout).toMatchObject({ day: "solo", displayedPrescription: { exercises: [{ targets: [2, 2, 2, 2, 2, 2] }] } });

    await user.click(screen.getByRole("button", { name: /Comfortable/ }));
    await screen.findByRole("heading", { name: "Workout saved" });
    expect(savedSnapshot().progress.history[0]).toMatchObject({ outcome: { kind: "comfortable", completion: "as-planned" } });
  });

  it("offers Form and rest tips after the second and third comparable About right sessions and can reopen them", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 7);

    await saveCheckIn(user, "About right");
    expect(screen.queryByRole("button", { name: "Form and rest tips" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Start next workout" }));
    await goToCheckIn(user);
    await saveCheckIn(user, "About right");
    const secondTips = screen.getByRole("button", { name: "Form and rest tips" });
    await user.click(secondTips);
    expect(await screen.findByRole("heading", { name: "What tends to end the set?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Grip/ }));
    expect(await screen.findByRole("heading", { name: "Grip" })).toBeInTheDocument();
    expect(screen.getByText(/If the bar feels slippery or painful to hold/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to workout" }));
    expect(await screen.findByRole("heading", { name: "Workout saved" })).toBeInTheDocument();
    await waitFor(() => expect(secondTips).toHaveFocus());

    await user.click(screen.getByRole("button", { name: "Start next workout" }));
    await goToCheckIn(user);
    await saveCheckIn(user, "About right");
    const thirdTips = screen.getByRole("button", { name: "Form and rest tips" });
    await user.click(thirdTips);
    expect(await screen.findByRole("heading", { name: "What tends to end the set?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Finishing the rep/ }));
    expect(await screen.findByRole("heading", { name: "Finishing the rep" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to workout" }));
    expect(await screen.findByRole("heading", { name: "Workout saved" })).toBeInTheDocument();
    await waitFor(() => expect(thirdTips).toHaveFocus());
  });

  it("returns from a cap-invited retest to the saved workout and its Plan a retest control", async () => {
    const progress = strictCapProgress();
    expect(progress.offers[0]?.kind).toBe("sets");
    expect(progress.offers[0]?.kind === "sets" ? progress.offers[0].movement : null).toBe("assisted");
    seedProgress(progress);
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Workout saved" })).toBeInTheDocument();
    const completed = screen.getByRole("region", { name: "Completed workout" });
    expect(completed).toHaveTextContent("Stable foot support");
    expect(completed).not.toHaveTextContent("Stable foot support · Same stable foot support");
    const offerCard = screen.getByRole("region", { name: "Try one more rep?" });
    expect(offerCard).toHaveTextContent("Assisted pull-ups");
    expect(offerCard).not.toHaveTextContent("Strict pull-ups");
    expect(offerCard).not.toHaveTextContent("Your tested max stays at 3.");
    const retestButton = screen.getByRole("button", { name: "Record retest result" });
    await user.click(retestButton);
    expect(await screen.findByRole("heading", { name: "Enter your retest result" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "← Workout" }));

    expect(await screen.findByRole("heading", { name: "Workout saved" })).toBeInTheDocument();
    await waitFor(() => expect(retestButton).toHaveFocus());
    expect(savedSnapshot().progress.history[0]).toMatchObject({ capNotice: true, testedMax: 3 });
  });

  it("keeps a cap offer, its separate Start action, and a due reminder together", async () => {
    const now = Date.now();
    const progress = progressionCapOfferProgress();
    const latestEntry = progress.history[0];
    if (latestEntry?.kind !== "workout") throw new Error("Expected a saved cap workout");
    progress.history = [{ ...latestEntry, capNotice: true }, ...progress.history.slice(1)];
    expect(progress.history[0]).toMatchObject({ kind: "workout", capNotice: true, testedMax: 4 });
    expect(progress.offers).not.toHaveLength(0);
    progress.testedAt = now - 35 * DAY_MS;
    progress.retestDeferredUntil = now + 7 * DAY_MS;
    seedProgress(progress);

    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Workout saved" })).toBeInTheDocument();
    expect(screen.getByText("Strict work stays at this dose. Assisted work can still progress.")).toBeInTheDocument();
    const suggestionName = progress.offers[0]?.kind === "movement-choice" ? "Choose a movement to progress" : "Try one more rep?";
    const offerCard = screen.getByRole("region", { name: suggestionName });
    expect(offerCard).toBeInTheDocument();
    const startCurrentDose = screen.getByRole("button", { name: "Start next workout" });
    expect(startCurrentDose).toHaveClass("button-cap-start");
    expect(startCurrentDose).not.toHaveClass("button-primary");
    const dueReminder = screen.getByRole("region", { name: "Retest due" });
    expect(dueReminder).toHaveClass("retest-card-due");
    expect(within(dueReminder).getByText("You can retest anytime. The four-week schedule is a suggestion.")).toBeInTheDocument();

    await user.click(startCurrentDose);
    expect(await screen.findByRole("heading", { name: "Warm up" })).toBeInTheDocument();
    expect(savedSnapshot().progress.offers).not.toHaveLength(0);
  });

  it("saves a changed workout without numeric results and shows the category in history", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 10);
    await goToWorkingSets(user);

    expect(screen.getByText("7 / 5 / 5", { exact: true })).toBeInTheDocument();
    await goToCheckIn(user);
    await user.click(screen.getByRole("button", { name: /Changed today/ }));
    expect(await screen.findByRole("heading", { name: "A different kind of session." })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Today’s workout" })).not.toBeInTheDocument();
    await user.click(screen.getByLabelText("Did less"));
    await user.click(screen.getByRole("button", { name: "Save changed session" }));
    await screen.findByRole("heading", { name: "Workout saved" });
    expect(screen.queryByLabelText(/actual reps|elapsed seconds|weighted reps/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Progress" }));
    const history = await screen.findByRole("region", { name: "Workout history" });
    const historyRow = within(history).getByRole("listitem");
    await user.click(within(historyRow).getByRole("heading", { name: /Day A$/ }));
    expect(within(historyRow).getByText("Changed: Did less.")).toBeInTheDocument();
    expect(savedSnapshot().progress.history[0]).toMatchObject({ kind: "workout", outcome: { kind: "modified", category: "did-less" } });
    expect(savedSnapshot().progress.history[0]).not.toHaveProperty("results");
  });

  it("previews a changed-support setup and only updates it after explicit acceptance", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 3);
    await user.click(screen.getByRole("button", { name: /Changed today/ }));
    expect(await screen.findByRole("heading", { name: "A different kind of session." })).toBeInTheDocument();
    await user.click(screen.getByLabelText("Changed support"));
    await user.click(screen.getByRole("button", { name: "Save changed session" }));
    await screen.findByRole("heading", { name: "Workout saved" });

    const before = savedSnapshot().progress;
    await user.click(screen.getByRole("button", { name: "Use this setup next time" }));
    expect(await screen.findByRole("heading", { name: "Use a changed setup next time?" })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Assistance method"), "band");
    await user.click(screen.getByRole("button", { name: "Review setup" }));
    expect(await screen.findByRole("heading", { name: "Review this setup." })).toBeInTheDocument();
    expect(screen.getByText(/Strength plan stays:/)).toBeInTheDocument();
    expect(savedSnapshot().progress.assistance).toBe(before.assistance);
    expect(savedSnapshot().progress.prescriptions).toEqual(before.prescriptions);

    await user.click(screen.getByRole("button", { name: "Use this setup next time" }));
    expect(await screen.findByRole("heading", { name: "Workout saved" })).toBeInTheDocument();
    const after = savedSnapshot().progress;
    expect(after.assistance).toBe("band");
    expect(after.assistanceSetups.band).toBe("Same band and anchor point");
    expect(after.prescriptions).toEqual(before.prescriptions);
    expect(after.history[0]).toMatchObject({ outcome: { kind: "modified", category: "changed-support" } });
  });

  it("keeps a max-four increase through Learn toggles and preserves its exact rep offer", async () => {
    seedProgress(createProgress(4, Date.now(), "max-four-assistance-toggle"));
    const user = userEvent.setup();
    render(<App />);

    await earnMaxFourStrictIncrease(user);
    await chooseLearnAssistance(user, "band");
    await chooseLearnAssistance(user, "foot");
    await user.click(screen.getByRole("link", { name: "Workout" }));
    await repeatSavedWorkout(user);
    await goToCheckIn(user);
    expect(screen.getByText("Strict pull-ups · 3 / 2 / 2; Assisted pull-ups · 2 sets of 5")).toBeInTheDocument();
    await saveCheckIn(user, "Comfortable");

    expect(screen.getByRole("button", { name: "Try Strict pull-ups · 3 / 3 / 2" })).toBeInTheDocument();
    await chooseLearnAssistance(user, "machine");
    await user.click(screen.getByRole("link", { name: "Workout" }));

    const strictIncrease = screen.getByRole("button", { name: "Try Strict pull-ups · 3 / 3 / 2" });
    expect(strictIncrease).toBeInTheDocument();
    await user.click(strictIncrease);
    expect(savedSnapshot().progress.prescriptions.solo?.exercises[0]?.targets).toEqual([3, 3, 2]);
    expect(savedSnapshot().progress.assistance).toBe("machine");
  });

  it.each(["band", "machine"] as const)(
    "keeps the max-four Comfortable streak when %s stays selected for workout four",
    async (method) => {
      seedProgress(createProgress(4, Date.now(), `max-four-assistance-${method}`));
      const user = userEvent.setup();
      render(<App />);

      await earnMaxFourStrictIncrease(user);
      await chooseLearnAssistance(user, method);
      await user.click(screen.getByRole("link", { name: "Workout" }));
      await repeatSavedWorkout(user);
      await goToCheckIn(user);
      await saveCheckIn(user, "Comfortable");

      expect(screen.getByRole("button", { name: "Try Strict pull-ups · 3 / 3 / 2" })).toBeInTheDocument();
      expect(savedSnapshot().progress.assistance).toBe(method);
    },
  );

  it("guides a beginner through supported negatives, switch-back to easy rows, and a matching check-in", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 0);
    await goToRouteStep(user, /Warm up/);
    expect(screen.getByRole("button", { name: "Warm-up guide" })).toBeInTheDocument();
    await goToWorkingSets(user);
    expect(screen.getByRole("heading", { name: "Foot-supported negatives" })).toBeInTheDocument();
    expect(screen.getByText("2 sets of 2", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("About 3 sec per rep · 4 reps")).toBeInTheDocument();
    const firstDose = screen.getByText("2 sets of 2").closest(".dose-panel");
    expect(firstDose).toHaveClass("dose-panel-highlighted");
    expect(screen.getByText(/Keep one foot supported throughout the descent/)).toBeInTheDocument();
    const firstGuide = screen.getByRole("button", { name: "View foot-supported negatives form" });
    expect(screen.getByText("Rest until you’re ready to repeat clean reps.")).toBeInTheDocument();
    await user.click(firstGuide);
    expect(await screen.findByRole("heading", { name: "Foot-supported negatives" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Back to workout/ }));
    await waitFor(() => expect(firstGuide).toHaveFocus());
    expect(screen.getByRole("heading", { name: "Foot-supported negatives" })).toBeInTheDocument();
    expect(screen.getByText("Rest until you’re ready to repeat clean reps.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Use easy rows" }));
    expect(screen.getByText("2 sets of 4", { exact: true })).toBeInTheDocument();
    expect(screen.getByText(/more upright setup/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use supported negatives" })).toBeInTheDocument();
    expect(screen.getByText(/Choose before your first set/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Go to check-in" }));
    expect(screen.getByText("Inverted rows · 2 sets of 4")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Back" }));
    await user.click(screen.getByRole("button", { name: "Use supported negatives" }));
    expect(screen.getByText("2 sets of 2", { exact: true })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Go to check-in" }));
    await saveCheckIn(user, "Comfortable");
    expect(savedSnapshot().progress.history[0]).toMatchObject({
      kind: "workout",
      prescription: { day: "solo", exercises: [{ movement: "negative", targets: [2, 2] }] },
      outcome: { kind: "comfortable", completion: "as-planned" },
    });

    cleanup();
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Workout saved" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Start next workout" }));
    expect(await screen.findByRole("heading", { name: "Warm up" })).toBeInTheDocument();
    await goToWorkingSets(user);
    expect(screen.getAllByText("2 sets of 2", { exact: true })).not.toHaveLength(0);
    expect(screen.getByRole("button", { name: "Use easy rows" })).toBeInTheDocument();
  });

  it("keeps the starter row setup cue when its saved dose changes", async () => {
    const now = Date.now();
    const progress = createProgress(0, now, "saved-row-starter");
    const plan = { day: "solo" as const, exercises: [{ movement: "rows" as const, targets: [3, 4] }] };
    progress.beginnerMovement = "rows";
    progress.beginnerPlans.rows = plan;
    progress.beginnerRowSetup = "Saved upright bar setup";
    progress.rowSetup = "Saved upright bar setup";
    progress.prescriptions.solo = plan;
    progress.activeWorkout!.displayedPrescription = plan;
    progress.activeWorkout!.rowSetup = "Saved upright bar setup";
    seedProgress(progress);
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Build your first rep." });
    await user.click(screen.getByRole("button", { name: "Go to inverted rows" }));
    expect(screen.getByText("7 planned reps · higher bar, more upright setup")).toBeInTheDocument();
    expect(screen.getByText("Use a more upright angle that leaves room for a couple more clean reps.")).toBeInTheDocument();
    expect(screen.queryByText("Current setup: Saved upright bar setup")).not.toBeInTheDocument();
  });

  it("keeps a personal 2×4 row prescription on its saved setup", async () => {
    const now = Date.now();
    const progress = createProgress(3, now, "personal-row-dose");
    const plan = { day: "solo" as const, exercises: [{ movement: "rows" as const, targets: [4, 4] }] };
    progress.rowSetup = "My current row bar height";
    progress.prescriptions.solo = plan;
    progress.activeWorkout!.displayedPrescription = plan;
    progress.activeWorkout!.rowSetup = "My current row bar height";
    seedProgress(progress);
    const user = userEvent.setup();
    render(<App />);

    await goToWorkingSets(user);
    expect(screen.getByText("8 planned reps · Current setup: My current row bar height")).toBeInTheDocument();
    expect(screen.getByText("Rest 2–3 min")).toBeInTheDocument();
    expect(screen.queryByText(/higher bar, more upright setup/)).not.toBeInTheDocument();
  });

  it("reduces Day B, restores each set step, then offers a sixth set", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 10);
    await user.click(screen.getByRole("button", { name: /^Day B/ }));
    await goToCheckIn(user);
    await saveCheckIn(user, "Difficult");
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
    expect(screen.getByRole("region", { name: "Try one more set?" })).toHaveTextContent("3 / 3 / 3 / 3 / 3 / 1 reps");
  });

  it("previews and records a changed retest before opening the new plan", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 7);
    await user.click(screen.getByRole("link", { name: "Progress" }));
    await user.click(await screen.findByRole("button", { name: "Record retest result" }));
    expect(await screen.findByRole("heading", { name: "Enter your retest result" })).toBeInTheDocument();
    const max = await screen.findByLabelText("Clean reps in one set");
    await user.clear(max);
    await user.type(max, "10");
    await user.click(screen.getByRole("button", { name: "Review result" }));
    expect(await screen.findByRole("heading", { name: "Review your retest" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Day A · Longer first set/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Day B · Repeatable short sets/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save 10 clean reps" }));

    expect(screen.getByRole("heading", { name: "Retest saved" })).toBeInTheDocument();
    expect(screen.getByText("10 clean reps recorded.")).toBeInTheDocument();
    expect(screen.getByText("7 → 10 clean pull-ups")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Workout history" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Workout" }));
    await goToWorkingSets(user);
    expect(await screen.findByText("7 / 5 / 5", { exact: true })).toBeInTheDocument();
  });

  it("previews an easier workout from on-demand fatigue help and keeps cancellation non-mutating", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 7);
    const before = window.localStorage.getItem(STORAGE_KEY);

    await user.click(screen.getByRole("button", { name: "Form and rest tips" }));
    expect(await screen.findByRole("heading", { name: "What tends to end the set?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Overall fatigue/ }));
    await user.click(await screen.findByRole("button", { name: "Preview an easier workout" }));
    expect(await screen.findByRole("heading", { name: "Make this workout easier?" })).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(before);

    await user.click(screen.getByRole("button", { name: "Repeat current workout" }));
    expect(await screen.findByRole("heading", { name: "Take more rest between sets." })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Back to workout/ }));
    expect(await screen.findByRole("region", { name: "Workout check-in" })).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(before);

    await user.click(screen.getByRole("button", { name: "Form and rest tips" }));
    await user.click(await screen.findByRole("button", { name: /Overall fatigue/ }));
    await user.click(await screen.findByRole("button", { name: "Preview an easier workout" }));
    await user.click(await screen.findByRole("button", { name: "Try it" }));
    await screen.findByRole("region", { name: "Workout check-in" });
    expect(savedSnapshot().progress.prescriptions.solo?.exercises[0]?.targets).toEqual([1, 2, 2, 2, 2, 2]);
  });

  it("routes a keyboard-activated form guide", async () => {
    const user = userEvent.setup();
    render(<App />);
    await enterMax(user, 0);
    await goToWorkingSets(user);

    const savedScrollY = Object.getOwnPropertyDescriptor(window, "scrollY");
    const scrollTo = vi.mocked(window.scrollTo);
    Object.defineProperty(window, "scrollY", { configurable: true, value: 120 });

    const firstGuide = screen.getByRole("button", { name: "View foot-supported negatives form" });
    let reachedGuide = false;
    for (let index = 0; index < 40 && !reachedGuide; index += 1) {
      await user.tab();
      reachedGuide = document.activeElement === firstGuide;
    }
    expect(reachedGuide).toBe(true);
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "Move with control" })).toHaveFocus();
    expect(screen.getByRole("heading", { name: "Foot-supported negatives" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Back to workout/ }));
    await waitFor(() => expect(firstGuide).toHaveFocus());
    expect(scrollTo).toHaveBeenCalledWith({ top: 120, behavior: "auto" });
    if (savedScrollY) Object.defineProperty(window, "scrollY", savedScrollY);
  });

  it("shares one optional local-date retest reminder across both surfaces and ignores a legacy deferral", async () => {
    const testedAt = new Date(2026, 1, 14, 17, 42).getTime();
    const dueAt = retestDueAt(testedAt);
    expect(dueAt).toBe(new Date(2026, 2, 14).getTime());
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(dueAt - 60 * 60 * 1000);
    const progress = savedCheckInProgress(testedAt);
    progress.retestDeferredUntil = dueAt + 7 * DAY_MS;
    seedProgress(progress);
    const user = userEvent.setup();
    render(<App />);

    const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(dueAt);
    expect(await screen.findByRole("heading", { name: "Workout saved" })).toBeInTheDocument();
    const upcomingWorkoutReminder = screen.getByRole("region", { name: "Next retest" });
    expect(within(upcomingWorkoutReminder).getByText(date)).toBeInTheDocument();
    expect(within(upcomingWorkoutReminder).getByText("You can retest anytime. The four-week schedule is a suggestion.")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Progress" }));
    const upcomingProgressReminder = screen.getByRole("region", { name: "Next retest" });
    expect(within(upcomingProgressReminder).getByText(date)).toBeInTheDocument();
    vi.setSystemTime(dueAt);
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(await screen.findByRole("heading", { name: "Retest due" })).toBeInTheDocument();
    const dueProgressReminder = screen.getByRole("region", { name: "Retest due" });
    expect(within(dueProgressReminder).getByText(date)).toBeInTheDocument();
    expect(within(dueProgressReminder).getByText("You can retest anytime. The four-week schedule is a suggestion.")).toBeInTheDocument();
    const progressRetest = screen.getByRole("button", { name: "Record retest result" });
    expect(progressRetest).toHaveClass("button-retest");
    expect(progressRetest).toHaveClass("button");
    expect(screen.queryByRole("button", { name: "Remind me in a week" })).not.toBeInTheDocument();

    await user.click(progressRetest);
    expect(await screen.findByRole("heading", { name: "Enter your retest result" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "← Progress" }));
    await waitFor(() => expect(progressRetest).toHaveFocus());

    vi.setSystemTime(dueAt + DAY_MS);
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(screen.getByRole("heading", { name: "Retest due" })).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Workout" }));
    expect(await screen.findByRole("heading", { name: "Retest due" })).toBeInTheDocument();
    const overdueWorkoutReminder = screen.getByRole("region", { name: "Retest due" });
    expect(within(overdueWorkoutReminder).getByText(date)).toBeInTheDocument();
    const workoutRetest = screen.getByRole("button", { name: "Record retest result" });
    await user.click(workoutRetest);
    expect(await screen.findByRole("heading", { name: "Enter your retest result" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "← Workout" }));
    await waitFor(() => expect(workoutRetest).toHaveFocus());
  });

  it("warns before clearing and restores a v5 backup", async () => {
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
    expect(await screen.findByRole("heading", { name: "Workout saved" })).toBeInTheDocument();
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

  it("requires a fresh clear confirmation when unreadable data changes in another tab", async () => {
    const user = userEvent.setup();
    const unreadableA = JSON.stringify({ version: 3, revision: 1, progress: {} });
    const unreadableB = JSON.stringify({ version: 3, revision: 2, progress: { replaced: true } });
    window.localStorage.setItem(STORAGE_KEY, unreadableA);
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Saved data needs attention" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear saved data" }));
    expect(screen.getByRole("group", { name: "Clear unreadable saved data?" })).toBeInTheDocument();

    act(() => {
      window.localStorage.setItem(STORAGE_KEY, unreadableB);
      window.dispatchEvent(new StorageEvent("storage", {
        key: STORAGE_KEY,
        oldValue: unreadableA,
        newValue: unreadableB,
        storageArea: window.localStorage,
      }));
    });

    await waitFor(() => expect(screen.queryByRole("group", { name: "Clear unreadable saved data?" })).not.toBeInTheDocument());
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(unreadableB);

    await user.click(screen.getByRole("button", { name: "Clear saved data" }));
    await user.click(screen.getByRole("button", { name: "Confirm and clear saved data" }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(await screen.findByLabelText(MAX_LABEL)).toBeInTheDocument();
  });
});
