// A small layered layout for the topic map: prerequisites flow left to right in columns.
//
// 1. Layering by longest path: a lesson sits one column right of its furthest-right
//    prerequisite, so every edge points rightwards. Kahn's algorithm, O(V + E).
// 2. Ordering within a column: start in curriculum order (the order the API lists lessons),
//    then a few barycenter sweeps, alternately left to right (by prerequisites) and right to
//    left (by dependants). A lesson moves towards the mean relative height of its neighbours
//    in the other columns, which removes most crossings. Each sweep is O(E + V log V).
// 3. Wrapping: a column taller than MAX_COLUMN_ROWS is split into side-by-side columns of
//    equal height. Most lessons without prerequisites share column 0, so without this a
//    sparse curriculum of hundreds of lessons would be one column thousands of pixels tall.
//    Edges only join different layers, so every edge still points rightwards.
// 4. Coordinates: fixed-size boxes on a grid. Every column starts at the top.
//
// No dummy nodes are added for edges that skip columns: the curriculum has hundreds of
// lessons, and dummies would multiply the work and the SVG for little gain at this scale.

export interface LayoutInput {
  /** Node ids in curriculum order; ties in the layout keep this order. */
  nodes: readonly string[];
  edges: readonly { from: string; to: string }[];
}

export interface PlacedNode {
  id: string;
  /** Prerequisite depth: 0 without prerequisites, else one past the deepest prerequisite. */
  layer: number;
  /** Index within its layer, top to bottom, before wrapping. */
  row: number;
  /** The drawn column, left to right; a wrapped layer spans several. */
  column: number;
  /** Top-left corner of the node's box. */
  x: number;
  y: number;
}

export interface Layout {
  /** Every node, in reading order: column by column, top to bottom. */
  nodes: PlacedNode[];
  byId: ReadonlyMap<string, PlacedNode>;
  layerCount: number;
  /** The number of drawn columns, at least `layerCount`. */
  columnCount: number;
  width: number;
  height: number;
}

export const NODE_WIDTH = 216;
export const NODE_HEIGHT = 56;
export const COLUMN_GAP = 96;
export const ROW_GAP = 20;
export const MARGIN = 24;
/** The most lessons drawn in one column; about what fits a laptop screen at the fit scale. */
export const MAX_COLUMN_ROWS = 12;
const SWEEPS = 4;

/**
 * The column of each node: 0 without prerequisites, else one past its furthest prerequisite.
 * Edges naming unknown nodes are ignored. Nodes on a cycle (the content loader rejects
 * cycles, so only hand-made data has one) are put in column 0 rather than looping forever.
 */
function longestPathLayers(
  nodes: readonly string[],
  preds: ReadonlyMap<string, string[]>,
  succs: ReadonlyMap<string, string[]>,
): Map<string, number> {
  const indegree = new Map(nodes.map((id) => [id, preds.get(id)!.length]));
  const layer = new Map<string, number>();
  const queue = nodes.filter((id) => indegree.get(id) === 0);
  for (const id of queue) layer.set(id, 0);
  for (let head = 0; head < queue.length; head++) {
    const id = queue[head]!;
    const next = layer.get(id)! + 1;
    for (const succ of succs.get(id)!) {
      layer.set(succ, Math.max(layer.get(succ) ?? 0, next));
      const left = indegree.get(succ)! - 1;
      indegree.set(succ, left);
      if (left === 0) queue.push(succ);
    }
  }
  for (const id of nodes) if (indegree.get(id)! > 0) layer.set(id, 0);
  return layer;
}

/** Records each node's relative height in [0, 1], so columns of different sizes compare. */
function setRelativeRows(column: readonly string[], rel: Map<string, number>): void {
  const span = Math.max(column.length - 1, 1);
  column.forEach((id, row) => rel.set(id, column.length === 1 ? 0.5 : row / span));
}

/**
 * Reorders each column by the mean relative height of each node's neighbours (`neighbours`),
 * visiting columns in `order`. A node with no neighbours keeps its own height. The sort is
 * stable, so ties keep the current order.
 */
function sweep(
  columns: string[][],
  order: number[],
  neighbours: ReadonlyMap<string, string[]>,
): void {
  const rel = new Map<string, number>();
  for (const column of columns) setRelativeRows(column, rel);
  for (const index of order) {
    const column = columns[index]!;
    const weight = new Map<string, number>();
    for (const id of column) {
      const near = neighbours.get(id)!;
      weight.set(
        id,
        near.length === 0
          ? rel.get(id)!
          : near.reduce((sum, n) => sum + rel.get(n)!, 0) / near.length,
      );
    }
    column.sort((a, b) => weight.get(a)! - weight.get(b)!);
    setRelativeRows(column, rel);
  }
}

/** Lays out a prerequisite graph in columns; deterministic for a given input. */
export function layoutGraph({ nodes, edges }: LayoutInput): Layout {
  const known = new Set(nodes);
  const preds = new Map(nodes.map((id) => [id, [] as string[]]));
  const succs = new Map(nodes.map((id) => [id, [] as string[]]));
  for (const { from, to } of edges) {
    if (!known.has(from) || !known.has(to) || from === to) continue;
    preds.get(to)!.push(from);
    succs.get(from)!.push(to);
  }

  const layer = longestPathLayers(nodes, preds, succs);
  const layerCount = nodes.length === 0 ? 0 : Math.max(...layer.values()) + 1;
  const columns: string[][] = Array.from({ length: layerCount }, () => []);
  for (const id of nodes) columns[layer.get(id)!]!.push(id);

  const forward = columns.map((_, i) => i).slice(1);
  const backward = columns
    .map((_, i) => i)
    .reverse()
    .slice(1);
  for (let pass = 0; pass < SWEEPS; pass++) {
    if (pass % 2 === 0) sweep(columns, forward, preds);
    else sweep(columns, backward, succs);
  }

  const placed: PlacedNode[] = [];
  let column = 0;
  let tallest = 0;
  columns.forEach((ids, l) => {
    // Splits a layer longer than MAX_COLUMN_ROWS into consecutive columns of equal height.
    const height = Math.ceil(ids.length / Math.ceil(ids.length / MAX_COLUMN_ROWS));
    tallest = Math.max(tallest, height);
    ids.forEach((id, row) => {
      const c = column + Math.floor(row / height);
      placed.push({
        id,
        layer: l,
        row,
        column: c,
        x: MARGIN + c * (NODE_WIDTH + COLUMN_GAP),
        y: MARGIN + (row % height) * (NODE_HEIGHT + ROW_GAP),
      });
    });
    column += Math.ceil(ids.length / height);
  });

  return {
    nodes: placed,
    byId: new Map(placed.map((n) => [n.id, n])),
    layerCount,
    columnCount: column,
    width: column === 0 ? 0 : 2 * MARGIN + column * NODE_WIDTH + (column - 1) * COLUMN_GAP,
    height: tallest === 0 ? 0 : 2 * MARGIN + tallest * NODE_HEIGHT + (tallest - 1) * ROW_GAP,
  };
}

/** The SVG path of an edge: a horizontal S-curve from the right of `from` to the left of `to`. */
export function edgePath(from: PlacedNode, to: PlacedNode): string {
  const x1 = from.x + NODE_WIDTH;
  const y1 = from.y + NODE_HEIGHT / 2;
  const x2 = to.x;
  const y2 = to.y + NODE_HEIGHT / 2;
  const bend = Math.max((x2 - x1) / 2, COLUMN_GAP / 2);
  return `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`;
}
