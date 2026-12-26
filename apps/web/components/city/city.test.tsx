import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CityView } from "./city";
import type { Tower } from "./towers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
// jsdom has no WebGL, as an old phone may not: these tests see the still picture.
vi.mock("@/components/sims/stage/webgl", () => ({ hasWebGL2: () => false }));

const block = (slug: string, solved: boolean) => ({
  slug,
  title: slug,
  difficulty: "easy" as const,
  solved,
});
const towers: Tower[] = [
  {
    tag: "metrics",
    name: "Metrics",
    color: "#ffd34d",
    total: 3,
    solved: 1,
    blocks: [block("a", true), block("b", false)],
  },
  {
    tag: null,
    name: "Other topics",
    color: "#4cc9ee",
    total: 1,
    solved: 0,
    blocks: [block("c", false)],
  },
];

const unlit = (container: HTMLElement) => container.querySelectorAll("path[data-unlit]").length;

afterEach(() => vi.clearAllMocks());

describe("CityView", () => {
  // Catches: a visitor shown somebody's progress, or a city that is dark because nobody is
  // signed in.
  it("shows a visitor the whole catalogue in colour and claims no progress", () => {
    const { container } = render(<CityView towers={towers} signedIn={false} />);
    expect(unlit(container)).toBe(0);
    expect(screen.getByText("3 problems, one block each")).toBeInTheDocument();
    expect(screen.queryByText(/lit/)).not.toBeInTheDocument();
  });

  // Catches: solved and unsolved blocks looking the same to the learner who solved them.
  it("lights only what a signed-in learner has solved", () => {
    const { container } = render(<CityView towers={towers} signedIn />);
    // Two unsolved blocks and one solved, each standing alone and so showing three faces, less
    // those that a neighbour covers.
    expect(unlit(container)).toBe(6);
    expect(container.querySelectorAll(".city-tower path:not([data-unlit])")).toHaveLength(2);
    expect(screen.getByText("1 of 3 blocks lit")).toBeInTheDocument();
  });

  // Catches: the topics only reachable by pointing at the picture.
  it("links every tower from a list that needs no pointer", () => {
    render(<CityView towers={towers} signedIn />);
    const links = within(
      screen.getByRole("navigation", { name: "Problems by topic" }),
    ).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Metrics1/3", "/problems?tag=metrics"],
      ["Other topics0/1", "/problem-list"],
    ]);
  });
});
