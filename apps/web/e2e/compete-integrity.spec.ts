import type { Locator, Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { E2E_API_URL, E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, test } from "./fixtures";

// The locked contest editor and the rated-contest integrity log (phase D2), against the real
// API: the rated contest comes from apps/api/scripts/e2e-contest.ts.

const RATED = "/compete/e2e-rated-round";
const UNRATED = "/compete/e2e-running-round";
const NOTICE = "Before you start: this contest is monitored";
const OUTSIDE_CODE = "def sigmoid(x):\n    return 'from another tab'\n";
const randomOctet = () => 1 + Math.floor(Math.random() * 254);

test.beforeEach(async ({ page }) => {
  const ip = `10.${randomOctet()}.${randomOctet()}.${randomOctet()}`;
  await page.setExtraHTTPHeaders({ [E2E_CLIENT_IP_HEADER]: ip });
});

const editor = (page: Page) => page.getByRole("textbox", { name: "Solution code" });

/** Pastes `text` into `target` as the browser would from the system clipboard. */
async function paste(target: Locator, text: string) {
  await target.click();
  await target.evaluate((element, pasted) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", pasted);
    element.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }),
    );
  }, text);
}

/** A signed-up user with a username, registered for the rated contest. */
async function registeredEntrant(page: Page) {
  const stamp = `${Date.now()}-${test.info().workerIndex}`;
  await page.goto(`/auth?mode=signup&redirect=${encodeURIComponent(RATED)}`);
  await page.getByLabel("Name", { exact: true }).fill("Rated Entrant");
  await page.getByLabel("Email", { exact: true }).fill(`rated-${stamp}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(RATED);
  const named = await page.request.patch(`${E2E_API_URL}/api/me/username`, {
    data: { username: `rated-${stamp.replace(/\D/g, "").slice(-12)}` },
  });
  expect(named.ok()).toBe(true);
  const registered = await page.request.post(
    `${E2E_API_URL}/api/contests/e2e-rated-round/register`,
  );
  expect(registered.ok()).toBe(true);
}

type LoggedEvent = { type: string; meta?: Record<string, unknown> };

/**
 * Keeps every integrity event the page sends in sessionStorage. Playwright does not report a
 * request made while the page unloads, and the API has no way to read the log back.
 */
async function recordSentEvents(page: Page): Promise<() => Promise<LoggedEvent[]>> {
  await page.addInitScript(() => {
    const send = window.fetch;
    window.fetch = (input, init) => {
      if (String(input).endsWith("/integrity-events")) {
        const seen = JSON.parse(sessionStorage.getItem("e2e:events") ?? "[]") as unknown[];
        const { events } = JSON.parse(String(init?.body)) as { events: unknown[] };
        sessionStorage.setItem("e2e:events", JSON.stringify([...seen, ...events]));
      }
      return send(input, init);
    };
  });
  return () =>
    page.evaluate(() => JSON.parse(sessionStorage.getItem("e2e:events") ?? "[]") as LoggedEvent[]);
}

const isFullscreen = (page: Page) => page.evaluate(() => document.fullscreenElement !== null);

/** Starts the rated contest's problem from its notice, in real fullscreen. */
async function startRated(page: Page) {
  await page.getByRole("button", { name: "Enter fullscreen and start" }).click();
  await expect(editor(page)).toBeFocused();
  expect(await isFullscreen(page)).toBe(true);
}

/** Replaces the solution by typing and copies it with the real clipboard. */
async function typeAndCopy(page: Page, text: string) {
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type(text);
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ControlOrMeta+c");
}

/** How far the page scrolls sideways, and what sticks out. */
async function sidewaysOverflow(page: Page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const culprits = [...document.querySelectorAll("body *")]
      .filter((el) => el.getBoundingClientRect().right > width + 0.5)
      .slice(0, 8)
      .map((el) => `${el.tagName.toLowerCase()}.${el.className}`);
    return { overflow: document.documentElement.scrollWidth - width, culprits };
  });
}

test("a rated contest shows its notice, blocks an outside paste and stores the event", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const blocked: string[] = [];
    Object.assign(window, { cspViolations: blocked });
    document.addEventListener("securitypolicyviolation", (e) =>
      blocked.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  await registeredEntrant(page);

  const response = await page.goto(`${RATED}/A`);
  const policy = response?.headers()["content-security-policy"] ?? "";
  expect(policy).toContain("frame-ancestors 'none'");
  // The API is reached through the site's own address.
  expect(policy).toMatch(/connect-src 'self'(;|$)/);

  // The notice comes first, with no editor behind it.
  await expect(page.getByRole("heading", { name: NOTICE })).toBeVisible();
  // Scoped to the region: while the page streams, its text can be in the document twice.
  await expect(page.getByRole("region", { name: NOTICE })).toContainText("monitored");
  await expect(editor(page)).toHaveCount(0);

  // The notice passes the accessibility scan in both themes and fits a 360 px screen.
  await page.setViewportSize({ width: 360, height: 780 });
  const { overflow, culprits } = await sidewaysOverflow(page);
  expect(overflow, `the notice scrolls sideways:\n${culprits.join("\n")}`).toBeLessThanOrEqual(0);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await expect(page.getByRole("heading", { name: NOTICE })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(results.violations, `the notice in ${scheme}`).toEqual([]);
  }
  await page.setViewportSize({ width: 1280, height: 800 });

  await startRated(page);
  // Formulas, fonts and the editor all work under the policy.
  await expect(page.locator(".katex").first()).toBeVisible();
  expect(await page.evaluate(() => (window as { cspViolations?: string[] }).cspViolations)).toEqual(
    [],
  );
  const before = await editor(page).textContent();

  // The log is flushed within ten seconds; wait for the batch that carries the paste.
  const stored = page.waitForResponse(
    (res) =>
      res.url().endsWith("/api/contests/e2e-rated-round/integrity-events") &&
      res.request().method() === "POST" &&
      (res.request().postData() ?? "").includes("paste_blocked"),
    { timeout: 30_000 },
  );
  await paste(editor(page), OUTSIDE_CODE);

  await expect(
    page.getByText(
      "Pasting is off during the contest, except for code you copied from the contest editor.",
    ),
  ).toBeVisible();
  await expect(editor(page)).toHaveText(before ?? "");
  const res = await stored;
  expect(res.status()).toBe(200);
  const body = (await res.json()) as { data: { stored: number } };
  const sent = res.request().postDataJSON() as { events: { type: string }[] };
  expect(body.data.stored).toBe(sent.events.length);
  // Entering fullscreen is one entry, without a stray blur.
  expect(sent.events.map((e) => e.type)).toEqual(["fullscreen_enter", "paste_blocked"]);
});

test("a monitored editor can be left by keyboard, and a reload is not a tab switch", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const sentEvents = await recordSentEvents(page);
  await registeredEntrant(page);
  await page.goto(`${RATED}/A`);
  await startRated(page);

  // The documented way out keeps the contestant in fullscreen.
  await page.keyboard.press(process.platform === "darwin" ? "Shift+Alt+KeyM" : "Control+m");
  await page.keyboard.press("Tab");
  await expect(editor(page)).not.toBeFocused();
  expect(await isFullscreen(page)).toBe(true);

  // Out of fullscreen, the banner fits a phone and its button moves focus on.
  await page.evaluate(() => document.exitFullscreen());
  const back = page.getByRole("button", { name: "Return to fullscreen" });
  await expect(back).toBeVisible();
  await page.setViewportSize({ width: 360, height: 780 });
  const { overflow, culprits } = await sidewaysOverflow(page);
  expect(overflow, `the banner scrolls sideways:\n${culprits.join("\n")}`).toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 800 });
  await back.click();
  await expect(editor(page)).toBeFocused();

  await page.reload();
  await expect(page.getByRole("heading", { name: NOTICE })).toBeVisible();
  expect((await sentEvents()).map((e) => e.type)).toEqual([
    "fullscreen_enter",
    "fullscreen_exit",
    "fullscreen_enter",
    "page_left",
  ]);
});

test("moving between a rated contest's problems keeps one session", async ({ page }) => {
  test.setTimeout(120_000);
  const sentEvents = await recordSentEvents(page);
  await registeredEntrant(page);
  await page.goto(`${RATED}/A`);
  await startRated(page);

  await page.locator(`a[href="${RATED}"]`).first().click();
  await page.locator(`a[href="${RATED}/B"]`).first().click();

  // Still fullscreen, with no second notice; the statement's own text is refused, as such.
  await expect(page).toHaveURL(`${RATED}/B`);
  await expect(editor(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: NOTICE })).toHaveCount(0);
  expect(await isFullscreen(page)).toBe(true);
  await paste(editor(page), "leaky_relu");
  await expect(page.getByText(/Pasting is off/)).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: NOTICE })).toBeVisible();
  expect(await sentEvents()).toEqual([
    expect.objectContaining({ type: "fullscreen_enter" }),
    expect.objectContaining({ type: "paste_blocked", meta: { chars: 10, fromProblem: true } }),
    expect.objectContaining({ type: "page_left" }),
  ]);
});

test("a copy from one tab pastes in another tab of the contest", async ({ page, context }) => {
  await page.goto(`${UNRATED}/A`);
  const other = await context.newPage();
  await other.goto(`${UNRATED}/B`);
  await editor(other).click();

  await page.bringToFront();
  await typeAndCopy(page, "helper = 1");
  await other.bringToFront();
  await editor(other).click();
  await other.keyboard.press("ControlOrMeta+a");
  await other.keyboard.press("ControlOrMeta+v");

  await expect(editor(other)).toHaveText("helper = 1");
  await expect(other.getByText(/Pasting is off/)).toHaveCount(0);
});

test("a contestant's own copy pastes in another problem and after a reload", async ({ page }) => {
  await page.goto(`${UNRATED}/A`);
  await typeAndCopy(page, "helper = 1");

  await page.goto(`${UNRATED}/B`);
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ControlOrMeta+v");
  await expect(editor(page)).toHaveText("helper = 1");

  await page.reload();
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.press("ControlOrMeta+v");
  await expect(editor(page)).toHaveText("helper = 1helper = 1");
  await expect(page.getByText(/Pasting is off/)).toHaveCount(0);
});

test("reaching a problem by a link still loads it under the policy", async ({ page }) => {
  await page.goto(UNRATED);
  await page.locator(`a[href="${UNRATED}/A"]`).first().click();

  await expect(editor(page)).toBeVisible();
  // A header applies to the document it came with, so the document must be the problem's own.
  const documentUrl = await page.evaluate(
    () => performance.getEntriesByType("navigation")[0]?.name ?? "",
  );
  expect(new URL(documentUrl).pathname).toBe(`${UNRATED}/A`);
});

test("an unrated contest locks the editor without a notice", async ({ page }) => {
  await page.goto(`${UNRATED}/A`);
  await expect(editor(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: NOTICE })).toHaveCount(0);
  const before = await editor(page).textContent();

  await paste(editor(page), OUTSIDE_CODE);

  await expect(page.getByText(/Pasting is off during the contest/)).toBeVisible();
  await expect(editor(page)).toHaveText(before ?? "");
});

test("a practice problem still accepts pasted code", async ({ page }) => {
  const response = await page.goto("/problems/sigmoid");
  expect(response?.headers()["content-security-policy"]).toBeUndefined();
  await expect(editor(page)).toBeVisible();

  await paste(editor(page), OUTSIDE_CODE);

  await expect(editor(page)).toContainText("return 'from another tab'");
  await expect(page.getByText(/Pasting is off/)).toHaveCount(0);
});
