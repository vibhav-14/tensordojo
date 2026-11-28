import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const PASSWORD = "correct horse battery";
const NAME = "Ada Learner";
// /problems is built by the catalogue slice; until it is merged, landing there logs a 404.
// Remove this and its call once /problems exists.
const PENDING_PROBLEMS_PAGE_404 = /status of 404 .* http:\/\/localhost:\d+\/problems$/;

function forgivePendingProblemsPage(consoleErrors: string[]) {
  const kept = consoleErrors.filter((e) => !PENDING_PROBLEMS_PAGE_404.test(e));
  consoleErrors.splice(0, consoleErrors.length, ...kept);
}

async function fillAndSubmit(page: Page, fields: Record<string, string>, submit: string) {
  for (const [label, value] of Object.entries(fields)) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  await page.getByRole("button", { name: submit, exact: true }).click();
}

// One journey, in order: each step depends on the session state the previous one left.
test("sign up, keep the session, sign out, sign back in, and refuse an open redirect", async ({
  page,
  consoleErrors,
}) => {
  const email = `e2e-${Date.now()}-${test.info().workerIndex}@example.com`;
  const accountMenu = page.getByRole("button", { name: `Account menu for ${NAME}` });
  const signInLink = page.getByRole("link", { name: "Sign in", exact: true });
  // The control just left of the account slot: it must not move when the slot's content swaps.
  const themeToggle = page.getByRole("button", { name: /^Switch to (light|dark) theme$/ });

  // Sign up lands on the default page, signed in.
  await page.goto("/auth?mode=signup");
  await fillAndSubmit(page, { Name: NAME, Email: email, Password: PASSWORD }, "Create account");
  await expect(page).toHaveURL("/problems");
  await expect(accountMenu).toBeVisible();

  // The session survives a fresh page load.
  await page.goto("/styleguide");
  await page.reload();
  await expect(accountMenu).toBeVisible();
  const signedInToggle = await themeToggle.boundingBox();

  // Sign out stays on the page and the header falls back to the sign-in link.
  await accountMenu.click();
  await expect(page.getByRole("menu")).toContainText(email);
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(signInLink).toBeVisible();
  await expect(page).toHaveURL("/styleguide");
  expect(await themeToggle.boundingBox(), "header shifted between states").toEqual(signedInToggle);

  // Signing in from the header comes back to the same page.
  await signInLink.click();
  await expect(page).toHaveURL("/auth?redirect=%2Fstyleguide");
  await fillAndSubmit(page, { Email: email, Password: PASSWORD }, "Sign in");
  await expect(page).toHaveURL("/styleguide");
  await expect(accountMenu).toBeVisible();

  // A crafted ?redirect= pointing off-site ends on the default page instead.
  await accountMenu.click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(signInLink).toBeVisible();
  await page.goto("/auth?redirect=//evil.com");
  await fillAndSubmit(page, { Email: email, Password: PASSWORD }, "Sign in");
  await expect(page).toHaveURL("/problems");
  await expect(accountMenu).toBeVisible();

  forgivePendingProblemsPage(consoleErrors);
});

// Catches: unlabeled fields, error text or the error summary failing contrast, in either theme.
for (const theme of ["dark", "light"] as const) {
  test(`no WCAG AA violations on /auth with errors showing in ${theme} theme`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    for (const path of ["/auth", "/auth?mode=signup"]) {
      await page.goto(path);
      await page.getByRole("button", { name: /^(Sign in|Create account)$/ }).click();
      await expect(page.getByRole("group", { name: "Check the highlighted fields" })).toBeFocused();
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(
        results.violations.map((v) => `${path}: ${v.id} (${v.nodes.length})`),
        "axe violations",
      ).toEqual([]);
    }
  });
}
