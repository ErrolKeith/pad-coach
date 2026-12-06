import {
  test as base,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";

// Every test fails if the page logs an error or throws, including CSP violations.
const test = base.extend<{ app: Page }>({
  app: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto("/");
    await expect(page.locator(".pad")).toHaveCount(16);
    await use(page);
    expect(errors, "console errors / uncaught exceptions").toEqual([]);
  },
});

const screen = (page: Page): { l1: Locator; l2: Locator } => ({
  l1: page.locator("#screen .l1"),
  l2: page.locator("#screen .l2"),
});

// SHIFT + key, as a player holds SHIFT and hits a pad.
async function shifted(page: Page, key: string): Promise<void> {
  await page.keyboard.down("Shift");
  await page.keyboard.press(key);
  await page.keyboard.up("Shift");
}

test("production build loads with its policy, version, icons and offline support", async ({
  app,
}) => {
  await expect(
    app.locator('meta[http-equiv="Content-Security-Policy"]'),
  ).toHaveCount(1);
  await expect(app.locator("footer .version")).toHaveText(/^v\d+\.\d+\.\d+$/);

  const manifest = (await (
    await app.request.get("manifest.webmanifest")
  ).json()) as {
    icons: Array<{ src: string; purpose?: string }>;
  };
  expect(manifest.icons.some((i) => i.purpose === "maskable")).toBe(true);
  for (const icon of manifest.icons) {
    expect((await app.request.get(icon.src)).status(), icon.src).toBe(200);
  }

  const swActive = await app.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return Boolean(reg.active);
  });
  expect(swActive).toBe(true);
});

test("step sequencing with undo, step undo, step redo and redo", async ({
  app,
}) => {
  const lit = app.locator(".pad.lit-step");
  await app.keyboard.press("h"); // STEP mode
  for (const key of ["z", "x", "c"]) await app.keyboard.press(key); // steps 1-3
  await expect(lit).toHaveCount(3);

  await shifted(app, "z"); // SHIFT + pad 1: Undo
  await expect(lit).toHaveCount(2);
  await shifted(app, "c"); // SHIFT + pad 3: Step Undo
  await expect(lit).toHaveCount(1);
  await shifted(app, "v"); // SHIFT + pad 4: Step Redo
  await expect(lit).toHaveCount(2);
  await expect(screen(app).l1).toHaveText("STEP REDO");
  await shifted(app, "x"); // SHIFT + pad 2: Redo
  await expect(lit).toHaveCount(3);
});

test("records a live take, and one Undo removes the whole take", async ({
  app,
}) => {
  const { l1, l2 } = screen(app);
  await app.keyboard.press("Space"); // PLAY
  await app.keyboard.press("p"); // REC
  await expect(l1).toHaveText("RECORDING");
  for (let i = 0; i < 4; i++) {
    await app.keyboard.press("z"); // kick
    await app.waitForTimeout(120);
  }
  await app.keyboard.press("p"); // REC off
  await expect(l2).toHaveText("4 notes in Pattern 1");

  await shifted(app, "z"); // Undo: the whole take
  await expect(l1).toHaveText("UNDO");
  await app.keyboard.press("p");
  await app.keyboard.press("p");
  await expect(l2).toHaveText("0 notes in Pattern 1");
  await app.keyboard.press("o"); // STOP
});

test("pitch bend on the touch strip springs back on release", async ({
  app,
}) => {
  const strip = app.locator(".strip");
  const box = (await strip.boundingBox())!;
  const y = box.y + box.height / 2;
  await app.mouse.move(box.x + box.width * 0.5, y);
  await app.mouse.down();
  await app.mouse.move(box.x + box.width * 0.95, y, { steps: 5 });
  await expect(screen(app).l1).toHaveText("PITCH");
  await expect(app.locator(".strip .ledrow i.on").first()).toBeVisible();
  await app.mouse.up();
  await expect(app.locator(".strip .ledrow i.on")).toHaveCount(0);
});

test("a lesson waits for each action before moving on", async ({ app }) => {
  await app.locator(".lesson-item").first().click();
  const step = app.locator(".stepbox");
  await expect(step).toContainText("pads");
  await app.keyboard.press("z");
  await expect(step).toContainText("PLAY");
  await app.keyboard.press("Space");
  await expect(step).toContainText("STOP");
});

test("tabs report which one is selected", async ({ app }) => {
  const tab = (name: string): Locator => app.locator(`[data-tab="${name}"]`);
  await expect(tab("lessons")).toHaveAttribute("aria-selected", "true");
  await tab("quiz").click();
  await expect(tab("quiz")).toHaveAttribute("aria-selected", "true");
  await expect(tab("lessons")).toHaveAttribute("aria-selected", "false");
  await expect(app.locator("#tab-quiz")).toBeVisible();
});

test("the quiz visits all ten questions in order, without skipping", async ({
  app,
}) => {
  test.setTimeout(60_000);
  await app.locator('[data-tab="quiz"]').click();
  await app.locator("#qStart").click();
  const header = app.locator("#tab-quiz .score span").first();

  for (let n = 1; n <= 10; n++) {
    await expect(header).toHaveText(`Question ${n}/10`);
    const choice = app.locator("#tab-quiz [data-opt]").first();
    if (await choice.isVisible()) {
      await choice.click(); // multiple choice: advances on its own
    } else {
      await app.locator("#qSkip").click(); // "Show me"
      await app.locator("#qSkip").click(); // "Next →"
    }
  }
  await expect(app.locator("#tab-quiz h2")).toHaveText("Quiz complete");
});
