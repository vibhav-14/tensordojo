import type { Page } from "@playwright/test";
import { E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, test } from "./fixtures";

// A program problem end to end, with nothing mocked: the real API and database, and the real
// judge running a real Python program on stdin (local-unsafe here, the Docker sandbox in CI).

const randomOctet = () => 1 + Math.floor(Math.random() * 254);

test.beforeEach(async ({ page }) => {
  const ip = `10.${randomOctet()}.${randomOctet()}.${randomOctet()}`;
  await page.setExtraHTTPHeaders({ [E2E_CLIENT_IP_HEADER]: ip });
});

const CORRECT = [
  "import sys",
  "data = sys.stdin.read().split()",
  "n = int(data[0])",
  "print('\\n'.join(str(int(data[1 + 2 * i]) + int(data[2 + 2 * i])) for i in range(n)))",
  "",
].join("\n");

// Subtracts instead of adding: right only when every b is zero.
const WRONG = CORRECT.replace("+ int(data[2", "- int(data[2");

const editor = (page: Page) => page.getByRole("textbox", { name: "Solution code" });

async function setCode(page: Page, code: string) {
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
}

test("solve sum-of-pairs in Python against the real judge", async ({ page }) => {
  test.setTimeout(180_000);
  const email = `program-${Date.now()}-${test.info().workerIndex}@example.com`;

  await page.goto(`/auth?mode=signup&redirect=${encodeURIComponent("/problems/sum-of-pairs")}`);
  await page.getByLabel("Name", { exact: true }).fill("Ada Programmer");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL("/problems/sum-of-pairs");
  await expect(editor(page)).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Language" })).toHaveValue("python");
  await expect(page.getByLabel("Input (stdin) for case 1")).toContainText("1 2");

  const banner = page.locator("#workspace-verdict");

  // A wrong answer: the first failing test is named, hidden tests show only a status.
  await setCode(page, WRONG);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(banner.getByRole("img", { name: "Verdict: Wrong answer" })).toBeVisible({
    timeout: 60_000,
  });
  await expect(banner).toContainText("Failed on test 1");
  await expect(page.getByLabel("Expected output")).toContainText("3");
  await expect(page.getByRole("list", { name: "Hidden tests" })).toContainText("Hidden test 1");

  // Run the public cases with a correct program, then submit it.
  await setCode(page, CORRECT);
  await page.getByRole("button", { name: "Run" }).click();
  await expect(banner.getByRole("img", { name: "Verdict: Accepted" })).toBeVisible({
    timeout: 60_000,
  });
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(banner).toContainText("First solve!", { timeout: 60_000 });
  await expect(page.getByText("Solved", { exact: true })).toBeVisible();
});
