import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import type { ProblemDetailDto } from "@tensordojo/shared";
import { E2E_API_URL } from "../playwright.config";
import { expect, test } from "./fixtures";

// Runs against the suite's API and seeded database (playwright.config.ts). Other specs add
// users to the same database, so nothing here depends on who else exists, and the signed-in
// test creates its own user.

const ALL_TITLES = [
  "Classification Accuracy",
  "Matrix Transpose",
  "Mean Squared Error",
  "Min-Max Feature Scaling",
  "ReLU and Leaky ReLU",
  "Sigmoid Activation",
  "Binary Cross-Entropy Loss",
  "Numerically Stable Softmax",
  "One Gradient Descent Step for Linear Regression",
  "Pairwise Cosine Similarity Matrix",
];
const MEDIUM_TITLES = ALL_TITLES.slice(6);

const titles = (page: Page) => page.locator("tbody tr a");

/** Opens the catalogue and waits for hydration, so the first click or keystroke is not lost. */
async function openCatalogue(page: Page, search = "") {
  await page.goto(`/problems${search}`);
  // React attaches its props to a DOM node when it hydrates it.
  await page.waitForFunction(() => {
    const input = document.getElementById("problem-search");
    return input !== null && Object.keys(input).some((key) => key.startsWith("__reactProps"));
  });
}

