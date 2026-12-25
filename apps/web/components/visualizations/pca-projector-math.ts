export type Point = { x: number; y: number };
const radians = (degrees: number) => (degrees * Math.PI) / 180;
const angle = radians(28);

// Ordered points on a circular arc. Consecutive points are neighbours.
// The two ends fold back when projected onto the first principal axis.
export const cloud: Point[] = Array.from({ length: 25 }, (_, i) => {
  const t = radians(10 * (i - 12));
  return { x: Math.sin(t + angle), y: -Math.cos(t + angle) };
});

function centre(points: Point[]) {
  const mx = points.reduce((sum, p) => sum + p.x, 0) / points.length;
  const my = points.reduce((sum, p) => sum + p.y, 0) / points.length;
  return points.map(({ x, y }) => ({ x: x - mx, y: y - my }));
}

// Distance along the neighbour chain measured from the first observation.
export const embedding = [0];
for (let i = 1; i < cloud.length; i++) {
  const a = cloud[i - 1]!,
    b = cloud[i]!;
  embedding.push(embedding[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y));
}

export function project(points: Point[], degrees: number) {
  const centred = centre(points);
  const mean = (f: (p: Point) => number) =>
    centred.reduce((sum, p) => sum + f(p), 0) / centred.length;
  const xx = mean((p) => p.x * p.x),
    yy = mean((p) => p.y * p.y),
    xy = mean((p) => p.x * p.y);
  const total = xx + yy;
  const first = 0.5 * Math.atan2(2 * xy, xx - yy);
  const pcDegrees = ((first * 180) / Math.PI + 180) % 180;
  const ux = Math.cos(radians(degrees)),
    uy = Math.sin(radians(degrees));
  const projections = centred.map(({ x, y }) => {
    const score = x * ux + y * uy;
    return { x, y, score, px: score * ux, py: score * uy };
  });
  const variance = projections.reduce((sum, p) => sum + p.score ** 2, 0) / points.length;
  return {
    projections,
    variance,
    total,
    pcDegrees,
    maximum: (total + Math.hypot(xx - yy, 2 * xy)) / 2,
  };
}
