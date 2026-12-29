import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, forgive, test } from "./fixtures";

// Profiles, settings and the leaderboard against the real API, database and judge.

const PASSWORD = "correct horse battery";
const NAME = "Ada Profiler";
const randomOctet = () => 1 + Math.floor(Math.random() * 254);
const randomIp = () => `10.${randomOctet()}.${randomOctet()}.${randomOctet()}`;
// Review artefacts for humans; the folder is gitignored.
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));

const CORRECT_SIGMOID = [
  "import numpy as np",
  "",
  "def sigmoid(x):",
  "    return (1 / (1 + np.exp(-np.asarray(x, dtype=float)))).tolist()",
  "",
].join("\n");

const DAY_MS = 86_400_000;
/** The heatmap's wording for the UTC day `daysAgo` days before today. */
const dayLabel = (daysAgo = 0) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.now() - daysAgo * DAY_MS));

const uniqueName = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${test.info().workerIndex}${randomOctet()}`;

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ [E2E_CLIENT_IP_HEADER]: randomIp() });
});

async function signUp(page: Page, redirect: string) {
  await page.goto(`/auth?mode=signup&redirect=${encodeURIComponent(redirect)}`);
  await page.getByLabel("Name", { exact: true }).fill(NAME);
  await page.getByLabel("Email", { exact: true }).fill(`${uniqueName("profile")}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(redirect);
}

// Scoped to the page content: Next's route announcer is also an alert.
const formError = (page: Page) => page.getByRole("main").getByRole("alert");

async function chooseUsername(page: Page, username: string) {
  await page.getByLabel("Username", { exact: true }).fill(username);
  await page.getByRole("button", { name: /^(Choose|Change) username$/ }).click();
}

/** A second visitor in their own browser context, with their own client address. */
async function newVisitor(browser: Browser) {
  const context = await browser.newContext({
    extraHTTPHeaders: { [E2E_CLIENT_IP_HEADER]: randomIp() },
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`${m.text()} ${m.location().url}`);
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return { context, page, errors };
}

async function setTheme(page: Page, theme: "dark" | "light") {
  await page.evaluate((t) => localStorage.setItem("tensordojo-theme", t), theme);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

test("choose a username, solve a problem, and see it on the profile and leaderboard", async ({
  page,
  browser,
}) => {
  // Grading starts real sandboxes; give the whole journey room.
  test.setTimeout(180_000);
  const username = uniqueName("ada");

  await signUp(page, "/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  // Rules are checked while typing, before anything is sent.
  await page.getByLabel("Username", { exact: true }).fill("ad--a");
  await expect(formError(page)).toHaveText("Hyphens cannot come two in a row.");
  await chooseUsername(page, username.toUpperCase());
  const profileLink = page.getByRole("link", { name: `/profiles/${username}` });
  await expect(profileLink).toBeVisible();

  // Someone else cannot take the same name, whatever its case.
  const rival = await newVisitor(browser);
  await signUp(rival.page, "/settings");
  await chooseUsername(rival.page, username);
  await expect(formError(rival.page)).toHaveText("That username is taken. Please choose another.");
  const unexpected = rival.errors.filter((e) => !/status of 409 .*\/api\/me\/username/.test(e));
  expect(unexpected, "console errors on the rival's page").toEqual([]);
  await rival.context.close();

  // Solve sigmoid through the real judge.
  await page.goto("/problems/sigmoid");
  const editor = page.getByRole("textbox", { name: "Solution code" });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(CORRECT_SIGMOID);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.locator("#workspace-verdict")).toContainText("First solve!", {
    timeout: 60_000,
  });

  // The account menu leads to the profile.
  await page.getByRole("button", { name: `Account menu for ${NAME}` }).click();
  await page.getByRole("menuitem", { name: "Your profile" }).click();
  await expect(page).toHaveURL(`/profiles/${username}`);
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  const main = page.getByRole("main");
  await expect(main.getByText(`@${username}`, { exact: true })).toBeVisible();
  // The Easy row of the solved card (recent solves also say "Easy", but carry no "/").
  const easy = main.getByRole("listitem").filter({ hasText: /^Easy\d+ \/ \d+$/ });
  await expect(easy).toContainText(/^Easy1 \/ \d+$/);
  const todayCell = page.getByRole("gridcell", {
    name: `1 submission, 1 accepted on ${dayLabel()}`,
  });
  await expect(todayCell).toBeVisible();
  await expect(page.getByRole("link", { name: "Sigmoid Activation" })).toHaveAttribute(
    "href",
    "/problems/sigmoid",
  );

  // Keyboard: today's cell is the grid's tab stop, and the left arrow moves a week back.
  await expect(todayCell).toHaveAttribute("tabindex", "0");
  await todayCell.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(
    page.getByRole("gridcell", { name: `No submissions on ${dayLabel(7)}` }),
  ).toBeFocused();

  await setTheme(page, "dark");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}profile-dark-1280.png`, fullPage: true });

  // The leaderboard lists the user, highlighted as the viewer.
  await page.goto("/leaderboard");
  const row = page.getByRole("row", { name: new RegExp(`@${username}`) });
  await expect(row).toBeVisible();
  await expect(row.getByText("You", { exact: true })).toBeVisible();
  await expect(row.getByRole("link")).toHaveAttribute("href", `/profiles/${username}`);

  await setTheme(page, "light");
  await page.setViewportSize({ width: 360, height: 800 });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}leaderboard-light-360.png`, fullPage: true });

  // An anonymous visitor can view the profile too.
  const visitor = await newVisitor(browser);
  await visitor.page.goto(`/profiles/${username}`);
  await expect(visitor.page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  await expect(
    visitor.page.getByRole("gridcell", { name: `1 submission, 1 accepted on ${dayLabel()}` }),
  ).toBeVisible();
  expect(visitor.errors, "console errors on the visitor's page").toEqual([]);
  await visitor.context.close();
});

test("settings sends visitors to sign in and back", async ({ page }) => {
  await page.goto("/settings");
  await expect(page).toHaveURL("/auth?redirect=%2Fsettings");
});

test("a signed-in user without a username is invited onto the leaderboard", async ({ page }) => {
  await signUp(page, "/leaderboard");
  await expect(page.getByText("You're not on the leaderboard yet")).toBeVisible();
  await page.getByRole("button", { name: `Account menu for ${NAME}` }).click();
  await page.getByRole("menuitem", { name: "Your profile" }).click();
  await expect(page).toHaveURL("/settings");
});

test("an unknown profile says so", async ({ page, consoleErrors }) => {
  await page.goto("/profiles/no-such-learner-here");
  await expect(page.getByRole("heading", { name: "We could not find that profile" })).toBeVisible();
  // The browser logs the API's 404 itself.
  await forgive(consoleErrors, "/api/profiles/no-such-learner-here");
});

for (const theme of ["dark", "light"] as const) {
  test(`no WCAG A/AA violations on a profile and the leaderboard in ${theme} theme`, async ({
    page,
  }) => {
    const username = uniqueName("axe");
    await signUp(page, "/settings");
    await chooseUsername(page, username);
    await expect(page.getByRole("link", { name: `/profiles/${username}` })).toBeVisible();

    for (const path of [`/profiles/${username}`, "/leaderboard"]) {
      await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(
        results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
        `axe violations on ${path}`,
      ).toEqual([]);
    }
  });
}
