import type { Page } from "@playwright/test";
import type { PracticeTestsDto } from "@tensordojo/shared";
import { E2E_API_URL, E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, test } from "./fixtures";

// A practice problem runs in the learner's browser: real Python, nothing mocked, no judge.
// (sigmoid is in the suite's running contest, so solve.spec covers the judge with it.)

const SLUG = "stable-softmax";
const CORRECT = [
  "import numpy as np",
  "",
  "def stable_softmax(logits):",
  "    x = np.asarray(logits, dtype=float)",
  "    e = np.exp(x - x.max(axis=-1, keepdims=True))",
  "    return (e / e.sum(axis=-1, keepdims=True)).tolist()",
  "",
].join("\n");
const ENDLESS = "def stable_softmax(logits):\n    while True:\n        pass\n";
const WANTS_NETWORK = [
  "def stable_softmax(logits):",
  "    import js",
  "    return js.fetch('/api/session')",
  "",
].join("\n");

const WANTS_JAVASCRIPT = [
  "def stable_softmax(logits):",
  "    import pyodide_js",
  "    return pyodide_js.runPython.constructor('return 1')()",
  "",
].join("\n");

const randomOctet = () => 1 + Math.floor(Math.random() * 254);
const editor = (page: Page) => page.getByRole("textbox", { name: "Solution code" });
const verdict = (page: Page, name: string) =>
  page.locator("#workspace-verdict").getByRole("img", { name: `Verdict: ${name}` });
const run = (page: Page) => page.getByRole("button", { name: "Run" }).click();

async function setCode(page: Page, code: string) {
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
}

test.beforeEach(async ({ page }) => {
  const ip = `10.${randomOctet()}.${randomOctet()}.${randomOctet()}`;
  await page.setExtraHTTPHeaders({ [E2E_CLIENT_IP_HEADER]: ip });
});

