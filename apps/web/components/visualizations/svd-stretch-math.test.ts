import { describe, expect, it } from "vitest";
import { determinant, type Matrix } from "./matrix-math";
import {
  conditionNumber,
  energyKept,
  factorSize,
  multiply,
  stages,
  sumTerms,
  svd2,
  svdTerms,
  truncate,
} from "./svd-stretch-math";

const m = (a: number, b: number, c: number, d: number): Matrix => ({ a, b, c, d });
const transpose = ({ a, b, c, d }: Matrix): Matrix => ({ a, b: c, c: b, d });

function expectMatrix(actual: Matrix, expected: Matrix) {
  for (const cell of ["a", "b", "c", "d"] as const) {
    expect(actual[cell], cell).toBeCloseTo(expected[cell], 9);
  }
}
const frobenius = ({ a, b, c, d }: Matrix) => Math.hypot(a, b, c, d);
const minus = (p: Matrix, q: Matrix) => m(p.a - q.a, p.b - q.b, p.c - q.c, p.d - q.d);

const MATRICES: [string, Matrix][] = [
  ["the lesson's half matrix", m(2.5, 0, 1.5, 2)],
  ["the identity", m(1, 0, 0, 1)],
  ["a rotation (equal singular values)", m(0, -1, 1, 0)],
  ["a half turn", m(-1, 0, 0, -1)],
  ["a reflection (det −1)", m(0, 1, 1, 0)],
  ["a flip with a stretch", m(1, 0, 0, -3)],
  ["a shear", m(1, 1, 0, 1)],
  ["a singular matrix", m(1, 2, 0.5, 1)],
  ["a negative singular matrix", m(-1, 2, 0.5, -1)],
  ["the zero matrix", m(0, 0, 0, 0)],
  ["a nearly singular matrix", m(1, 2, 1, 2.001)],
  ["a symmetric matrix", m(2.5, 1, 1, 1)],
  ["a negative definite matrix", m(-2, 0.5, 0.5, -1)],
];

describe("svd2", () => {
  // Catches: any sign, angle or ordering mistake. The factors must multiply back to A, U and V
  // must be orthogonal, and the singular values must be ordered and never negative.
  it.each(MATRICES)("rebuilds %s from orthogonal factors", (_name, matrix) => {
    const { u, sigma, vt } = svd2(matrix);
    expectMatrix(multiply(u, multiply(m(sigma[0], 0, 0, sigma[1]), vt)), matrix);
    expectMatrix(multiply(transpose(u), u), m(1, 0, 0, 1));
    expectMatrix(multiply(vt, transpose(vt)), m(1, 0, 0, 1));
    expect(sigma[0]).toBeGreaterThanOrEqual(sigma[1]);
    expect(sigma[1]).toBeGreaterThanOrEqual(0);
    expect(sigma[0] * sigma[1]).toBeCloseTo(Math.abs(determinant(matrix)), 9);
  });

  // Catches: factors that disagree with the lesson: half of [[5, 0], [3, 4]] has singular
  // values √10 and √10/2, v₁ along (2, 1) and u₁ along (1, 1).
  it("matches the lesson's worked example", () => {
    const { u, sigma, vt } = svd2(m(2.5, 0, 1.5, 2));
    expect(sigma[0]).toBeCloseTo(Math.sqrt(10), 9);
    expect(sigma[1]).toBeCloseTo(Math.sqrt(10) / 2, 9);
    expect([vt.a, vt.b]).toEqual([
      expect.closeTo(2 / Math.sqrt(5), 9),
      expect.closeTo(1 / Math.sqrt(5), 9),
    ]);
    expect([u.a, u.c]).toEqual([expect.closeTo(Math.SQRT1_2, 9), expect.closeTo(Math.SQRT1_2, 9)]);
  });

  // Catches: a singular matrix left with a tiny sigma₂, so its condition number reads as huge
  // instead of infinite and its rank as 2.
  it("gives a singular matrix an exact zero", () => {
    expect(svd2(m(1, 2, 0.5, 1)).sigma[1]).toBe(0);
    expect(svd2(m(0.1, 0.3, 0.2, 0.6)).sigma[1]).toBe(0);
  });

  // Catches: a flip reported for a matrix that keeps orientation, or missed for one that does not.
  it.each([
    [m(0, 1, 1, 0), true],
    [m(1, 0, 0, -3), true],
    [m(1, 1, 0, 1), false],
    [m(1, 2, 0.5, 1), false],
  ])("flips for %o: %s", (matrix, flips) => {
    expect(svd2(matrix).flips).toBe(flips);
  });

  // Catches: a rotation split into two arbitrary half turns, when "V does nothing, U turns by
  // 90°" is just as valid and can be read.
  it("puts the whole turn of a rotation in U", () => {
    const { vtDegrees, uDegrees } = svd2(m(0, -2, 2, 0));
    expect(vtDegrees).toBeCloseTo(0, 9);
    expect(uDegrees).toBeCloseTo(90, 9);
  });
});

