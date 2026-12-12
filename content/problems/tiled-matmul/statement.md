A matrix kernel can load small rectangular regions into fast memory, reuse them for several dot products, then move to another region. Compute the matrix product $\mathbf{A}\mathbf{B}$ and count the input tiles loaded by this schedule.

## Formula

1. Let `left` have shape `(m, k)` and `right` have shape `(k, n)`. Split each of the three dimensions into consecutive groups of `tile_size` elements, starting at index zero. The last group can be shorter.
2. For every row group and column group of the output, start a fresh accumulator tile at zero. Visit the groups of the shared dimension in order.
3. For each shared group, load the matching tile from `left` and the matching tile from `right`. Multiply them and add the result to the accumulator.
4. Count two input loads for this step, including for partial or all-zero tiles. Each output tile loads its own inputs again, even if another output tile used the same data. Only input tile reads contribute to the count.

## Input

- `left` — Rows of the left input matrix.
- `right` — Rows of the right input matrix.
- `tile_size` — Maximum side length of a tile, in matrix elements.

## Output

Return a dictionary with `product`, an `m` by `n` list of integer rows, and `tile_loads`, an integer.

## Examples

### Example 1

**Input**

```json
{"left": [[2, 1, -1], [0, 3, 2]], "right": [[3, 0], [1, 4], [2, -2]], "tile_size": 2}
```

**Output**

```json
{"product": [[5, 6], [7, 8]], "tile_loads": 4}
```

The product has one output tile. The first two shared coordinates give the first entry `2 * 3 + 1 * 1 = 7`, and the last adds `-1 * 2`, giving 5. The two shared groups cost four loads.

### Example 2

**Input**

```json
{"left": [[3, 1], [0, -1], [2, 4]], "right": [[1, 2, 3], [-1, 0, 1]], "tile_size": 2}
```

**Output**

```json
{"product": [[2, 6, 10], [1, 0, -1], [-2, 4, 10]], "tile_loads": 8}
```

The output has two row groups and two column groups. One shared group suffices for each of those four tiles, giving eight input loads. The last row and column use partial tiles.

## Constraints

- Both inputs are rectangular. Each of `m`, `k` and `n` is between 1 and 32, inclusive.
- Matrix entries are integers from `-100000` to `100000`. Use Python integers or signed 64-bit accumulators.
- `1 <= tile_size <= 64`. A tile may cover an entire dimension.
- Both outputs are compared exactly.
