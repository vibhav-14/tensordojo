import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "page wider than the viewport").toBeLessThanOrEqual(0);
}

test.describe("home", () => {
  test("renders the pitch and the call to action points at /problems", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("building it");
    await expect(page.getByRole("link", { name: "Start practising" })).toHaveAttribute(
      "href",
      "/problems",
    );
    await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/auth");
  });

  test("theme toggle flips the theme and the choice survives a reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "dark");

    await page.getByRole("button", { name: "Switch to light theme" }).click();
    await expect(html).toHaveAttribute("data-theme", "light");
    const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "light");
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
      lightBg,
    );
  });

  test("follows a light system preference when nothing is stored", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("has no horizontal scroll at 360 px", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/");
    await expectNoHorizontalScroll(page);
  });

  test("keyboard order starts with skip link, logo, nav, theme, sign in", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    const names: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      names.push(
        await page.evaluate(
          () =>
            document.activeElement?.getAttribute("aria-label") ??
            document.activeElement?.textContent?.trim() ??
            "",
        ),
      );
    }
    expect(names).toEqual([
      "Skip to content",
      "TensorDojo home",
      // Desktop Chrome's 1280 px viewport shows every main-nav link.
      "Problems",
      "Compete",
      "Learn",
      "Roadmaps",
      "Labs",
      "Study plans",
      "Leaderboard",
      "Topic map",
      "Switch to light theme",
      "Sign in",
    ]);
  });
});

test.describe("styleguide", () => {
  test("renders every section", async ({ page }) => {
    await page.goto("/styleguide");
    for (const heading of [
      "Buttons",
      "Badges",
      "Code editor",
      "Markdown and maths",
      "Resizable split",
    ]) {
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    }
    await expect(page.locator(".katex").first()).toBeVisible();
    await expect(page.getByRole("img", { name: "Verdict: Wrong answer" }).first()).toBeVisible();
  });

  test("editor accepts typing and Ctrl+Enter / Ctrl+Shift+Enter fire run and submit", async ({
    page,
  }) => {
    await page.goto("/styleguide");
    const editor = page.getByRole("textbox", { name: "Solution code" });
    await editor.click();
    await page.keyboard.press("Control+End");
    await page.keyboard.type("print(softmax(np.ones((1, 3))))");
    await expect(editor).toContainText("print(softmax(np.ones((1, 3))))");

    await page.keyboard.press("Control+Enter");
    await expect(page.getByTestId("run-count")).toHaveText("Run handler fired 1 times");
    await page.keyboard.press("Control+Shift+Enter");
    await expect(page.getByTestId("submit-count")).toHaveText("Submit handler fired 1 times");
    // Ctrl+Enter must not have inserted a newline.
    await expect(editor.locator(".cm-line")).toHaveCount(9);
  });

  test("Tab in the editor indents by four spaces", async ({ page }) => {
    await page.goto("/styleguide");
    const editor = page.getByRole("textbox", { name: "Solution code" });
    await editor.click();
    await page.keyboard.press("Control+End");
    await page.keyboard.press("Tab");
    await page.keyboard.type("x");
    await expect(editor.locator(".cm-line").last()).toHaveText("    x");
  });

  test("Escape then Tab moves focus out of the editor", async ({ page }) => {
    await page.goto("/styleguide");
    const editor = page.getByRole("textbox", { name: "Solution code" });
    await editor.click();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Tab");
    await expect(editor).not.toBeFocused();
    await expect(editor).toHaveText(/^import numpy/); // Tab did not indent
  });

  test("splitter resizes with the keyboard and remembers the size", async ({ page }) => {
    await page.goto("/styleguide");
    const separator = page.getByRole("separator", { name: "Resize Statement and Editor" });
    await expect(separator).toHaveAttribute("aria-valuenow", "50");

    await separator.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowRight");
    await expect(separator).toHaveAttribute("aria-valuenow", "62");

    await page.keyboard.press("End");
    const max = Number(await separator.getAttribute("aria-valuenow"));
    expect(max).toBeLessThan(100); // the right pane keeps its minimum width

    await page.reload();
    await expect(separator).toHaveAttribute("aria-valuenow", String(max));
  });

  test("splitter collapses to tabs below 768 px", async ({ page }) => {
    await page.setViewportSize({ width: 600, height: 900 });
    await page.goto("/styleguide");
    await expect(page.getByRole("separator")).toHaveCount(0);
    await expect(page.getByText("Statement pane")).toBeVisible();
    await page.getByRole("tab", { name: "Editor" }).click();
    await expect(page.getByRole("textbox", { name: "Split pane code" })).toBeVisible();
    await expect(page.getByText("Statement pane")).toBeHidden();
  });

  // Remounting would wipe the user's code, cursor and undo history.
  test("the editor in a split survives tab switches and crossing 768 px", async ({ page }) => {
    await page.goto("/styleguide");
    const editor = page.getByRole("textbox", { name: "Split pane code" });
    await editor.click();
    await page.keyboard.press("Control+End");
    await page.keyboard.type("kept = True");
    await editor.evaluate((el) => el.setAttribute("data-original-instance", ""));

    await page.setViewportSize({ width: 600, height: 900 });
    await page.getByRole("tab", { name: "Editor" }).click();
    await page.getByRole("tab", { name: "Statement" }).click();
    await page.getByRole("tab", { name: "Editor" }).click();
    await page.setViewportSize({ width: 1280, height: 900 });

    await expect(editor).toHaveAttribute("data-original-instance", "");
    await expect(editor).toContainText("kept = True");
  });

  test("splitter pulls its size back inside the bounds when the container shrinks", async ({
    page,
  }) => {
    await page.goto("/styleguide");
    const separator = page.getByRole("separator", { name: "Resize Statement and Editor" });
    await separator.focus();
    await page.keyboard.press("End");
    const wideMax = Number(await separator.getAttribute("aria-valuemax"));
    await expect(separator).toHaveAttribute("aria-valuenow", String(wideMax));

    await page.setViewportSize({ width: 800, height: 900 });
    // The bounds follow a ResizeObserver, so they change shortly after the viewport does.
    const currentMax = async () => Number(await separator.getAttribute("aria-valuemax"));
    await expect.poll(currentMax).toBeLessThan(wideMax);
    const narrowMax = await currentMax();
    await expect(separator).toHaveAttribute("aria-valuenow", String(narrowMax));
  });
});

for (const theme of ["dark", "light"] as const) {
  test(`no WCAG AA violations on / and /styleguide in ${theme} theme`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    for (const path of ["/", "/styleguide"]) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(
        results.violations.map((v) => `${path}: ${v.id} (${v.nodes.length})`),
        "axe violations",
      ).toEqual([]);
    }
  });
}
