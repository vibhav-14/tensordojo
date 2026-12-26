A visual search service stores a short sequence of centroid indices for each image embedding. Implement `product_quantize` with NumPy to produce these codes and recover the approximate vectors using the supplied codebooks.

## Formula

1. There are $m$ codebooks, each with $c$ centroids of width $w$. Split each input row into $m$ consecutive blocks of width $w$. Block `j` contains coordinates `j*w` through `(j+1)*w - 1` and uses only codebook `j`. All indices start at zero.
2. For block $x_j$ let $b_{j,t}$ denote centroid $t$ from its codebook. Choose $q_j = \arg\min_{0\le t<c}\|x_j-b_{j,t}\|_2^2$. The distance is the sum of squared coordinate differences. Choose the smallest centroid index when distances tie, including identical centroids.
3. Decode a row by concatenating the selected centroids in block order. Use the given centroids unchanged, with no fitting, normalisation or rounding.
4. For an empty vector batch, both output lists are empty.

## Input

- `vectors` — Rows of vectors to compress, with consecutive coordinate blocks.
- `codebooks` — One ordered collection of candidate centroids per block.

## Output

Return a dictionary containing `codes` (one row of $m$ integer indices per vector) and `decoded` (one reconstructed row of $mw$ numbers per vector). Preserve the input row order.

## Examples

### Example 1

**Input**

```json
{"vectors": [[2, 1, -1, 1], [0, 0, 4, 4]], "codebooks": [[[0, 0], [3, 1]], [[-1, 0], [4, 5]]]}
```

**Output**

```json
{"codes": [[1, 0], [0, 1]], "decoded": [[3.0, 1.0, -1.0, 0.0], [0.0, 0.0, 4.0, 5.0]]}
```

The first block of the first row is closest to `[3, 1]` and its second block to `[-1, 0]`. The second row selects the other centroid in each book.

### Example 2

**Input**

```json
{"vectors": [[4, -2], [6, 1]], "codebooks": [[[2], [6]], [[-2], [1]]]}
```

**Output**

```json
{"codes": [[0, 0], [1, 1]], "decoded": [[2.0, -2.0], [6.0, 1.0]]}
```

The first vector lies midway between 2 and 6, so the lower index wins. The second vector picks index 1 in both books.

## Constraints

- There are 0 to 64 input rows of length $mw$. There are 1 to 8 codebooks, 1 to 32 centroids in each and 1 to 16 coordinates per centroid. All books have identical shape.
- Coordinates are multiples of 0.5 from -1000 to 1000 inclusive. Codes must match exactly. Decoded values use relative tolerance `1e-6` and absolute tolerance `1e-8`.
