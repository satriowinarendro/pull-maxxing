import { expect, test } from "@playwright/test";

async function enterMax(page: import("@playwright/test").Page, max: number) {
  await page.goto("./");
  await page.getByLabel("How many clean pull-ups can you do in one set?").fill(String(max));
  await page.getByRole("button", { name: "Build my workout" }).click();
}

test("max 7 shows the milestone, sets, rest timer, and saved check-in after reload", async ({ page }) => {
  await enterMax(page, 7);
  await expect(page.getByRole("heading", { name: "10 clean pull-ups" })).toBeVisible();
  await expect(page.getByText("4 sets of 3", { exact: true })).toBeVisible();
  await expect(page.getByText(/Rest 2–3 minutes between sets/)).toBeVisible();
  await expect(page.getByText("Take a moment to warm up before your first set. It helps prepare your body for exercise and may reduce your risk of injury.")).toBeVisible();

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
  await page.getByRole("button", { name: "Dismiss" }).click();

  await page.getByRole("link", { name: "Form guide" }).click();
  await expect(page.getByRole("heading", { name: "Move with control" })).toBeVisible();
  await expect(page.getByRole("img", { name: /Two side-by-side pull-up poses/ })).toBeVisible();
  await page.getByRole("link", { name: "Training" }).click();
  await page.getByRole("button", { name: "Comfortable" }).click();
  await expect(page.getByText("Workout saved", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByText("1 entry", { exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Workout history" })).toBeVisible();
  await expect(page.getByText("4 sets of 3", { exact: true })).toBeVisible();
});

test("max 0 can select and save an assistance method", async ({ page }) => {
  await enterMax(page, 0);
  await expect(page.getByRole("heading", { name: "Assisted pull-ups" })).toBeVisible();
  await expect(page.getByText("2 sets of 5", { exact: true })).toBeVisible();
  await expect(page.getByText(/Target range: 5–8 reps/)).toBeVisible();
  await page.getByRole("link", { name: "Form guide" }).click();
  await page.getByRole("button", { name: "Assisted pull-up" }).click();
  const selector = page.getByLabel("Assistance");
  await selector.selectOption("band");
  await expect(page.getByRole("img", { name: /band anchored at the bar/ })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Assisted pull-up" }).click();
  await expect(page.getByLabel("Assistance")).toHaveValue("band");
  await page.getByRole("link", { name: "Training" }).click();
  await expect(page.locator(".support-tag")).toHaveText("Resistance band");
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
  await expect(page.getByText("Aim for two nonconsecutive training days each week.")).toBeVisible();
  await expect(page.getByText("Take a moment to warm up before your first set. It helps prepare your body for exercise and may reduce your risk of injury.")).toBeVisible();
});

test("max 10 switches between the approved Day A and Day B targets without logging", async ({ page }) => {
  await enterMax(page, 10);
  await expect(page.getByText("7 / 5 / 5", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Day B" }).click();
  await expect(page.getByText("5 sets of 3", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByText("0 entries", { exact: true })).toBeVisible();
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