test("run without an account, then sign up, submit and see the solve", async ({ page }) => {
  test.setTimeout(120_000);
  const posts: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().includes("/api/problems/")) posts.push(r.url());
  });
  await page.goto(`/problems/${SLUG}`);
  await setCode(page, CORRECT);
  await run(page);
  await expect(verdict(page, "Accepted")).toBeVisible({ timeout: 60_000 });
  // Catches: practice code leaving the browser when only Run was pressed.
  expect(posts).toEqual([]);

  // A custom case is answered by the reference solution, here too.
  await page.getByRole("tab", { name: "Test cases" }).click();
  await page.getByRole("button", { name: "+ Add custom case" }).click();
  await page.getByRole("textbox", { name: /Inputs for custom case 1/ }).fill('{"logits": [7, 7]}');
  await run(page);
  await expect(page.locator("#workspace-verdict")).toContainText("1 / 1 passed", {
    timeout: 60_000,
  });
  await expect(page.getByLabel("Expected")).toContainText("0.5");

  await page.getByRole("button", { name: "Submit" }).click();
  const prompt = page.getByRole("dialog", { name: "Sign in to submit your code" });
  await prompt.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Ada Practice");
  await page
    .getByLabel("Email", { exact: true })
    .fill(`practice-${Date.now()}-${test.info().workerIndex}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(`/problems/${SLUG}`);
  await expect(editor(page)).toContainText("keepdims=True");

  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.locator("#workspace-verdict")).toContainText("First solve!", {
    timeout: 60_000,
  });
  await expect(page.getByRole("list", { name: "Hidden tests" })).toContainText("Hidden test 1");
  await page.getByRole("tab", { name: "Submissions" }).click();
  const history = page.getByRole("tabpanel", { name: "Submissions" });
  await expect(history.getByRole("img", { name: "Verdict: Accepted" })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Solved", { exact: true })).toBeVisible();
});

// Catches: an endless loop freezing the tab, or ruining the next run.
test("ends an endless loop, keeps the page alive, and runs the next attempt", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(`/problems/${SLUG}`);
  await setCode(page, ENDLESS);
  await run(page);
  await expect(page.getByText("Running your code…")).toBeVisible({ timeout: 60_000 });
  await page.getByRole("tab", { name: "Test cases" }).click();
  await expect(page.getByRole("button", { name: "+ Add custom case" })).toBeVisible();
  await page.getByRole("tab", { name: "Results" }).click();
  await expect(page.locator("#workspace-verdict")).toContainText("Time limit exceeded", {
    timeout: 30_000,
  });

  await setCode(page, CORRECT);
  await run(page);
  await expect(verdict(page, "Accepted")).toBeVisible({ timeout: 60_000 });
});

// Catches: code pasted from elsewhere calling our API as the signed-in learner.
test("the code cannot reach the network from Python", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(`/problems/${SLUG}`);
  await setCode(page, WANTS_NETWORK);
  await run(page);
  await expect(page.locator("#workspace-verdict")).toContainText("Runtime error", {
    timeout: 60_000,
  });
  await expect(page.locator("#workspace-console-body")).toContainText("AttributeError");

  // Python can get hold of JavaScript's Function; what it makes must not run.
  await setCode(page, WANTS_JAVASCRIPT);
  await run(page);
  await expect(page.locator("#workspace-console-body")).toContainText("EvalError", {
    timeout: 60_000,
  });
});

// Catches: the worker's policy missing or too wide, so that code which does reach JavaScript can
// use the learner's session, or send what it reads to another site.
test("JavaScript inside the Python worker can only load Python's own files", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(`/problems/${SLUG}`);
  const started = page.waitForEvent("worker");
  await setCode(page, CORRECT);
  await run(page);
  const worker = await started;
  await expect(verdict(page, "Accepted")).toBeVisible({ timeout: 60_000 });
  // The next run's worker: started, and still alive.
  const spare = page.workers().at(-1) ?? worker;
  const site = new URL(page.url()).origin;
  // As text, so that import() reaches the worker as it is.
  const reached = await spare.evaluate(`(async () => {
    const scope = Object.getPrototypeOf(Object.getPrototypeOf(self));
    const get = (url) => scope.fetch.call(self, url, { mode: "no-cors" });
    const attempts = {
      "our API": () => get("${site}/api/session"),
      "our API at its own address": () => get("${E2E_API_URL}/api/session"),
      "a page of ours": () => get("${site}/problems"),
      "another site": () => get("https://example.com/"),
      "a module of ours": () => import("${site}/_next/any.js"),
      "an inline module": () => import("data:text/javascript,export default 1"),
      "Python's own files": () => get("${site}/python/compare.py"),
      "Python's own module": () => import("${site}/python/engine.js"),
    };
    const open = [];
    for (const [name, attempt] of Object.entries(attempts)) {
      await attempt().then(() => open.push(name), () => {});
    }
    return open;
  })()`);
  expect(reached).toEqual(["Python's own files", "Python's own module"]);
});

// Catches: a contest page's policy, which stays when you go on to a practice problem from there,
// keeping Python from starting (see docs/contest-integrity.md).
test("Python starts under a contest page's security policy", async ({ page }) => {
  test.setTimeout(90_000);
  const response = await page.goto("/compete/e2e-running-round/A");
  expect(response!.headers()["content-security-policy"]).toContain("script-src 'self'");
  const first = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const worker = new Worker("/python/python.worker.js", { type: "module" });
        worker.onmessage = ({ data }) => resolve(data);
        worker.onerror = () => resolve("worker error");
      }),
  );
  expect(first).toEqual({ type: "ready" });
});

// Catches: the tests of a running contest's problem being served to browsers.
test("a problem of a running contest does not give out its tests", async ({ request }) => {
  const closed = await request.get(`${E2E_API_URL}/api/problems/sigmoid/tests`);
  expect(closed.status()).toBe(409);
  const open = await request.get(`${E2E_API_URL}/api/problems/${SLUG}/tests`);
  const { data } = (await open.json()) as { data: PracticeTestsDto };
  expect(data.cases.length).toBeGreaterThan(0);
});
