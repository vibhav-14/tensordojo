import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, test } from "./fixtures";

// Stars, notes and the problem of the day against the real API and database, nothing mocked.

const PASSWORD = "correct horse battery";
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));
// The same address playwright.config.ts starts the API on.
const API_URL = `http://localhost:${process.env.E2E_API_PORT ?? 4300}`;
const randomOctet = () => 1 + Math.floor(Math.random() * 254);

// A fresh client address per test, so sign-ups do not share the auth API's rate-limit bucket.
test.beforeEach(async ({ page }) => {
  const ip = `10.${randomOctet()}.${randomOctet()}.${randomOctet()}`;
  await page.setExtraHTTPHeaders({ [E2E_CLIENT_IP_HEADER]: ip });
});

function uniqueEmail() {
  const info = test.info();
  return `eng-${Date.now()}-${info.workerIndex}-${info.repeatEachIndex}-${randomOctet()}@example.com`;
}

/** Creates a fresh account through the UI and lands on `path`. */
async function signUp(page: Page, path: string) {
  await page.goto(`/auth?mode=signup&redirect=${encodeURIComponent(path)}`);
  await page.getByLabel("Name", { exact: true }).fill("Noor Starling");
  await page.getByLabel("Email", { exact: true }).fill(uniqueEmail());
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(path);
}

const setTheme = (page: Page, theme: "dark" | "light") =>
  page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);

const codeEditor = (page: Page) => page.getByRole("textbox", { name: "Solution code" });
const notesBox = (page: Page) => page.getByRole("textbox", { name: "Notes" });
const catalogueRow = (page: Page, title: string) =>
  page.getByRole("row").filter({ has: page.getByRole("link", { name: title, exact: true }) });

/** Waits for the star request the click sends, so a reload sees what was stored. */
async function toggleStar(page: Page, scope: Locator, from: "Star problem" | "Unstar problem") {
  const saved = page.waitForResponse(
    (r) => r.url().endsWith("/star") && ["PUT", "DELETE"].includes(r.request().method()),
  );
  await scope.getByRole("button", { name: from }).click();
  expect((await saved).ok()).toBe(true);
}

async function openProblem(page: Page, slug: string) {
  await page.goto(`/problems/${slug}`);
  await expect(codeEditor(page)).toBeVisible();
}

async function openNotes(page: Page) {
  await page.getByRole("tab", { name: "Notes" }).click();
  await expect(notesBox(page)).toBeVisible();
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(
    results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
    "axe violations",
  ).toEqual([]);
}

/** Writes a note with a bold line and a one-item list, and waits until it is saved. */
async function writeNote(page: Page) {
  await notesBox(page).click();
  await page.keyboard.press("ControlOrMeta+B");
  await page.keyboard.type("Subtract the row max");
  await page.keyboard.press("ControlOrMeta+B");
  await page.keyboard.press("Enter");
  await page.keyboard.type("- keepdims keeps the shapes aligned");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
}

test("stars from the catalogue and the workspace persist, show on /starred and unstar", async ({
  page,
}) => {
  await signUp(page, "/problems");
  const sigmoidRow = catalogueRow(page, "Sigmoid Activation");
  await toggleStar(page, sigmoidRow, "Star problem");
  await expect(sigmoidRow.getByRole("button", { name: "Unstar problem" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await openProblem(page, "stable-softmax");
  const actions = page.getByRole("group", { name: "Code actions" });
  await toggleStar(page, actions, "Star problem");

  await page.reload();
  await expect(actions.getByRole("button", { name: "Unstar problem" })).toBeVisible();
  await page.goto("/problems");
  await expect(sigmoidRow.getByRole("button", { name: "Unstar problem" })).toBeVisible();
  await expect(
    catalogueRow(page, "Numerically Stable Softmax").getByRole("button", {
      name: "Unstar problem",
    }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Starred problems" }).click();
  await expect(page).toHaveURL("/starred");
  const titles = page.locator("tbody tr a");
  await expect(titles).toHaveText(["Numerically Stable Softmax", "Sigmoid Activation"]);

  await toggleStar(page, catalogueRow(page, "Numerically Stable Softmax"), "Unstar problem");
  await expect(titles).toHaveText(["Sigmoid Activation"]);
  await page.reload();
  await expect(titles).toHaveText(["Sigmoid Activation"]);
});

test("a visitor opening /starred is sent to sign in and back", async ({ page }) => {
  await page.goto("/starred");
  await expect(page).toHaveURL(/\/auth\?redirect=(\/|%2F)starred$/);
});

test("a note with bold text and a list survives a reload", async ({ page }) => {
  await signUp(page, "/problems/stable-softmax");
  await openNotes(page);
  await writeNote(page);

  await page.reload();
  await expect(codeEditor(page)).toBeVisible();
  await openNotes(page);
  await expect(notesBox(page).locator("strong")).toHaveText("Subtract the row max");
  await expect(notesBox(page).locator("ul > li")).toHaveText("keepdims keeps the shapes aligned");
});

test("the landing page links today's problem to its workspace", async ({ page }) => {
  const potd = await (await page.request.get(`${API_URL}/api/potd`)).json();
  const href = `/problems/${potd.data.problem.slug}`;
  await page.goto("/");
  const card = page.getByRole("link", { name: /Today's problem/ });
  await expect(card).toHaveAttribute("href", href);
  await expect(card).toContainText(potd.data.problem.title);
  await card.click();
  await expect(page).toHaveURL(href);
  await expect(codeEditor(page)).toBeVisible();
});

for (const theme of ["dark", "light"] as const) {
  test(`no WCAG A/AA violations on the Notes tab and /starred in ${theme} theme`, async ({
    page,
  }) => {
    await setTheme(page, theme);
    await signUp(page, "/problems/sigmoid");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await toggleStar(page, page.getByRole("group", { name: "Code actions" }), "Star problem");
    await openNotes(page);
    await writeNote(page);
    await expectNoAxeViolations(page);

    await page.goto("/starred");
    await expect(page.locator("tbody tr a")).toHaveText(["Sigmoid Activation"]);
    await expectNoAxeViolations(page);
  });
}

test("screenshot workspace-notes-dark-1280", async ({ page }) => {
  await setTheme(page, "dark");
  await page.setViewportSize({ width: 1280, height: 800 });
  await signUp(page, "/problems/stable-softmax");
  await openNotes(page);
  await writeNote(page);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}workspace-notes-dark-1280.png` });
});

test("screenshot home-potd-light-360", async ({ page }) => {
  await setTheme(page, "light");
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Today's problem/ })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, "no horizontal scroll at 360 px").toBeLessThanOrEqual(360);
  await page.screenshot({ path: `${outDir}home-potd-light-360.png`, fullPage: true });
});
