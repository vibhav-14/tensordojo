import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Pagination } from "./pagination";

function Harness({ initial, pageCount }: { initial: number; pageCount: number }) {
  const [page, setPage] = useState(initial);
  return <Pagination page={page} pageCount={pageCount} onPageChange={setPage} />;
}

function visiblePages(): string[] {
  return screen
    .getByRole("navigation", { name: "Pagination" })
    .textContent!.replace(/\s/g, "")
    .split("");
}

describe("Pagination", () => {
  it("marks the current page and collapses distant pages into an ellipsis", () => {
    render(<Harness initial={5} pageCount={9} />);
    expect(screen.getByRole("button", { name: "Page 5" })).toHaveAttribute("aria-current", "page");
    expect(visiblePages()).toEqual(["1", "…", "4", "5", "6", "…", "9"]);
  });

  it("shows a lone hidden page instead of an ellipsis that hides one number", () => {
    render(<Harness initial={3} pageCount={9} />);
    expect(screen.getByRole("button", { name: "Page 2" })).toBeInTheDocument();
  });

  it("moves with previous/next and disables them at the ends", async () => {
    const user = userEvent.setup();
    render(<Harness initial={1} pageCount={3} />);
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Next page" }));
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("button", { name: "Page 3" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });

  it("jumps to a clicked page", async () => {
    const user = userEvent.setup();
    render(<Harness initial={1} pageCount={9} />);
    await user.click(screen.getByRole("button", { name: "Page 9" }));
    expect(screen.getByRole("button", { name: "Page 9" })).toHaveAttribute("aria-current", "page");
  });

  it("renders nothing for a single page", () => {
    render(<Harness initial={1} pageCount={1} />);
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});
