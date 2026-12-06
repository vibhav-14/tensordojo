import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, test } from "./fixtures";

// Runs against the suite's real API and seeded database (playwright.config.ts), over the real
// study content. Other specs add users to the same database, so signed-in tests make their own.

const MATHS = {
  slug: "mathematics-for-machine-learning",
  title: "Mathematics for Machine Learning",
};
const PRODUCTION = { slug: "production-ai-systems", title: "Production AI Systems" };
const MODULE_TITLE = "The language of mathematics";
const FIRST = { slug: "how-to-read-maths", title: "Reading mathematics like a practitioner" };
const SECOND = { slug: "number-systems", title: "From counting numbers to the real line" };
const READING = { slug: "reading-set-notation", title: "Reading set notation" };
const FUNCTIONS = { slug: "functions-and-mappings", title: "Functions and mappings" };
const INDICATOR = {
  slug: "indicator-functions",
  title: "Indicator functions and counting with them",
};
const MODULE_LESSON_TITLES = [
  FIRST.title,
  SECOND.title,
  "Reading set notation",
  "Combining sets",
  "Pairs, tuples and product spaces",
  "Functions and mappings",
  INDICATOR.title,
  "Summation and product notation",
  "Bounds, suprema and boundary points",
  "Arguments of the best value",
  "Statements, connectives and boolean algebra",
  "If, only if and if and only if",
  "For all and there exists",
  "How mathematical arguments work",
  "Growth rates and big O",
];
const lessonPath = (lesson: { slug: string }) => `/learn/${MATHS.slug}/${lesson.slug}`;

const randomOctet = () => 1 + Math.floor(Math.random() * 254);

test.beforeEach(async ({ page }) => {
  // A fresh client address per test keeps better-auth's sign-up limiter out of the way.
  const ip = `10.${randomOctet()}.${randomOctet()}.${randomOctet()}`;
  await page.setExtraHTTPHeaders({ [E2E_CLIENT_IP_HEADER]: ip });
});

const main = (page: Page) => page.getByRole("main");
const courseCard = (page: Page, title: string) =>
  main(page).getByRole("article", { name: title, exact: true });
const progressBar = (page: Page, title: string) =>
  page.getByRole("progressbar", { name: `${title} progress` });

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
  const email = `learn-${Date.now()}-${test.info().workerIndex}-${randomOctet()}@example.com`;
  await page.goto(`/auth?mode=signup&redirect=${encodeURIComponent(redirect)}`);
  await page.getByLabel("Name", { exact: true }).fill("Ada Reader");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(redirect);
}

test("a visitor sees both sections and opens a course and a lesson", async ({ page }) => {
  await page.goto("/learn");
  await expect(page).toHaveTitle("Learn · TensorDojo");
  const learn = main(page).getByRole("region", { name: "Learn", exact: true });
  const build = main(page).getByRole("region", { name: "Build in production" });
  await expect(learn.getByRole("article").getByRole("heading")).toHaveText([MATHS.title]);
  await expect(build.getByRole("article").getByRole("heading")).toHaveText([PRODUCTION.title]);
  await expect(courseCard(page, MATHS.title)).toContainText("15 lessons");
  await expect(courseCard(page, MATHS.title)).toContainText("4 h 40 min");
  // Visitors have no progress to show; Start goes to the first lesson.
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await expect(
    courseCard(page, MATHS.title).getByRole("link", { name: `Start ${MATHS.title}` }),
  ).toHaveAttribute("href", lessonPath(FIRST));

  await courseCard(page, MATHS.title).getByRole("link", { name: MATHS.title, exact: true }).click();
  await expect(page).toHaveURL(`/learn/${MATHS.slug}`);
  await expect(page).toHaveTitle(`${MATHS.title} · TensorDojo`);
  await expect(page.getByRole("heading", { level: 1, name: MATHS.title })).toBeVisible();
  const setsModule = main(page).getByRole("region", { name: MODULE_TITLE });
  await expect(setsModule.getByRole("link")).toHaveText(MODULE_LESSON_TITLES);

  await setsModule.getByRole("link", { name: READING.title }).click();
  await expect(page).toHaveURL(lessonPath(READING));
  await expect(page).toHaveTitle(`${READING.title} · ${MATHS.title} · TensorDojo`);
  await expect(page.getByRole("heading", { level: 1, name: READING.title })).toBeVisible();
  const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(breadcrumb.getByRole("link")).toHaveText([
    "Learn",
    MATHS.title,
    MODULE_TITLE,
  ]);
  // The maths is typeset by KaTeX.
  await expect(main(page).locator(".katex").first()).toBeVisible();
  // Notation chips link into the notation library.
  await expect(
    main(page).getByRole("region", { name: "Notation in this lesson" }).getByRole("link").first(),
  ).toHaveAttribute("href", "/notation#element-of");
  await expect(main(page).getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    `/auth?redirect=${encodeURIComponent(lessonPath(READING))}`,
  );
});

