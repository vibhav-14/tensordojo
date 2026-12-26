import type { SimKey } from "@/components/sims/sims";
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

/** Layers of units, narrowing to one answer. */
const deepLearning: IsoBox[] = [4, 3, 2, 1].flatMap((n, layer) =>
  range(n).flatMap((y) =>
    range(n).map((z) => ({
      at: [layer * 1.9, y + (4 - n) / 2, z + (4 - n) / 2] as const,
      color: n === 1 ? WHITE : INDIGO,
      size: [0.86, 0.86, 0.86] as const,
    })),
  ),
);

/** Which earlier tokens each token looks at; the last row is the one being written. */
const transformers: IsoBox[] = range(6).flatMap((row) =>
  range(row + 1).map((x) => ({
    at: [x, 0, row] as const,
    color: row === 5 ? WHITE : INDIGO,
    size: [0.92, 0.4 + ((x * 5 + row * 3) % 4) * 0.45, 0.92] as const,
  })),
);

/** A grid world: walls, the path that was learned and its goal. */
const reinforcement: IsoBox[] = ["..#..", "..#.G", "....o", "#.#oo", "ooooo"].flatMap((row, z) =>
  [...row].map((cell, x) => ({
    at: [x, 0, z] as const,
    color: cell === "G" ? WHITE : cell === "o" ? LAVENDER : INDIGO,
    size: [0.92, { G: 1.8, "#": 1.1 }[cell] ?? 0.3, 0.92] as const,
  })),
);

/** A loop that keeps going round, with one stage running. */
const mlops: IsoBox[] = range(5).flatMap((x) =>
  range(5)
    .filter((z) => x % 4 === 0 || z % 4 === 0)
    .map((z) => ({
      at: [x, 0, z] as const,
      color: x === 4 && z === 2 ? WHITE : INDIGO,
      size: [0.92, x % 2 === 0 && z % 2 === 0 ? 1.4 : 0.5, 0.92] as const,
    })),
);

/** Paired results, old against new, with the one that held up picked out. */
const research: IsoBox[] = [
  [2.2, 2.5],
  [1.8, 1.5],
  [2.4, 4.2],
  [2, 2.3],
].flatMap(([before, after], pair) => [
  { at: [pair * 2.4, 0, 0], color: LAVENDER, size: [0.92, before!, 0.92] },
  { at: [pair * 2.4 + 1, 0, 0], color: pair === 2 ? WHITE : INDIGO, size: [0.92, after!, 0.92] },
]);

/** A small robot on its track. */
const robotLearning: IsoBox[] = [
  { at: [0, 0, 0], color: INDIGO, size: [2.6, 0.8, 1.6] },
  { at: [-0.1, 0.9, 0.2], color: LAVENDER, size: [2.8, 1.8, 1.4] },
  { at: [0.4, 2.8, 0.3], color: WHITE, size: [1.8, 1.3, 1.1] },
  { at: [0.8, 3.3, 1.4], color: INDIGO, size: [0.3, 0.35, 0.05] },
  { at: [1.5, 3.3, 1.4], color: INDIGO, size: [0.3, 0.35, 0.05] },
  { at: [2.75, 1.5, 0.5], color: INDIGO, size: [0.5, 0.5, 1.6] },
];

/** The checkerboard that cameras are calibrated with. */
const calibration: IsoBox[] = range(6).flatMap((x) =>
  range(5).map((y) => ({
    at: [x, y, 0] as const,
    color: (x + y) % 2 === 0 ? WHITE : INDIGO,
    size: [1, 1, 0.5] as const,
  })),
);

/** An estimate whose uncertainty shrinks with every measurement. */
const estimation: IsoBox[] = [3.2, 2.5, 1.8, 1.2].flatMap((spread, i): IsoBox[] => [
  { at: [i * 2.9 - spread / 2, 0, -spread / 2], color: INDIGO, size: [spread, 0.4, spread] },
  { at: [i * 2.9 - 0.4, 0.42, -0.4], color: i === 3 ? WHITE : LAVENDER, size: [0.8, 0.8, 0.8] },
]);

/** A quadrotor above its landing pad. */
const drones: IsoBox[] = [
  { at: [1, -2.4, 1], color: LAVENDER, size: [3, 0.15, 3] },
  { at: [0.6, 0, 2.3], color: INDIGO, size: [3.8, 0.3, 0.4] },
  { at: [2.3, 0, 0.6], color: INDIGO, size: [0.4, 0.3, 3.8] },
  { at: [2, 0.3, 2], color: WHITE, size: [1, 0.8, 1] },
  ...(
    [
      [2, -0.3],
      [-0.3, 2],
      [4.3, 2],
      [2, 4.3],
    ] as const
  ).map(([x, z]): IsoBox => ({ at: [x, 0.4, z], color: INDIGO, size: [1, 0.3, 1] })),
];

