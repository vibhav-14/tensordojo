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
  await registeredEntrant(page);

  const response = await page.goto(`${RATED}/A`);
  const policy = response?.headers()["content-security-policy"] ?? "";
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain(`connect-src 'self' ${E2E_API_URL}`);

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

  await page.getByRole("button", { name: "Enter fullscreen and start" }).click();
  // A browser that refuses fullscreen gets in too, logged as such.
  const fallback = page.getByRole("button", { name: "Continue without fullscreen" });
  await expect(editor(page).or(fallback)).toBeVisible();
  if (await fallback.isVisible()) await fallback.click();
  await expect(editor(page)).toBeVisible();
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
      "Pasting is off during the contest, except for code you copied from this editor.",
    ),
  ).toBeVisible();
  await expect(editor(page)).toHaveText(before ?? "");
  const res = await stored;
  expect(res.status()).toBe(200);
  const body = (await res.json()) as { data: { stored: number } };
  const sent = res.request().postDataJSON() as { events: { type: string }[] };
  expect(body.data.stored).toBe(sent.events.length);
  expect(sent.events.map((e) => e.type)).toContain("paste_blocked");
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