test("a multiple-choice check says wrong, then right, with the explanation", async ({ page }) => {
  await page.goto(lessonPath(READING));
  const check = main(page).getByRole("region").filter({ hasText: "Check yourself" }).first();
  await waitForHydration(page, "article input[type=radio]");
  const choices = check.getByRole("radio");
  const status = check.getByRole("status");

  // content: the first check's answer is the second choice.
  await choices.nth(0).check();
  await check.getByRole("button", { name: "Check" }).click();
  await expect(status).toContainText("Not quite.");
  await expect(status).toContainText("Their squares are");

  await choices.nth(1).check();
  await expect(status).not.toContainText("Not quite.");
  await check.getByRole("button", { name: "Check" }).click();
  await expect(status).toContainText("Correct.");
  await expect(status.locator(".katex").first()).toBeVisible();
});

test("a lesson embeds its lab, links practice and walks prev and next", async ({ page }) => {
  await page.goto(lessonPath(FUNCTIONS));
  await expect(page.getByRole("heading", { level: 1, name: FUNCTIONS.title })).toBeVisible();
  await expect(main(page).getByText("Before this:")).toBeVisible();
  await expect(main(page).getByRole("link", { name: READING.title }).first()).toHaveAttribute(
    "href",
    lessonPath(READING),
  );

  // The embedded lab renders its widget, with a link to the lab's own page.
  await expect(
    main(page).getByRole("img", { name: /activation functions plotted/i }),
  ).toBeVisible();
  await expect(
    main(page).getByRole("link", { name: /Activation Explorer lab full page/ }),
  ).toHaveAttribute("href", "/labs/activation-explorer");

  const lessons = page.getByRole("navigation", { name: "Lessons" });
  await lessons.getByRole("link", { name: new RegExp(INDICATOR.title) }).click();
  await expect(page).toHaveURL(lessonPath(INDICATOR));
  await expect(page.getByRole("navigation", { name: "Lessons" }).getByRole("link")).toHaveCount(2);
  await page
    .getByRole("navigation", { name: "Lessons" })
    .getByRole("link", { name: new RegExp(FUNCTIONS.title) })
    .click();
  await expect(page).toHaveURL(lessonPath(FUNCTIONS));

  const practice = main(page).getByRole("region", { name: "Practice this" });
  await expect(practice.getByRole("link")).toHaveText([
    "Sigmoid Activation",
    "ReLU and Leaky ReLU",
  ]);
  await practice.getByRole("link", { name: "Sigmoid Activation" }).click();
  await expect(page).toHaveURL("/problems/sigmoid");
  await expect(page.getByRole("textbox", { name: "Solution code" })).toBeVisible();
});

