import type { IsoBox } from "./iso-picture";

const WHITE = "#ffffff";
const INDIGO = "#4a44b8";
const LAVENDER = "#928ed4";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export interface CourseArt {
  /** The card's ground; dark ink reads on all of them. */
  color: string;
  boxes: IsoBox[];
}

/** A matrix with its diagonal raised. */
const mathematics: IsoBox[] = range(6).flatMap((x) =>
  range(6).map((z) => ({
    at: [x, 0, z] as const,
    color: x === z ? WHITE : INDIGO,
    size: [0.92, x === z ? 1.5 : 0.45, 0.92] as const,
  })),
);

/** A histogram with its peak picked out. */
const fundamentals: IsoBox[] = [1, 2, 4, 5.4, 4, 2, 1].map((height, x) => ({
  at: [x, 0, 0],
  color: x === 3 ? WHITE : INDIGO,
  size: [0.92, height, 0.92],
}));

/** A sequence growing by one token a step. */
const inference: IsoBox[] = range(4).flatMap((step) =>
  range(step + 3).map((x) => ({
    at: [x, 0, step * 1.3] as const,
    color: x === step + 2 ? WHITE : INDIGO,
    size: [0.9, 0.9, 0.9] as const,
  })),
);

/** One entry point, wired to three stacks of servers. */
const systemDesign: IsoBox[] = [
  { at: [0, 0, 2.1], color: WHITE, size: [1.5, 1.5, 1.5] },
  { at: [1.5, 0, 2.7], color: INDIGO, size: [1, 0.12, 0.3] },
  { at: [2.4, 0, 0.5], color: INDIGO, size: [0.3, 0.12, 4.7] },
  ...[0, 2.2, 4.4].flatMap((z): IsoBox[] => [
    { at: [2.7, 0, z + 0.5], color: INDIGO, size: [1.6, 0.12, 0.3] },
    ...range(3).map((y) => ({
      at: [4.3, y * 0.72, z] as const,
      color: y < 2 ? INDIGO : WHITE,
      size: [1.3, 0.6, 1.3] as const,
    })),
  ]),
];

/** The model on top of the layers that carry it. */
const production: IsoBox[] = [
  { at: [0, 0, 0], color: INDIGO, size: [5, 0.5, 5] },
  { at: [0.8, 1.3, 0.8], color: LAVENDER, size: [3.4, 0.5, 3.4] },
  { at: [1.6, 2.6, 1.6], color: WHITE, size: [1.8, 1.2, 1.8] },
];

/** An arm reaching down to a block. */
const robotics: IsoBox[] = [
  { at: [0, 0, 0], color: INDIGO, size: [2, 0.5, 2] },
  ...range(4).map((y) => ({ at: [0.5, 0.55 + y, 0.5] as const, color: INDIGO })),
  ...range(4).map((x) => ({ at: [1.5 + x, 3.55, 0.5] as const, color: INDIGO })),
  { at: [4.5, 2.55, 0.5], color: INDIGO },
  { at: [4.5, 0, 0.5], color: WHITE },
];

/** Stairs, for a course with no picture of its own yet. */
const fallback: CourseArt = {
  color: "#7fe37a",
  boxes: range(5).map((x) => ({
    at: [x, 0, 0],
    color: x === 4 ? WHITE : INDIGO,
    size: [0.94, x + 1, 2.4],
  })),
};

const ART: Record<string, CourseArt> = {
  "mathematics-for-machine-learning": { color: "#ffd34d", boxes: mathematics },
  "machine-learning-fundamentals": { color: "#ff8c9f", boxes: fundamentals },
  "inference-engineering": { color: "#5fe0c0", boxes: inference },
  "system-design-fundamentals": { color: "#ff9d5c", boxes: systemDesign },
  "production-ai-systems": { color: "#8ab4ff", boxes: production },
  "robotics-foundations": { color: "#c79bff", boxes: robotics },
};

export const courseArt = (slug: string): CourseArt => ART[slug] ?? fallback;
