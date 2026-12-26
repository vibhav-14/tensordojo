import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { PerspectiveCamera, Vector3 } from "three";
import { expect, test } from "./fixtures";

// Headless Chromium may or may not have WebGL, so nothing here depends on the 3-D view except
// the test that checks for it first. Tests that compare states start paused, through reduced
// motion, so the machine's speed does not matter.

// Review artefacts for humans, not visual-regression baselines; the folder is gitignored.
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));

const SIMS = [
  { key: "two-link-arm", title: "Two-link arm" },
  { key: "kalman-1d", title: "1-D Kalman filter" },
  { key: "quadrotor-attitude", title: "Quadrotor attitude control" },
];

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** The value beside a label in the readout or the playback bar. */
const value = (page: Page, label: string) =>
  page.locator("dl > div", { has: page.getByText(label, { exact: true }) }).locator("dd");

const seconds = async (page: Page) => parseFloat((await value(page, "Time").textContent())!);

async function openPaused(page: Page, key: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/sims/${key}`);
  await expect(value(page, "Time")).toHaveText("0.00 s");
}

/** The elements that stick out to the right while the page scrolls sideways; none is a pass. */
const sidewaysScroll = (page: Page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    if (scrollWidth === clientWidth) return [];
    return [...document.querySelectorAll("body *")]
      .filter((element) => element.getBoundingClientRect().right > clientWidth)
      .map((element) => element.outerHTML.slice(0, 120));
  });

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(
    results.violations.map((v) => `${v.id} (${v.nodes.map((n) => n.target).join(" ; ")})`),
    "axe violations",
  ).toEqual([]);
}

test("the footer leads to the index, and the index to each simulation", async ({ page }) => {
  await page.goto("/sims");
  await expect(page.getByRole("heading", { level: 1, name: "Simulations" })).toBeVisible();
  const footer = page.getByRole("navigation", { name: "Footer" });
  await expect(footer.getByRole("link", { name: "Simulations" })).toHaveAttribute("href", "/sims");
  await expect(page.locator("article h2")).toHaveText(SIMS.map(({ title }) => title));
  await page.getByRole("link", { name: "Two-link arm" }).click();
  await expect(page).toHaveURL("/sims/two-link-arm");
  await expect(page).toHaveTitle("Two-link arm simulation · TensorDojo");
});

for (const { key, title } of SIMS) {
  test(`${key}: plays by itself, pauses, steps and resets`, async ({ page }) => {
    await page.goto(`/sims/${key}`);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect.poll(() => seconds(page), { timeout: 15_000 }).toBeGreaterThan(0.2);

    await button(page, "Pause").click();
    await expect(button(page, "Play")).toBeVisible();
    const paused = await seconds(page);
    await button(page, "Step").click();
    await expect.poll(() => seconds(page)).toBeGreaterThan(paused);
    expect(await seconds(page)).toBeCloseTo(paused + 0.02, 2);
    // Discrete actions are spoken; the live region must exist and carry the state.
    await expect(page.locator('p[role="status"]')).toContainText(/^Paused at/);

    await button(page, "Reset").click();
    await expect(value(page, "Time")).toHaveText("0.00 s");
    await button(page, "Play").click();
    await expect.poll(() => seconds(page), { timeout: 15_000 }).toBeGreaterThan(0.1);
  });
}

test("reduced motion: nothing moves until Play, and the same seed gives the same run", async ({
  page,
}) => {
  await openPaused(page, "kalman-1d");
  const runTenSteps = async () => {
    for (let i = 0; i < 10; i++) await button(page, "Step").click();
    await expect(value(page, "Time")).toHaveText("0.20 s");
    return value(page, "Estimated position").textContent();
  };
  const first = await runTenSteps();
  await button(page, "Reset").click();
  await expect(value(page, "Time")).toHaveText("0.00 s");
  expect(await runTenSteps()).toBe(first);
  await button(page, "New noise").click();
  await expect(value(page, "Noise seed")).toHaveText("2");
  expect(await runTenSteps()).not.toBe(first);
});

test("two-link arm: the target moves from the keyboard and the elbow flips", async ({ page }) => {
  await openPaused(page, "two-link-arm");
  await expect(value(page, "Target")).toHaveText("1.10, 0.90 m");
  await page.getByRole("slider", { name: "Target x" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(value(page, "Target")).toHaveText("1.05, 0.90 m");

  await expect(value(page, "Joint 2 target")).toHaveText(/^−/);
  await page.getByText("Elbow down").click();
  await expect(value(page, "Joint 2 target")).toHaveText(/^\d/);

  await page.getByRole("slider", { name: "Target x" }).fill("2");
  await expect(value(page, "Target in reach")).toHaveText("No");
});

test("quadrotor: losing a motor brings it down, and reset flies it again", async ({ page }) => {
  await openPaused(page, "quadrotor-attitude");
  await page.getByText("Front left", { exact: true }).click();
  await page.getByText("4×", { exact: true }).click();
  await button(page, "Play").click();
  await expect(value(page, "State")).toHaveText("On the ground", { timeout: 15_000 });
  await button(page, "Restore defaults").click();
  await button(page, "Reset").click();
  await expect(value(page, "State")).toHaveText("Flying");
});

test("a hidden tab pauses the sim, and showing it again resumes", async ({ page }) => {
  await page.goto("/sims/two-link-arm");
  await expect.poll(() => seconds(page), { timeout: 15_000 }).toBeGreaterThan(0.1);
  const setHidden = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => value });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await setHidden(true);
  await expect(button(page, "Play")).toBeVisible();
  const paused = await seconds(page);
  await setHidden(false);
  await expect(button(page, "Pause")).toBeVisible();
  await expect.poll(() => seconds(page)).toBeGreaterThan(paused);
});

test("without WebGL the plots, readout and controls still work", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string) {
      return type.startsWith("webgl") ? null : getContext.call(this, type as "2d");
    } as typeof getContext;
  });
  await page.goto("/sims/two-link-arm");
  await expect(page.getByText(/cannot show the 3-D view/)).toBeVisible();
  await expect(page.getByRole("group", { name: "Move the camera" })).toHaveCount(0);
  await expect.poll(() => seconds(page), { timeout: 15_000 }).toBeGreaterThan(0.2);
  await expect(page.getByRole("img", { name: /^Plot of Angle/ }).first()).toBeVisible();
  await expectNoAxeViolations(page);
});

test("with WebGL the scene draws, and the camera buttons and views move it", async ({ page }) => {
  await openPaused(page, "two-link-arm");
  const scene = page.getByRole("img", { name: /robot arm on a table/ });
  test.skip((await scene.count()) === 0, "this browser has no WebGL 2");
  await expect(scene.locator("canvas")).toBeVisible({ timeout: 20_000 });
  const picture = async () => (await scene.screenshot()).toString("base64");
  // Wait for the first drawn frame: a still scene gives the same picture twice.
  await expect
    .poll(async () => (await picture()) === (await picture()), { timeout: 15_000 })
    .toBe(true);
  let last = await picture();
  const expectMoved = async () => {
    await expect.poll(picture).not.toBe(last);
    last = await picture();
  };
  await button(page, "Turn the camera left").click();
  await expectMoved();
  await button(page, "Zoom in").click();
  await expectMoved();

  await page.getByText("On the arm").click();
  await expect(button(page, "Zoom in")).toBeDisabled();
  await expectMoved();
});

// Pausing usually lands between two samples, and the next input change sends that state.
test("with WebGL the scene keeps drawing when an input changes while paused", async ({ page }) => {
  await page.goto("/sims/two-link-arm");
  const scene = page.getByRole("img", { name: /robot arm on a table/ });
  await expect.poll(() => seconds(page), { timeout: 15_000 }).toBeGreaterThan(0.3);
  test.skip((await scene.count()) === 0, "this browser has no WebGL 2");
  await expect(scene.locator("canvas")).toBeVisible({ timeout: 20_000 });
  const picture = async () => (await scene.screenshot()).toString("base64");
  const slider = page.getByRole("slider", { name: "Target x" });
  // Several pauses, because one in ten lands on a sample.
  for (const x of ["-1", "1"]) {
    await button(page, "Pause").click();
    await expect(button(page, "Play")).toBeVisible();
    const before = await picture();
    await slider.fill(x);
    await expect.poll(picture).not.toBe(before);
    const moved = await picture();
    await button(page, "Zoom in").click();
    await expect.poll(picture).not.toBe(moved);
    await button(page, "Play").click();
    await expect(button(page, "Pause")).toBeVisible();
  }
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 800 } });

  test("a swipe up on the scene scrolls the page, and the target can still be dragged", async ({
    page,
  }) => {
    await openPaused(page, "two-link-arm");
    const canvas = page.getByRole("img", { name: /robot arm on a table/ }).locator("canvas");
    test.skip((await page.getByText(/cannot show the 3-D view/).count()) > 0, "no WebGL 2");
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    await canvas.evaluate((element) => element.scrollIntoView({ block: "center" }));
    const session = await page.context().newCDPSession(page);
    const swipe = async (from: readonly number[], to: readonly number[]) => {
      const at = (share: number) => [
        { x: from[0]! + share * (to[0]! - from[0]!), y: from[1]! + share * (to[1]! - from[1]!) },
      ];
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
      for (let i = 1; i <= 8; i++) {
        await session.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: at(i / 8),
        });
      }
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const scrollY = () => page.evaluate(() => window.scrollY);

    // Straight down on the target: the target moves and the page stays.
    await expect(async () => {
      const [target, below] = [await onTable(canvas, 1.1, 0.9), await onTable(canvas, 1.1, -0.4)];
      const start = await scrollY();
      await swipe(target, [target[0], below[1]]);
      await expect(value(page, "Target")).not.toHaveText("1.10, 0.90 m", { timeout: 1000 });
      expect(await scrollY()).toBe(start);
    }).toPass({ timeout: 15_000 });

    const box = (await canvas.boundingBox())!;
    const start = await scrollY();
    const x = box.x + 20;
    await swipe([x, box.y + box.height - 20], [x, box.y + 20]);
    await expect.poll(scrollY).toBeGreaterThan(start + 50);
  });
});

/** Where a point on the arm's table is on screen, under the scene's starting camera. */
async function onTable(canvas: Locator, x: number, y: number) {
  const box = (await canvas.boundingBox())!;
  const camera = new PerspectiveCamera(45, box.width / box.height);
  camera.up.set(0, 0, 1);
  camera.position.set(1.2, -3.6, 3.2);
  camera.lookAt(0, 0.2, 0);
  camera.updateMatrixWorld();
  const point = new Vector3(x, y, 0).project(camera);
  return [
    box.x + ((point.x + 1) / 2) * box.width,
    box.y + ((1 - point.y) / 2) * box.height,
  ] as const;
}

test("with WebGL the arm's target can be dragged across the table", async ({ page }) => {
  await openPaused(page, "two-link-arm");
  const canvas = page.getByRole("img", { name: /robot arm on a table/ }).locator("canvas");
  test.skip((await page.getByText(/cannot show the 3-D view/).count()) > 0, "no WebGL 2");
  await expect(canvas).toBeVisible({ timeout: 20_000 });
  await canvas.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await expect(async () => {
    // A try made before the scene was ready may have turned the camera instead.
    await button(page, "Reset view").click();
    // Asked on every try: the page can still shift under the canvas while it loads.
    const [target, waypoint, end] = [
      await onTable(canvas, 1.1, 0.9),
      await onTable(canvas, 0.2, 0),
      await onTable(canvas, -0.8, -0.6),
    ];
    await page.mouse.move(...target);
    await page.mouse.down();
    await page.mouse.move(...waypoint, { steps: 4 });
    await page.mouse.move(...end, { steps: 4 });
    await page.mouse.up();
    await expect(value(page, "Target")).toHaveText("−0.80, −0.60 m", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(page.locator('p[role="status"]')).toContainText("x −0.80 m, y −0.60 m");
});

test("an unknown simulation is a 404 with a way back", async ({ page, consoleErrors }) => {
  const response = await page.goto("/sims/no-such-sim");
  expect(response!.status()).toBe(404);
  await expect(page.getByRole("heading", { name: /could not find that simulation/ })).toBeVisible();
  // The browser logs the 404 itself as an error; the fixture must still catch any other.
  await expect.poll(() => consoleErrors.length).toBeGreaterThan(0);
  const unexpected = consoleErrors.filter((message) => !message.includes("/sims/no-such-sim"));
  consoleErrors.splice(0, consoleErrors.length, ...unexpected);
});

for (const theme of ["dark", "light"] as const) {
  test(`no WCAG A/AA violations and no sideways scroll at 360 px in ${theme}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    await page.goto("/sims");
    await expectNoAxeViolations(page);
    for (const { key } of SIMS) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await openPaused(page, key);
      await expectNoAxeViolations(page);
      await page.screenshot({ path: `${outDir}sim-${key}-${theme}-1280.png`, fullPage: true });
      await page.setViewportSize({ width: 360, height: 800 });
      // Polled, because under reduced motion the site's 0.01 ms transitions hold the header's
      // desktop spacing for one frame after a resize.
      await expect.poll(() => sidewaysScroll(page), `${key} scrolls sideways`).toEqual([]);
      await expectNoAxeViolations(page);
      await page.screenshot({ path: `${outDir}sim-${key}-${theme}-360.png`, fullPage: true });
    }
  });
}
