export interface Point {
  x: number;
  y: number;
}

export function fitLine(points: readonly Point[]) {
  const meanX = points.reduce((sum, p) => sum + p.x, 0) / points.length;
  const meanY = points.reduce((sum, p) => sum + p.y, 0) / points.length;
  const sameX = points.every((point) => point.x === points[0]!.x);
  const spread = sameX ? 0 : points.reduce((sum, p) => sum + (p.x - meanX) ** 2, 0);
  const covariance = points.reduce((sum, p) => sum + (p.x - meanX) * (p.y - meanY), 0);
  // With a single x coordinate, every line through the mean minimises the loss.
  const slope = spread === 0 ? 0 : covariance / spread;
  const intercept = meanY - slope * meanX;
  const predict = (x: number) => slope * x + intercept;
  const residuals = points.map((p) => p.y - predict(p.x));
  return {
    slope,
    intercept,
    predict,
    residuals,
    squaredError: residuals.reduce((sum, r) => sum + r * r, 0),
    unique: spread !== 0,
  };
}
