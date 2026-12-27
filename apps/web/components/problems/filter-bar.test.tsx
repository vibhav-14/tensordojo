import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FilterBar } from "./filter-bar";
import type { CatalogueFilters } from "./filters";

afterEach(() => {
  vi.useRealTimers();
});

function renderBar(filters: CatalogueFilters, onChange = vi.fn()) {
  const props = { onChange, onClear: vi.fn(), tags: [], companies: [], showStatus: false };
  const view = render(<FilterBar filters={filters} {...props} />);
  return {
    onChange,
    setFilters: (next: CatalogueFilters) => view.rerender(<FilterBar filters={next} {...props} />),
  };
}

describe("FilterBar", () => {
  // Catches: text typed just before pressing Back being searched for on top of the restored
  // page, which pushes a new entry and throws away the forward history.
  it("cancels a pending search when the URL changes underneath it", () => {
    vi.useFakeTimers();
    const { onChange, setFilters } = renderBar({ page: 1, difficulty: "easy" });
    const search = screen.getByRole("searchbox", { name: "Search problems" });
    fireEvent.change(search, { target: { value: "sof" } });

    setFilters({ page: 1 });
    act(() => vi.advanceTimersByTime(1000));

    expect(onChange).not.toHaveBeenCalled();
    expect(search).toHaveValue("");
  });
});
