import { describe, expect, it } from "vitest";
import { courseInitials, courseName, reachable, wrapLabel } from "./graph";
import { layoutGraph, NODE_HEIGHT, NODE_WIDTH, type Layout, type LayoutInput } from "./layout";

const columns = (layout: Layout) => {
  const out: string[][] = [];
  for (const n of layout.nodes) (out[n.layer] ??= []).push(n.id);
  return out;
};

/** Crossings between edges that join the same pair of adjacent columns. */
function crossings(layout: Layout, edges: LayoutInput["edges"]): number {
  const spans = edges
    .map((e) => [layout.byId.get(e.from)!, layout.byId.get(e.to)!] as const)
    .filter(([a, b]) => b.layer === a.layer + 1);
  let count = 0;
  for (let i = 0; i < spans.length; i++) {
    for (let j = i + 1; j < spans.length; j++) {
      const [a1, b1] = spans[i]!;
      const [a2, b2] = spans[j]!;
      if (a1.layer !== a2.layer) continue;
      if ((a1.row - a2.row) * (b1.row - b2.row) < 0) count++;
    }
  }
  return count;
}

/** A deterministic pseudo-random DAG: each node needs up to three earlier nodes. */
function syntheticCurriculum(size: number): LayoutInput {
  let seed = 42;
  const random = () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2 ** 31;
    return seed / 2 ** 31;
  };
  const nodes = Array.from({ length: size }, (_, i) => `course-${i % 7}/lesson-${i}`);
  const edges: { from: string; to: string }[] = [];
  for (let i = 1; i < size; i++) {
    const wanted = Math.floor(random() * 4);
    const picked = new Set<number>();
    for (let k = 0; k < wanted; k++) picked.add(Math.floor(random() * i));
    for (const p of picked) edges.push({ from: nodes[p]!, to: nodes[i]! });
  }
  return { nodes, edges };
}

