import { expect, test } from "@playwright/test";

async function enterMax(page: import("@playwright/test").Page, max: number) {
  await page.goto("./");
  await page.getByLabel("How many clean pull-ups can you do in one set?").fill(String(max));
  await page.getByRole("button", { name: "Build my workout" }).click();
}

async function previewAndConfirmRetest(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "Preview retest plan" }).click();
  await expect(page.getByRole("heading", { name: "Review the new plan" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm retest" }).click();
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
  await expect(page.getByText("6 sets of 2", { exact: true })).toBeVisible();
  await expect(page.getByText("Today · 6 sets of 2 · 12 total reps", { exact: true })).toBeVisible();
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
  await expect(page.getByText("6 sets of 2", { exact: true })).toBeVisible();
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
  await expect(page.getByRole("img", { name: /Start and finish at the same fixed bar/ })).toBeVisible();
  await expect(page.locator(".guide-cue .optional-label")).toHaveCount(1);
  await expectFiguresLoaded(page, page.locator(".guide-card img"));

  await selector.selectOption("band");
  await expect(page.locator(".guide-card h2")).toHaveText("Assisted pull-ups · band");
  await expect(page.getByRole("img", { name: /same foot/ })).toBeVisible();
  await expect(page.locator(".guide-cue .optional-label")).toHaveCount(1);
  await expectFiguresLoaded(page, page.locator(".guide-card img"));

  await selector.selectOption("machine");
  await expect(page.locator(".guide-card h2")).toHaveText("Assisted pull-ups · machine");
  await expect(page.getByRole("img", { name: /knees staying on the moving pad/ })).toBeVisible();
  await expect(page.locator(".guide-cue .optional-label")).toHaveCount(0);
  await expectFiguresLoaded(page, page.locator(".guide-card img"));

  await page.getByRole("link", { name: "Training" }).click();
  await expect(page.locator(".support-tag")).toHaveText("Assisted pull-up machine");
  await expect(assistedCard.getByRole("list", { name: "Rep reminders" })).not.toContainText("Optional");
  await rowCard.getByRole("button", { name: "View form" }).click();
  await expect(page.getByRole("heading", { name: "Move with control" })).toBeFocused();
  await expect(page.locator(".guide-card h2")).toHaveText("Inverted rows");
  await expect(page.getByRole("img", { name: /planted heels/ })).toBeVisible();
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
  await previewAndConfirmRetest(page);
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
  await previewAndConfirmRetest(page);
  await expect(page.getByText("30-rep milestone reached", { exact: true })).toBeVisible();
  await expect(page.getByText("3 entries", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Training" }).click();
  await expect(page.getByText("21 / 15 / 15", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "About right" }).click();
  await page.getByRole("button", { name: "Open Day B workout" }).click();
  await expect(page.getByText("5 sets of 9", { exact: true })).toBeVisible();
});

test("two comfortable sessions create a persisted optional progression", async ({ page }) => {
  await enterMax(page, 7);
  await page.getByRole("button", { name: "Comfortable" }).click();
  await page.getByRole("button", { name: "Open workout" }).click();
  await page.getByRole("button", { name: "Comfortable" }).click();
  await expect(page.getByRole("heading", { name: "Try one more rep?" })).toBeVisible();
  await expect(page.locator(".offer-targets")).toContainText("3 / 2 / 2 / 2 / 2 / 2");
  await page.getByRole("button", { name: "Try it" }).click();
  await page.getByRole("button", { name: "Open workout" }).click();
  await expect(page.getByText("3 / 2 / 2 / 2 / 2 / 2", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("3 / 2 / 2 / 2 / 2 / 2", { exact: true })).toBeVisible();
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
  await previewAndConfirmRetest(page);
  await expect(page.locator(".max-display")).toHaveText("10");
  await expect(page.getByText("2 entries", { exact: false })).toBeVisible();
  await expect(page.getByText("Working toward 10 clean pull-ups")).toBeVisible();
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
  await expect(page.getByText("6 sets of 2", { exact: true })).toBeVisible();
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

test("valid saved progress is cleared only after a clear warning", async ({ page }) => {
  await enterMax(page, 7);
  await page.getByRole("button", { name: "Comfortable" }).click();
  await page.getByRole("link", { name: "Progress" }).click();
  await page.getByRole("button", { name: "Manage progress backups" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Clear all saved progress" }).click();
  await expect(sheet.getByRole("heading", { name: "Clear all saved progress?" })).toBeVisible();
  await expect(sheet.getByText(/It cannot be undone/)).toBeVisible();
  await sheet.getByRole("button", { name: "Keep progress" }).click();
  await expect(sheet.getByRole("button", { name: "Clear all saved progress" })).toBeVisible();

  await sheet.getByRole("button", { name: "Clear all saved progress" }).click();
  await sheet.getByRole("button", { name: "Confirm and clear progress" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("status").filter({ hasText: "Saved progress cleared" })).toBeVisible();
  await expect(page.evaluate(() => localStorage.getItem("pull-maxxing:progress"))).resolves.toBeNull();
  await expect(page.getByRole("heading", { name: "Your progress starts with a baseline" })).toBeVisible();

  await page.getByRole("link", { name: "Training" }).click();
  await expect(page.getByRole("heading", { name: "Set your baseline" })).toBeVisible();
  await page.getByLabel("How many clean pull-ups can you do in one set?").fill("1");
  await page.getByRole("button", { name: "Build my workout" }).click();
  await expect(page.getByRole("heading", { name: "Today’s workout" })).toBeVisible();
});

test("clearing progress refuses a save changed after confirmation opened", async ({ page }) => {
  await enterMax(page, 7);
  await page.getByRole("link", { name: "Progress" }).click();
  await page.getByRole("button", { name: "Manage progress backups" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Clear all saved progress" }).click();
  await page.evaluate(() => {
    const raw = localStorage.getItem("pull-maxxing:progress");
    if (!raw) return;
    const snapshot = JSON.parse(raw);
    snapshot.revision += 1;
    snapshot.progress.testedMax = 9;
    localStorage.setItem("pull-maxxing:progress", JSON.stringify(snapshot));
  });
  await sheet.getByRole("button", { name: "Confirm and clear progress" }).click();
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("alert")).toContainText("changed in another tab");
  await expect(page.evaluate(() => JSON.parse(localStorage.getItem("pull-maxxing:progress")!).progress.testedMax)).resolves.toBe(9);
});

test("beginner technique practice links to illustrated scapular and negative guides", async ({ page }) => {
  await enterMax(page, 0);
  const practice = page.getByRole("region", { name: "Technique practice" });
  await expect(practice.getByRole("heading", { name: "3 easy scapular pulls" })).toBeVisible();
  await expect(practice.getByRole("heading", { name: "2 controlled negatives with foot support" })).toBeVisible();
  await practice.getByRole("button", { name: "View scapular pull-up form" }).click();
  await expect(page.getByRole("heading", { name: "Move with control" })).toBeFocused();
  await expect(page.locator(".guide-card h2")).toHaveText("Scapular pull-ups");
  await expect(page.locator(".pose-labels")).toContainText("Start");
  await expect(page.locator(".pose-labels")).toContainText("Finish");
  await expect(page.locator(".guide-cue")).toHaveCount(3);
  await expectFiguresLoaded(page, page.locator(".guide-card img"));

  await page.getByRole("button", { name: "Negative pull-up" }).click();
  await expect(page.locator(".guide-card h2")).toHaveText("Negative pull-ups");
  await expect(page.locator(".pose-labels")).toContainText("Top");
  await expect(page.locator(".pose-labels")).toContainText("Bottom");
  await expect(page.locator(".guide-cue")).toHaveCount(3);
  await expectFiguresLoaded(page, page.locator(".guide-card img"));

  await page.getByRole("link", { name: "Training" }).click();
  await expect(page.getByRole("region", { name: "Technique practice" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Strict pull-ups" })).toHaveCount(0);
});

test("lighter beginner weeks offer assisted lowering in place of negative practice", async ({ page }) => {
  await enterMax(page, 0);
  await page.getByRole("button", { name: "Too hard" }).click();
  await page.getByRole("button", { name: "Open workout" }).click();
  await page.getByRole("button", { name: "Too hard" }).click();
  await page.getByRole("button", { name: "Start lighter week" }).click();
  await page.getByRole("button", { name: "Open workout" }).click();
  const practice = page.getByRole("region", { name: "Technique practice" });
  await expect(practice.getByRole("heading", { name: "Negative practice during a lighter week" })).toBeVisible();
  await expect(practice).toContainText("first two prescribed assisted reps");
  await expect(practice.getByRole("heading", { name: "2 controlled negatives with foot support" })).toHaveCount(0);
  await practice.getByRole("button", { name: "View assisted pull-up form" }).click();
  await expect(page.locator(".guide-card h2")).toHaveText("Assisted pull-ups · foot support");
});

test("history filters survive retests and backups can replace saved progress", async ({ page }) => {
  await enterMax(page, 7);
  await page.getByRole("button", { name: "About right" }).click();
  await page.getByRole("link", { name: "Progress" }).click();

  const backupJson = await page.evaluate(() => localStorage.getItem("pull-maxxing:progress"));
  expect(backupJson).not.toBeNull();
  const manageBackups = page.getByRole("button", { name: "Manage progress backups" });
  const sheet = page.getByRole("dialog");
  await manageBackups.click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    sheet.getByRole("button", { name: "Export current progress" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^pull-maxxing-progress-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(sheet.getByRole("status")).toHaveText("Backup download started.");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(manageBackups).toBeFocused();

  await page.getByRole("button", { name: "Max retests" }).click();
  await expect(page.getByText("No max retests recorded yet.")).toBeVisible();
  await page.getByLabel("New clean pull-up max").fill("10");
  await previewAndConfirmRetest(page);
  await expect(page.getByRole("button", { name: /Max retests/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Milestone crossed: 10 clean pull-ups")).toBeVisible();
  await expect(page.getByText("1 entry", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Training" }).click();
  await page.getByRole("button", { name: "Too hard" }).click();
  await page.getByRole("link", { name: "Progress" }).click();

  const backupFile = {
    name: "pull-maxxing-progress-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(backupJson!),
  };
  await manageBackups.click();
  const [fileChooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    sheet.getByRole("button", { name: "Choose backup file" }).click(),
  ]);
  await fileChooser.setFiles(backupFile);
  await expect(sheet).toHaveAccessibleName("Review backup");
  const before = sheet.getByRole("region", { name: "Before · Current progress" });
  const after = sheet.getByRole("region", { name: "After · From backup" });
  await expect(before.getByText("10", { exact: true })).toBeVisible();
  await expect(before.getByText("Strict pull-ups", { exact: true })).toBeVisible();
  await expect(before.getByText("7 / 5 / 5", { exact: true })).toBeVisible();
  await expect(before.getByText("Too hard", { exact: true })).toBeVisible();
  await expect(after.getByText("7", { exact: true })).toBeVisible();
  await expect(after.getByText("Strict pull-ups", { exact: true })).toBeVisible();
  await expect(after.getByText("6 sets of 2", { exact: true })).toBeVisible();
  await expect(after.getByText("About right", { exact: true })).toBeVisible();
  await sheet.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator(".max-display")).toHaveText("10");

  await manageBackups.click();
  await sheet.locator("input[type=file]").setInputFiles(backupFile);
  await sheet.getByRole("button", { name: "Replace saved progress" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator(".max-display")).toHaveText("7");
  await expect(page.getByRole("status").filter({ hasText: "Progress restored." })).toBeVisible();
  await expect(page.getByRole("button", { name: /Max retests/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("No max retests recorded yet.")).toBeVisible();
  await page.getByRole("button", { name: "All entries" }).click();
  await expect(page.getByText("Working toward 10 clean pull-ups")).toBeVisible();
});

test("a backup restores before setup and invalid imports show an error toast", async ({ page }) => {
  await enterMax(page, 4);
  const backupJson = await page.evaluate(() => localStorage.getItem("pull-maxxing:progress"));
  expect(backupJson).not.toBeNull();
  await page.evaluate(() => localStorage.removeItem("pull-maxxing:progress"));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Set your baseline" })).toBeVisible();

  const backupFile = { name: "restore.json", mimeType: "application/json", buffer: Buffer.from(backupJson!) };
  await page.getByRole("button", { name: "Manage progress backups" }).click();
  const sheet = page.getByRole("dialog");
  const fileInput = sheet.locator("input[type=file]");
  await fileInput.setInputFiles({ name: "invalid.json", mimeType: "application/json", buffer: Buffer.from("{") });
  await expect(sheet.getByRole("alert")).toContainText("not valid JSON");
  await fileInput.setInputFiles(backupFile);
  await expect(sheet.getByText("No saved progress on this device.")).toBeVisible();
  await sheet.getByRole("button", { name: "Restore progress" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("link", { name: "Progress" })).toBeVisible();
  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.locator(".max-display")).toHaveText("4");
  await expect(page.getByRole("status").filter({ hasText: "Progress restored." })).toBeVisible();
});

test("progress and guide stay within 320 CSS pixels at 200 percent text size", async ({ page }) => {
  await enterMax(page, 0);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await page.getByRole("link", { name: "Progress" }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("link", { name: "Form Guide" }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await expect(page.locator(".guide-cue:nth-child(2) h3")).toBeVisible();
});
