import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

vi.mock("./user-menu", () => ({ UserMenu: () => null }));
vi.mock("./theme-toggle", () => ({ ThemeToggle: () => null }));

const hrefs = (nav: HTMLElement) =>
  within(nav)
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));

describe("site navigation", () => {
  // Catches: a section the header hides on narrow screens that the footer does not link either,
  // leaving a phone reader no way to reach it.
  it("links every header section from the footer too", () => {
    render(
      <>
        <SiteHeader />
        <SiteFooter />
      </>,
    );
    const footer = hrefs(screen.getByRole("navigation", { name: "Footer" }));
    for (const href of hrefs(screen.getByRole("navigation", { name: "Main" }))) {
      expect(footer).toContain(href);
    }
  });

  // Catches: a study section shipped with no way to reach it from the site chrome.
  it.each(["/learn", "/roadmaps", "/topics/map", "/notation", "/labs"])(
    "links %s from the footer",
    (href) => {
      render(<SiteFooter />);
      expect(hrefs(screen.getByRole("navigation", { name: "Footer" }))).toContain(href);
    },
  );
});
