import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { Page, Request } from "@playwright/test";
import type { RunResultDto, SubmitResultDto } from "@tensordojo/shared";
import { E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, test } from "./fixtures";

// The problem detail comes from the real API (server-side, seeded catalogue). Run, submit and
// submissions are mocked in the browser, so the tests need no judge and can stage any outcome,
// failures included.

const randomOctet = () => 1 + Math.floor(Math.random() * 254);

// A fresh client address per test, so sign-ups do not share the auth API's rate-limit bucket
// (see E2E_CLIENT_IP_HEADER in playwright.config.ts).
test.beforeEach(async ({ page }) => {
  const ip = `10.${randomOctet()}.${randomOctet()}.${randomOctet()}`;
  await page.setExtraHTTPHeaders({ [E2E_CLIENT_IP_HEADER]: ip });
});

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

interface Reply {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
}

const success = (data: unknown): Reply => ({ status: 200, body: { status: "success", data } });
const apiError = (
  status: number,
  code: string,
  message: string,
  headers?: Record<string, string>,
): Reply => ({ status, body: { status: "error", code, message }, headers });

/**
 * Answers one cross-origin API path in the browser, CORS preflight included, as the real API
 * would. The reply may depend on the request (a test can check what was sent) and may arrive
 * late; a reply to a request the page has since aborted is dropped.
 */
async function mockApi(page: Page, path: string, reply: (r: Request) => Reply | Promise<Reply>) {
  await page.route(`**${path}`, async (route) => {
    const request = route.request();
    const cors = {
      "access-control-allow-origin": request.headers()["origin"] ?? "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type, accept",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-expose-headers": "Retry-After",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const { status, body, headers } = await reply(request);
    await route
      .fulfill({
        status,
        headers: { ...cors, ...headers },
        contentType: "application/json",
        body: JSON.stringify(body),
      })
      .catch((error: unknown) => {
        if (!request.failure()) throw error;
      });
  });
}

/** The browser logs every non-2xx response as a console error; drop the ones a test staged. */
function forgiveStagedStatuses(consoleErrors: string[], path: string) {
  const staged = new RegExp(`status of (401|429|502) .*${path}`);
  const kept = consoleErrors.filter((error) => !staged.test(error));
  consoleErrors.splice(0, consoleErrors.length, ...kept);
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
  await page.goto("/problems?q=sigmoid");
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
  await mockApi(page, "/api/problems/sigmoid/run", (request) => {
    runBodies.push(request.postDataJSON());
    return success(ACCEPTED_RUN);
  });
  await mockApi(page, "/api/problems/sigmoid/submit", () => success(ACCEPTED_SUBMIT));
  await mockApi(page, "/api/problems/sigmoid/submissions", () => success([]));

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
  // The block has landed: a half-faded one would fail the contrast check.
  await expect(banner.locator(".iso-drop").first()).toHaveCSS("opacity", "1");
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: /Switch to (light|dark) theme/ }).click();
  await expectNoAxeViolations(page);

  // Catches: the tower beside the verdict widening a small phone's page.
  await page.setViewportSize({ width: 320, height: 640 });
  await page.getByRole("tab", { name: "Code" }).click();
  await expect(banner).toBeVisible();
  for (const element of [page.locator("html"), banner]) {
    const extra = await element.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(extra, "wider than its space at 320 px").toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1280, height: 800 });

  // The code outlives a reload.
  await page.reload();
  await expect(editor(page)).toContainText("np.exp(-np.asarray(x, dtype=float))");
});

test("maps rate limits, outages, judge errors and expired sessions to what to do next", async ({
  page,
  consoleErrors,
}) => {
  const replies: Reply[] = [
    apiError(429, "RATE_LIMITED", "Too many runs.", { "Retry-After": "7" }),
    apiError(502, "INTERNAL", "Judge unavailable"),
    success({
      ...ACCEPTED_RUN,
      verdict: "internal_error",
      passed: 0,
      cases: [],
      stderr: "The judge restarted. Try again.",
    }),
    apiError(401, "AUTH_REQUIRED", "Sign in first"),
  ];
  await mockApi(page, "/api/problems/sigmoid/run", () => replies.shift()!);
  await signUpAndReturn(page, "sigmoid");
  const banner = page.locator("#workspace-verdict");

  await page.getByRole("button", { name: "Run" }).click();
  await expect(banner).toContainText("You can run again in 7 seconds.");

  await page.getByRole("button", { name: "Run" }).click();
  await expect(banner).toContainText("The judge is unavailable");
  await banner.getByRole("button", { name: "Try again" }).click();

  await expect(banner).toContainText("Judge error");
  await expect(banner).toContainText("The judge restarted. Try again.");
  await banner.getByRole("button", { name: "Retry" }).click();

  await expect(banner).toContainText("Sign in to keep going");
  await expect(banner.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/auth?redirect=%2Fproblems%2Fsigmoid",
  );
  expect(replies).toEqual([]);
  forgiveStagedStatuses(consoleErrors, "/api/problems/sigmoid/run");
});

