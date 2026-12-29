import { useLayoutEffect, useState } from "react";
import { renderToString } from "react-dom/server";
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

  // Catches: a link to a search losing it. The built page has an empty field, and taking that over
  // while the URL's search arrives would clear the search again.
  it("keeps the URL's search that arrives as the built page starts up", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    function Page() {
      const [filters, setFilters] = useState<CatalogueFilters>({ page: 1 });
      useLayoutEffect(() => setFilters({ page: 1, q: "soft" }), []);
      const props = { filters, onChange, tags: [], companies: [], showStatus: false };
      return <FilterBar {...props} onClear={vi.fn()} />;
    }
    const container = document.body.appendChild(document.createElement("div"));
    container.innerHTML = renderToString(<Page />);
    render(<Page />, { container, hydrate: true });
    act(() => vi.advanceTimersByTime(1000));

    expect(screen.getByRole("searchbox", { name: "Search problems" })).toHaveValue("soft");
    expect(onChange).not.toHaveBeenCalled();
  });

  // Catches: a level chosen before the scripts ran throwing away the search in the address, which
  // the page has not read by then.
  it("says nothing about the search unless there is or was one", () => {
    const { onChange, setFilters } = renderBar({ page: 1 });
    fireEvent.click(screen.getByRole("radio", { name: "Easy" }));
    expect(onChange).toHaveBeenLastCalledWith({ difficulty: "easy" });
    setFilters({ page: 1, q: "soft" });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("radio", { name: "Hard" }));
    expect(onChange).toHaveBeenLastCalledWith({ q: undefined, difficulty: "hard" });
  });
});