describe("truncate", () => {
  // Catches: keeping the wrong term. The error must be exactly sigma₂, and no other rank-1
  // matrix may come closer (sampled over directions of a and b in a bᵀ, best scale for each).
  it.each(MATRICES)("gives the closest rank-1 matrix to %s", (_name, matrix) => {
    const svd = svd2(matrix);
    const best = stages(truncate(svd, 1))[3];
    expect(determinant(best)).toBeCloseTo(0, 9);
    const error = frobenius(minus(matrix, best));
    expect(error).toBeCloseTo(svd.sigma[1], 9);
    for (let i = 0; i < 24; i++) {
      for (let j = 0; j < 24; j++) {
        const s = (i * Math.PI) / 24;
        const t = (j * Math.PI) / 24;
        const p = m(
          Math.cos(s) * Math.cos(t),
          Math.cos(s) * Math.sin(t),
          Math.sin(s) * Math.cos(t),
          Math.sin(s) * Math.sin(t),
        );
        const k = matrix.a * p.a + matrix.b * p.b + matrix.c * p.c + matrix.d * p.d;
        const other = frobenius(minus(matrix, m(k * p.a, k * p.b, k * p.c, k * p.d)));
        expect(other).toBeGreaterThanOrEqual(error - 1e-9);
      }
    }
  });

  // Catches: A₁ of the lesson, [[4, 2], [4, 2]], here at half size.
  it("matches the lesson's rank-1 approximation", () => {
    expectMatrix(stages(truncate(svd2(m(2.5, 0, 1.5, 2)), 1))[3], m(2, 1, 2, 1));
  });
});

describe("stages", () => {
  // Catches: the steps applied in the wrong order, U first instead of Vᵀ.
  it("starts at the identity, turns, stretches and ends at A", () => {
    const matrix = m(2.5, 0, 1.5, 2);
    const svd = svd2(matrix);
    const [start, turned, stretched, end] = stages(svd);
    expectMatrix(start, m(1, 0, 0, 1));
    expectMatrix(turned, svd.vt);
    expect(Math.hypot(stretched.a, stretched.b)).toBeCloseTo(svd.sigma[0], 9);
    expect(Math.hypot(stretched.c, stretched.d)).toBeCloseTo(svd.sigma[1], 9);
    expectMatrix(end, matrix);
  });
});

describe("conditionNumber", () => {
  // Catches: a division by zero shown as NaN for the zero matrix.
  it.each([
    [[6, 2], 3],
    [[2, 2], 1],
    [[2, 0], Infinity],
    [[0, 0], null],
  ] as [[number, number], number | null][])("of %o is %s", (sigma, expected) => {
    expect(conditionNumber(sigma)).toBe(expected);
  });
});

describe("svdTerms", () => {
  const PICTURE = [
    [1, 0, 2, 1],
    [0, 3, 1, 1],
    [2, 1, 0, 1],
  ];
  const close = (actual: number[][], expected: number[][]) =>
    actual.forEach((row, i) =>
      row.forEach((value, j) => expect(value).toBeCloseTo(expected[i]![j]!, 9)),
    );

  // Catches: Jacobi stopping early or pairing a u with the wrong v: all terms together must
  // rebuild the matrix, wide or tall.
  it("rebuilds a wide and a tall matrix from all its terms", () => {
    close(sumTerms(svdTerms(PICTURE), 3, 4), PICTURE);
    const tall = PICTURE[0]!.map((_, j) => PICTURE.map((row) => row[j]!));
    close(sumTerms(svdTerms(tall), 4, 3), tall);
  });

  // Catches: singular vectors that are not orthonormal, or values out of order.
  it("gives orthonormal vectors and ordered values", () => {
    const terms = svdTerms(PICTURE);
    const dot = (p: number[], q: number[]) => p.reduce((sum, x, i) => sum + x * q[i]!, 0);
    terms.forEach((s, i) =>
      terms.forEach((t, j) => {
        expect(dot(s.u, t.u)).toBeCloseTo(i === j ? 1 : 0, 9);
        expect(dot(s.v, t.v)).toBeCloseTo(i === j ? 1 : 0, 9);
      }),
    );
    const sigmas = terms.map((t) => t.sigma);
    expect(sigmas).toEqual([...sigmas].sort((a, b) => b - a));
  });

  // Catches: the two algorithms in this file disagreeing about the same matrix.
  it("agrees with the closed form on a 2 by 2 matrix", () => {
    const [first, second] = svdTerms([
      [2.5, 0],
      [1.5, 2],
    ]);
    const { sigma } = svd2(m(2.5, 0, 1.5, 2));
    expect(first!.sigma).toBeCloseTo(sigma[0], 9);
    expect(second!.sigma).toBeCloseTo(sigma[1], 9);
  });

  // Catches: rounding noise counted as rank; the rows are multiples of each other.
  it("finds one term in a rank-1 matrix", () => {
    const terms = svdTerms([
      [1, 2],
      [2, 4],
      [3, 6],
    ]);
    expect(terms).toHaveLength(1);
    expect(terms[0]!.sigma).toBeCloseTo(Math.sqrt(70), 9);
  });

  // Catches: an energy share that disagrees with the error, ‖A − A_k‖² = (1 − share) ‖A‖².
  it("reads the error of a rank-2 truncation off the dropped values", () => {
    const terms = svdTerms(PICTURE);
    const approx = sumTerms(terms.slice(0, 2), 3, 4);
    const squared = (rows: number[][]) => rows.flat().reduce((sum, x) => sum + x * x, 0);
    const error = squared(PICTURE.map((row, i) => row.map((x, j) => x - approx[i]![j]!)));
    expect(error).toBeCloseTo((1 - energyKept(terms, 2)) * squared(PICTURE), 9);
    expect(energyKept(terms, 3)).toBeCloseTo(1, 12);
  });
});

describe("factorSize", () => {
  // Catches: forgetting V or the singular values; the lesson's image keeps 20 · 501 numbers.
  it("counts the lesson's 200 by 300 image at rank 20", () => {
    expect(factorSize(20, 200, 300)).toBe(10_020);
  });
});
