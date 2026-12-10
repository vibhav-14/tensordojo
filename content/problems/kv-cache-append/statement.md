In autoregressive attention, a key-value cache keeps the projections of past tokens available for the next decode step. Compute one attention head’s output for a new token using the cached rows and the key-value pair for this same token.

## Formula

1. Form the keys and values available to this token by adding `new_key` and `new_value` after all the cached rows. Include the new pair when the cache is empty as well.
2. For each available token $i$, score its key $k_i$ with the query $q$ as $s_i=(q\cdot k_i)/\sqrt{d}$, where the dot product multiplies corresponding coordinates and sums them, and $d$ is the key and query width.
3. Let $M=\max_i s_i$. Give token $i$ probability $p_i = e^{s_i-M} / \sum_j e^{s_j-M}$, where the sum runs over all rows including the new token.
4. Return the weighted sum of values, $\sum_i p_i v_i$, with one component per value coordinate.

## Input

- `cached_keys` and `cached_values` contain the same number of rows, paired by token position. Use empty lists for an empty cache.
- `query` and `new_key` each have `d` components, the same width as each cached key.
- `new_value` has `v` components, the same width as each cached value. Value width `v` may differ from key width `d`.

## Output

Return a one-dimensional list of `v` numbers representing the attention output. With an empty cache, the new value receives all the weight.

## Examples

### Example 1

**Input**

```json
{"cached_keys": [], "cached_values": [], "query": [4, -3], "new_key": [2, 1], "new_value": [3, -5, 7]}
```

**Output**

```json
[3.0, -5.0, 7.0]
```

With no history, attention assigns probability one to the new token regardless of its score.

### Example 2

**Input**

```json
{"cached_keys": [[1, 2], [-2, 5]], "cached_values": [[2, 0], [4, 3]], "query": [0, 0], "new_key": [7, 4], "new_value": [9, -6]}
```

**Output**

```json
[5.0, -1.0]
```

A zero query gives every key score zero. The first output component averages 2, 4 and 9. The second averages 0, 3 and -6.

## Constraints

- Each cache contains at most `1024` rows. Key and value widths are independently between `1` and `64`, inclusive.
- All components are finite and lie in `[-1000, 1000]`.
- Use shifted softmax to avoid overflow. Terms far below the maximum may underflow to zero. Float outputs use relative tolerance `1e-6` and absolute tolerance `1e-8`.
