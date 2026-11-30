import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import HomePage from "./page";

// The visitor's cookie never arrives, standing in for a slow API: whatever waits on it would
// hold back the page.
vi.mock("next/headers", () => ({ headers: () => new Promise(() => {}) }));

describe("HomePage", () => {
  // Catches: the problem-of-the-day fetch blocking the first byte, so a slow or down API
  // delays the whole landing page instead of only its card.
  it("renders the hero without waiting for the problem of the day", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const html = renderToString(<HomePage />);
    expect(html).toContain("Learn machine learning by building it");
    expect(html).not.toContain("Today&#x27;s problem");
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
