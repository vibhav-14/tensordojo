import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, test } from "./fixtures";

// Runs against the suite's real API and seeded database (playwright.config.ts). Lesson pages
// belong to another slice, so lesson links are checked by URL only. Marking lessons done has
// no API here yet, so signed-in rendering is checked with no progress; completion is covered
// by the API tests.

const MATHS = "mathematics-for-machine-learning";
const ROADMAP = { slug: "maths-for-ml", title: "Maths for ML" };

/** content/roadmaps/maths-for-ml.yaml, as titles. */
const STEPS = [
  { title: "Speak the language of sets", lessons: ["Reading set notation"] },
  { title: "Describe models as functions", lessons: ["Functions and mappings"] },
  { title: "Read the formulas that add things up", lessons: ["Summation and product notation"] },
];

const randomOctet = () => 1 + Math.floor(Math.random() * 254);

test.beforeEach(async ({ page }) => {
  // A fresh client address per test keeps better-auth's sign-up limiter out of the way.
  const ip = `10.${randomOctet()}.${randomOctet()}.${randomOctet()}`;
  await page.setExtraHTTPHeaders({ [E2E_CLIENT_IP_HEADER]: ip });
});

const main = (page: Page) => page.getByRole("main");
const graph = (page: Page) => main(page).getByRole("group", { name: /^Prerequisite graph of/ });
const node = (page: Page, title: string) =>
  graph(page).getByRole("button", { name: new RegExp(`^${title}\\.`) });
const panel = (page: Page) => main(page).getByRole("complementary", { name: /./ });

/** Waits until React has hydrated `selector`, so client-side state is live. */
async function waitForHydration(page: Page, selector: string) {
  await page.waitForFunction((s) => {
    const el = document.querySelector(s);
    return el !== null && Object.keys(el).some((key) => key.startsWith("__reactProps"));
  }, selector);
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(
    results.violations.map((v) => `${v.id} (${v.nodes.length})`),
    "axe violations",
  ).toEqual([]);
}

/** Creates a fresh account through the sign-up form and lands on `redirect`. */
async function signUp(page: Page, redirect: string) {
  const email = `roadmaps-${Date.now()}-${test.info().workerIndex}-${randomOctet()}@example.com`;
  await page.goto(`/auth?mode=signup&redirect=${encodeURIComponent(redirect)}`);
  await page.getByLabel("Name", { exact: true }).fill("Ada Roadmap");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(redirect);
}

test("a visitor sees the sample roadmap and opens its milestone path", async ({ page }) => {
  await page.goto("/roadmaps");
  await expect(page.getByRole("heading", { level: 1, name: "Roadmaps" })).toBeVisible();
  const card = main(page).getByRole("article", { name: ROADMAP.title, exact: true });
  await expect(card).toContainText("3 lessons");
  await expect(card).toContainText("Learn");
  await expect(page.getByRole("progressbar")).toHaveCount(0);

  await card.getByRole("link", { name: ROADMAP.title }).click();
  await expect(page).toHaveURL(`/roadmaps/${ROADMAP.slug}`);
  await expect(page).toHaveTitle(`${ROADMAP.title} · TensorDojo`);
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText(STEPS.map((s) => s.title));
  for (const step of STEPS) {
    await expect(main(page).getByRole("region", { name: step.title }).getByRole("link")).toHaveText(
      step.lessons,
    );
  }
  await expect(main(page).getByRole("link", { name: "Reading set notation" })).toHaveAttribute(
    "href",
    `/learn/${MATHS}/reading-set-notation`,
  );
  await expect(main(page).getByRole("link", { name: "Start the roadmap" })).toHaveAttribute(
    "href",
    `/learn/${MATHS}/reading-set-notation`,
  );
  await expect(main(page)).toContainText("Next up: Reading set notation");
});

test("a signed-in learner sees their progress, starting at zero", async ({ page }) => {
  await signUp(page, "/roadmaps");
  await expect(
    main(page).getByRole("progressbar", { name: `${ROADMAP.title} progress` }),
  ).toHaveAttribute("aria-valuetext", "0 of 3 lessons completed");

  await page.goto(`/roadmaps/${ROADMAP.slug}`);
  await expect(
    main(page).getByRole("progressbar", { name: `${ROADMAP.title} progress` }),
  ).toHaveAttribute("aria-valuetext", "0 of 3 lessons completed");
  await expect(main(page).getByRole("region", { name: STEPS[0]!.title })).toContainText(
    "Step 1 · 0/1 completed",
  );
  await expect(main(page).getByRole("link", { name: "Sign in" })).toHaveCount(0);
});

