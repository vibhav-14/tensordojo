import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

vi.mock("./user-menu", () => ({ UserMenu: () => null }));
vi.mock("./theme-toggle", () => ({ ThemeToggle: () => null }));
const pathname = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

const hrefs = (nav: HTMLElement) =>
  within(nav)
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));

describe("site navigation", () => {
  // Catches: a section that a phone, where the header shows no links, cannot reach.
  it("lists every section in the menu, and in the footer too", async () => {
    render(
      <>
        <SiteHeader />
        <SiteFooter />
      </>,
    );
    const footer = hrefs(screen.getByRole("navigation", { name: "Footer" }));
    const header = hrefs(screen.getByRole("navigation", { name: "Main" }));
    await userEvent.click(screen.getByRole("button", { name: /Menu/ }));
    const menu = screen.getAllByRole("menuitem").map((item) => item.getAttribute("href"));
    expect(menu).toEqual(footer);
    expect(menu).toEqual(expect.arrayContaining(header));
  });

  // Catches: a study section shipped with no way to reach it from the site chrome.
  it.each(["/learn", "/roadmaps", "/topics/map", "/labs", "/library"])(
    "links %s from the footer",
    (href) => {
      render(<SiteFooter />);
      expect(hrefs(screen.getByRole("navigation", { name: "Footer" }))).toContain(href);
    },
  );

  // Catches: the header not telling screen reader users which section they are in, or
  // marking a section current on a page that only shares its prefix (/learning vs /learn).
  it.each([
    ["/learn/maths/sets", "Learn"],
    ["/labs/pca", "Labs"],
    ["/learning", null],
  ])("on %s marks %s as the current section", (path, current) => {
    pathname.current = path;
    render(<SiteHeader />);
    const marked = within(screen.getByRole("navigation", { name: "Main" }))
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page")
      .map((link) => link.textContent);
    expect(marked).toEqual(current ? [current] : []);
  });
});
