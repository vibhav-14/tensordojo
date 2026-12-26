import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// The problem detail, including its visualization key, comes from the real API seeded from
// content/problems: sigmoid and leaky-relu name activation-explorer, stable-softmax names
// softmax-temperature, and accuracy-score names none.

// Review artefacts for humans, not visual-regression baselines; the folder is gitignored.
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));

const exploreToggle = (page: Page) => page.getByRole("button", { name: /^Explore/ });

async function openExplore(page: Page, slug: string) {
  await page.goto(`/problems/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await exploreToggle(page).click();
  await expect(exploreToggle(page)).toHaveAttribute("aria-expanded", "true");
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(
    results.violations.map((v) => `${v.id} (${v.nodes.map((n) => n.target).join(" ; ")})`),
    "axe violations",
  ).toEqual([]);
}

/** The workspace fills the window and only its panes scroll; nothing may stretch the page. */
async function expectNoPageScroll(page: Page) {
  const overflow = await page.evaluate(() => ({
    x: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    y: document.documentElement.scrollHeight - document.documentElement.clientHeight,
  }));
  expect(overflow, "page scrolls behind the workspace").toEqual({ x: 0, y: 0 });
}

test("stable-softmax: editing a logit and the temperature updates the description", async ({
  page,
}) => {
  await openExplore(page, "stable-softmax");
  const probabilities = page.getByRole("figure", { name: "Probabilities" });
  // softmax([2, 1, 0.5, -1]) gives 0.609 for the first logit
  await expect(probabilities).toHaveAccessibleDescription(/largest probability, 0\.609/);

  await page.getByRole("spinbutton", { name: "Logit 2" }).fill("3");
  // softmax([2, 3, 0.5, -1]) gives 0.681 for the 3
  await expect(probabilities).toHaveAccessibleDescription(
    /logit 2 \(value 3\.00\) has the largest probability, 0\.681/,
  );

  await page.getByRole("slider", { name: "Temperature T" }).fill("2.5");
  await expect(probabilities).toHaveAccessibleDescription(/Temperature 2\.5.*flattens/);

  // 900 / T must pass exp's overflow point (709.78), so back to temperature 1.
  await page.getByRole("slider", { name: "Temperature T" }).fill("1");
  await page.getByRole("spinbutton", { name: "Logit 1" }).fill("900");
  // The radio itself is visually hidden; people click its label.
  await page.getByText("Naive: exp directly").click();
  await expect(page.getByRole("radio", { name: /naive/i })).toBeChecked();
  await expect(page.getByText(/^Overflow:/)).toBeVisible();
  // naive softmax([900, 3, 0.5, -1]) = [NaN, 0, 0, 0]: only the overflowed entry is NaN
  await expect(probabilities).toHaveAccessibleDescription(
    /1 of 4 probabilities is NaN \(Infinity \/ Infinity\) and the other 3 are 0/,
  );

  // A discrete action is spoken through the polite live region once it settles.
  await page.getByRole("button", { name: "Add logit" }).click();
  await expect(page.locator('[role="status"][aria-live="polite"]')).toContainText(
    "5 probabilities",
  );
});

// Chunk requests fail while this is set; they show up as console errors, which this test expects.
const CHUNK_URL = "**/_next/static/chunks/**";
const isChunkFailure = (message: string) =>
  /Failed to load resource|ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|_next\/static\/chunks/i.test(
    message,
  );

test("a visualisation whose code fails to load leaves the workspace up and can be retried", async ({
  page,
  consoleErrors,
}) => {
  await page.goto("/problems/stable-softmax");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForLoadState("networkidle");
  // Everything the page needs has loaded; only the widget's own chunk is still to come.
  await page.route(CHUNK_URL, (route) => route.abort());

  await exploreToggle(page).click();
  await expect(page.getByText("Couldn't load the visualisation.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Solution code" })).toBeVisible();

  await page.unroute(CHUNK_URL);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("figure", { name: "Probabilities" })).toBeVisible();
  await expect(page.getByText("Couldn't load the visualisation.")).toHaveCount(0);

  // The fixture fails on any console error; keep the ones this test caused on purpose.
  const unexpected = consoleErrors.filter((message) => !isChunkFailure(message));
  consoleErrors.splice(0, consoleErrors.length, ...unexpected);
});

test("sigmoid: the activation explorer works from the keyboard alone", async ({ page }) => {
  await page.goto("/problems/sigmoid");
  await exploreToggle(page).focus();
  await page.keyboard.press("Enter");
  await expect(exploreToggle(page)).toHaveAttribute("aria-expanded", "true");

  const plot = page.getByRole("img", { name: /activation functions/i });
  await expect(plot).toHaveAccessibleDescription(/At x = 1\.00, Sigmoid is 0\.731/);

  await page.keyboard.press("Tab");
  await expect(page.getByRole("slider", { name: "Input x" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  // sigmoid(0.8) = 0.690
  await expect(plot).toHaveAccessibleDescription(/At x = 0\.80, Sigmoid is 0\.690/);

  await page.keyboard.press("Tab");
  await expect(page.getByRole("slider", { name: "Leaky slope alpha" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Sigmoid" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Tanh" })).toBeChecked();
  // tanh(0.8) = 0.664
  await expect(plot).toHaveAccessibleDescription(/Tanh is 0\.664/);
});

test("a problem without a visualisation shows no Explore card", async ({ page }) => {
  await page.goto("/problems/accuracy-score");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Function signature" })).toBeVisible();
  await expect(exploreToggle(page)).toHaveCount(0);
});

test("the open card is remembered for that problem only", async ({ page }) => {
  await openExplore(page, "sigmoid");
  await page.reload();
  await expect(exploreToggle(page)).toHaveAttribute("aria-expanded", "true");
  await page.goto("/problems/leaky-relu");
  await expect(exploreToggle(page)).toHaveAttribute("aria-expanded", "false");
});

test("with Explore open: no page scroll, screenshot at 1280 px dark, no WCAG A/AA violations in either theme", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("tensordojo-theme", "dark"));
  await page.setViewportSize({ width: 1280, height: 860 });
  await openExplore(page, "stable-softmax");
  await expect(page.getByRole("figure", { name: "Probabilities" })).toBeVisible();
  await expectNoPageScroll(page);

  await page.getByRole("figure", { name: "Probabilities" }).scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}explore-softmax-dark-1280.png`, animations: "disabled" });
  await expectNoAxeViolations(page);

  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expectNoAxeViolations(page);
});

