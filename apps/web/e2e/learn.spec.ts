import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Page } from "@playwright/test";
import type { CourseDto, CourseSummaryDto, LessonDto } from "@tensordojo/shared";
import { E2E_API_URL, E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, test } from "./fixtures";

// Runs against the suite's real API and seeded database (playwright.config.ts), over the real
// study content. Other specs add users to the same database, so signed-in tests make their own.
// Course shape (titles, lesson and module lists, counts, order) is read from the seeded API so
// the spec holds as content grows; the API tests pin the exact content. Only the checks of one
// lesson's own body (its quiz, lab and practice links) name that lesson by slug.

const MATHS_SLUG = "mathematics-for-machine-learning";
const PRODUCTION_SLUG = "production-ai-systems";
// The lesson whose quiz is checked, and the lesson that embeds the activation lab.
const QUIZ_LESSON = "reading-set-notation";
const LAB_LESSON = "functions-and-mappings";

async function apiData<T>(request: APIRequestContext, path: string): Promise<T> {
  const res = await request.get(`${E2E_API_URL}${path}`);
  expect(res.status(), path).toBe(200);
  return ((await res.json()) as { data: T }).data;
}

/** The maths course with its lessons flattened in reading order. */
async function loadMaths(request: APIRequestContext) {
  const course = await apiData<CourseDto>(request, `/api/courses/${MATHS_SLUG}`);
  const lessons = course.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m })));
  expect(lessons.length, "the maths course has at least two lessons").toBeGreaterThan(1);
  return { course, lessons };
}
const loadCourses = (request: APIRequestContext) =>
  apiData<CourseSummaryDto[]>(request, "/api/courses");
const loadLesson = (request: APIRequestContext, slug: string) =>
  apiData<LessonDto>(request, `/api/courses/${MATHS_SLUG}/lessons/${slug}`);

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const formatMinutes = (m: number) =>
  m < 60 ? `${m} min` : m % 60 === 0 ? `${m / 60} h` : `${Math.floor(m / 60)} h ${m % 60} min`;
const doneText = (done: number, total: number) =>
  `${done} of ${plural(total, "lesson", "lessons")} done`;
const lessonPath = (lesson: { slug: string }) => `/learn/${MATHS_SLUG}/${lesson.slug}`;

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

test("a visitor sees both sections and opens a course and a lesson", async ({ page, request }) => {
  const courses = await loadCourses(request);
  const maths = courses.find((c) => c.slug === MATHS_SLUG)!;
  const titlesIn = (section: string) =>
    courses.filter((c) => c.section === section).map((c) => c.title);
  const { course, lessons } = await loadMaths(request);
  const first = lessons[0]!;

  await page.goto("/learn");
  await expect(page).toHaveTitle("Learn · TensorDojo");
  const learn = main(page).getByRole("region", { name: "Learn", exact: true });
  const build = main(page).getByRole("region", { name: "Build in production" });
  await expect(learn.getByRole("article").getByRole("heading")).toHaveText(titlesIn("learn"));
  await expect(build.getByRole("article").getByRole("heading")).toHaveText(titlesIn("build"));
  await expect(courseCard(page, maths.title)).toContainText(
    plural(maths.lessonCount, "lesson", "lessons"),
  );
  await expect(courseCard(page, maths.title)).toContainText(formatMinutes(maths.estimatedMinutes));
  // Visitors have no progress to show; Start goes to the first lesson.
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await expect(
    courseCard(page, maths.title).getByRole("link", { name: `Start ${maths.title}` }),
  ).toHaveAttribute("href", lessonPath(first));

  await courseCard(page, maths.title).getByRole("link", { name: maths.title, exact: true }).click();
  await expect(page).toHaveURL(`/learn/${MATHS_SLUG}`);
  await expect(page).toHaveTitle(`${maths.title} · TensorDojo`);
  await expect(page.getByRole("heading", { level: 1, name: maths.title })).toBeVisible();
  for (const m of course.modules) {
    const region = main(page).getByRole("region", { name: m.title, exact: true });
    await expect(region.getByRole("link")).toHaveText(m.lessons.map((l) => l.title));
  }

  const firstModule = main(page).getByRole("region", { name: first.module.title, exact: true });
  await firstModule.getByRole("link", { name: first.title, exact: true }).click();
  await expect(page).toHaveURL(lessonPath(first));
  await expect(page).toHaveTitle(`${first.title} · ${maths.title} · TensorDojo`);
  await expect(page.getByRole("heading", { level: 1, name: first.title })).toBeVisible();
  const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(breadcrumb.getByRole("link")).toHaveText(["Learn", maths.title, first.module.title]);
  // The maths is typeset by KaTeX.
  await expect(main(page).locator(".katex").first()).toBeVisible();
  // The lesson explains its own symbols in a collapsed panel at the top, not on another page.
  const { notation } = await loadLesson(request, first.slug);
  expect(notation.length, "the first lesson uses some notation").toBeGreaterThan(0);
  const symbols = main(page).locator("details", { hasText: "Symbols used here" });
  await expect(symbols).not.toHaveAttribute("open");
  await symbols.getByText("Symbols used here").click();
  await expect(symbols.getByText(`read as “${notation[0]!.reading}”`)).toBeVisible();
  await expect(main(page).locator('a[href^="/notation"]')).toHaveCount(0);
  await expect(main(page).getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    `/auth?redirect=${encodeURIComponent(lessonPath(first))}`,
  );
});

