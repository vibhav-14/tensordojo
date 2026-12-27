import type { ReactNode } from "react";

// One picture for each lab, drawn from the lab's own maths. All of them stand on the same night
// ground in both themes, so the colours are fixed.

const SUN = "#ffd34d";
const MINT = "#5fe0c0";
const ROSE = "#ff7d92";
const SKY = "#8ac6ff";
const LILAC = "#c79bff";
const DIM = "#4640bd";
const FAINT = "#39349a";

type Point = readonly [x: number, y: number];

const WIDTH = 160;
const HEIGHT = 96;
const CENTRE: Point = [WIDTH / 2, HEIGHT / 2];

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const fixed = (n: number) => Number(n.toFixed(1));

function Line({
  points,
  color,
  width = 3,
  dashed,
  closed,
  fill = "none",
}: {
  points: readonly Point[];
  color: string;
  width?: number;
  dashed?: boolean;
  closed?: boolean;
  fill?: string;
}) {
  return (
    <path
      d={`M${points.map(([x, y]) => `${fixed(x)} ${fixed(y)}`).join("L")}${closed ? "Z" : ""}`}
      fill={fill}
      fillOpacity={0.35}
      stroke={color}
      strokeWidth={width}
      strokeDasharray={dashed ? "4 5" : undefined}
    />
  );
}

/** The graph of a function, over the whole width of the picture. */
const curve = (y: (x: number) => number): Point[] => range(41).map((i) => [i * 4, y(i * 4)]);

function Dots({ at, color, r = 3 }: { at: readonly Point[]; color: string; r?: number }) {
  return at.map(([x, y], i) => <circle key={i} cx={fixed(x)} cy={fixed(y)} r={r} fill={color} />);
}

/** Bars standing on the bottom edge, from their heights. */
function Bars({ heights, color }: { heights: readonly number[]; color: (i: number) => string }) {
  const step = 132 / heights.length;
  return heights.map((h, i) => (
    <rect
      key={i}
      x={fixed(14 + i * step + 2)}
      y={fixed(86 - h)}
      width={fixed(step - 4)}
      height={fixed(h)}
      rx={2}
      fill={color(i)}
    />
  ));
}

/** An arrow from the centre, or from `from`, to a point given in units with y up. */
function Arrow({ to, from = [0, 0], color }: { to: Point; from?: Point; color: string }) {
  const [a, b] = [place(from), place(to)];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const neck: Point = [b[0] - ux * 8, b[1] - uy * 8];
  return (
    <>
      <Line points={[a, neck]} color={color} width={3.5} />
      <path
        d={`M${fixed(b[0])} ${fixed(b[1])}L${fixed(neck[0] - uy * 4.5)} ${fixed(neck[1] + ux * 4.5)}L${fixed(neck[0] + uy * 4.5)} ${fixed(neck[1] - ux * 4.5)}Z`}
        fill={color}
      />
    </>
  );
}

/** A point in units, 16 px each with y up, on the picture. */
const place = ([x, y]: Point): Point => [CENTRE[0] + x * 16, CENTRE[1] - y * 16];

type Matrix = readonly [a: number, b: number, c: number, d: number];
const apply = ([a, b, c, d]: Matrix, [x, y]: Point): Point => [a * x + b * y, c * x + d * y];
const circle: Point[] = range(48).map((i) => [
  Math.cos((i * Math.PI) / 24),
  Math.sin((i * Math.PI) / 24),
]);

/** Points around the centre that look random and are the same on every render. */
const scatter = (radius: (share: number) => number): Point[] =>
  range(36).map((i) => {
    const r = radius((((i * 7) % 36) + 0.5) / 36);
    return [r * Math.cos(i * 2.4), r * Math.sin(i * 2.4)];
  });
/** Spread evenly over a disc. */
const cloud = scatter((share) => 1.9 * Math.sqrt(share));
/** Spread as a standard normal distribution. */
const normal = scatter((share) => Math.sqrt(-2 * Math.log(1 - share)));

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
/** A function on axes that cross in the middle: 18 px a unit across, 28 px a unit up. */
const activation = (f: (x: number) => number) => (x: number) => 50 - 28 * f((x - 80) / 18);
const bell = (mean: number) => (x: number) => 84 - 62 * Math.exp(-(((x - mean) / 22) ** 2));

function softmax(scores: readonly number[], temperature: number): number[] {
  const powers = scores.map((score) => Math.exp(score / temperature));
  const sum = powers.reduce((a, b) => a + b);
  return powers.map((power) => power / sum);
}

/** Gradient descent on a bowl four times steeper in one direction, as in the lab. */
function descent(): Point[] {
  const path: Point[] = [[-4.2, 2.2]];
  for (let i = 0; i < 9; i++) {
    const [x, y] = path.at(-1)!;
    path.push([x - 0.42 * x, y - 0.42 * 4 * y]);
  }
  return path;
}

/**
 * Points above and below a line. The offsets sum to zero and do not lean with x, which makes the
 * line their exact least-squares fit.
 */
