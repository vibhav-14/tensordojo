import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Page } from "@playwright/test";
import type { ProblemListDto, StudyPlanDto, StudyPlanSummaryDto, TagDto } from "@tensordojo/shared";
import { E2E_API_URL, E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, test } from "./fixtures";

// Runs against the suite's real API, judge and seeded database (playwright.config.ts). Other
// specs add users and solves to the same database, so the signed-in test makes its own user.
// Plan contents, counts and topic lists come from the seeded API, so new plans, problems or
// plan entries need no edit here; the API tests pin how plans are built.

const NUMPY = { slug: "numpy-foundations", title: "NumPy Foundations" };
const NEURAL = { slug: "neural-network-building-blocks", title: "Neural Network Building Blocks" };
const ACTIVATION = "activation-functions";

async function apiData<T>(request: APIRequestContext, path: string): Promise<T> {
  const res = await request.get(`${E2E_API_URL}${path}`);
  expect(res.status(), path).toBe(200);
  return ((await res.json()) as { data: T }).data;
}

const loadPlans = (request: APIRequestContext) =>
  apiData<StudyPlanSummaryDto[]>(request, "/api/study-plans");

/** A plan as an anonymous visitor sees it, with its problems flattened in plan order. */
async function loadPlan(request: APIRequestContext, slug: string) {
  const plan = await apiData<StudyPlanDto>(request, `/api/study-plans/${slug}`);
  const sections = plan.sections.map((s) => ({
    title: s.title,
    problems: s.problems.map((p) => p.title),
  }));
  return { plan, sections, problems: plan.sections.flatMap((s) => s.problems) };
}

const SIGMOID = [
  "import numpy as np",
  "",
  "def sigmoid(x):",
  "    return (1 / (1 + np.exp(-np.asarray(x, dtype=float)))).tolist()",
  "",
].join("\n");

const randomOctet = () => 1 + Math.floor(Math.random() * 254);

test.beforeEach(async ({ page }) => {
  // A fresh client address per test keeps better-auth's sign-up limiter out of the way.
  const ip = `10.${randomOctet()}.${randomOctet()}.${randomOctet()}`;
  await page.setExtraHTTPHeaders({ [E2E_CLIENT_IP_HEADER]: ip });
});

const main = (page: Page) => page.getByRole("main");
const planCard = (page: Page, title: string) =>
  main(page).getByRole("article", { name: title, exact: true });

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

async function expectSections(
  page: Page,
  sections: Awaited<ReturnType<typeof loadPlan>>["sections"],
) {
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText(
    sections.map((s) => s.title),
  );
  for (const section of sections) {
    await expect(
      main(page).getByRole("region", { name: section.title }).getByRole("link"),
    ).toHaveText(section.problems);
  }
}

test("a visitor sees every plan and opens one with its sections in order", async ({
  page,
  request,
}) => {
  const plans = await loadPlans(request);
  expect(plans.map((p) => p.slug)).toEqual(expect.arrayContaining([NUMPY.slug, NEURAL.slug]));
  const neural = await loadPlan(request, NEURAL.slug);
  expect(neural.problems[0]?.slug, "the neural plan starts with sigmoid").toBe("sigmoid");
  await page.goto("/study-plans");
  await expect(page.getByRole("heading", { level: 1, name: "Study plans" })).toBeVisible();
  await expect(main(page).getByRole("article")).toHaveCount(plans.length);
  await expect(main(page).getByRole("article").getByRole("heading")).toHaveText(
    plans.map((p) => p.title),
  );
  for (const plan of plans) {
    await expect(planCard(page, plan.title)).toContainText(`${plan.problemCount} problems`);
  }
  // Visitors have no progress to show.
  await expect(page.getByRole("progressbar")).toHaveCount(0);

  await planCard(page, NEURAL.title).getByRole("link", { name: NEURAL.title }).click();
  await expect(page).toHaveURL(`/study-plans/${NEURAL.slug}`);
  await expect(page).toHaveTitle(`${NEURAL.title} · TensorDojo`);
  await expect(page.getByRole("heading", { level: 1, name: NEURAL.title })).toBeVisible();
  await expectSections(page, neural.sections);
  await expect(main(page).getByRole("link", { name: "Sigmoid Activation" })).toHaveAttribute(
    "href",
    "/problems/sigmoid",
  );
  await expect(main(page).getByRole("link", { name: "Start the plan" })).toHaveAttribute(
    "href",
    "/problems/sigmoid",
  );
});

/** Creates a fresh account through the sign-up form and lands on `redirect`. */
async function signUp(page: Page, redirect: string) {
  const email = `plans-${Date.now()}-${test.info().workerIndex}-${randomOctet()}@example.com`;
  await page.goto(`/auth?mode=signup&redirect=${encodeURIComponent(redirect)}`);
  await page.getByLabel("Name", { exact: true }).fill("Ada Planner");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(redirect);
}