// Catches: the title's link, which covers the card, swallowing clicks on Start, or not covering
// the picture.
test("a course card opens the course, and its Start button the first lesson", async ({
  page,
  request,
}) => {
  const { course, lessons } = await loadMaths(request);
  await page.goto("/learn");
  await courseCard(page, course.title)
    .getByRole("link", { name: `Start ${course.title}` })
    .click();
  await expect(page).toHaveURL(lessonPath(lessons[0]!));
  await page.goto("/learn");
  await courseCard(page, course.title).click({ position: { x: 60, y: 60 } });
  await expect(page).toHaveURL(`/learn/${course.slug}`);
});

test("a multiple-choice check says wrong, then right, with the explanation", async ({ page }) => {
  await page.goto(lessonPath({ slug: QUIZ_LESSON }));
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

test("a lesson embeds its lab, links practice and walks prev and next", async ({
  page,
  request,
}) => {
  const lesson = await loadLesson(request, LAB_LESSON);
  const prereq = lesson.prerequisites[0]!;
  await page.goto(lessonPath(lesson));
  await expect(page.getByRole("heading", { level: 1, name: lesson.title })).toBeVisible();
  await expect(main(page).getByText("Before this:")).toBeVisible();
  await expect(main(page).getByRole("link", { name: prereq.title }).first()).toHaveAttribute(
    "href",
    lessonPath(prereq),
  );

  // The embedded lab renders its widget, with a link to the lab's own page.
  await expect(
    main(page).getByRole("img", { name: /activation functions plotted/i }),
  ).toBeVisible();
  await expect(
    main(page).getByRole("link", { name: /Activation Explorer lab full page/ }),
  ).toHaveAttribute("href", "/labs/activation-explorer");

  // Next, then back: each page's Lessons nav links to exactly its neighbours.
  const next = lesson.next!;
  const lessons = page.getByRole("navigation", { name: "Lessons" });
  await lessons.getByRole("link", { name: new RegExp(next.title) }).click();
  await expect(page).toHaveURL(lessonPath(next));
  const nextLesson = await loadLesson(request, next.slug);
  const neighbours = [nextLesson.prev, nextLesson.next].filter((n) => n !== null);
  await expect(page.getByRole("navigation", { name: "Lessons" }).getByRole("link")).toHaveCount(
    neighbours.length,
  );
  await page
    .getByRole("navigation", { name: "Lessons" })
    .getByRole("link", { name: new RegExp(lesson.title) })
    .click();
  await expect(page).toHaveURL(lessonPath(lesson));

  const practice = main(page).getByRole("region", { name: "Practice this" });
  await expect(practice.getByRole("link")).toHaveText(lesson.problems.map((p) => p.title));
  const problem = lesson.problems[0]!;
  await practice.getByRole("link", { name: problem.title }).click();
  await expect(page).toHaveURL(`/problems/${problem.slug}`);
  await expect(page.getByRole("textbox", { name: "Solution code" })).toBeVisible();
});

test("a reader marks a lesson complete and the course pages show it", async ({ page, request }) => {
  const { course, lessons } = await loadMaths(request);
  const [first, second] = lessons as [(typeof lessons)[number], (typeof lessons)[number]];
  const production = (await loadCourses(request)).find((c) => c.slug === PRODUCTION_SLUG)!;
  const total = course.lessonCount;
  const firstModule = () =>
    main(page).getByRole("region", { name: first.module.title, exact: true });

  await signUp(page, lessonPath(first));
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

  await page.goto(`/learn/${MATHS_SLUG}`);
  await expect(progressBar(page, course.title)).toHaveAttribute(
    "aria-valuetext",
    doneText(1, total),
  );
  // The second lesson is in the first module when that module has more than one.
  await expect(firstModule().getByRole("listitem").first()).toContainText("Done");
  if (first.module.lessons.length > 1) {
    await expect(firstModule().getByRole("listitem").nth(1)).toContainText("Not done");
  }
  await expect(main(page).getByRole("link", { name: "Continue" })).toHaveAttribute(
    "href",
    lessonPath(second),
  );

  await page.goto("/learn");
  await expect(progressBar(page, course.title)).toHaveAttribute(
    "aria-valuetext",
    doneText(1, total),
  );
  await expect(progressBar(page, production.title)).toHaveAttribute(
    "aria-valuetext",
    doneText(0, production.lessonCount),
  );
  await expect(
    courseCard(page, course.title).getByRole("link", { name: `Continue ${course.title}` }),
  ).toHaveAttribute("href", lessonPath(second));
  await expectNoAxeViolations(page);

  // Unmark, and the progress goes away again.
  await page.goto(lessonPath(first));
  const cleared = page.waitForResponse(
    (r) => r.url().endsWith("/progress") && r.request().method() === "DELETE" && r.ok(),
  );
  await page.getByRole("checkbox", { name: "Mark as complete" }).click();
  await cleared;
  await page.goto(`/learn/${MATHS_SLUG}`);
  await expect(progressBar(page, course.title)).toHaveAttribute(
    "aria-valuetext",
    doneText(0, total),
  );
  await expect(main(page).getByRole("link", { name: "Start the course" })).toHaveAttribute(
    "href",
    lessonPath(first),
  );
});

test("an unknown course or lesson shows a not-found page", async ({ page }) => {
  // The root loading boundary streams every page, so a not-found page arrives with status
  // 200 (and a noindex tag); the page itself is what a reader sees.
  await page.goto("/learn/no-such-course");
  await expect(page.getByRole("heading", { name: "We could not find that course" })).toBeVisible();

  await page.goto(`/learn/${MATHS_SLUG}/no-such-lesson`);
  await expect(page.getByRole("heading", { name: "We could not find that lesson" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See all courses" })).toHaveAttribute(
    "href",
    "/learn",
  );
});

const PAGES = [
  { path: "/learn", ready: "article" },
  { path: `/learn/${MATHS_SLUG}`, ready: "section ol a" },
  { path: lessonPath({ slug: LAB_LESSON }), ready: "article input[type=radio]" },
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

// Catches: a long word in a course's title running over the picture beside it.
test("a course title fits its column at every width", async ({ page }) => {
  await page.goto("/learn/machine-learning-fundamentals");
  const title = page.getByRole("heading", { level: 1 });
  for (const width of [320, 640, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const extra = await title.evaluate((h1) => h1.scrollWidth - h1.clientWidth);
    expect(extra, `${width} px`).toBeLessThanOrEqual(0);
  }
});

// The lesson listing the entry with the widest worked example (a product of three matrices).
const WIDE_SYMBOL_LESSON = "change-of-basis";
const WIDE_SYMBOL = "similarity-transform";

// Catches: the open panel failing WCAG checks, or a wide symbol or example widening the page
// on a phone instead of scrolling inside its own box.
for (const theme of ["dark", "light"] as const) {
  test(`a lesson's open symbols panel is accessible and fits 360 px in ${theme} theme`, async ({
    page,
    request,
  }) => {
    const { notation } = await loadLesson(request, WIDE_SYMBOL_LESSON);
    expect(notation.map((n) => n.slug)).toContain(WIDE_SYMBOL);
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(lessonPath({ slug: WIDE_SYMBOL_LESSON }));
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const symbols = main(page).locator("details", { hasText: "Symbols used here" });
    await symbols.getByText("Symbols used here").click();
    await expect(symbols).toHaveAttribute("open");
    await waitForHydration(page, "header a");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, "page wider than the viewport").toBeLessThanOrEqual(0);
    await expectNoAxeViolations(page);
  });
}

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

for (const [name, theme, width] of [
  ["course-light-1280", "light", 1280],
  ["course-dark-360", "dark", 360],
] as const) {
  test(`screenshot ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    await page.goto("/learn/robotics-foundations");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${outDir}${name}.png`, fullPage: true });
  });
}

test("screenshot lesson-check-light-1280", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tensordojo-theme", "light"));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(lessonPath({ slug: QUIZ_LESSON }));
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
  await page.goto(lessonPath({ slug: LAB_LESSON }));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}lesson-360.png`, fullPage: true });
});
