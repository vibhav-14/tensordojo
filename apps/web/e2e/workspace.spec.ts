import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { Page, Request } from "@playwright/test";
import type { RunResultDto, SubmitResultDto } from "@tensordojo/shared";
import { expect, test } from "./fixtures";

// The problem detail comes from the real API (server-side, seeded catalogue). Run, submit and
// submissions are mocked in the browser: the API on this branch does not serve them yet.

const PASSWORD = "correct horse battery";
const SOLUTION = [
  "import numpy as np",
  "",
  "def sigmoid(x):",
  "    return (1 / (1 + np.exp(-np.asarray(x, dtype=float)))).tolist()",
  "",
].join("\n");

const ACCEPTED_RUN: RunResultDto = {
  verdict: "accepted",
  passed: 3,
  total: 3,
  runtimeMs: 21,
  stderr: "",
  cases: [1, 2, 3].map((n) => ({
    id: `test-${n}`,
    name: `Example ${n}`,
    status: "passed",
    inputs: { x: n },
    actual: 0.5,
    expected: 0.5,
    stdout: "",
    error: null,
    runtimeMs: 7,
    hidden: false,
  })),
};

const ACCEPTED_SUBMIT: SubmitResultDto = {
  ...ACCEPTED_RUN,
  cases: [
    ...ACCEPTED_RUN.cases,
    {
      id: "hidden-1",
      name: "Hidden test 1",
      status: "passed",
      inputs: null,
      actual: null,
      expected: null,
      stdout: "",
      error: null,
      runtimeMs: 6,
      hidden: true,
    },
  ],
  total: 4,
  passed: 4,
  submissionId: "sub-1",
  firstSolve: true,
};

const SOFTMAX_WRONG_ANSWER: RunResultDto = {
  verdict: "wrong_answer",
  passed: 1,
  total: 2,
  runtimeMs: 18,
  stderr: "",
  cases: [
    {
      id: "test-1",
      name: "small 1-D vector",
      status: "failed",
      inputs: { logits: [1, 2, 3] },
      expected: [0.09003057317038046, 0.24472847105479764, 0.6652409557748218],
      actual: [0.09003057317038046, 0.3333333333333333, 0.6652409557748218],
      stdout: "row sums: [1.09]\n",
      error: null,
      runtimeMs: 9,
      hidden: false,
    },
    {
      id: "test-2",
      name: "equal logits give a uniform distribution",
      status: "passed",
      inputs: { logits: [0.5, 0.5, 0.5, 0.5] },
      expected: [0.25, 0.25, 0.25, 0.25],
      actual: [0.25, 0.25, 0.25, 0.25],
      stdout: "",
      error: null,
      runtimeMs: 9,
      hidden: false,
    },
  ],
};

/**
 * Answers one cross-origin API path in the browser, CORS preflight included, as the real API
 * would. `data` may depend on the request, so a test can check what was sent.
 */