describe("layoutGraph", () => {
  // Catches: a lesson drawn level with or left of something it needs, so arrows point back.
  it("puts each lesson one column right of its furthest prerequisite", () => {
    const layout = layoutGraph({
      nodes: ["a", "b", "c", "d", "lonely"],
      edges: [
        { from: "a", to: "b" },
        { from: "b", to: "c" },
        { from: "a", to: "c" },
        { from: "c", to: "d" },
      ],
    });
    expect(Object.fromEntries(layout.nodes.map((n) => [n.id, n.layer]))).toEqual({
      a: 0,
      lonely: 0,
      b: 1,
      c: 2,
      d: 3,
    });
    expect(layout.layerCount).toBe(4);
  });

  // Catches: the crossing-reduction pass missing or sorting the wrong way.
  it("reorders a column to undo crossings the curriculum order would draw", () => {
    const input: LayoutInput = {
      nodes: ["a", "b", "needs-b", "needs-a"],
      edges: [
        { from: "b", to: "needs-b" },
        { from: "a", to: "needs-a" },
      ],
    };
    const layout = layoutGraph(input);
    expect(columns(layout)).toEqual([
      ["a", "b"],
      ["needs-a", "needs-b"],
    ]);
    expect(crossings(layout, input.edges)).toBe(0);
  });

  // Catches: unstable ordering (a page that reshuffles on every render) and lessons with no
  // edges losing their curriculum order.
  it("is deterministic and keeps curriculum order where nothing pulls a node away", () => {
    const input: LayoutInput = { nodes: ["z", "y", "x"], edges: [] };
    expect(columns(layoutGraph(input))).toEqual([["z", "y", "x"]]);
    const big = syntheticCurriculum(120);
    expect(layoutGraph(big).nodes).toEqual(layoutGraph(big).nodes);
  });

  // Catches: an edge to a lesson the map does not show (filtered out or unknown) crashing the
  // layout or pulling an unrelated node into a later column.
  it("ignores edges whose ends are not nodes, and survives a cycle", () => {
    const layout = layoutGraph({
      nodes: ["a", "b", "c"],
      edges: [
        { from: "ghost", to: "a" },
        { from: "b", to: "c" },
        { from: "c", to: "b" },
      ],
    });
    expect(layout.nodes.map((n) => n.id).sort()).toEqual(["a", "b", "c"]);
    expect(layoutGraph({ nodes: [], edges: [] })).toMatchObject({ width: 0, height: 0 });
  });

  // Catches: overlapping boxes, or a layout too slow for the full curriculum (~400 lessons).
  it("lays out 500 lessons without overlaps, every edge rightwards, within budget", () => {
    const input = syntheticCurriculum(500);
    expect(input.edges.length).toBeGreaterThan(500);
    const started = performance.now();
    const layout = layoutGraph(input);
    const elapsed = performance.now() - started;

    expect(layout.nodes).toHaveLength(500);
    for (const { from, to } of input.edges) {
      expect(layout.byId.get(to)!.layer).toBeGreaterThan(layout.byId.get(from)!.layer);
    }
    const corners = new Set(layout.nodes.map((n) => `${n.x},${n.y}`));
    expect(corners.size).toBe(500);
    for (const n of layout.nodes) {
      expect(n.x + NODE_WIDTH).toBeLessThanOrEqual(layout.width);
      expect(n.y + NODE_HEIGHT).toBeLessThanOrEqual(layout.height);
    }
    // A generous budget: the layout takes a few milliseconds; a quadratic slip takes seconds.
    expect(elapsed).toBeLessThan(500);
  });

  // Catches: the barycenter sweeps making a large graph worse than the order they start from.
  it("draws fewer crossings than the plain curriculum order on a large graph", () => {
    const input = syntheticCurriculum(300);
    const layout = layoutGraph(input);
    // The same columns, each in curriculum order, as a baseline.
    const order = new Map(input.nodes.map((id, i) => [id, i]));
    const baseline: Layout = {
      ...layout,
      byId: new Map(
        columns(layout).flatMap((column) =>
          [...column]
            .sort((a, b) => order.get(a)! - order.get(b)!)
            .map((id, row) => [id, { ...layout.byId.get(id)!, row }] as const),
        ),
      ),
    };
    expect(crossings(layout, input.edges)).toBeLessThan(crossings(baseline, input.edges));
  });
});

describe("topic map helpers", () => {
  // Catches: highlighting that stops one step away, or loops forever on shared ancestors.
  it("finds every ancestor through shared prerequisites", () => {
    const preds = new Map([
      ["d", ["b", "c"]],
      ["b", ["a"]],
      ["c", ["a"]],
      ["a", []],
    ]);
    expect([...reachable("d", preds)].sort()).toEqual(["a", "b", "c"]);
    expect(reachable("a", preds).size).toBe(0);
  });

  // Catches: a legend or panel showing raw slugs, or initials that read as colour-only marks.
  it.each([
    ["mathematics-for-machine-learning", "Mathematics for machine learning", "MML"],
    ["production-ai-systems", "Production AI systems", "PAS"],
    ["fixture-course", "Fixture course", "FC"],
  ])("names %s as %s with initials %s", (slug, name, initials) => {
    expect(courseName(slug)).toBe(name);
    expect(courseInitials(slug)).toBe(initials);
  });

  // Catches: long titles overflowing their box, or short ones gaining a stray ellipsis.
  it.each([
    ["Functions and mappings", ["Functions and mappings"]],
    ["Reading set notation in definitions", ["Reading set notation in", "definitions"]],
    [
      "Summation and product notation for losses and likelihoods",
      ["Summation and product", "notation for losses…"],
    ],
    ["Supercalifragilisticexpialidocious", ["Supercalifragilisticex…"]],
  ])("wraps %j", (title, lines) => {
    expect(wrapLabel(title, 23, 2)).toEqual(lines);
  });
});
