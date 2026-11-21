import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { THEME_STORAGE_KEY, themeInitScript } from "@/lib/theme";
import { ThemeToggle } from "./theme-toggle";

function runInitScript() {
  // Same code the layout inlines in <head>; executing it is how the page boots.
  new Function(themeInitScript)();
}

describe("ThemeToggle", () => {
  beforeEach(() => {
    delete document.documentElement.dataset.theme;
  });

  it("flips the theme and stores the choice", async () => {
    const user = userEvent.setup();
    document.documentElement.dataset.theme = "dark";
    render(<ThemeToggle />);

    await user.click(screen.getByRole("button", { name: "Switch to light theme" }));

    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(screen.getByRole("button", { name: "Switch to dark theme" })).toBeInTheDocument();
  });

  it("restores the stored choice on the next page load", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    runInitScript();
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("defaults to dark when nothing is stored and the system has no light preference", () => {
    runInitScript();
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});
