import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ResizableSplit } from "./resizable-split";

const CONTAINER_WIDTH = 1000;
const STORAGE_KEY = "test-split";

function renderSplit() {
  render(
    <ResizableSplit
      storageKey={STORAGE_KEY}
      leftLabel="Statement"
      rightLabel="Editor"
      minPaneWidth={240}
      left={<p>left</p>}
      right={<p>right</p>}
    />,
  );
  return screen.getByRole("separator");
}

describe("ResizableSplit", () => {
  beforeEach(() => {
    // jsdom does no layout; give every element a 1000 px box starting at x = 0.
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(CONTAINER_WIDTH);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ x: 0, y: 0, width: CONTAINER_WIDTH, height: 400 }),
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it("reports the real bounds left by the minimum pane width", () => {
    const separator = renderSplit();
    expect(separator).toHaveAttribute("aria-valuemin", "24");
    expect(separator).toHaveAttribute("aria-valuemax", "76");
    expect(separator).toHaveAttribute(
      "aria-controls",
      screen.getByRole("region", { name: "Statement" }).id,
    );
  });

  // Without this the divider stays glued to the pointer after a cancelled touch or lost capture.
  it.each(["pointerCancel", "lostPointerCapture"] as const)(
    "%s ends the drag and keeps the size reached",
    (endEvent) => {
      const separator = renderSplit();
      fireEvent.pointerDown(separator, { pointerId: 1, buttons: 1, clientX: 500 });
      fireEvent.pointerMove(separator, { pointerId: 1, buttons: 1, clientX: 700 });
      expect(separator).toHaveAttribute("aria-valuenow", "70");

      fireEvent[endEvent](separator, { pointerId: 1 });
      expect(localStorage.getItem(STORAGE_KEY)).toBe("70");

      fireEvent.pointerMove(separator, { pointerId: 1, buttons: 1, clientX: 300 });
      expect(separator).toHaveAttribute("aria-valuenow", "70");
    },
  );

  it("ignores pointer moves with no button pressed", () => {
    const separator = renderSplit();
    fireEvent.pointerDown(separator, { pointerId: 1, buttons: 1, clientX: 500 });
    fireEvent.pointerMove(separator, { pointerId: 1, buttons: 0, clientX: 700 });
    expect(separator).toHaveAttribute("aria-valuenow", "50");
  });

  it("keeps both panes mounted when switching tabs", () => {
    renderSplit();
    const right = screen.getByText("right");
    fireEvent.click(screen.getByRole("tab", { name: "Editor" }));
    fireEvent.click(screen.getByRole("tab", { name: "Statement" }));
    expect(screen.getByText("right")).toBe(right);
    expect(screen.getByRole("tab", { name: "Statement" })).toHaveAttribute("aria-selected", "true");
  });
});
