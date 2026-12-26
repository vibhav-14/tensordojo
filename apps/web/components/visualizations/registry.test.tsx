import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getVisualization } from "./registry";

// The first import of a chunk can be slow while the whole suite runs in parallel.
const LOAD = { timeout: 5_000 };

describe("visualisation registry", () => {
  // Catches: a crash or a stray component for a problem with no or an unknown key, including
  // keys that collide with Object.prototype members.
  it.each([null, "no-such-visualisation", "constructor", "toString"])(
    "returns nothing for %s",
    (key) => {
      expect(getVisualization(key)).toBeNull();
    },
  );

  // Catches: a registry entry pointing at the wrong module or one that fails to load.
  it.each([
    ["activation-explorer", /activation functions plotted/i],
    ["softmax-temperature", /temperature/i],
    ["gradient-descent-path", /contours of the bowl/i],
    ["set-operations", /venn diagram/i],
    ["summation-explorer", /bar chart of the terms/i],
    ["matrix-transform-2d", /the plane under a 2 by 2 matrix/i],
    ["vector-playground", /two vectors u and v/i],
    ["eigen-direction-finder", /a unit vector x on the unit circle/i],
    ["svd-stretch", /the unit circle taken through the steps/i],
    ["bayes-updater", /belief in each hypothesis/i],
  ])("lazily loads %s behind a skeleton", async (key, accessibleName) => {
    const Visualization = getVisualization(key)!;
    render(<Visualization />);
    expect(screen.getByText("Loading visualisation")).toBeInTheDocument();
    const widget =
      key === "softmax-temperature"
        ? await screen.findByRole("slider", { name: accessibleName }, LOAD)
        : await screen.findByRole("img", { name: accessibleName }, LOAD);
    expect(widget).toBeInTheDocument();
    expect(screen.queryByText("Loading visualisation")).not.toBeInTheDocument();
  });
});
