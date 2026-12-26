import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Page } from "@playwright/test";
import type { LabDetailDto, LabSummaryDto } from "@tensordojo/shared";
import { E2E_API_URL } from "../playwright.config";
import { expect, test } from "./fixtures";

// Runs against the suite's real API seeded from content/labs.

// Review artefacts for humans, not visual-regression baselines; the folder is gitignored.
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));

// The expected labs are read from the seeded API, so the spec holds as content grows; the API
// tests pin the exact content.
async function apiData<T>(request: APIRequestContext, path: string): Promise<T> {
  const res = await request.get(`${E2E_API_URL}${path}`);
  expect(res.status(), path).toBe(200);
  return ((await res.json()) as { data: T }).data;
}
const main = (page: Page) => page.getByRole("main");

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(
    results.violations.map((v) => `${v.id} (${v.nodes.map((n) => n.target).join(" ; ")})`),
    "axe violations",
  ).toEqual([]);
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "page scrolls sideways").toBe(0);
}

test("labs: the index lists every lab and links to each", async ({ page, request }) => {
  const labs = await apiData<LabSummaryDto[]>(request, "/api/labs");
  expect(labs.length).toBeGreaterThan(0);
  await page.goto("/labs");
  await expect(page.getByRole("heading", { level: 1, name: "Labs" })).toBeVisible();
  await expect(main(page).locator("article h2")).toHaveText(labs.map((l) => l.title));
  const first = labs[0]!;
  await main(page).getByRole("link", { name: first.title, exact: true }).click();
  await expect(page).toHaveURL(`/labs/${first.key}`);
  await expect(page.getByRole("heading", { level: 1, name: first.title })).toBeVisible();
  await expect(page).toHaveTitle(`${first.title} lab · TensorDojo`);
});

