import { test as base, expect, type Page } from "@playwright/test";

/** Fails any test whose page logs a console error or throws an uncaught exception. */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        const url = message.location().url;
        errors.push(`${message.text()} ${url}`);
      });
      page.on("pageerror", (error) => errors.push(error.message));
      await use(errors);
      expect(errors, "console errors on the page").toEqual([]);
    },
    { auto: true },
  ],
});

/**
 * Opens an address the site has no page for: a real 404, with the way back. The browser logs that
 * 404 as an error itself, so it is taken out of `consoleErrors`; the fixture still catches others.
 */
export async function expectNoSuchPage(page: Page, consoleErrors: string[], path: string) {
  const response = await page.goto(path);
  expect(response?.status(), path).toBe(404);
  await expect(page.getByRole("heading", { name: "This page does not exist" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse problems" })).toHaveAttribute(
    "href",
    "/problems",
  );
  await forgive(consoleErrors, path);
}

/** Waits for the error the browser logs about `path`, and takes it out of `consoleErrors`. */
export async function forgive(consoleErrors: string[], path: string) {
  await expect
    .poll(() => consoleErrors.some((message) => message.includes(path)), `an error for ${path}`)
    .toBe(true);
  const others = consoleErrors.filter((message) => !message.includes(path));
  consoleErrors.splice(0, consoleErrors.length, ...others);
}

export { expect };