const NOISE = [6, -13, 9, -7, 11, -11, 8, -3];
const fitted = (x: number) => 78 - 0.4 * x;
const noisy: Point[] = NOISE.map((off, i) => [20 + i * 17, fitted(20 + i * 17) - off]);

const TRANSFORM: Matrix = [1.7, 0.7, 0.5, 1.2];
const SPREAD: Matrix = [1.36, 0.16, 0.64, 0.48];
const SYMMETRIC: Matrix = [1.25, 0.95, 0.95, 1.25];

/** Two arrows from one tail, and their sum. */
const TAIL: Point = [-2.4, -1.4];
const U: Point = [0.2, 1.4];
const V: Point = [1.6, -0.9];
const SUM: Point = [U[0] + V[0] - TAIL[0], U[1] + V[1] - TAIL[1]];

const PICTURES: Record<string, () => ReactNode> = {
  "activation-explorer": () => (
    <>
      <Line points={curve(() => 50)} color={FAINT} width={2} />
      <Line points={curve(activation((x) => Math.max(0, x)))} color={SUN} />
      <Line points={curve(activation(Math.tanh))} color={ROSE} />
      <Line points={curve(activation(sigmoid))} color={MINT} />
    </>
  ),
  "softmax-temperature": () => {
    const scores = [1, 2.6, 1.6, 0.4, 2];
    return (
      <>
        <Bars heights={softmax(scores, 0.6).map((p) => p * 110)} color={() => SUN} />
        <Line
          points={softmax(scores, 4).map((p, i) => [27 + i * 26.4, 86 - p * 110])}
          color={SKY}
        />
      </>
    );
  },
  "gradient-descent-path": () => (
    <>
      {[4.6, 3.2, 1.8, 0.7].map((r) => (
        <Line
          key={r}
          points={circle.map(([x, y]) => place([r * x, (r * y) / 2]))}
          color={DIM}
          width={2}
          closed
        />
      ))}
      <Line points={descent().map(place)} color={SUN} />
      <Dots at={descent().map(place)} color={SUN} />
    </>
  ),
  "set-operations": () => (
    <>
      <circle cx={62} cy={48} r={34} fill={SKY} fillOpacity={0.35} stroke={SKY} strokeWidth={3} />
      <circle cx={98} cy={48} r={34} fill={ROSE} fillOpacity={0.35} stroke={ROSE} strokeWidth={3} />
      {/* Where the circles cross: 18 px either side of the middle, on radius 34. */}
      <path d="M80 19.2A34 34 0 0 1 80 76.8A34 34 0 0 1 80 19.2Z" fill={SUN} />
    </>
  ),
  "summation-explorer": () => (
    <Bars
      heights={range(7).map((i) => ((i + 1) ** 2 / 49) * 76)}
      color={(i) => (i < 5 ? MINT : DIM)}
    />
  ),
  "matrix-transform-2d": () => (
    <>
      {range(13).flatMap((i) => {
        const at = i - 6;
        const ends: [Point, Point][] = [
          [
            [at, -6],
            [at, 6],
          ],
          [
            [-6, at],
            [6, at],
          ],
        ];
        return ends.map(([a, b], j) => (
          <Line
            key={`${i}-${j}`}
            points={[place(apply(TRANSFORM, a)), place(apply(TRANSFORM, b))]}
            color={FAINT}
            width={1.5}
          />
        ));
      })}
      <Line
        points={(
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ] as const
        ).map((corner) => place(apply(TRANSFORM, corner)))}
        color={SUN}
        fill={SUN}
        width={1.5}
        closed
      />
      <Arrow to={apply(TRANSFORM, [1, 0])} color={ROSE} />
      <Arrow to={apply(TRANSFORM, [0, 1])} color={MINT} />
    </>
  ),
  "least-squares-fit": () => (
    <>
      {noisy.map(([x, y]) => (
        <rect
          key={x}
          x={x}
          y={fixed(Math.min(y, fitted(x)))}
          width={fixed(Math.abs(y - fitted(x)))}
          height={fixed(Math.abs(y - fitted(x)))}
          fill={ROSE}
          fillOpacity={0.4}
        />
      ))}
      <Line points={curve(fitted)} color={SUN} />
      <Dots at={noisy} color="#ffffff" r={3.5} />
    </>
  ),
  "bias-variance-polyfit": () => (
    <>
      {[-1, -0.4, 0.4, 1].map((k) => (
        <Line
          key={k}
          points={curve((x) => 48 - 22 * Math.sin(x / 26) - k * 17 * Math.sin(x / 9 + k))}
          color={DIM}
          width={2}
        />
      ))}
      <Line points={curve((x) => 48 - 22 * Math.sin(x / 26))} color={SUN} />
    </>
  ),
  "decision-boundary": () => {
    const side = ([x, y]: Point) => y > 0.7 * x + 0.5 * Math.sin(x * 1.4);
    const edge = range(41).map((i): Point => {
      const x = i / 4 - 5;
      return [x, 0.7 * x + 0.5 * Math.sin(x * 1.4)];
    });
    const points = cloud.map(([x, y]): Point => [x * 2.2, y * 1.3]);
    return (
      <>
        <path
          d={`M0 0L${edge.map((p) => place(p).map(fixed).join(" ")).join("L")}L160 0Z`}
          fill={SKY}
          fillOpacity={0.16}
        />
        <Line points={edge.map(place)} color="#ffffff" width={2.5} />
        <Dots at={points.filter(side).map(place)} color={SKY} />
        <Dots at={points.filter((p) => !side(p)).map(place)} color={ROSE} />
      </>
    );
  },
  "gaussian-ellipse": () => (
    <>
      <Dots at={normal.map((p) => place(apply(SPREAD, p)))} color={LILAC} r={2.5} />
      {[1, 2].map((r) => (
        <Line
          key={r}
          points={circle.map(([x, y]) => place(apply(SPREAD, [r * x, r * y])))}
          color={SUN}
          width={2.5}
          closed
        />
      ))}
    </>
  ),
  "pca-projector": () => {
    const [ux, uy] = [Math.cos(0.42), Math.sin(0.42)];
    const points = cloud
      .filter((_, i) => i % 2 === 0)
      .map(([x, y]): Point => {
        const [along, across] = [x * 2, y * 0.8];
        return [along * ux - across * uy, along * uy + across * ux];
      });
    const onLine = points.map(([x, y]): Point => {
      const along = x * ux + y * uy;
      return [along * ux, along * uy];
    });
    return (
      <>
        <Line points={[place([-5 * ux, -5 * uy]), place([5 * ux, 5 * uy])]} color={SUN} />
        {points.map((p, i) => (
          <Line key={i} points={[place(p), place(onLine[i]!)]} color={DIM} width={1.5} />
        ))}
        <Dots at={points.map(place)} color={SKY} />
        <Dots at={onLine.map(place)} color={SUN} r={2.5} />
      </>
    );
  },
  "threshold-and-roc": () => (
    <>
      <Line points={curve(bell(56))} color={SKY} fill={SKY} closed />
      <Line points={curve(bell(104))} color={ROSE} fill={ROSE} closed />
      <Line
        points={[
          [84, 10],
          [84, 90],
        ]}
        color={SUN}
      />
    </>
  ),
  "vector-playground": () => (
    <>
      <Line points={[U, SUM, V].map(place)} color={DIM} dashed />
      <Arrow from={TAIL} to={U} color={SKY} />
      <Arrow from={TAIL} to={V} color={ROSE} />
      <Arrow from={TAIL} to={SUM} color={SUN} />
    </>
  ),
  "eigen-direction-finder": () => (
    <>
      <Line points={[place([-3, -3]), place([3, 3])]} color={DIM} width={2} dashed />
      <Line points={[place([-3, 3]), place([3, -3])]} color={DIM} width={2} dashed />
      <Line points={circle.map(place)} color={DIM} width={2} closed />
      {range(8).map((i) => {
        const v = circle[i * 6]!;
        const to = apply(SYMMETRIC, v);
        // On the diagonals the matrix stretches (by 2.2) or shrinks (to 0.3) without turning.
        const stretched = i % 2 === 1;
        return <Arrow key={i} from={v} to={to} color={stretched ? SUN : LILAC} />;
      })}
    </>
  ),
  "svd-stretch": () => {
    const [cos, sin] = [Math.cos(0.45), Math.sin(0.45)];
    const ellipse = ([x, y]: Point): Point => [
      3.6 * x * cos - 1.4 * y * sin,
      3.6 * x * sin + 1.4 * y * cos,
    ];
    return (
      <>
        <Line points={circle.map((p) => place(ellipse(p)))} color={SKY} fill={SKY} closed />
        <Line points={circle.map(place)} color="#ffffff" width={2} dashed closed />
        <Arrow to={ellipse([1, 0])} color={SUN} />
        <Arrow to={ellipse([0, 1])} color={ROSE} />
      </>
    );
  },
  // The coin: a flat prior over its bias, and the belief after 8 heads in 11 throws.
  "bayes-updater": () => {
    const belief = range(11).map((i) => (i / 10) ** 8 * (1 - i / 10) ** 3);
    const most = Math.max(...belief);
    return (
      <>
        <Bars heights={belief.map((b) => (b / most) * 74)} color={() => SUN} />
        <Line
          points={[
            [16, 66],
            [144, 66],
          ]}
          color={SKY}
          dashed
        />
      </>
    );
  },
};

/** The labs that have a picture. */
export const PICTURED_LABS = Object.keys(PICTURES);

/** A lab's picture. Decorative: the title and summary beside it say what the lab is. */
export function LabPicture({ labKey }: { labKey: string }) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      aria-hidden="true"
      focusable="false"
      className="block w-full rounded-lg bg-[#171349]"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {PICTURES[labKey]?.()}
    </svg>
  );
}
