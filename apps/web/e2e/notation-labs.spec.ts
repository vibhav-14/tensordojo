import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Page } from "@playwright/test";
import type { LabDetailDto, LabSummaryDto, NotationEntryDto } from "@tensordojo/shared";
import { E2E_API_URL } from "../playwright.config";
import { expect, test } from "./fixtures";

// Runs against the suite's real API seeded from content/notation and content/labs.

// Review artefacts for humans, not visual-regression baselines; the folder is gitignored.
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));

// The expected entries and labs are read from the seeded API, so the spec holds as content
// grows; the API tests pin the exact content.
async function apiData<T>(request: APIRequestContext, path: string): Promise<T> {
  const res = await request.get(`${E2E_API_URL}${path}`);
  expect(res.status(), path).toBe(200);
  return ((await res.json()) as { data: T }).data;
}
const notationEntries = (request: APIRequestContext, query = "") =>
  apiData<NotationEntryDto[]>(request, `/api/notation${query}`);

/** The card heading the page shows for a slug (notation-card.tsx humanizes it). */
const cardName = (slug: string) => {
  const words = slug.replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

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
  request,
}) => {
  const all = await notationEntries(request);
  const categories = [...new Set(all.map((e) => e.category))];
  expect(categories.length, "the seeded content has several categories").toBeGreaterThan(1);
  const category = categories[0]!;
  const inCategory = await notationEntries(request, `?category=${category}`);
  expect(inCategory.length).toBeLessThan(all.length);

  await openNotation(page);
  await expect(cardNames(page)).toHaveCount(all.length);

  const sum = await notationEntries(request, "?q=%5Csum");
  expect(sum.length).toBeGreaterThan(0);
  await searchBox(page).fill("\\sum");
  await expect(page).toHaveURL(/\?q=%5Csum$/);
  await expect(cardNames(page)).toHaveText(sum.map((e) => cardName(e.slug)));

  const subset = await notationEntries(request, "?q=subset");
  expect(subset.length).toBeGreaterThan(0);
  await searchBox(page).fill("subset");
  await expect(page).toHaveURL(/\?q=subset$/);
  await expect(cardNames(page)).toHaveText(subset.map((e) => cardName(e.slug)));

  await searchBox(page).fill("");
  await expect(page).toHaveURL(/\/notation$/);
  // The page follows the URL once the full list is back; a click before that reads old filters.
  await expect(cardNames(page)).toHaveCount(all.length);
  // The radio itself is visually hidden; people click its label.
  const label = cardName(category);
  await page.locator("label", { hasText: new RegExp(`^${label}$`) }).click();
  await expect(page.getByRole("radio", { name: label, exact: true })).toBeChecked();
  await expect(page).toHaveURL(new RegExp(`\\?category=${category}$`));
  await expect(cardNames(page)).toHaveCount(inCategory.length);
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText([label]);

  await searchBox(page).fill("no such symbol");
  await expect(page.getByText("No notation matches “no such symbol”")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  // Clearing the search keeps the category the reader picked.
  await expect(page).toHaveURL(new RegExp(`\\?category=${category}$`));
  await expect(cardNames(page)).toHaveCount(inCategory.length);
});

test("notation: a link to a card scrolls to it, focuses it and highlights it", async ({
  page,
  request,
}) => {
  // The last card is the one furthest down the page, so the scroll is real.
  const last = (await notationEntries(request)).at(-1)!;
  await openNotation(page, `/notation#${last.slug}`);
  const card = page.locator(`[id="${last.slug}"]`);
  await expect(card).toBeFocused();
  await expect(card).toHaveAttribute("data-highlighted", "true");
  await expect(card).toBeInViewport();
  await expect(page.locator("[data-highlighted]")).toHaveCount(1);
});

test("notation: copying LaTeX puts the source on the clipboard and announces it", async ({
  page,
  context,
  request,
}) => {
  const entry = (await notationEntries(request)).find((e) => e.lessons.length > 0)!;
  expect(entry, "the seeded content has an entry a lesson introduces").toBeDefined();
  const lesson = entry.lessons[0]!;
  const name = cardName(entry.slug);

  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openNotation(page);
  const card = page.getByRole("article", { name, exact: true });
  await card.getByRole("button", { name: `Copy LaTeX for ${name}` }).click();
  await expect(card.getByRole("status")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(entry.symbolLatex);
  await expect(card.getByRole("link", { name: lesson.title, exact: true })).toHaveAttribute(
    "href",
    `/learn/${lesson.courseSlug}/${lesson.slug}`,
  );
});

test("labs: the index lists every lab and links to each", async ({ page, request }) => {
  const labs = await apiData<LabSummaryDto[]>(request, "/api/labs");
  expect(labs.length).toBeGreaterThan(0);
  await page.goto("/labs");
  await expect(page.getByRole("heading", { level: 1, name: "Labs" })).toBeVisible();
  await expect(main(page).locator("article h3")).toHaveText(labs.map((l) => l.title));
  const first = labs[0]!;
  await main(page).getByRole("link", { name: first.title, exact: true }).click();
  await expect(page).toHaveURL(`/labs/${first.key}`);
  await expect(page.getByRole("heading", { level: 1, name: first.title })).toBeVisible();
  await expect(page).toHaveTitle(`${first.title} lab · TensorDojo`);
});

test("set-operations lab page: keyboard operable, description follows", async ({
  page,
  request,
}) => {
  const lab = await apiData<LabDetailDto>(request, "/api/labs/set-operations");
  await page.goto("/labs/set-operations");
  const diagram = page.getByRole("img", { name: /venn diagram/i });
  await expect(diagram).toHaveAccessibleDescription(/A ∪ B is everything inside/);
  await page.getByRole("radio", { name: "Union ∪" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Intersection ∩" })).toBeChecked();
  await expect(diagram).toHaveAccessibleDescription(/A ∩ B .*2 elements, \{6, 12\}/);
  await expect(page.locator('[role="status"][aria-live="polite"]')).toContainText("A ∩ B");
  // "Used in" lists exactly the lessons the API says embed the lab, or says none does.
  const usedIn = page.getByRole("region", { name: "Used in" });
  if (lab.lessons.length === 0) {
    await expect(usedIn.getByText("No lesson embeds this lab yet.")).toBeVisible();
  } else {
    await expect(usedIn.getByRole("link")).toHaveText(lab.lessons.map((l) => l.title));
  }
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
