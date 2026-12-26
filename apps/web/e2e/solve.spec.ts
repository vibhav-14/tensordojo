import type { Page } from "@playwright/test";
import type { ProblemListDto } from "@tensordojo/shared";
import { E2E_API_URL, E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, test } from "./fixtures";

// Phase A end to end, with nothing mocked: the real API and database, and the real judge
// grading real code. Sign up, solve a problem, see it ticked in the catalogue.

const randomOctet = () => 1 + Math.floor(Math.random() * 254);

test.beforeEach(async ({ page }) => {
  const ip = `10.${randomOctet()}.${randomOctet()}.${randomOctet()}`;
  await page.setExtraHTTPHeaders({ [E2E_CLIENT_IP_HEADER]: ip });
});

const CORRECT = [
  "import numpy as np",
  "",
  "def sigmoid(x):",
  "    return (1 / (1 + np.exp(-np.asarray(x, dtype=float)))).tolist()",
  "",
].join("\n");

// Wrong for every non-zero input: passes the zero case, fails the rest.
const WRONG = ["def sigmoid(x):", "    return 0.5", ""].join("\n");

const editor = (page: Page) => page.getByRole("textbox", { name: "Solution code" });

async function setCode(page: Page, code: string) {
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
}

test("sign up, solve sigmoid against the real judge, and see it ticked", async ({
  page,
  request,
}) => {
  // Grading starts real sandboxes; give the whole journey room.
  test.setTimeout(180_000);
  const email = `solve-${Date.now()}-${test.info().workerIndex}@example.com`;

  await page.goto(`/auth?mode=signup&redirect=${encodeURIComponent("/problems/sigmoid")}`);
  await page.getByLabel("Name", { exact: true }).fill("Ada Solver");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL("/problems/sigmoid");
  await expect(editor(page)).toBeVisible();

  const banner = page.locator("#workspace-verdict");

  // A wrong answer: the public case it gets wrong is shown, hidden tests only as pass/fail.
  await setCode(page, WRONG);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(banner.getByRole("img", { name: "Verdict: Wrong answer" })).toBeVisible({
    timeout: 60_000,
  });
  const hidden = page.getByRole("list", { name: "Hidden tests" });
  await expect(hidden).toContainText("Hidden test 1");
  await expect(page.getByText("Solved", { exact: true })).toHaveCount(0);

  // Run the public cases with a correct solution, then submit it.
  await setCode(page, CORRECT);
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(banner.getByRole("img", { name: "Verdict: Accepted" })).toBeVisible({
    timeout: 60_000,
  });

  await page.getByRole("button", { name: "Submit" }).click();
  await expect(banner).toContainText("First solve!", { timeout: 60_000 });
  // Catches: the block never falling into place beside the verdict.
  await expect(banner.locator(".iso-drop").first()).toBeVisible();
  await expect(banner.getByRole("img", { name: "Verdict: Accepted" })).toBeVisible();
  await expect(page.getByText("Solved", { exact: true })).toBeVisible();

  // Both submissions are in the history, newest first.
  await page.getByRole("tab", { name: "Submissions" }).click();
  const history = page.getByRole("tabpanel", { name: "Submissions" });
  await expect(history.getByRole("img", { name: "Verdict: Accepted" })).toBeVisible();
  await expect(history.getByRole("img", { name: "Verdict: Wrong answer" })).toBeVisible();

  // The catalogue shows the tick for this user.
  const res = await request.get(`${E2E_API_URL}/api/problems`);
  const { total } = ((await res.json()) as { data: ProblemListDto }).data;
  await page.goto("/problems");
  await expect(page.locator("#main").getByText(`1 / ${total} solved`)).toBeVisible();
  // Searched for, because the catalogue is longer than one page.
  await page.goto("/problems?q=sigmoid");
  const row = page.getByRole("row", { name: /Sigmoid Activation/ });
  await expect(row.getByText("Solved", { exact: true })).toBeVisible();
});
