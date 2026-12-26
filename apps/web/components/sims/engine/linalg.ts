export type Matrix = number[][];

const MAX_SWEEPS = 50;
/** Sum of squared off-diagonal entries below which the matrix counts as diagonal. */
const DIAGONAL_TOLERANCE = 1e-22;

/**
 * Eigen-decomposition of a symmetric matrix by cyclic Jacobi rotations. Returns the eigenvalues
 * and the matching unit eigenvectors as the columns of `vectors`, so S = V diag(values) V^T.
 */
export function symmetricEigen(s: readonly (readonly number[])[]): {
  values: number[];
  vectors: Matrix;
} {
  const n = s.length;
  const a = s.map((row) => [...row]);
  const v = a.map((_, i) => a.map((__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < MAX_SWEEPS; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p]![q]! ** 2;
    if (off < DIAGONAL_TOLERANCE) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = a[p]![q]!;
        if (apq === 0) continue;
        const theta = (a[q]![q]! - a[p]![p]!) / (2 * apq);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const sn = t * c;
        const [rowP, rowQ] = [a[p]!, a[q]!];
        // A <- J^T A J and V <- V J, with J the rotation in the (p, q) plane.
        for (const row of [...a, ...v]) {
          const [xp, xq] = [row[p]!, row[q]!];
          row[p] = c * xp - sn * xq;
          row[q] = sn * xp + c * xq;
        }
        for (let k = 0; k < n; k++) {
          const [xp, xq] = [rowP[k]!, rowQ[k]!];
          rowP[k] = c * xp - sn * xq;
          rowQ[k] = sn * xp + c * xq;
        }
      }
    }
  }
  return { values: a.map((row, i) => row[i]!), vectors: v };
}
