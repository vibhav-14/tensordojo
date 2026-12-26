import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Page } from "@playwright/test";
import type { ProblemDetailDto, ProblemListDto, TagDto } from "@tensordojo/shared";
import { TOWERS_HEIGHT } from "../components/problems/towers-height";
import { E2E_API_URL } from "../playwright.config";
import { expect, test } from "./fixtures";

// Runs against the suite's API and seeded database (playwright.config.ts). Other specs add
// users to the same database, so nothing here depends on who else exists, and the signed-in
// test creates its own user. Expected lists and counts come from the seeded API, so new
// content needs no edit here; the API tests pin the catalogue rules themselves.

async function apiData<T>(request: APIRequestContext, path: string): Promise<T> {
  const res = await request.get(`${E2E_API_URL}${path}`);
  expect(res.status(), path).toBe(200);
  return ((await res.json()) as { data: T }).data;
}

/** The catalogue page the web app shows for these filters (the API's default page). */
const listFor = (request: APIRequestContext, search = "") =>
  apiData<ProblemListDto>(request, `/api/problems${search}`);

const titlesOf = (list: ProblemListDto) => list.items.map((i) => i.title);
const countsText = ({ counts }: ProblemListDto) =>
  `${counts.easy} easy · ${counts.medium} medium · ${counts.hard} hard`;

/** The Topic filter's option label for a tag, as the filter bar writes it. */
async function topicOption(request: APIRequestContext, slug: string) {
  const tag = (await apiData<TagDto[]>(request, "/api/tags")).find((t) => t.slug === slug)!;
  return `${tag.name} (${tag.problemCount})`;
}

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

test("the first page is rendered on the server with the URL's filters", async ({
  page,
  request,
}) => {
  const all = await (await page.request.get("/problems")).text();
  for (const title of titlesOf(await listFor(request))) expect(all).toContain(title);

  const filtered = await (await page.request.get("/problems?difficulty=medium&q=soft")).text();
  expect(filtered).toContain("Numerically Stable Softmax");
  expect(filtered).not.toContain("Sigmoid Activation");
});

test("lists the problems in catalogue order with the counts", async ({ page, request }) => {
  const list = await listFor(request);
  await openCatalogue(page);
  await expect(page.getByRole("heading", { level: 1, name: "Problems" })).toBeVisible();
  await expect(titles(page)).toHaveText(titlesOf(list));
  await expect(page.getByText(countsText(list))).toBeVisible();
  // Anonymous visitors get no status filter.
  await expect(page.getByRole("combobox", { name: "Status" })).toHaveCount(0);
});

test("the difficulty filter narrows the list and updates the URL", async ({ page, request }) => {
  const medium = await listFor(request, "?difficulty=medium");
  expect(titlesOf(medium)).toContain("Numerically Stable Softmax");
  await openCatalogue(page);
  await page.getByRole("radio", { name: "Medium" }).click({ force: true });
  await expect(page).toHaveURL(/\/problems\?difficulty=medium$/);
  await expect(titles(page)).toHaveText(titlesOf(medium));
  await expect(page.getByRole("img", { name: "Difficulty: Medium" })).toHaveCount(
    medium.items.length,
  );
});

test("searching for soft finds the stable softmax problem", async ({ page, request }) => {
  const found = titlesOf(await listFor(request, "?q=soft"));
  expect(found).toContain("Numerically Stable Softmax");
  await openCatalogue(page);
  await page.getByRole("searchbox", { name: "Search problems" }).fill("soft");
  await expect(page).toHaveURL(/\/problems\?q=soft$/);
  await expect(titles(page)).toHaveText(found);
});

test("the topic filter shows only problems with that tag", async ({ page, request }) => {
  const tagged = titlesOf(await listFor(request, "?tag=probability"));
  expect(tagged).toEqual(
    expect.arrayContaining(["Binary Cross-Entropy Loss", "Numerically Stable Softmax"]),
  );
  await openCatalogue(page);
  await choose(page, "Topic", await topicOption(request, "probability"));
  await expect(page).toHaveURL(/\/problems\?tag=probability$/);
  await expect(titles(page)).toHaveText(tagged);
});

test("the company filter shows only that company's problems", async ({ page, request }) => {
  const fromNetflix = await listFor(request, "?company=Netflix");
  expect(titlesOf(fromNetflix)).toContain("Adaptive Concurrency Limit");
  await openCatalogue(page);
  await choose(page, "Company", `Netflix (${fromNetflix.total})`);
  await expect(page).toHaveURL(/\/problems\?company=Netflix$/);
  await expect(titles(page)).toHaveText(titlesOf(fromNetflix));
});

