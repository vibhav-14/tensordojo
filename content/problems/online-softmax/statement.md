A kernel may receive logits a tile at a time. Compute a single softmax across the entire input stream while maintaining a stable denominator as larger scores arrive.

## Formula

The intended method reads each logit once, then writes the output from the saved weights and scales.

1. Read the chunks from left to right, and read the logits in each chunk in input order. Skip empty chunks. Let $m$ be the running maximum and $S$ the sum of exponential weights measured relative to $m$.
2. The first score $x$ sets $m=x$ and $S=1$. For each subsequent score $x$, let $m'=\max(m,x)$. Replace the sum with $S e^{m-m'}+e^{x-m'}$ and the maximum with $m'$. The first term expresses all earlier weights relative to the new maximum.
3. Save each score's weight on the scale used when it arrived, along with that scale. When the stream ends, convert those saved weights to the final maximum's scale and divide by the final $S$. For a saved weight $w$ with scale $b$, the probability is $w e^{b-m}/S$.

## Input

`chunks` is a list of lists of real-valued logits. Chunk boundaries only describe how the values are delivered.

## Output

Return a flat list of probabilities in input order. The probabilities sum to one when any logits are present. For an entirely empty stream return `[]`.

## Examples

### Example 1

**Input**

```json
{"chunks": [[0, 0], [0]]}
```

**Output**

```json
[0.3333333333333333, 0.3333333333333333, 0.3333333333333333]
```

The three logits contribute equal weight even though the first chunk is longer.

### Example 2

**Input**

```json
{"chunks": [[0], [1]]}
```

**Output**

```json
[0.2689414213699951, 0.7310585786300049]
```

The second score is one greater than the first. Its weight is $e^1$ times that of the first score.

## Constraints

- There are at most `10_000` chunks and at most `100_000` logits in total. Each logit is finite and lies in `[-10_000, 10_000]`.
- Use linear time in the number of chunks and logits, and space linear in the number of logits, including the result.
- Terms far below the maximum may underflow to zero. Evaluate the exponentials on shifted scores so large positive logits cannot overflow.
- Float outputs use relative tolerance `1e-6` and absolute tolerance `1e-8`.
