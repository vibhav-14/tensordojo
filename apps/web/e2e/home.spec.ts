import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { E2E_API_URL } from "../playwright.config";
import { expect, test } from "./fixtures";

const topics = (page: Page) => page.getByRole("navigation", { name: "Problems by topic" });
const canvas = (page: Page) => page.locator(".city-stage canvas");
const still = (page: Page) => page.locator("svg.city-still");

const hasWebGL2 = (page: Page) =>
  page.evaluate(() => document.createElement("canvas").getContext("webgl2") !== null);

test("the city holds every problem, and its topics open by keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const list = await (await page.request.get(`${E2E_API_URL}/api/problems?pageSize=1`)).json();
  await page.goto("/");
  await expect(topics(page)).toContainText(`${list.data.total} problems, one block each`);

  const metrics = topics(page).getByRole("link", { name: /^Metrics/ });
  await metrics.focus();
  await expect(page.locator(".city-tower.is-raised")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/problems?tag=metrics");
});

// Reduced motion must also mean that three.js is never downloaded.
test("keeps the still picture for a visitor who prefers less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(still(page)).toBeVisible();
  await expect(canvas(page)).toHaveCount(0);
});

test("the city is in the page before any JavaScript runs", async ({ page }) => {
  expect(await (await page.request.get("/")).text()).toContain("city-still");
});

test("clicking a block in the 3-D city opens its problem", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  test.skip(!(await hasWebGL2(page)), "this browser has no WebGL 2");
  await expect(canvas(page)).toBeVisible();
  const box = (await canvas(page).boundingBox())!;
  // The middle of the picture is the middle tower, whichever topic that is.
  const middle = { x: box.x + box.width / 2, y: box.y + box.height * 0.6 };
  await expect(async () => {
    await page.mouse.move(middle.x + Math.random() * 4, middle.y);
    await expect(canvas(page)).toHaveCSS("cursor", "pointer", { timeout: 500 });
  }).toPass();
  await page.mouse.click(middle.x, middle.y);
  await expect(page).toHaveURL(/\/problems\/[a-z0-9-]+$/);
});

test("a solved problem lights one block, and signing out puts it out", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/auth?mode=signup&redirect=/problems");
  await page.getByLabel("Name", { exact: true }).fill("Noor Starling");
  await page
    .getByLabel("Email", { exact: true })
    .fill(`city-${Date.now()}-${test.info().workerIndex}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill("a-long-test-password");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL("/problems");

  const { data } = await (
    await page.request.post(`${E2E_API_URL}/api/problems/accuracy-score/submit`, {
      headers: { origin: new URL(page.url()).origin },
      data: {
        code: "def accuracy_score(y_true, y_pred):\n    return sum(a == b for a, b in zip(y_true, y_pred)) / len(y_true)\n",
      },
    })
  ).json();
  expect(data.verdict).toBe("accepted");

  await page.getByRole("link", { name: "TensorDojo home" }).click();
  await expect(topics(page)).toContainText(/1 of \d+ blocks lit/);
  await expect(page.locator(".city-tower path:not([data-unlit])").first()).toBeAttached();

  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(topics(page)).toContainText("problems, one block each");
  await expect(page.locator("path[data-unlit]")).toHaveCount(0);
});

test("a phone reaches every section from the menu", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("menuitem", { name: "Learn", exact: true }).click();
  await expect(page).toHaveURL("/learn");
});

for (const theme of ["dark", "light"] as const) {
  test(`the whole home page has no WCAG A/AA violations in ${theme} theme`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    // Both streamed parts must be there, or the check would pass over half a page.
    await expect(topics(page)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Courses, built the same way" })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ; ")}`)).toEqual(
      [],
    );
  });
}
