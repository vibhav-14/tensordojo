export const noiseVariance = 0.09;
const sampleCount = 24;
const trainingX = Array.from({ length: 13 }, (_, i) => (i - 6) / 6);
export const grid = Array.from({ length: 81 }, (_, i) => (i - 40) / 40);
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const truth = (x: number) => 1.6 * x * x - 0.8 + 0.35 * x;
export const target = grid.map(truth);

// Orthogonalise the monomials on the training grid. Apply the same operations
// on the prediction grid so each column represents the same polynomial there.
function basis(degree: number) {
  const columns: { train: number[]; test: number[] }[] = [];
  for (let power = 0; power <= degree; power++) {
    let train = trainingX.map((x) => x ** power);
    let test = grid.map((x) => x ** power);
    for (const column of columns) {
      const projection = train.reduce((sum, v, i) => sum + v * column.train[i]!, 0);
      train = train.map((v, i) => v - projection * column.train[i]!);
      test = test.map((v, i) => v - projection * column.test[i]!);
    }
    const norm = Math.hypot(...train);
    columns.push({ train: train.map((v) => v / norm), test: test.map((v) => v / norm) });
  }
  return columns;
}

export function experiment(degree: number, seed: number, labelNoiseVariance = noiseVariance) {
  const columns = basis(degree);
  // A fixed seed keeps the training sets identical while the degree changes.
  // Mix adjacent batch numbers before the first linear congruential step.
  let state = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  const noiseWidth = Math.sqrt(12 * labelNoiseVariance);
  const fits = Array.from({ length: sampleCount }, () => {
    const labels = trainingX.map((x) => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return truth(x) + (state / 2 ** 32 - 0.5) * noiseWidth;
    });
    const predictions = grid.map(() => 0);
    for (const { train, test } of columns) {
      const coefficient = train.reduce((sum, v, i) => sum + v * labels[i]!, 0);
      test.forEach((v, i) => {
        predictions[i] = predictions[i]! + coefficient * v;
      });
    }
    return predictions;
  });
  const average = grid.map((_, i) => mean(fits.map((f) => f[i]!)));
  const biasSquared = mean(average.map((v, i) => (v - target[i]!) ** 2));
  const variance = mean(fits.map((f) => mean(f.map((v, i) => (v - average[i]!) ** 2))));
  return {
    fits,
    average,
    biasSquared,
    variance,
    total: biasSquared + variance + labelNoiseVariance,
  };
}