test("an unknown roadmap shows a not-found page", async ({ page }) => {
  await page.goto("/roadmaps/no-such-roadmap");
  await expect(page.getByRole("heading", { name: "We could not find that roadmap" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See all roadmaps" })).toHaveAttribute(
    "href",
    "/roadmaps",
  );
});

test("the topic map draws the lessons and their prerequisites", async ({ page }) => {
  await page.goto("/topics/map");
  await expect(page.getByRole("heading", { level: 1, name: "Topic map" })).toBeVisible();
  await expect(graph(page).getByRole("button")).toHaveCount(4);
  await expect(page.locator("[data-edge]")).toHaveCount(2);
  await expect(
    page.locator(`[data-edge="${MATHS}/reading-set-notation>${MATHS}/functions-and-mappings"]`),
  ).toHaveCount(1);
  await expect(main(page).getByRole("list", { name: "Courses" })).toContainText(
    "Mathematics for machine learning",
  );
});

test("selecting a lesson opens its details and keyboard moves through the map", async ({
  page,
}) => {
  await page.goto("/topics/map");
  await waitForHydration(page, "[data-node-id]");

  await node(page, "Reading set notation").click();
  await expect(panel(page).getByRole("heading", { name: "Reading set notation" })).toBeVisible();
  await expect(panel(page)).toContainText("Module: Sets and notation");
  await expect(panel(page).getByRole("link", { name: "Open the lesson" })).toHaveAttribute(
    "href",
    `/learn/${MATHS}/reading-set-notation`,
  );
  await expect(panel(page).getByRole("button", { name: /^Functions and mappings/ })).toBeVisible();
  await expect(
    panel(page).getByRole("button", { name: /^Summation and product notation/ }),
  ).toBeVisible();

  // Escape closes the panel and leaves focus on the lesson; arrows then move between lessons.
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(node(page, "Reading set notation")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(node(page, "Functions and mappings")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(node(page, "Summation and product notation")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    panel(page).getByRole("heading", { name: "Summation and product notation" }),
  ).toBeVisible();

  // Tab reaches the graph as a single stop.
  await page.keyboard.press("Escape");
  await main(page).getByRole("button", { name: "Fit to view" }).focus();
  await page.keyboard.press("Tab");
  await expect(node(page, "Summation and product notation")).toBeFocused();
});

test("'View as list' shows the map as an accessible list", async ({ page }) => {
  await page.goto("/topics/map");
  await waitForHydration(page, "[data-node-id]");
  await main(page).getByRole("button", { name: "View as list" }).click();
  await expect(graph(page)).toHaveCount(0);
  const list = main(page).getByRole("region", { name: "Lessons and their prerequisites" });
  await expect(list.getByRole("link", { name: "Functions and mappings" })).toBeVisible();
  await expect(list).toContainText("Needs: Reading set notation");
  await expect(list.getByRole("link", { name: "Summation and product notation" })).toHaveAttribute(
    "href",
    `/learn/${MATHS}/summation-and-product-notation`,
  );
  await expectNoAxeViolations(page);
});

const PAGES = [
  { path: "/roadmaps", ready: "article" },
  { path: `/roadmaps/${ROADMAP.slug}`, ready: "section" },
  { path: "/topics/map", ready: "[data-node-id]" },
];

for (const theme of ["dark", "light"] as const) {
  test(`no WCAG A/AA violations on the roadmap and topic map pages in ${theme} theme`, async ({
    page,
  }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    for (const { path, ready } of PAGES) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.locator(ready).first()).toBeVisible();
      await waitForHydration(page, "header a");
      await expectNoAxeViolations(page);
    }
    // With a lesson selected: the panel and the highlighted chain.
    await node(page, "Functions and mappings").click();
    await expect(panel(page)).toBeVisible();
    await expectNoAxeViolations(page);
  });
}

test("no page scrolls sideways at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const { path, ready } of PAGES) {
    await page.goto(path);
    await expect(page.locator(ready).first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${path} horizontal overflow`).toBeLessThanOrEqual(0);
  }
});

// Review artefacts for humans, not visual-regression baselines; the folder is gitignored.
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));

for (const shot of [
  { name: "roadmap-dark-1280", path: `/roadmaps/${ROADMAP.slug}`, theme: "dark" },
  { name: "topic-map-light-1280", path: "/topics/map", theme: "light" },
] as const) {
  test(`screenshot ${shot.name}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), shot.theme);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(shot.path);
    await expect(page.locator("html")).toHaveAttribute("data-theme", shot.theme);
    await waitForHydration(page, "header a");
    if (shot.path === "/topics/map") await node(page, "Functions and mappings").click();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${outDir}${shot.name}.png`, fullPage: true });
  });
}
