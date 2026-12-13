// Integer scores avoid floating-point drift at a threshold shared by both classes.
export const scores = [10, 20, 30, 40, 50, 60, 70, 80, 90];
export const positives = [0, 1, 1, 1, 2, 3, 4, 5, 3];
export const negatives = [4, 4, 3, 3, 2, 2, 1, 1, 0];

export function evaluate(threshold: number, negativeWeight: number) {
  let tp = 0,
    fp = 0,
    fn = 0,
    tn = 0;
  scores.forEach((score, i) => {
    const positive = positives[i]!,
      negative = negatives[i]! * negativeWeight;
    if (score >= threshold) {
      tp += positive;
      fp += negative;
    } else {
      fn += positive;
      tn += negative;
    }
  });
  return {
    tp,
    fp,
    fn,
    tn,
    recall: tp / (tp + fn),
    fpr: fp / (fp + tn),
    precision: tp + fp ? tp / (tp + fp) : null,
  };
}

export function curve(negativeWeight: number) {
  return [100, ...scores.slice().reverse()].map((t) => evaluate(t, negativeWeight));
}
