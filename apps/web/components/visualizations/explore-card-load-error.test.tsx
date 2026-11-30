import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExploreCard } from "./explore-card";

// Next aliases next/dynamic to its app-router build for app/ code, which suspends through
// React.lazy so a failed import reaches the nearest error boundary. Vitest would resolve the
// pages-router build instead, which swallows the error into the loading component, so this
// file uses what the app actually ships.
vi.mock("next/dynamic", async () => ({
  default: (await import("next/dist/shared/lib/app-dynamic")).default,
}));

// The widget's chunk fails to download (offline, a deploy replaced the chunk) until `fail` is
// cleared. The real registry and next/dynamic sit between the card and this module.
const chunk = vi.hoisted(() => ({ fail: true, imports: 0 }));
vi.mock("./gradient-descent-path", () => {
  chunk.imports++;
  if (chunk.fail) throw new Error("Loading chunk 123 failed");
  return { default: () => <p>Gradient descent loaded</p> };
});

const LOAD = { timeout: 5_000 };

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ExploreCard when the visualisation cannot load", () => {
  // Catches: a rejected chunk import escaping to the route's error boundary and replacing
  // the whole workspace (statement and editor) with an error page; and a Retry that reuses
  // the failed import instead of downloading again.
  it("shows a retry inside the card and keeps the rest of the page", async () => {
    // React reports the caught error on the console; that is expected here.
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup();
    render(
      <main>
        <p>Statement text</p>
        <ExploreCard slug="sigmoid" visualizationKey="gradient-descent-path" />
        <p>Editor</p>
      </main>,
    );
    await user.click(screen.getByRole("button", { name: /explore/i }));

    expect(await screen.findByText("Couldn't load the visualisation.", {}, LOAD)).toBeVisible();
    expect(screen.getByText("Statement text")).toBeVisible();
    expect(screen.getByText("Editor")).toBeVisible();

    const importsBefore = chunk.imports;
    chunk.fail = false;
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Gradient descent loaded", {}, LOAD)).toBeVisible();
    expect(chunk.imports).toBeGreaterThan(importsBefore);
    expect(screen.queryByText("Couldn't load the visualisation.")).not.toBeInTheDocument();
  });
});
