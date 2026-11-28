import { test as base, expect } from "@playwright/test";

// /problems and /auth are linked from the shell but built by later slices; until they exist,
// Next's link prefetch for them 404s. Remove this once both routes are merged.
const PENDING_ROUTE_PREFETCH = /^http:\/\/localhost:\d+\/(problems|auth)\?_rsc=/;

/** Fails any test whose page logs a console error or throws an uncaught exception. */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        const url = message.location().url;
        if (PENDING_ROUTE_PREFETCH.test(url)) return;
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
