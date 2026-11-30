import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, test } from "./fixtures";

// Runs against the suite's real API, judge and seeded database (playwright.config.ts). Other
// specs add users and solves to the same database, so the signed-in test makes its own user.

const NUMPY = { slug: "numpy-foundations", title: "NumPy Foundations" };
const NEURAL = { slug: "neural-network-building-blocks", title: "Neural Network Building Blocks" };

/** content/study-plans/neural-network-building-blocks.yaml, as titles. */
const NEURAL_SECTIONS = [
  { title: "Activations", problems: ["Sigmoid Activation", "ReLU and Leaky ReLU"] },
  {
    title: "From scores to probabilities",
    problems: ["Numerically Stable Softmax", "Binary Cross-Entropy Loss"],
  },
  {
    title: "Learning from the gradient",
    problems: ["One Gradient Descent Step for Linear Regression"],
  },
];

/** The problems tagged activation-functions, in catalogue order (difficulty, then title). */
const ACTIVATION_TITLES = [
  "ReLU and Leaky ReLU",
  "Sigmoid Activation",
  "Numerically Stable Softmax",
];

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

async function expectSections(page: Page, sections: typeof NEURAL_SECTIONS) {
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText(
    sections.map((s) => s.title),
  );
  for (const section of sections) {
    await expect(
      main(page).getByRole("region", { name: section.title }).getByRole("link"),
    ).toHaveText(section.problems);
  }
}

test("a visitor sees both plans and opens one with its sections in order", async ({ page }) => {
  await page.goto("/study-plans");
  await expect(page.getByRole("heading", { level: 1, name: "Study plans" })).toBeVisible();
  await expect(main(page).getByRole("article")).toHaveCount(2);
  await expect(main(page).getByRole("article").getByRole("heading")).toHaveText([
    NUMPY.title,
    NEURAL.title,
  ]);
  await expect(planCard(page, NUMPY.title)).toContainText("6 problems");
  await expect(planCard(page, NEURAL.title)).toContainText("5 problems");
  // Visitors have no progress to show.
  await expect(page.getByRole("progressbar")).toHaveCount(0);

  await planCard(page, NEURAL.title).getByRole("link", { name: NEURAL.title }).click();
  await expect(page).toHaveURL(`/study-plans/${NEURAL.slug}`);
  await expect(page).toHaveTitle(`${NEURAL.title} · TensorDojo`);
  await expect(page.getByRole("heading", { level: 1, name: NEURAL.title })).toBeVisible();
  await expectSections(page, NEURAL_SECTIONS);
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

test("solving sigmoid with the real judge moves the plan's progress on", async ({ page }) => {
  // Grading starts a real judge run; give the whole journey room.
  test.setTimeout(180_000);
  await signUp(page, "/problems/sigmoid");

  // Before solving, a new user has nothing solved anywhere.
  await page.goto("/study-plans");
  await expect(
    planCard(page, NEURAL.title).getByRole("progressbar", { name: `${NEURAL.title} progress` }),
  ).toHaveAttribute("aria-valuetext", "0 of 5 solved");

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
  ).toHaveAttribute("aria-valuetext", "1 of 5 solved");
  await expect(planCard(page, NEURAL.title)).toContainText("1 of 5 solved");
  await expect(
    planCard(page, NUMPY.title).getByRole("progressbar", { name: `${NUMPY.title} progress` }),
  ).toHaveAttribute("aria-valuetext", "0 of 6 solved");
  await expectNoAxeViolations(page);

  // The plan: progress, the tick on sigmoid, and Continue at the next unsolved problem.
  await page.goto(`/study-plans/${NEURAL.slug}`);
  await expect(page.getByRole("progressbar", { name: `${NEURAL.title} progress` })).toHaveAttribute(
    "aria-valuetext",
    "1 of 5 solved",
  );
  const activations = main(page).getByRole("region", { name: "Activations" });
  await expect(activations.getByRole("listitem").first()).toContainText("Solved");
  await expect(activations.getByRole("listitem").nth(1)).toContainText("Not solved");
  await expect(main(page).getByRole("link", { name: "Continue" })).toHaveAttribute(
    "href",
    "/problems/leaky-relu",
  );
  await expect(main(page)).toContainText("Up next: ReLU and Leaky ReLU");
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

test("a topic page lists exactly the problems with that tag", async ({ page }) => {
  await page.goto("/problem-list");
  await expect(page.getByRole("heading", { level: 1, name: "Topics" })).toBeVisible();
  const topic = main(page).getByRole("link", { name: /^Activation functions/ });
  await expect(topic).toContainText("3 problems");
  await topic.click();

  await expect(page).toHaveURL("/problem-list/activation-functions");
  await expect(page).toHaveTitle("Activation functions problems · TensorDojo");
  await expect(page.getByRole("heading", { level: 1, name: "Activation functions" })).toBeVisible();
  await expect(main(page).locator("tbody tr a")).toHaveText(ACTIVATION_TITLES);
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
