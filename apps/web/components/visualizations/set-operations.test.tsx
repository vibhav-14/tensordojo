import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SetOperations from "./set-operations";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";

const diagram = () => screen.getByRole("img", { name: /venn diagram/i });
const described = (text: string) =>
  expect(diagram()).toHaveAccessibleDescription(expect.stringContaining(text));
const radio = (name: string) => screen.getByRole("radio", { name });
const checker = () => screen.getByRole("combobox", { name: "Check an element" });

afterEach(() => {
  vi.useRealTimers();
});

describe("SetOperations", () => {
  // Catches: the description and the written result disagreeing with the shaded operation.
  it("describes the chosen operation and its elements", () => {
    render(<SetOperations />);
    described(
      "A ∪ B is everything inside at least one circle: 8 elements, {2, 3, 4, 6, 8, 9, 10, 12}",
    );
    fireEvent.click(radio("Intersection ∩"));
    described("A ∩ B is only the part where every circle overlaps: 2 elements, {6, 12}");
    expect(screen.getByText("A ∩ B = {6, 12}")).toBeInTheDocument();
  });

  // Catches: the focus choice ignored, making the difference look symmetric.
  it("starts a difference from the chosen set", () => {
    render(<SetOperations />);
    fireEvent.click(radio("Difference ∖"));
    described("A ∖ B");
    described("{2, 4, 8, 10}");
    fireEvent.click(radio("B"));
    described("B ∖ A");
    described("{3, 9}");
  });

  // Catches: a focus on C surviving the switch back to two sets, naming a set not on show.
  it("adds a third set and falls back to A when C disappears", () => {
    render(<SetOperations />);
    fireEvent.click(radio("Three sets"));
    fireEvent.click(radio("Complement ᶜ"));
    fireEvent.click(radio("C"));
    described("Cᶜ is everything in U outside the focus set: 7 elements");
    fireEvent.click(radio("Two sets"));
    described("Aᶜ");
  });

  // Catches: the checker reporting the wrong sets or the wrong verdict for the result.
  it("checks one element's membership", () => {
    render(<SetOperations />);
    expect(screen.getByText("6 is in A and B, so it is in A ∪ B.")).toBeInTheDocument();
    fireEvent.change(checker(), { target: { value: "7" } });
    expect(screen.getByText("7 is in none of A and B, so it is not in A ∪ B.")).toBeInTheDocument();
    fireEvent.click(radio("Three sets"));
    expect(
      screen.getByText("7 is in C but not A and B, so it is in A ∪ B ∪ C."),
    ).toBeInTheDocument();
  });

  // Catches: discrete changes made silently for a screen-reader user.
  it("announces a change once it settles", () => {
    vi.useFakeTimers();
    render(<SetOperations />);
    fireEvent.click(radio("Intersection ∩"));
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toHaveTextContent("A ∩ B");
    expect(liveStatus()).toHaveTextContent("6 is in A and B, so it is in A ∩ B.");
  });
});
