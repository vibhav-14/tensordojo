import { test as base, expect } from "@playwright/test";

// The catalogue links each problem to /problems/<slug>, which the workspace slice builds;
// until it exists, Next's link prefetch for those pages 404s. Remove this once it is merged.
const PENDING_WORKSPACE_PREFETCH = /^http:\/\/localhost:\d+\/problems\/[^/?]+\?_rsc=/;

/** Fails any test whose page logs a console error or throws an uncaught exception. */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        const url = message.location().url;
        if (PENDING_WORKSPACE_PREFETCH.test(url)) return;
        errors.push(`${message.text()} ${url}`);
      });
      page.on("pageerror", (error) => errors.push(error.message));
      await use(errors);
      expect(errors, "console errors on the page").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