test("set-operations lab page: keyboard operable, description follows", async ({
  page,
  request,
}) => {
  const lab = await apiData<LabDetailDto>(request, "/api/labs/set-operations");
  await page.goto("/labs/set-operations");
  const diagram = page.getByRole("img", { name: /venn diagram/i });
  await expect(diagram).toHaveAccessibleDescription(/A ∪ B is everything inside/);
  await page.getByRole("radio", { name: "Union ∪" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Intersection ∩" })).toBeChecked();
  await expect(diagram).toHaveAccessibleDescription(/A ∩ B .*2 elements, \{6, 12\}/);
  await expect(page.locator('[role="status"][aria-live="polite"]')).toContainText("A ∩ B");
  // "Used in" lists exactly the lessons the API says embed the lab, or says none does.
  const usedIn = page.getByRole("region", { name: "Used in" });
  if (lab.lessons.length === 0) {
    await expect(usedIn.getByText("No lesson embeds this lab yet.")).toBeVisible();
  } else {
    await expect(usedIn.getByRole("link")).toHaveText(lab.lessons.map((l) => l.title));
  }
});

test("summation-explorer lab page: keyboard operable, description follows", async ({ page }) => {
  await page.goto("/labs/summation-explorer");
  const chart = page.getByRole("img", { name: /bar chart of the terms/i });
  await expect(chart).toHaveAccessibleDescription(/4 of 10 terms added: 1 \+ 4 \+ 9 \+ 16 = 30/);
  await page.getByRole("button", { name: "Add next term" }).focus();
  await page.keyboard.press("Enter");
  await expect(chart).toHaveAccessibleDescription(/5 of 10 terms added: .* = 55/);
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("slider", { name: "Upper bound b" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(chart).toHaveAccessibleDescription(/5 of 11 terms added.*gives 506/);
});

test("matrix-transform-2d lab page: keyboard and drag both edit the matrix", async ({ page }) => {
  await page.goto("/labs/matrix-transform-2d");
  const plane = page.getByRole("img", { name: /the plane under a 2 by 2 matrix/i });
  await expect(plane).toHaveAccessibleDescription(/sends î to \(1\.50, 0\.50\)/);

  await page.getByRole("spinbutton", { name: "Row 2, column 1" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(plane).toHaveAccessibleDescription(/sends î to \(1\.50, 0\.40\)/);
  await page.getByRole("button", { name: "Rotate 90°" }).focus();
  await page.keyboard.press("Enter");
  await expect(plane).toHaveAccessibleDescription(/complex.*no real direction/);

  // Drag ĵ's tip from (−1, 0) to (−1, 2): 50 px per unit, origin at the view's centre.
  // Measure with the whole plane on screen, clear of the sticky header.
  await plane.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = (await plane.boundingBox())!;
  const scale = box.width / 360;
  const at = (x: number, y: number) => ({
    x: box.x + (x + 3.6) * 50 * scale,
    y: box.y + (3 - y) * 50 * scale,
  });
  const from = at(-1, 0);
  const to = at(-1, 2);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await expect(plane).toHaveAccessibleDescription(/ĵ to \(−1\.00, 2\.00\)/);
});

// Catches: a drag that lands somewhere other than the pointer (scale, origin or a flipped y
// axis), which the unit tests cannot see because jsdom has no layout. Both labs share the plane.
for (const { key, name, unit, from, to, expected } of [
  {
    key: "vector-playground",
    name: /two vectors u and v/i,
    unit: 38,
    from: { x: 2, y: 1 },
    to: { x: -1, y: 2 },
    expected: /^u = \(−1\.00, 2\.00\) and v = \(0\.50, 2\.00\)/,
  },
  {
    key: "eigen-direction-finder",
    name: /a unit vector x on the unit circle/i,
    unit: 36,
    from: { x: 1, y: 0 },
    // Off the circle on purpose: only the direction counts.
    to: { x: 0, y: 2 },
    expected: /x = \(0\.00, 1\.00\) goes to A x = \(1\.00, 3\.00\)/,
  },
]) {
  test(`${key} lab page: dragging a tip follows the pointer`, async ({ page }) => {
    await page.goto(`/labs/${key}`);
    const plane = page.getByRole("img", { name });
    await expect(plane).toBeVisible();
    // Measure with the whole plane on screen, clear of the sticky header.
    await plane.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const box = (await plane.boundingBox())!;
    const scale = (box.width / 360) * unit;
    const at = (v: { x: number; y: number }) =>
      [box.x + box.width / 2 + v.x * scale, box.y + box.height / 2 - v.y * scale] as const;
    await page.mouse.move(...at(from));
    await page.mouse.down();
    await page.mouse.move(...at(to), { steps: 5 });
    await page.mouse.up();
    await expect(plane).toHaveAccessibleDescription(expected);
  });
}

// Catches: old links to the removed notation library ending on a 404 instead of the courses
// that now explain each symbol where it is used.
test("the old notation page redirects to Learn", async ({ page, request }) => {
  const res = await request.get("/notation", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  await page.goto("/notation");
  await expect(page).toHaveURL("/learn");
  await expect(page).toHaveTitle("Learn · TensorDojo");
});

test("an unknown lab shows the not-found page", async ({ page }) => {
  await page.goto("/labs/no-such-lab");
  await expect(page.getByRole("heading", { name: "We could not find that lab" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See all labs" })).toHaveAttribute("href", "/labs");
});

test("fit a Gaussian mixture inside the lesson with the keyboard at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/learn/machine-learning-fundamentals/gaussian-mixtures-and-em");
  const control = main(page).getByRole("radio", { name: "Mixture fitting" });
  await control.focus();
  await control.press("Space");
  const chart = main(page).getByRole("img", { name: "Fitted mixture of label widths" });
  await expect(chart).toHaveAccessibleDescription(/Log likelihood -6.1739/);
  await main(page).getByRole("button", { name: "EM step" }).press("Enter");
  await expect(chart).toHaveAccessibleDescription(/Log likelihood -5.7603/);
  await expectNoHorizontalScroll(page);
});

// Catches: a lab wider than its card in a lesson. The card clips what sticks out, so the page does
// not scroll sideways and the check on the lab's own page does not notice.
for (const { lesson, open } of [
  { lesson: "vectors-matrices-tensors/dot-product", open: "Norms of u" },
  { lesson: "eigen-and-spectral/power-iteration", open: "Characteristic polynomial" },
  { lesson: "matrix-decompositions/svd-geometry", open: "3. U turns" },
  { lesson: "statistics-and-inference/bayesian-inference", open: "Unknown coin" },
]) {
  test(`at 360 px the lab in ${lesson} is not cut off`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/learn/mathematics-for-machine-learning/${lesson.split("/")[1]}`);
    const card = main(page)
      .locator("figure")
      .filter({ has: page.locator('svg[role="img"]') })
      .first();
    const clipped = () =>
      card.evaluate((figure) => {
        const right = figure.getBoundingClientRect().right;
        return Array.from(figure.querySelectorAll("*"))
          .filter((el) => !el.closest(".sr-only") && el.getBoundingClientRect().right > right + 0.5)
          .map((el) => el.outerHTML.slice(0, 120));
      });
    await expect(card.locator('svg[role="img"]').first()).toBeVisible();
    expect(await clipped()).toEqual([]);
    await card.getByRole("radio", { name: open }).check({ force: true });
    expect(await clipped()).toEqual([]);
    await expectNoHorizontalScroll(page);
  });
}

const A11Y_PAGES = [
  { path: "/labs", ready: "article" },
  { path: "/labs/matrix-transform-2d", ready: 'svg[role="img"]' },
  { path: "/labs/least-squares-fit", ready: 'svg[role="img"]' },
  { path: "/labs/bias-variance-polyfit", ready: 'svg[role="img"]' },
  {
    path: "/labs/decision-boundary",
    ready: 'button[aria-label="Add a point on the decision map"]',
  },
  { path: "/labs/gaussian-ellipse", ready: 'svg[role="img"]' },
  { path: "/labs/pca-projector", ready: 'svg[role="img"]' },
  { path: "/labs/threshold-and-roc", ready: 'svg[role="img"]' },
  { path: "/labs/vector-playground", ready: 'svg[role="img"]' },
  { path: "/labs/eigen-direction-finder", ready: 'svg[role="img"]' },
  { path: "/labs/svd-stretch", ready: 'svg[role="img"]' },
  { path: "/labs/bayes-updater", ready: 'svg[role="img"]' },
];

// One test for each page, so the time limit is per page and does not tighten as labs are added.
for (const theme of ["dark", "light"] as const) {
  for (const { path, ready } of A11Y_PAGES) {
    test(`no WCAG A/AA violations on ${path} in ${theme} theme`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(main(page).locator(ready).first()).toBeVisible();
      await expectNoAxeViolations(page);
      if (path === "/labs/gaussian-ellipse") {
        await main(page).getByRole("radio", { name: "Mixture fitting" }).press("Space");
        await expect(
          main(page).getByRole("img", { name: "Fitted mixture of label widths" }),
        ).toBeVisible();
        await expectNoAxeViolations(page);
      }
    });
  }
}

for (const { path, ready } of [
  { path: "/labs/set-operations", ready: 'svg[role="img"]' },
  { path: "/labs/summation-explorer", ready: 'svg[role="img"]' },
  ...A11Y_PAGES,
]) {
  test(`at 360 px ${path} does not scroll sideways; screenshot in light`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("tensordojo-theme", "light"));
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(path);
    await expect(main(page).locator(ready).first()).toBeVisible();
    await expectNoHorizontalScroll(page);
    if (path === "/labs") return;
    await page.evaluate(() => document.fonts.ready);
    const key = path.slice("/labs/".length);
    await page.screenshot({ path: `${outDir}lab-${key}-light-360.png`, fullPage: true });
  });
}

const chooseRadio = (page: Page, name: string) =>
  page.getByRole("radio", { name }).check({ force: true });
const press = (page: Page, name: string) => page.getByRole("button", { name }).click();

/** Views of the maths labs that only appear after a choice. */
const OTHER_VIEWS: { name: string; lab: string; open: (page: Page) => Promise<void> }[] = [
  { name: "norms", lab: "vector-playground", open: (page) => chooseRadio(page, "Norms of u") },
  {
    name: "projection",
    lab: "vector-playground",
    open: (page) => chooseRadio(page, "Project u onto v"),
  },
  {
    name: "directions",
    lab: "eigen-direction-finder",
    open: async (page) => {
      await page.getByRole("checkbox", { name: "Show the eigen-directions" }).check();
      await press(page, "Replace x by A x, rescaled");
    },
  },
  {
    name: "polynomial",
    lab: "eigen-direction-finder",
    open: (page) => chooseRadio(page, "Characteristic polynomial"),
  },
  {
    name: "rank-1",
    lab: "svd-stretch",
    open: async (page) => {
      await chooseRadio(page, "3. U turns");
      await chooseRadio(page, "Only σ₁ (rank 1)");
    },
  },
  {
    name: "picture",
    lab: "svd-stretch",
    open: (page) => chooseRadio(page, "Compress a picture"),
  },
  {
    name: "update",
    lab: "bayes-updater",
    open: (page) => press(page, "Flagged, then a mismatch"),
  },
  {
    name: "coin",
    lab: "bayes-updater",
    open: async (page) => {
      await chooseRadio(page, "Unknown coin");
      await press(page, "7 heads in 10 flips");
    },
  },
];

// Catches: a table, plot or control that only appears after a choice breaking the phone layout or
// contrast. The page checks above see each lab only as it opens.
for (const theme of ["dark", "light"] as const) {
  for (const { name, lab, open } of OTHER_VIEWS) {
    test(`${lab}, ${name} view: fits 360 px and passes axe in ${theme} theme`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(`/labs/${lab}`);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(main(page).locator('svg[role="img"]').first()).toBeVisible();
      await open(page);
      await expectNoHorizontalScroll(page);
      await expectNoAxeViolations(page);
      await page.screenshot({
        path: `${outDir}lab-${lab}-${name}-${theme}-360.png`,
        fullPage: true,
      });
    });
  }
}

test("screenshot: labs at 1280 px light", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => localStorage.setItem("tensordojo-theme", "light"));
  await page.goto("/labs");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}labs-light-1280.png`, fullPage: true });
});