async function choose(page: Page, filter: string, option: string) {
  await page.getByRole("combobox", { name: filter }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

test("the first page is rendered on the server with the URL's filters", async ({ page }) => {
  const all = await (await page.request.get("/problems")).text();
  for (const title of ALL_TITLES) expect(all).toContain(title);

  const filtered = await (await page.request.get("/problems?difficulty=medium&q=soft")).text();
  expect(filtered).toContain("Numerically Stable Softmax");
  expect(filtered).not.toContain("Sigmoid Activation");
});

test("lists all ten problems in catalogue order with the counts", async ({ page }) => {
  await openCatalogue(page);
  await expect(page.getByRole("heading", { level: 1, name: "Problems" })).toBeVisible();
  await expect(titles(page)).toHaveText(ALL_TITLES);
  await expect(page.getByText("6 easy · 4 medium · 0 hard")).toBeVisible();
  // Anonymous visitors get no status filter.
  await expect(page.getByRole("combobox", { name: "Status" })).toHaveCount(0);
});

test("the difficulty filter narrows the list and updates the URL", async ({ page }) => {
  await openCatalogue(page);
  await choose(page, "Difficulty", "Medium");
  await expect(page).toHaveURL(/\/problems\?difficulty=medium$/);
  await expect(titles(page)).toHaveText(MEDIUM_TITLES);
  await expect(page.getByRole("img", { name: "Difficulty: Medium" })).toHaveCount(4);
});

test("searching for soft finds the stable softmax problem", async ({ page }) => {
  await openCatalogue(page);
  await page.getByRole("searchbox", { name: "Search problems" }).fill("soft");
  await expect(page).toHaveURL(/\/problems\?q=soft$/);
  await expect(titles(page)).toHaveText(["Numerically Stable Softmax"]);
});

test("the topic filter shows only problems with that tag", async ({ page }) => {
  await openCatalogue(page);
  await choose(page, "Topic", "Probability (2)");
  await expect(page).toHaveURL(/\/problems\?tag=probability$/);
  await expect(titles(page)).toHaveText([
    "Binary Cross-Entropy Loss",
    "Numerically Stable Softmax",
  ]);
});

test("a search that matches nothing offers to clear the filters", async ({ page }) => {
  await openCatalogue(page, "?q=no+such+problem");
  await expect(page.getByText("No problems match")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).first().click();
  await expect(page).toHaveURL(/\/problems$/);
  await expect(titles(page)).toHaveCount(10);
});

test("the back button restores the previous filters", async ({ page }) => {
  await openCatalogue(page);
  const search = page.getByRole("searchbox", { name: "Search problems" });
  await choose(page, "Topic", "Probability (2)");
  await expect(page).toHaveURL(/\?tag=probability$/);
  // A typed search replaces the current entry rather than adding one.
  await search.fill("soft");
  await expect(page).toHaveURL(/\?q=soft&tag=probability$/);
  await choose(page, "Difficulty", "Easy");
  await expect(page).toHaveURL(/\?q=soft&difficulty=easy&tag=probability$/);
  await expect(page.getByText("No problems match")).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\?q=soft&tag=probability$/);
  await expect(page.getByRole("combobox", { name: "Difficulty" })).toHaveText("All difficulties");
  await expect(search).toHaveValue("soft");
  await expect(titles(page)).toHaveText(["Numerically Stable Softmax"]);

  await page.goBack();
  await expect(page).toHaveURL(/\/problems$/);
  await expect(search).toHaveValue("");
  await expect(titles(page)).toHaveText(ALL_TITLES);
});

test("a signed-in user sees their progress and the status filter", async ({ page }) => {
  const email = `catalogue-${Date.now()}-${test.info().workerIndex}@example.com`;
  await page.goto("/auth?mode=signup");
  await page.getByLabel("Name", { exact: true }).fill("Catalogue Tester");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL("/problems");

  // A brand-new user: nothing solved yet, whoever else the shared database holds.
  await expect(page.getByText("0 / 10 solved")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Status" })).toBeAttached();
  await expect(page.getByRole("table").getByText("Not solved")).toHaveCount(10);
  await choose(page, "Status", "Not solved");
  await expect(page).toHaveURL(/\/problems\?status=unsolved$/);
  await expect(page.getByText("10 not solved")).toBeVisible();
  await expect(titles(page)).toHaveCount(10);
});

test("a problem title links to its workspace", async ({ page }) => {
  await openCatalogue(page);
  await page.getByRole("link", { name: "Numerically Stable Softmax" }).click();
  // What the workspace shows is covered by workspace.spec.ts; this checks the link target.
  await expect(page).toHaveURL(/\/problems\/stable-softmax$/);
});

test("a problem explains the symbols its statement uses", async ({ page, request }) => {
  const res = await request.get(`${E2E_API_URL}/api/problems/mean-squared-error`);
  const { notation } = ((await res.json()) as { data: ProblemDetailDto }).data;
  expect(notation.length, "the seeded problem lists its notation").toBeGreaterThan(0);
  await page.goto("/problems/mean-squared-error");
  const symbols = page.locator("details", { hasText: "Symbols used here" });
  await expect(symbols).not.toHaveAttribute("open");
  await symbols.getByText("Symbols used here").click();
  for (const entry of notation) {
    await expect(symbols.getByText(`read as “${entry.reading}”`)).toBeVisible();
  }
});

// Catches: the open panel failing WCAG checks, or a symbol or example widening the page on a
// phone instead of scrolling inside its own box.
for (const theme of ["dark", "light"] as const) {
  test(`the open symbols panel is accessible and fits 360 px in ${theme} theme`, async ({
    page,
  }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/problems/mean-squared-error");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const symbols = page.locator("details", { hasText: "Symbols used here" });
    await symbols.getByText("Symbols used here").click();
    await expect(symbols).toHaveAttribute("open");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, "page wider than the viewport").toBeLessThanOrEqual(0);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      results.violations.map((v) => `${v.id} (${v.nodes.length})`),
      "axe violations",
    ).toEqual([]);
  });
}

test("has no horizontal scroll at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await openCatalogue(page);
  await expect(titles(page)).toHaveCount(10);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "page wider than the viewport").toBeLessThanOrEqual(0);
  await expect(page.getByRole("columnheader", { name: "Topics" })).toBeHidden();
});

for (const theme of ["dark", "light"] as const) {
  test(`no WCAG A/AA violations on /problems in ${theme} theme`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    await openCatalogue(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(titles(page)).toHaveCount(10);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      results.violations.map((v) => `${v.id} (${v.nodes.length})`),
      "axe violations",
    ).toEqual([]);
  });
}

// Review artefacts for humans, not visual-regression baselines; the folder is gitignored.
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));

for (const shot of [
  { name: "problems-dark-1280", theme: "dark", width: 1280 },
  { name: "problems-light-360", theme: "light", width: 360 },
] as const) {
  test(`screenshot ${shot.name}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), shot.theme);
    await page.setViewportSize({ width: shot.width, height: 900 });
    await openCatalogue(page);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${outDir}${shot.name}.png`, fullPage: true });
  });
}