test("solving sigmoid with the real judge moves the plan's progress on", async ({
  page,
  request,
}) => {
  // Grading starts a real judge run; give the whole journey room.
  test.setTimeout(180_000);
  const neural = await loadPlan(request, NEURAL.slug);
  const numpy = await loadPlan(request, NUMPY.slug);
  expect(neural.problems[0]?.slug, "the neural plan starts with sigmoid").toBe("sigmoid");
  expect(
    numpy.problems.map((p) => p.slug),
    "the numpy plan lacks sigmoid",
  ).not.toContain("sigmoid");
  const next = neural.problems[1]!;
  const firstSection = neural.sections[0]!;
  expect(
    firstSection.problems.length,
    "the first section holds the next problem too",
  ).toBeGreaterThan(1);
  const neuralCount = neural.problems.length;
  await signUp(page, "/problems/sigmoid");

  // Before solving, a new user has nothing solved anywhere.
  await page.goto("/study-plans");
  await expect(
    planCard(page, NEURAL.title).getByRole("progressbar", { name: `${NEURAL.title} progress` }),
  ).toHaveAttribute("aria-valuetext", `0 of ${neuralCount} solved`);

  await page.goto("/problems/sigmoid");
  const editor = page.getByRole("textbox", { name: "Solution code" });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(SIGMOID);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.locator("#workspace-verdict")).toContainText("First solve!", {
    timeout: 60_000,
  });

  // The index: the plan with sigmoid moved on; the other plan, which lacks it, did not.
  await page.goto("/study-plans");
  await expect(
    planCard(page, NEURAL.title).getByRole("progressbar", { name: `${NEURAL.title} progress` }),
  ).toHaveAttribute("aria-valuetext", `1 of ${neuralCount} solved`);
  await expect(planCard(page, NEURAL.title)).toContainText(`1 of ${neuralCount} solved`);
  await expect(
    planCard(page, NUMPY.title).getByRole("progressbar", { name: `${NUMPY.title} progress` }),
  ).toHaveAttribute("aria-valuetext", `0 of ${numpy.problems.length} solved`);
  await expectNoAxeViolations(page);

  // The plan: progress, the tick on sigmoid, and Continue at the next unsolved problem.
  await page.goto(`/study-plans/${NEURAL.slug}`);
  await expect(page.getByRole("progressbar", { name: `${NEURAL.title} progress` })).toHaveAttribute(
    "aria-valuetext",
    `1 of ${neuralCount} solved`,
  );
  const first = main(page).getByRole("region", { name: firstSection.title });
  await expect(first.getByRole("listitem").first()).toContainText("Solved");
  await expect(first.getByRole("listitem").nth(1)).toContainText("Not solved");
  await expect(main(page).getByRole("link", { name: "Continue" })).toHaveAttribute(
    "href",
    `/problems/${next.slug}`,
  );
  await expect(main(page)).toContainText(`Up next: ${next.title}`);
  await expectNoAxeViolations(page);
});

// Review artefacts for humans, not visual-regression baselines; the folder is gitignored.
// Taken signed in (progress bars showing) without needing the judge.
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));

for (const shot of [
  { name: "study-plans-dark-1280", path: "/study-plans", theme: "dark", width: 1280 },
  { name: "study-plan-light-360", path: `/study-plans/${NEURAL.slug}`, theme: "light", width: 360 },
] as const) {
  test(`screenshot ${shot.name}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), shot.theme);
    await page.setViewportSize({ width: shot.width, height: 900 });
    await signUp(page, shot.path);
    await expect(page.locator("html")).toHaveAttribute("data-theme", shot.theme);
    await expect(page.getByRole("progressbar").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${outDir}${shot.name}.png`, fullPage: true });
  });
}

test("a topic page lists exactly the problems with that tag", async ({ page, request }) => {
  const tag = (await apiData<TagDto[]>(request, "/api/tags")).find((t) => t.slug === ACTIVATION)!;
  // The topic page shows the catalogue's first page for the tag.
  const tagged = await apiData<ProblemListDto>(request, `/api/problems?tag=${ACTIVATION}`);
  const titles = tagged.items.map((i) => i.title);
  expect(titles).toEqual(expect.arrayContaining(["Sigmoid Activation", "ReLU and Leaky ReLU"]));
  await page.goto("/problem-list");
  await expect(page.getByRole("heading", { level: 1, name: "Topics" })).toBeVisible();
  const topic = main(page).getByRole("link", { name: /^Activation functions/ });
  await expect(topic).toContainText(`${tag.problemCount} problems`);
  await topic.click();

  await expect(page).toHaveURL("/problem-list/activation-functions");
  await expect(page).toHaveTitle("Activation functions problems · TensorDojo");
  await expect(page.getByRole("heading", { level: 1, name: "Activation functions" })).toBeVisible();
  await expect(main(page).locator("tbody tr a")).toHaveText(titles);
});

test("an unknown topic or plan shows a not-found page", async ({ page }) => {
  await page.goto("/problem-list/no-such-topic");
  await expect(
    page.getByRole("heading", { name: "We have no problems on that topic" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "See all topics" })).toHaveAttribute(
    "href",
    "/problem-list",
  );

  await page.goto("/study-plans/no-such-plan");
  await expect(
    page.getByRole("heading", { name: "We could not find that study plan" }),
  ).toBeVisible();
});

const A11Y_PAGES = [
  { path: "/study-plans", ready: "article" },
  { path: `/study-plans/${NEURAL.slug}`, ready: "section" },
  { path: "/problem-list", ready: "main a" },
  { path: "/problem-list/activation-functions", ready: "tbody a" },
];

for (const theme of ["dark", "light"] as const) {
  test(`no WCAG A/AA violations on the plan and topic pages in ${theme} theme`, async ({
    page,
  }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    for (const { path, ready } of A11Y_PAGES) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.locator(ready).first()).toBeVisible();
      await waitForHydration(page, "header a");
      await expectNoAxeViolations(page);
    }
  });
}