async function mockApi(page: Page, path: string, data: unknown | ((r: Request) => unknown)) {
  await page.route(`**${path}`, async (route) => {
    const request = route.request();
    const headers = {
      "access-control-allow-origin": request.headers()["origin"] ?? "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type, accept",
      "access-control-allow-methods": "GET, POST, OPTIONS",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const body = typeof data === "function" ? data(request) : data;
    await route.fulfill({
      status: 200,
      headers,
      contentType: "application/json",
      body: JSON.stringify({ status: "success", data: body }),
    });
  });
}

const editor = (page: Page) => page.getByRole("textbox", { name: "Solution code" });

/** Opens a problem and waits for the client-only editor, which mounts after hydration. */
async function openProblem(page: Page, slug: string) {
  await page.goto(`/problems/${slug}`);
  await expect(editor(page)).toBeVisible();
}

/** Replaces the editor's code as a paste would, without CodeMirror's auto-indent. */
async function setCode(page: Page, code: string) {
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
}

function uniqueEmail() {
  return `ws-${Date.now()}-${test.info().workerIndex}-${test.info().repeatEachIndex}@example.com`;
}

/** Creates a fresh account through the UI and lands back on the problem. */
async function signUpAndReturn(page: Page, slug: string) {
  await page.goto(`/auth?mode=signup&redirect=${encodeURIComponent(`/problems/${slug}`)}`);
  await page.getByLabel("Name", { exact: true }).fill("Grace Solver");
  await page.getByLabel("Email", { exact: true }).fill(uniqueEmail());
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(`/problems/${slug}`);
  await expect(editor(page)).toBeVisible();
}

test("opens a problem from the catalogue with its statement and starter code", async ({ page }) => {
  await page.goto("/problems");
  await page.getByRole("link", { name: "Sigmoid Activation" }).click();
  await expect(page).toHaveURL(/\/problems\/sigmoid$/);
  await expect(page).toHaveTitle(/Sigmoid Activation/);
  await expect(page.getByRole("heading", { level: 1, name: "Sigmoid Activation" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Function signature" })).toBeVisible();
  await expect(editor(page)).toContainText("def sigmoid(x: float | list) -> float | list:");
  await expect(page.getByRole("tab", { name: "Case 1" })).toBeVisible();
});

// The status is 200, not 404: the loading boundary has already streamed the shell by the time
// the page finds out, so Next can only swap in the not-found UI (and mark it noindex).
test("an unknown problem shows the not-found page", async ({ page }) => {
  await page.goto("/problems/no-such-problem");
  await expect(page.getByRole("heading", { name: "We could not find that problem" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse problems" })).toHaveAttribute(
    "href",
    "/problems",
  );
});

test("sign up from the prompt, run, add a bad custom case, submit and keep the code", async ({
  page,
}) => {
  const runBodies: unknown[] = [];
  await mockApi(page, "/api/problems/sigmoid/run", (request: Request) => {
    runBodies.push(request.postDataJSON());
    return ACCEPTED_RUN;
  });
  await mockApi(page, "/api/problems/sigmoid/submit", ACCEPTED_SUBMIT);
  await mockApi(page, "/api/problems/sigmoid/submissions", []);

  // Signed out: Run explains why it cannot run yet.
  await openProblem(page, "sigmoid");
  await page.getByRole("button", { name: "Run" }).click();
  const prompt = page.getByRole("dialog", { name: "Sign in to run your code" });
  await expect(prompt).toBeVisible();
  expect(runBodies).toEqual([]);

  // A new account brings the visitor straight back to the problem.
  await prompt.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL("/auth?mode=signup&redirect=%2Fproblems%2Fsigmoid");
  await page.getByLabel("Name", { exact: true }).fill("Grace Solver");
  await page.getByLabel("Email", { exact: true }).fill(uniqueEmail());
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL("/problems/sigmoid");

  // Ctrl+Enter runs the public cases with the code in the editor.
  await setCode(page, SOLUTION);
  await page.keyboard.press("ControlOrMeta+Enter");
  const banner = page.locator("#workspace-verdict");
  await expect(banner).toBeFocused();
  await expect(banner.getByRole("img", { name: "Verdict: Accepted" })).toBeVisible();
  await expect(banner).toContainText("3 / 3 passed");
  expect(runBodies).toEqual([{ code: SOLUTION }]);

  // A custom case with the wrong keys is caught before it is sent.
  await page.getByRole("tab", { name: "Test cases" }).click();
  await page.getByRole("button", { name: "+ Add custom case" }).click();
  const custom = page.getByRole("textbox", { name: /Inputs for custom case 1/ });
  await custom.fill('{"z": [1, 2]}');
  await expect(custom).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText('Missing "x". Unexpected "z".')).toBeVisible();

  // Submit grades everything and celebrates the first solve.
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(banner).toContainText("First solve!");
  await expect(banner).toContainText("4 / 4 passed");
  await expect(page.getByRole("list", { name: "Hidden tests" })).toContainText(
    "Hidden test 1 — passed",
  );
  await expect(page.getByText("Solved", { exact: true })).toBeVisible();

  // The code outlives a reload.
  await page.reload();
  await expect(editor(page)).toContainText("np.exp(-np.asarray(x, dtype=float))");
});

test("at 375 px the Statement and Code tabs keep the editor's code", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/problems/sigmoid");
  await expect(page.getByRole("heading", { level: 1, name: "Sigmoid Activation" })).toBeVisible();

  await page.getByRole("tab", { name: "Code" }).click();
  await expect(editor(page)).toBeVisible();
  await setCode(page, "kept = True\n");
  await expect(page.getByRole("button", { name: "Run" })).toBeInViewport();
  await editor(page).evaluate((el) => el.setAttribute("data-original-instance", ""));

  await page.getByRole("tab", { name: "Statement" }).click();
  await expect(editor(page)).toBeHidden();
  await page.getByRole("tab", { name: "Code" }).click();
  await expect(editor(page)).toHaveAttribute("data-original-instance", "");
  await expect(editor(page)).toContainText("kept = True");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "page wider than the viewport").toBeLessThanOrEqual(0);
});

// Review artefacts for humans, not visual-regression baselines; the folder is gitignored.
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(
    results.violations.map((v) => `${v.id} (${v.nodes.map((n) => n.target).join(" ; ")})`),
    "axe violations",
  ).toEqual([]);
}

// One account for all three checks: the auth API allows three sign-ups per ten seconds, and
// the whole suite shares that budget.
test("with a wrong answer showing: screenshot at 1280 px dark, no WCAG A/AA violations in either theme", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("tensordojo-theme", "dark"));
  await page.setViewportSize({ width: 1280, height: 860 });
  await mockApi(page, "/api/problems/stable-softmax/run", SOFTMAX_WRONG_ANSWER);
  await signUpAndReturn(page, "stable-softmax");
  await page.getByRole("button", { name: "Run" }).click();
  await expect(page.getByText("Differs at index 1")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}workspace-dark-1280.png`, animations: "disabled" });
  await expectNoAxeViolations(page);

  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expectNoAxeViolations(page);
});

test("screenshot workspace-light-375, statement and code", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tensordojo-theme", "light"));
  await page.setViewportSize({ width: 375, height: 812 });
  // Below 768 px the statement shows first and the editor waits behind the Code tab.
  await page.goto("/problems/stable-softmax");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}workspace-light-375.png`, animations: "disabled" });
  await page.getByRole("tab", { name: "Code" }).click();
  await expect(editor(page)).toBeVisible();
  await page.screenshot({ path: `${outDir}workspace-light-375-code.png`, animations: "disabled" });
});
