import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// Runs against the suite's real API seeded from content/notation and content/labs.

// Review artefacts for humans, not visual-regression baselines; the folder is gitignored.
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));

/** content/labs/labs.yaml titles, by category then position. */
const LAB_TITLES = [
  "Activation Explorer",
  "2D Matrix Transform",
  "Gradient Descent Path",
  "Softmax Temperature",
  "Set Operations",
  "Summation Explorer",
];

const main = (page: Page) => page.getByRole("main");
const cardNames = (page: Page) => main(page).locator("article h3");
const searchBox = (page: Page) => page.getByRole("searchbox", { name: "Search notation" });

/** Waits until React has hydrated `selector`, so client-side state is live. */
async function waitForHydration(page: Page, selector: string) {
  await page.waitForFunction((s) => {
    const el = document.querySelector(s);
    return el !== null && Object.keys(el).some((key) => key.startsWith("__reactProps"));
  }, selector);
}

async function openNotation(page: Page, path = "/notation") {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: "Notation" })).toBeVisible();
  await waitForHydration(page, 'input[type="search"]');
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(
    results.violations.map((v) => `${v.id} (${v.nodes.map((n) => n.target).join(" ; ")})`),
    "axe violations",
  ).toEqual([]);
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "page scrolls sideways").toBe(0);
}