test("activation explorer at 360 px: no page scroll and no WCAG A/AA violations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openExplore(page, "sigmoid");
  await expect(page.getByRole("img", { name: /activation functions/i })).toBeVisible();
  await expectNoPageScroll(page);
  await expectNoAxeViolations(page);
});

test("styleguide: every visualisation renders; screenshot at 1280 px light", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tensordojo-theme", "light"));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/styleguide");
  const section = page.getByRole("region", { name: "Visualisations" });
  await expect(section.getByRole("img", { name: /activation functions/i })).toBeVisible();
  await expect(section.getByRole("figure", { name: "Probabilities" })).toBeVisible();
  await expect(section.getByRole("img", { name: /contours of the bowl/i })).toBeVisible();

  await section.getByRole("slider", { name: "Learning rate" }).fill("0.55");
  for (let i = 0; i < 2; i++)
    await section.getByRole("button", { name: "Step", exact: true }).click();
  await expect(
    section.getByRole("img", { name: /contours of the bowl/i }),
  ).toHaveAccessibleDescription(/diverges\. After 2 steps/);

  await page.evaluate(() => document.fonts.ready);
  // An element capture scrolls in strips and the sticky header lands in the middle; a viewport
  // as tall as the page keeps the whole section on screen at once.
  const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: 1280, height: pageHeight });
  await section.screenshot({ path: `${outDir}styleguide-visualisations-light-1280.png` });
});