/** A system inside the limits it has to stay within. */
const safety: IsoBox[] = range(7).flatMap((x) =>
  range(7).flatMap((z): IsoBox[] => {
    const ring = Math.max(Math.abs(x - 3), Math.abs(z - 3));
    if (ring === 0) return [{ at: [x, 0, z], color: WHITE, size: [0.92, 2.4, 0.92] }];
    if (ring === 2) return [];
    return [
      {
        at: [x, 0, z],
        color: ring === 1 ? LAVENDER : INDIGO,
        size: [0.92, ring === 1 ? 0.4 : 0.9, 0.92],
      },
    ];
  }),
);

/** Stairs: a roadmap, or a course with no picture of its own yet. */
const stairs: CourseArt = {
  color: "#7fe37a",
  boxes: range(5).map((x) => ({
    at: [x, 0, 0],
    color: x === 0 ? WHITE : INDIGO,
    size: [0.94, 5 - x, 2.4],
  })),
};

const ART: Record<string, CourseArt> = {
  "mathematics-for-machine-learning": { color: "#ffd34d", boxes: mathematics },
  "machine-learning-fundamentals": { color: "#ff8c9f", boxes: fundamentals },
  "inference-engineering": { color: "#5fe0c0", boxes: inference },
  "system-design-fundamentals": { color: "#ff9d5c", boxes: systemDesign },
  "production-ai-systems": { color: "#8ab4ff", boxes: production },
  "robotics-foundations": { color: "#c79bff", boxes: robotics },
  "deep-learning-foundations": { color: "#8ab4ff", boxes: deepLearning },
  "transformers-and-language-models": { color: "#ff9fd6", boxes: transformers },
  "reinforcement-learning": { color: "#ffd34d", boxes: reinforcement },
  "ml-engineering-and-mlops": { color: "#5fe0c0", boxes: mlops },
  "ai-research-methods": { color: "#ff8c9f", boxes: research },
  "machine-learning-for-robots": { color: "#ff9d5c", boxes: robotLearning },
  "sensors-and-calibration": { color: "#5fe0c0", boxes: calibration },
  "state-estimation-and-sensor-fusion": { color: "#ffd34d", boxes: estimation },
  "aerial-robotics-drones": { color: "#8ab4ff", boxes: drones },
  "safety-critical-autonomy": { color: "#ff9fd6", boxes: safety },
};

/** A two-link arm reaching out from its base. */
const arm: IsoBox[] = [
  { at: [0, 0, 0], color: INDIGO, size: [2, 0.6, 2] },
  { at: [0.6, 0.6, 0.6], color: LAVENDER, size: [0.8, 3, 0.8] },
  { at: [0.6, 3.6, 0.6], color: INDIGO, size: [4, 0.8, 0.8] },
  { at: [4.6, 3.6, 0.6], color: WHITE, size: [0.8, 0.8, 0.8] },
];

/** A cart on a rail, between the marks its sensor reads against. */
const cart: IsoBox[] = [
  { at: [0, 0, 0.8], color: INDIGO, size: [8, 0.25, 0.5] },
  ...range(5).map((i): IsoBox => ({
    at: [i * 1.8, 0, 2.2],
    color: LAVENDER,
    size: [0.3, 0.8, 0.3],
  })),
  { at: [3.1, 0.25, 0.3], color: WHITE, size: [1.8, 1.1, 1.5] },
];

/** The simulations' pictures, by key. */
export const simArt: Record<SimKey, CourseArt> = {
  "two-link-arm": { color: "#ffd34d", boxes: arm },
  "kalman-1d": { color: "#5fe0c0", boxes: cart },
  "quadrotor-attitude": { color: "#8ab4ff", boxes: drones },
};

/** First, second and third place. */
export const contestArt: CourseArt = {
  color: "#ff9fd6",
  boxes: [
    { at: [0, 0, 0], color: INDIGO, size: [1.9, 2, 1.9] },
    { at: [2, 0, 0], color: WHITE, size: [1.9, 3.2, 1.9] },
    { at: [4, 0, 0], color: LAVENDER, size: [1.9, 1.2, 1.9] },
  ],
};

export const courseArt = (slug: string): CourseArt => ART[slug] ?? stairs;
export const roadmapArt = stairs;
