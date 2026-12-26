import type { CityBlock, Tower } from "./towers";

// Where every block stands and how the city is seen, shared by the still picture and the 3-D
// scene so that one can take over from the other without a jump. x and z on the ground, y up.

/** The tallest tower stands at the back, where it hides nobody; the smallest in front. */
const PLOTS = [
  [-1, -1],
  [-1, 0],
  [0, -1],
  [1, -1],
  [-1, 1],
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
] as const;
const PLOT_GAP = 2.95;
/** The square of a tower's blocks, and of the tile under it. */
const FOOTPRINT = 2;
export const PLATE = { size: 2.6, height: 0.34 } as const;
/** A tower that would pass this many floors gets more, smaller blocks per floor instead. */
const MAX_FLOORS = 9;
/** How much of its cell a block fills. */
const FILL = 0.94;

export type Point = readonly [x: number, y: number, z: number];

export interface PlacedBlock {
  block: CityBlock;
  tower: number;
  /** Centre of the block. */
  center: Point;
  /** Cell in the tower, for finding neighbours. */
  cell: readonly [column: number, floor: number, row: number];
}

export interface CityLayout {
  /** Edge of a block. */
  size: number;
  blocks: PlacedBlock[];
  towers: { x: number; z: number; top: number }[];
  view: CityView;
}

/** The height the resting camera looks at, and from how far, so that the whole city fits. */
export interface CityView {
  target: number;
  distance: number;
}

export function layoutCity(towers: readonly Tower[]): CityLayout {
  const tallest = Math.max(1, ...towers.map((tower) => tower.blocks.length));
  const side = Math.max(2, Math.ceil(Math.sqrt(tallest / MAX_FLOORS)));
  const pitch = FOOTPRINT / side;
  const byHeight = towers.map((_, i) => i);
  byHeight.sort((a, b) => towers[b]!.blocks.length - towers[a]!.blocks.length || a - b);

  const placed: CityLayout["towers"] = [];
  byHeight.forEach((index, rank) => {
    const [column, row] = PLOTS[rank]!;
    const floors = Math.ceil(towers[index]!.blocks.length / side ** 2);
    placed[index] = { x: column * PLOT_GAP, z: row * PLOT_GAP, top: floors * pitch };
  });
  const blocks = towers.flatMap((tower, index) =>
    tower.blocks.map((block, i): PlacedBlock => {
      const cell = [i % side, Math.floor(i / side ** 2), Math.floor(i / side) % side] as const;
      const { x, z } = placed[index]!;
      const offset = (n: number) => (n + 0.5) * pitch - FOOTPRINT / 2;
      return {
        block,
        tower: index,
        center: [x + offset(cell[0]), (cell[1] + 0.5) * pitch, z + offset(cell[2])],
        cell,
      };
    }),
  );
  return { size: pitch * FILL, blocks, towers: placed, view: fitView(placed) };
}

/** The camera's lens, and its angle at rest: turned `yaw` and raised `pitch`, in radians. */
export const CAMERA = { fov: 24, yaw: 0.72, pitch: 0.5 } as const;
/** The width to height ratio the resting camera is framed for. */
export const FIT_ASPECT = 1.09;

/** What the still picture does in a box narrower than that: shrink, with the same perspective. */
export const cameraZoom = (aspect: number) => Math.min(1, aspect / FIT_ASPECT);

/** The still picture's size: what the resting camera sees, 500 units from centre to top. */
export const VIEW = { width: 1000 * FIT_ASPECT, height: 1000 } as const;

/** Room over a tower for its label. */
export const LABEL_HEIGHT = 0.75;
/** Closer than this the few blocks of a small catalogue would loom. */
const MIN_DISTANCE = 29;
/** Share of the picture's height the city may take. */
const FIT_HEIGHT = 0.94;

/** Where the resting camera sees a point: `VIEW` units from the centre, x right and y down. */
export function project(
  [x, y, z]: Point,
  { target, distance }: CityView,
): readonly [number, number] {
  const { yaw, pitch, fov } = CAMERA;
  const height = y - target;
  const right = x * Math.cos(yaw) - z * Math.sin(yaw);
  const forward = x * Math.sin(yaw) + z * Math.cos(yaw);
  const up = height * Math.cos(pitch) - forward * Math.sin(pitch);
  const depth = distance - (height * Math.sin(pitch) + forward * Math.cos(pitch));
  const scale = VIEW.height / 2 / Math.tan((fov * Math.PI) / 360) / depth;
  return [right * scale, -up * scale];
}

/** Centres the city, from the labels on its towers to the front corner of its tiles. */
function fitView(towers: CityLayout["towers"]): CityView {
  const half = PLATE.size / 2;
  const points: Point[] = towers.flatMap(({ x, z, top }) => [
    [x, top + 2 * LABEL_HEIGHT, z],
    [x + half, -PLATE.height, z + half],
  ]);
  const view = { target: 2.4, distance: 33 };
  if (points.length === 0) return view;
  // Perspective makes the exact answer awkward; a few corrections get within a pixel of it.
  for (let i = 0; i < 6; i++) {
    const heights = points.map((point) => project(point, view)[1]);
    const [top, bottom] = [Math.min(...heights), Math.max(...heights)];
    const perUnit = -project([0, view.target + 1, 0], view)[1];
    view.target -= (top + bottom) / 2 / perUnit;
    const share = (bottom - top) / (VIEW.height * FIT_HEIGHT);
    view.distance = Math.max(MIN_DISTANCE, view.distance * share);
  }
  return view;
}