test("notation: search by LaTeX and by word, filter by category, and an empty search", async ({
  page,
}) => {
  await openNotation(page);
  await expect(cardNames(page)).toHaveCount(22);

  await searchBox(page).fill("\\sum");
  await expect(page).toHaveURL(/\?q=%5Csum$/);
  await expect(cardNames(page)).toHaveText([
    "Summation",
    "Sum over set",
    "Conditional sum",
    "Double summation",
    "Sample mean",
  ]);

  await searchBox(page).fill("subset");
  await expect(page).toHaveURL(/\?q=subset$/);
  await expect(cardNames(page)).toHaveText(["Empty set", "Subset", "Proper subset"]);

  await searchBox(page).fill("");
  await expect(page).toHaveURL(/\/notation$/);
  // The radio itself is visually hidden; people click its label.
  await page.locator("label", { hasText: /^Sums$/ }).click();
  await expect(page.getByRole("radio", { name: "Sums" })).toBeChecked();
  await expect(page).toHaveURL(/\?category=sums$/);
  await expect(cardNames(page)).toHaveCount(10);
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText(["Sums"]);

  await searchBox(page).fill("no such symbol");
  await expect(page.getByText("No notation matches “no such symbol”")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  // Clearing the search keeps the category the reader picked.
  await expect(page).toHaveURL(/\?category=sums$/);
  await expect(cardNames(page)).toHaveCount(10);
});

test("notation: a link to a card scrolls to it, focuses it and highlights it", async ({ page }) => {
  await openNotation(page, "/notation#binomial-coefficient");
  const card = page.locator("#binomial-coefficient");
  await expect(card).toBeFocused();
  await expect(card).toHaveAttribute("data-highlighted", "true");
  await expect(card).toBeInViewport();
  await expect(page.locator("[data-highlighted]")).toHaveCount(1);
});

test("notation: copying LaTeX puts the source on the clipboard and announces it", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openNotation(page);
  const card = page.getByRole("article", { name: "Union" });
  await card.getByRole("button", { name: "Copy LaTeX for Union" }).click();
  await expect(card.getByRole("status")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("\\cup");
  await expect(card.getByRole("link", { name: "Reading set notation" })).toHaveAttribute(
    "href",
    "/learn/mathematics-for-machine-learning/reading-set-notation",
  );
});

test("labs: the index lists all six labs and links to each", async ({ page }) => {
  await page.goto("/labs");
  await expect(page.getByRole("heading", { level: 1, name: "Labs" })).toBeVisible();
  await expect(main(page).locator("article h3")).toHaveText(LAB_TITLES);
  await main(page).getByRole("link", { name: "Set Operations" }).click();
  await expect(page).toHaveURL("/labs/set-operations");
  await expect(page.getByRole("heading", { level: 1, name: "Set Operations" })).toBeVisible();
  await expect(page).toHaveTitle("Set Operations lab · TensorDojo");
});

test("set-operations lab page: keyboard operable, description follows", async ({ page }) => {
  await page.goto("/labs/set-operations");
  const diagram = page.getByRole("img", { name: /venn diagram/i });
  await expect(diagram).toHaveAccessibleDescription(/A ∪ B is everything inside/);
  await page.getByRole("radio", { name: "Union ∪" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Intersection ∩" })).toBeChecked();
  await expect(diagram).toHaveAccessibleDescription(/A ∩ B .*2 elements, \{6, 12\}/);
  await expect(page.locator('[role="status"][aria-live="polite"]')).toContainText("A ∩ B");
  await expect(page.getByText("No lesson embeds this lab yet.")).toBeVisible();
});

test("summation-explorer lab page: keyboard operable, description follows", async ({ page }) => {
  await page.goto("/labs/summation-explorer");
  const chart = page.getByRole("img", { name: /bar chart of the terms/i });
  await expect(chart).toHaveAccessibleDescription(/4 of 10 terms added: 1 \+ 4 \+ 9 \+ 16 = 30/);
  await page.getByRole("button", { name: "Add next term" }).focus();
  await page.keyboard.press("Enter");
  await expect(chart).toHaveAccessibleDescription(/5 of 10 terms added: .* = 55/);
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("slider", { name: "Upper bound b" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(chart).toHaveAccessibleDescription(/5 of 11 terms added.*gives 506/);
});

test("matrix-transform-2d lab page: keyboard and drag both edit the matrix", async ({ page }) => {
  await page.goto("/labs/matrix-transform-2d");
  const plane = page.getByRole("img", { name: /the plane under a 2 by 2 matrix/i });
  await expect(plane).toHaveAccessibleDescription(/sends î to \(1\.50, 0\.50\)/);

  await page.getByRole("spinbutton", { name: "Row 2, column 1" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(plane).toHaveAccessibleDescription(/sends î to \(1\.50, 0\.40\)/);
  await page.getByRole("button", { name: "Rotate 90°" }).focus();
  await page.keyboard.press("Enter");
  await expect(plane).toHaveAccessibleDescription(/complex.*no real direction/);

  // Drag ĵ's tip from (−1, 0) to (−1, 2): 50 px per unit, origin at the view's centre.
  // Measure with the whole plane on screen, clear of the sticky header.
  await plane.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = (await plane.boundingBox())!;
  const scale = box.width / 360;
  const at = (x: number, y: number) => ({
    x: box.x + (x + 3.6) * 50 * scale,
    y: box.y + (3 - y) * 50 * scale,
  });
  const from = at(-1, 0);
  const to = at(-1, 2);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await expect(plane).toHaveAccessibleDescription(/ĵ to \(−1\.00, 2\.00\)/);
});

test("an unknown lab shows the not-found page", async ({ page }) => {
  await page.goto("/labs/no-such-lab");
  await expect(page.getByRole("heading", { name: "We could not find that lab" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See all labs" })).toHaveAttribute("href", "/labs");
});

const A11Y_PAGES = [
  { path: "/notation", ready: "article" },
  { path: "/labs", ready: "article" },
  { path: "/labs/matrix-transform-2d", ready: 'svg[role="img"]' },
];

for (const theme of ["dark", "light"] as const) {
  test(`no WCAG A/AA violations on notation and labs pages in ${theme} theme`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    for (const { path, ready } of A11Y_PAGES) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(main(page).locator(ready).first()).toBeVisible();
      await expectNoAxeViolations(page);
    }
  });
}

test("at 360 px nothing scrolls sideways; screenshots of each new lab in light", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("tensordojo-theme", "light"));
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of ["/notation", "/labs"]) {
    await page.goto(path);
    await expect(main(page).locator("article").first()).toBeVisible();
    await expectNoHorizontalScroll(page);
  }
  for (const key of ["set-operations", "summation-explorer", "matrix-transform-2d"]) {
    await page.goto(`/labs/${key}`);
    await expect(main(page).locator('svg[role="img"]')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${outDir}lab-${key}-light-360.png`, fullPage: true });
  }
});

test("screenshots: notation at 1280 px dark, labs at 1280 px light", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => localStorage.setItem("tensordojo-theme", "dark"));
  await openNotation(page);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}notation-dark-1280.png` });

  await page.addInitScript(() => localStorage.setItem("tensordojo-theme", "light"));
  await page.goto("/labs");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}labs-light-1280.png`, fullPage: true });
});