const towers = (page: Page) => page.getByRole("navigation", { name: "Biggest topics" });

test("a tower shows its topic's problems, keeps the other filters, and lets go again", async ({
  page,
  request,
}) => {
  const tag = (await apiData<TagDto[]>(request, "/api/tags")).find((t) => t.slug === "metrics")!;
  const tagged = await listFor(request, "?difficulty=easy&tag=metrics");
  await openCatalogue(page, "?difficulty=easy");
  const tower = towers(page).getByRole("link", { name: tag.name });
  await expect(tower).toHaveAccessibleName(`${tag.name} ${tag.problemCount} problems`);
  await tower.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/problems\?difficulty=easy&tag=metrics$/);
  await expect(titles(page)).toHaveText(titlesOf(tagged));
  await expect(tower).toHaveAttribute("aria-current", "true");
  await expect(tower).toBeFocused();
  await expect(page.getByRole("combobox", { name: "Topic" })).toContainText(tag.name);

  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/problems\?difficulty=easy$/);
  await expect(tower).not.toHaveAttribute("aria-current");
});

test("a visitor's towers claim no progress", async ({ page }) => {
  await openCatalogue(page);
  await expect(towers(page).getByRole("link").first()).toBeVisible();
  await expect(towers(page).getByText("solved")).toHaveCount(0);
});

test("the filters show what they are set to before the scripts load", async ({
  page,
  request,
  consoleErrors,
}) => {
  await page.route("**/_next/static/chunks/**/*.js", (route) => route.abort());
  await page.goto("/problems?tag=probability&difficulty=easy");
  await expect(page.getByRole("combobox", { name: "Topic" })).toHaveText(
    await topicOption(request, "probability"),
  );
  await expect(page.getByRole("radio", { name: "Easy" })).toBeChecked();
  // The towers are plain links, so they work already.
  await towers(page).getByRole("link", { name: "Metrics" }).click();
  await expect(page).toHaveURL(/\/problems\?difficulty=easy&tag=metrics$/);
  await page.waitForLoadState("load");
  // The browser logs each script it was refused; the fixture must still catch anything else.
  const unexpected = consoleErrors.filter((message) => !message.includes("/_next/static/chunks/"));
  consoleErrors.splice(0, consoleErrors.length, ...unexpected);
});

test("filters chosen before the scripts load still narrow the list", async ({ page, request }) => {
  const hard = titlesOf(await listFor(request, "?difficulty=hard"));
  const word = hard[0]!.split(" ")[0]!.toLowerCase();
  let letScriptsLoad = () => {};
  const chosen = new Promise<void>((resolve) => (letScriptsLoad = resolve));
  await page.route("**/_next/static/chunks/**/*.js", async (route) => {
    await chosen;
    await route.continue();
  });
  await page.goto("/problems", { waitUntil: "commit" });
  await page.getByRole("radio", { name: "Hard" }).click({ force: true });
  await expect(page.getByRole("radio", { name: "Hard" })).toBeChecked();
  await expect(page).toHaveURL(/\/problems$/);
  await page.getByRole("searchbox", { name: "Search problems" }).fill(word);
  letScriptsLoad();
  await expect(page).toHaveURL(`/problems?q=${word}&difficulty=hard`);
  await expect(page.getByRole("radio", { name: "Hard" })).toBeChecked();
  await expect(titles(page)).toHaveText(
    titlesOf(await listFor(request, `?q=${word}&difficulty=hard`)),
  );
});