test("running again aborts the run still in flight", async ({ page }) => {
  let secondArrived: () => void = () => {};
  const second = new Promise<void>((resolve) => (secondArrived = resolve));
  let calls = 0;
  await mockApi(page, "/api/problems/sigmoid/run", async () => {
    calls += 1;
    if (calls === 1) {
      await second;
      return success(ACCEPTED_RUN);
    }
    secondArrived();
    return success({ ...ACCEPTED_RUN, verdict: "wrong_answer", passed: 2 });
  });
  await signUpAndReturn(page, "sigmoid");

  const firstFailed = page.waitForEvent("requestfailed", (r) => r.url().endsWith("/run"));
  await page.getByRole("button", { name: "Run" }).click();
  await expect(page.getByText("Running your code…")).toBeVisible();
  await page.getByRole("button", { name: "Run" }).click();

  expect((await firstFailed).failure()?.errorText).toBe("net::ERR_ABORTED");
  const banner = page.locator("#workspace-verdict");
  await expect(banner.getByRole("img", { name: "Verdict: Wrong answer" })).toBeVisible();
  await expect(banner).toContainText("2 / 3 passed");
});

test("reset to the starter code only after confirming", async ({ page }) => {
  await openProblem(page, "sigmoid");
  await setCode(page, "mine = 1\n");
  await page.getByRole("button", { name: "Reset" }).click();
  await page.getByRole("button", { name: "Keep my code" }).click();
  await expect(editor(page)).toContainText("mine = 1");

  await page.getByRole("button", { name: "Reset" }).click();
  const dialog = page.getByRole("dialog", { name: "Reset to the starter code?" });
  await dialog.getByRole("button", { name: "Reset code" }).click();
  await expect(editor(page)).toContainText("def sigmoid(x: float | list) -> float | list:");
  await expect(editor(page)).not.toContainText("mine = 1");

  await page.reload();
  await expect(editor(page)).toContainText("def sigmoid(x: float | list)");
  await expect(editor(page)).not.toContainText("mine = 1");
});

// Catches: the site footer below a full-height workspace adding a page scroll on desktop.
test("fills the window under the header at 1280 px with no footer and no page scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openProblem(page, "sigmoid");
  await expect(page.getByRole("contentinfo")).toBeHidden();
  const scroll = await page.evaluate(
    () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
  );
  expect(scroll, "page taller than the window").toBeLessThanOrEqual(0);

  await page.goto("/problems");
  await expect(page.getByRole("contentinfo")).toBeVisible();
});

async function expectNoPageOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "page wider than the viewport").toBeLessThanOrEqual(0);
}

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

  await expectNoPageOverflow(page);
});

// Catches: a table that breaks words in the middle to fit, cannot be scrolled from the keyboard,
// or stretches the page.
test("on a narrow screen a statement table keeps its words whole and scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/problems/index-candidates");
  const box = page.getByRole("group", { name: "Table" });
  await expect(box).toBeVisible();
  const brokenWords = await box.evaluate((element) => {
    const broken: string[] = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const word of node.textContent!.matchAll(/\w+/g)) {
        const range = document.createRange();
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
        if (lines.size > 1) broken.push(word[0]);
      }
    }
    return broken;
  });
  expect(brokenWords).toEqual([]);

  await expectNoPageOverflow(page);

  await box.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => box.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);

  // Wide enough for the whole table, the box is no longer a stop for the Tab key.
  await page.setViewportSize({ width: 700, height: 700 });
  await expect(box).toHaveCount(0);
  await expect(page.locator(".table-scroll")).not.toHaveAttribute("tabindex");
  await expectNoPageOverflow(page);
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

test("with a wrong answer showing: screenshot at 1280 px dark, no WCAG A/AA violations in either theme", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("tensordojo-theme", "dark"));
  await page.setViewportSize({ width: 1280, height: 860 });
  await mockApi(page, "/api/problems/stable-softmax/run", () => success(SOFTMAX_WRONG_ANSWER));
  await signUpAndReturn(page, "stable-softmax");
  await page.getByRole("button", { name: "Run" }).click();
  // The 5 s default races the result render when other suites load the machine.
  await expect(page.getByText("Differs at index 1")).toBeVisible({ timeout: 30_000 });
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
