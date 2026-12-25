// The two fixed datasets keep both variances positive over the six displayed steps.
export const examples = {
  labels: {
    widths: [40, 42, 44],
    initial: [
      { weight: 0.6, mean: 42, variance: 1 },
      { weight: 0.4, mean: 42, variance: 4 },
    ],
  },
  groups: {
    widths: [39, 39.5, 40, 40.5, 42, 43.5, 44, 44.5, 45],
    initial: [
      { weight: 0.5, mean: 41, variance: 4 },
      { weight: 0.5, mean: 43, variance: 4 },
    ],
  },
};
type Component = { weight: number; mean: number; variance: number };

export function contribution(x: number, { weight, mean, variance }: Component) {
  return (
    (weight * Math.exp(-((x - mean) ** 2) / (2 * variance))) / Math.sqrt(2 * Math.PI * variance)
  );
}

export function fitMixture(example: keyof typeof examples, steps: number) {
  const { widths, initial } = examples[example];
  let components = initial;
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  for (let iteration = 0; ; iteration++) {
    const densities = widths.map((x) => components.map((c) => contribution(x, c)));
    const totals = densities.map(sum);
    const responsibilities = densities.map((row, i) => row.map((value) => value / totals[i]!));
    const logLikelihood = sum(totals.map(Math.log));
    if (iteration >= steps) return { components, responsibilities, logLikelihood, widths };
    components = components.map((_, k) => {
      const weights = responsibilities.map((r) => r[k]!);
      const mass = sum(weights);
      const mean = sum(widths.map((x, i) => x * weights[i]!)) / mass;
      const variance = sum(widths.map((x, i) => (x - mean) ** 2 * weights[i]!)) / mass;
      return { weight: mass / widths.length, mean, variance };
    });
  }
}