test("the towers fit the room kept for them, so the list does not jump", async ({ page }) => {
  for (const width of [360, 800, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await openCatalogue(page);
    const [room, real] = await towers(page).evaluate((nav, className) => {
      const probe = document.createElement("div");
      probe.className = className;
      nav.after(probe);
      const heights = [probe.offsetHeight, (nav as HTMLElement).offsetHeight];
      probe.remove();
      return heights;
    }, TOWERS_HEIGHT);
    expect(Math.abs(real! - room!), `${width} px: ${real} for ${room}`).toBeLessThanOrEqual(4);
  }
});

test("a search that matches nothing offers to clear the filters", async ({ page, request }) => {
  const list = await listFor(request);
  await openCatalogue(page, "?q=no+such+problem");
  await expect(page.getByText("No problems match")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).first().click();
  await expect(page).toHaveURL(/\/problems$/);
  await expect(titles(page)).toHaveText(titlesOf(list));
});

test("the back button restores the previous filters", async ({ page, request }) => {
  const all = titlesOf(await listFor(request));
  const softProbability = titlesOf(await listFor(request, "?q=soft&tag=probability"));
  expect(softProbability).toContain("Numerically Stable Softmax");
  // The last step needs a filter combination that matches nothing.
  expect((await listFor(request, "?q=soft&difficulty=easy&tag=probability")).total).toBe(0);
  await openCatalogue(page);
  const search = page.getByRole("searchbox", { name: "Search problems" });
  await choose(page, "Topic", await topicOption(request, "probability"));
  await expect(page).toHaveURL(/\?tag=probability$/);
  // A typed search replaces the current entry rather than adding one.
  await search.fill("soft");
  await expect(page).toHaveURL(/\?q=soft&tag=probability$/);
  await page.getByRole("radio", { name: "Easy" }).click({ force: true });
  await expect(page).toHaveURL(/\?q=soft&difficulty=easy&tag=probability$/);
  await expect(page.getByText("No problems match")).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\?q=soft&tag=probability$/);
  await expect(page.getByRole("radio", { name: "Any" })).toBeChecked();
  await expect(search).toHaveValue("soft");
  await expect(titles(page)).toHaveText(softProbability);

  await page.goBack();
  await expect(page).toHaveURL(/\/problems$/);
  await expect(search).toHaveValue("");
  await expect(titles(page)).toHaveText(all);
});

test("a signed-in user sees their progress and the status filter", async ({ page, request }) => {
  // Anonymously, so this is the whole catalogue with nobody's solves in it.
  const list = await listFor(request);
  const email = `catalogue-${Date.now()}-${test.info().workerIndex}@example.com`;
  await page.goto("/auth?mode=signup");
  await page.getByLabel("Name", { exact: true }).fill("Catalogue Tester");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL("/problems");

  // A brand-new user: nothing solved yet, whoever else the shared database holds.
  await expect(page.getByText(`0 / ${list.total} solved`)).toBeVisible();
  await expect(towers(page).getByRole("link").first()).toContainText(/\D0 \/ \d+ solved$/);
  await expect(page.getByRole("combobox", { name: "Status" })).toHaveText("Any status");

  // Catches: "Clear filters" wrapping to a row of its own, which pushes the list down.
  const bar = page.getByRole("search", { name: "Filter problems" });
  const { height } = (await bar.boundingBox())!;
  await page.locator("label", { hasText: "Easy" }).click();
  await expect(bar.getByRole("button", { name: "Clear filters" })).toBeVisible();
  expect((await bar.boundingBox())!.height).toBe(height);
  await bar.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL("/problems");
  await expect(page.getByRole("columnheader", { name: "Status" })).toBeAttached();
  await expect(page.getByRole("table").getByText("Not solved")).toHaveCount(list.items.length);
  await choose(page, "Status", "Not solved");
  await expect(page).toHaveURL(/\/problems\?status=unsolved$/);
  await expect(page.getByText(`${list.total} not solved`)).toBeVisible();
  await expect(titles(page)).toHaveText(titlesOf(list));
});

test("a problem title links to its workspace", async ({ page }) => {
  // Searched for, because the catalogue is longer than one page.
  await openCatalogue(page, "?q=stable-softmax");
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

test("has no horizontal scroll at 360 px", async ({ page, request }) => {
  const list = await listFor(request);
  await page.setViewportSize({ width: 360, height: 780 });
  await openCatalogue(page);
  await expect(titles(page)).toHaveCount(list.items.length);
  await expect(towers(page)).toBeVisible();
  // Chrome zooms a phone out to fit a page that is too wide, so clientWidth alone would hide it.
  expect(await page.evaluate(() => window.innerWidth)).toBe(360);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "page wider than the viewport").toBeLessThanOrEqual(0);
  await expect(page.getByRole("columnheader", { name: "Topics" })).toBeHidden();
});

for (const theme of ["dark", "light"] as const) {
  test(`no WCAG A/AA violations on /problems in ${theme} theme`, async ({ page, request }) => {
    const list = await listFor(request);
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    await openCatalogue(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(titles(page)).toHaveCount(list.items.length);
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
  { name: "problems-dark-1024", theme: "dark", width: 1024 },
  { name: "problems-light-360", theme: "light", width: 360 },
] as const) {
  test(`screenshot ${shot.name}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), shot.theme);
    await page.setViewportSize({ width: shot.width, height: 900 });
    await openCatalogue(page);
    await expect(towers(page)).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${outDir}${shot.name}.png`, fullPage: true });
  });
}
