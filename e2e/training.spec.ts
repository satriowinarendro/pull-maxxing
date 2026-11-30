import { expect, test } from "@playwright/test";

async function enterMax(page: import("@playwright/test").Page, max: number) {
  await page.goto("./");
  await page.getByLabel("How many clean pull-ups can you do in one set?").fill(String(max));
  await page.getByRole("button", { name: "Build my workout" }).click();
}

async function expectFiguresLoaded(page: import("@playwright/test").Page, images: import("@playwright/test").Locator) {
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    const src = await image.getAttribute("src");
    expect(src).not.toBeNull();
    expect(new URL(src!, page.url()).pathname).toMatch(/^\/pull-maxxing\/assets\//);
  }
}

test("max 7 shows the milestone, text reminders, direct form guide, and saved check-in", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-11-30T12:00:00.000Z") });
  await enterMax(page, 7);
  await expect(page.getByRole("heading", { name: "10 clean pull-ups" })).toBeVisible();
  await expect(page.getByText("4 sets of 3", { exact: true })).toBeVisible();
  await expect(page.getByText(/Rest 2–3 minutes between sets/)).toBeVisible();
  await expect(page.getByText("Take a moment to warm up before your first set. It helps prepare your body for exercise and may reduce your risk of injury.")).toBeVisible();

  const exercise = page.locator(".exercise-card").first();
  await expect(exercise.getByRole("list", { name: "Rep reminders" })).toContainText("Gently draw shoulders away from ears.");
  await expect(exercise.getByRole("list", { name: "Rep reminders" })).toContainText("Pull without kicking and lower to straight arms.");
  await expect(exercise.getByRole("list", { name: "Rep reminders" })).toContainText("Optional");
  await expect(exercise.locator("img")).toHaveCount(0);

  const target = await page.locator(".set-target").boundingBox();
  const rest = await page.locator(".rest-guidance").boundingBox();
  expect(target).not.toBeNull();
  expect(rest).not.toBeNull();
  expect(target!.y + target!.height).toBeLessThan(844);
  expect(rest!.y + rest!.height).toBeLessThan(844);

  await page.getByRole("button", { name: "Start rest timer" }).click();
  await expect(page.getByText("2:00", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "+30 seconds" }).click();
  await expect(page.getByText("2:30", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "View form" }).click();
  const guideHeading = page.getByRole("heading", { name: "Move with control" });
  await expect(guideHeading).toBeFocused();
  await expect(page.getByRole("img", { name: /Straight-arm hang and chin-over-bar finish/ })).toBeVisible();
  await page.getByRole("link", { name: "Training" }).click();
  await expect(page.getByRole("button", { name: "Dismiss" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How did it feel?" })).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await page.getByRole("button", { name: "Comfortable" }).click();
  await expect(page.getByText("Workout saved", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByText("1 entry", { exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Workout history" })).toBeVisible();
  await expect(page.getByText("4 sets of 3", { exact: true })).toBeVisible();
});

test("max 0 opens matching help for each support and the row", async ({ page }) => {
  await enterMax(page, 0);
  const assistedCard = page.locator(".exercise-card").filter({ has: page.getByRole("heading", { name: "Assisted pull-ups" }) });
  const rowCard = page.locator(".exercise-card").filter({ has: page.getByRole("heading", { name: "Inverted rows" }) });
  await expect(assistedCard).toBeVisible();
  await expect(page.getByText("2 sets of 5", { exact: true })).toBeVisible();
  await expect(page.getByText(/Target range: 5–8 reps/)).toBeVisible();
  await expect(assistedCard.locator("img")).toHaveCount(0);
  await expect(rowCard.locator("img")).toHaveCount(0);
  await assistedCard.getByRole("button", { name: "View form" }).click();
  await expect(page.getByRole("heading", { name: "Move with control" })).toBeFocused();
  await expect(page.locator(".guide-card h2")).toHaveText("Assisted pull-ups · foot support");
  const selector = page.getByLabel("Assistance");
  await expect(selector).toHaveValue("foot");
  await expect(page.getByRole("img", { name: /The bar and stable step stay at the same height/ })).toBeVisible();
  await expect(page.locator(".guide-cue .optional-label")).toHaveCount(1);
  await expectFiguresLoaded(page, page.locator(".guide-card img"));

  await selector.selectOption("band");
  await expect(page.locator(".guide-card h2")).toHaveText("Assisted pull-ups · band");
  await expect(page.getByRole("img", { name: /same foot/ })).toBeVisible();
  await expect(page.locator(".guide-cue .optional-label")).toHaveCount(1);
  await expectFiguresLoaded(page, page.locator(".guide-card img"));

  await selector.selectOption("machine");
  await expect(page.locator(".guide-card h2")).toHaveText("Assisted pull-ups · machine");
  await expect(page.getByRole("img", { name: /knees traveling with the pad/ })).toBeVisible();
  await expect(page.locator(".guide-cue .optional-label")).toHaveCount(0);
  await expectFiguresLoaded(page, page.locator(".guide-card img"));

  await page.getByRole("link", { name: "Training" }).click();
  await expect(page.locator(".support-tag")).toHaveText("Assisted pull-up machine");
  await expect(assistedCard.getByRole("list", { name: "Rep reminders" })).not.toContainText("Optional");
  await rowCard.getByRole("button", { name: "View form" }).click();
  await expect(page.getByRole("heading", { name: "Move with control" })).toBeFocused();
  await expect(page.locator(".guide-card h2")).toHaveText("Inverted rows");
  await expect(page.getByRole("img", { name: /heels planted/ })).toBeVisible();
  await expect(page.locator(".guide-cue .optional-label")).toHaveCount(0);
  await expectFiguresLoaded(page, page.locator(".guide-card img"));
});

test("max 2 keeps its milestone singular and shows optional strict singles before assisted work", async ({ page }) => {
  await page.goto("./");
  const input = page.getByLabel("How many clean pull-ups can you do in one set?");
  await input.fill("0");
  await expect(page.getByText("1 clean pull-up", { exact: true })).toBeVisible();
  await input.fill("1");
  await expect(page.getByText("3 clean pull-ups", { exact: true })).toBeVisible();
  await input.fill("2");
  await page.getByRole("button", { name: "Build my workout" }).click();
  await expect(page.getByText(/1–2 optional strict singles before assisted work/)).toBeVisible();
  await expect(page.getByText(/New to pulling\? Start with one session this week/)).toBeVisible();
  await expect(page.getByText("Take a moment to warm up before your first set. It helps prepare your body for exercise and may reduce your risk of injury.")).toBeVisible();
});

test("max 10 switches between the approved Day A and Day B targets without logging", async ({ page }) => {
  await enterMax(page, 10);
  await expect(page.getByText("7 / 5 / 5", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Day B" }).click();
  await expect(page.getByText("5 sets of 3", { exact: true })).toBeVisible();
  await page.locator(".exercise-card").first().getByRole("button", { name: "View form" }).click();
  await expect(page.getByRole("heading", { name: "Move with control" })).toBeFocused();
  await expect(page.locator(".guide-card h2")).toHaveText("Strict pull-ups");
  await page.getByRole("link", { name: "Training" }).click();
  await expect(page.getByRole("button", { name: "Day B" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("5 sets of 3", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How did it feel?" })).toBeVisible();
  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByText("0 entries", { exact: true })).toBeVisible();
});

test("retest preparation stays available before and when due, then saves after deferral", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T12:00:00.000Z") });
  await enterMax(page, 7);
  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByRole("heading", { name: "Record a retest" })).toBeVisible();
  const maxInput = page.getByLabel("New clean pull-up max");
  await maxInput.fill("9");

  const prep = page.getByText("How to prepare");
  await prep.click();
  const prepImages = page.locator(".retest-preparation img");
  await expect(prepImages).toHaveCount(3);
  await expect(page.getByText(/Leave roughly 48 hours/)).toBeVisible();
  await expectFiguresLoaded(page, prepImages);
  await prep.click();
  await expect(page.locator(".retest-preparation img")).toHaveCount(0);
  await expect(maxInput).toHaveValue("9");

  await page.clock.fastForward(28 * 24 * 60 * 60 * 1000 + 1_000);
  await expect(page.getByRole("heading", { name: "Ready to retest?" })).toBeVisible();
  await expect(maxInput).toHaveValue("9");
  await prep.click();
  await expect(prepImages).toHaveCount(3);
  await expectFiguresLoaded(page, prepImages);
  await prep.click();
  await expect(page.locator(".retest-preparation img")).toHaveCount(0);
  await expect(maxInput).toHaveValue("9");

  await page.getByRole("button", { name: "Remind me in a week" }).click();
  await expect(page.getByRole("heading", { name: "Record a retest" })).toBeVisible();
  await expect(maxInput).toHaveValue("9");
  await maxInput.fill("8");
  await page.getByRole("button", { name: "Record a retest" }).click();
  await expect(page.locator(".max-display")).toHaveText("8");
  await page.reload();
  await page.clock.runFor(1);
  await expect(page.getByRole("heading", { name: "Your progress" })).toBeVisible();
  await expect(page.locator(".max-display")).toHaveText("8");
  await expect(page.getByText("How to prepare")).toBeVisible();
});

test("25 opens the path to 30 with a longer day and optional short-set progression", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-30T12:00:00.000Z"));
  await enterMax(page, 25);
  await expect(page.getByRole("heading", { name: "30 clean pull-ups" })).toBeVisible();
  await expect(page.getByText("18 / 13 / 13", { exact: true })).toBeVisible();
  await expect(page.getByText(/Rest 3–5 minutes between sets/)).toBeVisible();
  await page.getByRole("button", { name: "Start rest timer" }).click();
  await expect(page.getByText("3:00", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Day B" }).click();
  await expect(page.getByText("5 sets of 8", { exact: true })).toBeVisible();
  await expect(page.getByText(/Rest 2–3 minutes between sets/)).toBeVisible();
  await page.getByRole("button", { name: "Comfortable" }).click();
  await page.getByRole("button", { name: "Open Day A workout" }).click();
  await page.getByRole("button", { name: "Day B" }).click();
  await page.getByRole("button", { name: "Comfortable" }).click();
  await expect(page.getByRole("heading", { name: "Try one more set?" })).toBeVisible();
  await page.getByRole("button", { name: "Try it" }).click();
  await page.getByRole("button", { name: "Open Day A workout" }).click();
  await page.getByRole("button", { name: "Day B" }).click();
  await page.reload();
  await expect(page.getByText("6 sets of 8", { exact: true }).first()).toBeVisible();

  await page.getByRole("link", { name: "Progress" }).click();
  await page.getByLabel("New clean pull-up max").fill("31");
  await page.getByRole("button", { name: "Record a retest" }).click();
  await expect(page.getByText("30-rep milestone reached", { exact: true })).toBeVisible();
  await expect(page.getByText("2 entries", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Training" }).click();
  await expect(page.getByText("21 / 15 / 15", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "About right" }).click();
  await page.getByRole("button", { name: "Open Day B workout" }).click();
  await expect(page.getByText("5 sets of 9", { exact: true })).toBeVisible();
});

test("two comfortable sessions create a persisted optional progression", async ({ page }) => {
  await enterMax(page, 7);
  await page.getByRole("button", { name: "Comfortable" }).click();
  await page.getByRole("button", { name: "Open Solo workout" }).click();
  await page.getByRole("button", { name: "Comfortable" }).click();
  await expect(page.getByRole("heading", { name: "Try one more rep?" })).toBeVisible();
  await expect(page.locator(".offer-targets")).toContainText("4 / 3 / 3 / 3");
  await page.getByRole("button", { name: "Try it" }).click();
  await page.getByRole("button", { name: "Open Solo workout" }).click();
  await expect(page.getByText("4 / 3 / 3 / 3", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("4 / 3 / 3 / 3", { exact: true })).toBeVisible();
  await expect(page.locator(".tested-max-label")).toContainText("Tested max");
  await expect(page.getByText("7", { exact: true }).first()).toBeVisible();
});

test("the timer announces expiry once and the layout stays within 320 CSS pixels", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-11-30T12:00:00.000Z") });
  await enterMax(page, 7);
  await page.getByRole("button", { name: "Start rest timer" }).click();
  await page.clock.fastForward(120_000);
  await expect(page.getByText("Rest complete", { exact: true })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Rest complete." })).toHaveCount(1);
  await page.setViewportSize({ width: 320, height: 800 });
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(320);
});

test("a changed retest preserves history and opens the new first workout", async ({ page }) => {
  await enterMax(page, 7);
  await page.getByRole("button", { name: "About right" }).click();
  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByText("1 entry", { exact: false })).toBeVisible();
  await page.getByLabel("New clean pull-up max").fill("10");
  await page.getByRole("button", { name: "Record a retest" }).click();
  await expect(page.locator(".max-display")).toHaveText("10");
  await expect(page.getByText("1 entry", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Training" }).click();
  await expect(page.getByRole("heading", { name: "Today’s workout" })).toBeVisible();
  await expect(page.getByText("7 / 5 / 5", { exact: true })).toBeVisible();
});

test("baseline and training fit at 320 CSS pixels with enlarged text", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("./");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByLabel("How many clean pull-ups can you do in one set?").fill("7");
  await page.getByRole("button", { name: "Build my workout" }).click();
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(page.getByText("4 sets of 3", { exact: true })).toBeVisible();
});

test("unreadable saved progress needs an explicit clear confirmation", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("pull-maxxing:progress", "broken"));
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Saved data needs attention" })).toBeVisible();
  await page.getByRole("button", { name: "Clear saved data" }).click();
  await expect(page.getByRole("heading", { name: "Clear unreadable saved data?" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm and clear saved data" }).click();
  await expect(page.getByRole("heading", { name: "Set your baseline" })).toBeVisible();
});
