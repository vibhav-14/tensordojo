Two reviewers label field recordings by sound source. They can agree frequently just because one source dominates the collection. Implement `cohens_kappa` to compare their actual agreement with agreement expected from their individual labelling habits.

## Formula

1. For a nonempty batch of $n$ clips, compute $p_o$, the fraction of positions with identical labels.
2. For each category $c$ seen by either reviewer, let $a_c$ and $b_c$ count its occurrences on the left and right. Under independent draws from those two histograms, the chance of a match is $p_e=\sum_c a_c b_c / n^2$.
3. Return $(p_o-p_e)/(1-p_e)$. Keep negative answers when the reviewers agree less often than chance predicts.
4. For two empty lists return `0.0`. If both reviewers use the same single label throughout a nonempty batch, the denominator vanishes. Use `1.0` for that perfect agreement by convention.

## Input

- `left` — Category assigned to each clip by the first reviewer.
- `right` — Category assigned to the same clips by the second reviewer.

## Output

Return a single floating-point agreement score.

## Examples

### Example 1

**Input**

```json
{"left": [4, 4, 4, 7, 7, 9], "right": [4, 4, 7, 7, 9, 9]}
```

**Output**

```json
0.5
```

They match on four of six clips. Their counts for categories 4, 7 and 9 are (3, 2, 1) and (2, 2, 2). The chance agreement is 12/36, giving a corrected score of 0.5.

### Example 2

**Input**

```json
{"left": [2, 5], "right": [5, 2]}
```

**Output**

```json
-1.0
```

Neither clip matches. Both reviewers use both labels equally often, giving a chance agreement of one half. The score is negative one.

## Constraints

- The lists have equal length from 0 to 10,000.
- Labels are integers in `[-1000000, 1000000]`. Labels are categories, so the size of a difference between two labels carries no weight.
- Keep results unrounded. The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
