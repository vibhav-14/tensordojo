import type { Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { E2E_API_URL, E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, test } from "./fixtures";

// Tensor Competes end to end, with nothing mocked: register for the contest the API's start-up
// creates around the suite's start (apps/api/scripts/e2e-contest.ts), solve a function-style
// problem against the real judge, and find yourself on the live scoreboard.

const CONTEST = "/compete/e2e-running-round";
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

const WRONG = ["def sigmoid(x):", "    return 0.5", ""].join("\n");

const editor = (page: Page) => page.getByRole("textbox", { name: "Solution code" });

async function setCode(page: Page, code: string) {
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
}

async function signUp(page: Page, name: string) {
  const email = `compete-${Date.now()}-${test.info().workerIndex}@example.com`;
  await page.goto(`/auth?mode=signup&redirect=${encodeURIComponent(CONTEST)}`);
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(CONTEST);
}

test("register, solve a problem in a running contest, and appear on the scoreboard", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const name = `Contestant ${Date.now()}`;
  const username = `contestant-${Date.now() % 1_000_000_000}-${test.info().workerIndex}`;

  // The contest is listed as running.
  await page.goto("/compete");
  const running = page.getByRole("region", { name: "Running" });
  await expect(running.getByRole("link", { name: "E2E Running Round" })).toBeVisible();

  await signUp(page, name);
  await expect(page.getByRole("timer")).toContainText("Ends in");
  // The scoreboard shows entrants by username, so registering asks for one first.
  await expect(page.getByRole("link", { name: "Choose a username" })).toBeVisible();
  const chosen = await page.request.patch(`${E2E_API_URL}/api/me/username`, {
    data: { username },
  });
  expect(chosen.ok()).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: "Register for E2E Running Round" }).click();
  await expect(page.getByText("Registered", { exact: true })).toBeVisible();

  // Open problem A: the normal workspace, with the contest bar above it.
  await page.getByRole("link", { name: "Sigmoid Activation" }).click();
  await expect(page).toHaveURL(`${CONTEST}/A`);
  await expect(page.getByRole("timer")).toContainText("Ends in");
  const banner = page.locator("#workspace-verdict");

  // A wrong attempt first (it costs 20 penalty minutes once solved), then the right one.
  await setCode(page, WRONG);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(banner.getByRole("img", { name: "Verdict: Wrong answer" })).toBeVisible({
    timeout: 60_000,
  });
  await setCode(page, CORRECT);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(banner.getByRole("img", { name: "Verdict: Accepted" })).toBeVisible({
    timeout: 60_000,
  });

  // Back on the contest page: A is solved, and the scoreboard lists us with one solve.
  await page
    .getByRole("link", { name: /E2E Running Round/ })
    .first()
    .click();
  await expect(page).toHaveURL(CONTEST);
  const board = page.getByRole("table", { name: /Scoreboard/ });
  const row = board.getByRole("row").filter({ hasText: `@${username}` });
  await expect(row).toBeVisible();
  await expect(board).not.toContainText(name);
  await expect(row.getByText(/Problem A: solved at minute \d+ in 2 attempts/)).toBeAttached();
  await expect(row.getByRole("cell").nth(2)).toHaveText("1");

  const problems = page.getByRole("table", { name: "Problems in contest order" });
  await expect(problems.getByRole("row").filter({ hasText: "Sigmoid Activation" })).toContainText(
    "Solved",
  );
});

test("the contest pages pass an accessibility scan and fit a 360 px screen", async ({ page }) => {
  for (const path of ["/compete", CONTEST]) {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const { overflow, culprits } = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      // Name the elements that stick out, so a failure says what to fix.
      const culprits = [...document.querySelectorAll("body *")]
        .filter((el) => el.getBoundingClientRect().right > width + 0.5)
        .slice(0, 8)
        .map((el) => {
          const rect = el.getBoundingClientRect();
          const text = (el.textContent ?? "").trim().slice(0, 40);
          return `${el.tagName.toLowerCase()}.${el.className} right=${Math.round(rect.right)} "${text}"`;
        });
      return { overflow: document.documentElement.scrollWidth - width, culprits };
    });
    expect(overflow, `${path} scrolls sideways:\n${culprits.join("\n")}`).toBeLessThanOrEqual(0);
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.reload();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations, `${path} in ${scheme}`).toEqual([]);
    }
  }
});
