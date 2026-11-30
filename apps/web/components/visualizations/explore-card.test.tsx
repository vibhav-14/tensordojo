import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExploreCard, exploreStorageKey } from "./explore-card";

// The first import of a chunk can be slow while the whole suite runs in parallel.
const LOAD = { timeout: 5_000 };

afterEach(() => {
  vi.restoreAllMocks();
});

const toggle = () => screen.getByRole("button", { name: /explore/i });

describe("ExploreCard", () => {
  // Catches: an Explore card (or an error, or console noise) for a problem with no
  // visualisation, or for content that names one this build does not ship.
  it.each([null, "not-a-real-visualisation"])("renders and logs nothing for key %s", (key) => {
    const logs = (["error", "warn", "log", "info"] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation(() => {}),
    );
    const { container } = render(<ExploreCard slug="sigmoid" visualizationKey={key} />);
    expect(container).toBeEmptyDOMElement();
    for (const spy of logs) expect(spy).not.toHaveBeenCalled();
  });

  // Catches: the card opening by default (loading every chunk up front) or not opening at all.
  it("starts closed and mounts the visualisation only when opened", async () => {
    const user = userEvent.setup();
    render(<ExploreCard slug="stable-softmax" visualizationKey="softmax-temperature" />);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();

    await user.click(toggle());

    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(await screen.findByRole("slider", { name: /temperature/i }, LOAD)).toBeVisible();
  });

  // Catches: the open state not surviving a reload, or leaking from one problem to another.
  it("remembers being open per problem", async () => {
    const user = userEvent.setup();
    const first = render(<ExploreCard slug="sigmoid" visualizationKey="activation-explorer" />);
    await user.click(toggle());
    expect(localStorage.getItem(exploreStorageKey("sigmoid"))).toBe("open");
    first.unmount();

    const again = render(<ExploreCard slug="sigmoid" visualizationKey="activation-explorer" />);
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    again.unmount();

    render(<ExploreCard slug="leaky-relu" visualizationKey="activation-explorer" />);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("forgets the choice when closed again", async () => {
    const user = userEvent.setup();
    render(<ExploreCard slug="sigmoid" visualizationKey="activation-explorer" />);
    await user.click(toggle());
    await user.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(localStorage.getItem(exploreStorageKey("sigmoid"))).toBeNull();
  });

  // Catches: a browser with storage blocked (private mode, policy) breaking the card.
  it("still opens and closes when storage throws", async () => {
    const user = userEvent.setup();
    const blocked = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(blocked);
    render(<ExploreCard slug="sigmoid" visualizationKey="activation-explorer" />);

    await user.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    await user.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });
});
