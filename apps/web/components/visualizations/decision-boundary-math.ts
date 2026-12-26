export type Point = { x: number; y: number; label: 0 | 1 };
export type Predictor = (x: number, y: number) => number;

// Inputs lie in [-1,1]². The mean logistic loss has curvature at most
// (1 + x² + y²)/4 <= 0.75, so this step also allows for the L2 penalty.
export function logistic(points: Point[], lambda: number): Predictor {
  let a = 0,
    b = 0,
    c = 0;
  const predict = (x: number, y: number) => 1 / (1 + Math.exp(-(a * x + b * y + c)));
  const step = 1 / (0.75 + lambda);
  for (let i = 0; i < 800; i++) {
    let da = lambda * a,
      db = lambda * b,
      dc = 0;
    for (const p of points) {
      const error = (predict(p.x, p.y) - p.label) / points.length;
      da += error * p.x;
      db += error * p.y;
      dc += error;
    }
    a -= step * da;
    b -= step * db;
    c -= step * dc;
    if (Math.hypot(da, db, dc) < 1e-9) break;
  }
  return predict;
}

export function neighbours(points: Point[], k: number): Predictor {
  return (x, y) => {
    // Stable sort preserves insertion order for equal distances.
    // Slider steps are 1/20 and map cell centres are multiples of 1/80.
    // Compare integer offsets so decimal roundoff cannot break a tie.
    const units = (value: number) => Math.round(80 * value);
    const nearest = points
      .map((p) => ({ distance: units(p.x - x) ** 2 + units(p.y - y) ** 2, label: p.label }))
      .sort((p, q) => p.distance - q.distance)
      .slice(0, k);
    return nearest.reduce((n, p) => n + p.label, 0) / nearest.length;
  };
}

// Coalesce consecutive cells of the same class into a single SVG strip.
export function region(predict: Predictor, size: number) {
  let path = "";
  for (let row = 0; row < size; row++) {
    let start = -1;
    for (let col = 0; col <= size; col++) {
      const positive =
        col < size && predict((2 * col + 1) / size - 1, 1 - (2 * row + 1) / size) > 0.5;
      if (positive && start === -1) start = col;
      if (!positive && start !== -1) {
        path += "M" + start + " " + row + "H" + col + "v1H" + start + "Z";
        start = -1;
      }
    }
  }
  return path;
}