test("a reader marks a lesson complete and the course pages show it", async ({ page }) => {
  await signUp(page, lessonPath(FIRST));
  const toggle = page.getByRole("checkbox", { name: "Mark as complete" });
  await expect(toggle).not.toBeChecked();
  const saved = page.waitForResponse(
    (r) => r.url().endsWith("/progress") && r.request().method() === "PUT" && r.ok(),
  );
  await toggle.click();
  await expect(toggle).toBeChecked();
  await saved;

  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Mark as complete" })).toBeChecked();

  await page.goto(`/learn/${MATHS.slug}`);
  await expect(progressBar(page, MATHS.title)).toHaveAttribute(
    "aria-valuetext",
    "1 of 15 lessons done",
  );
  const setsModule = main(page).getByRole("region", { name: MODULE_TITLE });
  await expect(setsModule.getByRole("listitem").first()).toContainText("Done");
  await expect(setsModule.getByRole("listitem").nth(1)).toContainText("Not done");
  await expect(main(page).getByRole("link", { name: "Continue" })).toHaveAttribute(
    "href",
    lessonPath(SECOND),
  );

  await page.goto("/learn");
  await expect(progressBar(page, MATHS.title)).toHaveAttribute(
    "aria-valuetext",
    "1 of 15 lessons done",
  );
  await expect(progressBar(page, PRODUCTION.title)).toHaveAttribute(
    "aria-valuetext",
    "0 of 1 lesson done",
  );
  await expect(
    courseCard(page, MATHS.title).getByRole("link", { name: `Continue ${MATHS.title}` }),
  ).toHaveAttribute("href", lessonPath(SECOND));
  await expectNoAxeViolations(page);

  // Unmark, and the progress goes away again.
  await page.goto(lessonPath(FIRST));
  const cleared = page.waitForResponse(
    (r) => r.url().endsWith("/progress") && r.request().method() === "DELETE" && r.ok(),
  );
  await page.getByRole("checkbox", { name: "Mark as complete" }).click();
  await cleared;
  await page.goto(`/learn/${MATHS.slug}`);
  await expect(progressBar(page, MATHS.title)).toHaveAttribute(
    "aria-valuetext",
    "0 of 15 lessons done",
  );
  await expect(main(page).getByRole("link", { name: "Start the course" })).toHaveAttribute(
    "href",
    lessonPath(FIRST),
  );
});

test("an unknown course or lesson shows a not-found page", async ({ page }) => {
  // The root loading boundary streams every page, so a not-found page arrives with status
  // 200 (and a noindex tag); the page itself is what a reader sees.
  await page.goto("/learn/no-such-course");
  await expect(page.getByRole("heading", { name: "We could not find that course" })).toBeVisible();

  await page.goto(`/learn/${MATHS.slug}/no-such-lesson`);
  await expect(page.getByRole("heading", { name: "We could not find that lesson" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See all courses" })).toHaveAttribute(
    "href",
    "/learn",
  );
});

const PAGES = [
  { path: "/learn", ready: "article" },
  { path: `/learn/${MATHS.slug}`, ready: "section ol a" },
  { path: lessonPath(FUNCTIONS), ready: "article input[type=radio]" },
];

for (const theme of ["dark", "light"] as const) {
  test(`no WCAG A/AA violations on the study pages in ${theme} theme`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    for (const { path, ready } of PAGES) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.locator(ready).first()).toBeVisible();
      await waitForHydration(page, "header a");
      await expectNoAxeViolations(page);
    }
  });
}

test("the study pages never scroll sideways at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const { path, ready } of PAGES) {
    await page.goto(path);
    await expect(page.locator(ready).first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
  }
});

// Review artefacts for humans, not visual-regression baselines; the folder is gitignored.
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));

test("screenshot learn-dark-1280", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tensordojo-theme", "dark"));
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUp(page, "/learn");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("progressbar").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}learn-dark-1280.png`, fullPage: true });
});

test("screenshot lesson-check-light-1280", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tensordojo-theme", "light"));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(lessonPath(READING));
  await waitForHydration(page, "article input[type=radio]");
  const check = main(page).getByRole("region").filter({ hasText: "Check yourself" }).first();
  await check.getByRole("radio").nth(1).check();
  await check.getByRole("button", { name: "Check" }).click();
  await expect(check.getByRole("status")).toContainText("Correct.");
  await check.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}lesson-check-light-1280.png` });
});

test("screenshot lesson-360", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(lessonPath(FUNCTIONS));
  await expect(page.getByRole("heading", { level: 1, name: FUNCTIONS.title })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}lesson-360.png`, fullPage: true });
});
