Cosine similarity compares the direction of two vectors and ignores their length: $1$ means they point the same way, $0$ means they are orthogonal and $-1$ means they point in opposite directions. Retrieval and embedding search compute it between every query and every candidate at once.

Implement `cosine_similarity_matrix(A, B)`, which returns the similarity between every row of `A` and every row of `B`.

## Formula

For row $a_i$ of $A$ and row $b_j$ of $B$:

$$
S_{i,j} =
\begin{cases}
\dfrac{a_i \cdot b_j}{\lVert a_i \rVert_2 \, \lVert b_j \rVert_2} & \text{if } \lVert a_i \rVert_2 > 0 \text{ and } \lVert b_j \rVert_2 > 0 \\[2ex]
0 & \text{otherwise (either row is all zeros)}
\end{cases}
$$

A convenient way to compute the whole matrix: divide every non-zero row by its norm, then take $\hat{A} \hat{B}^\top$.

## Input

- `A`: an $m \times d$ list of numbers ($m$ vectors).
- `B`: an $n \times d$ list of numbers ($n$ vectors with the same dimension $d$).

## Output

- An $m \times n$ array $S$: row $i$ holds the similarities of `A[i]` to every row of `B`.

## Examples

**Example 1**

```
Input:  A = [[1.0, 0.0], [1.0, 1.0]]
        B = [[0.0, 2.0], [3.0, 0.0], [-1.0, -1.0]]
Output: [[0.0, 1.0, -0.7071067812],
         [0.7071067812, 0.7071067812, -1.0]]
```

`A[0]` points along the first axis: it is orthogonal to `B[0]` and parallel to `B[1]`. `A[1]` and `B[2]` point in opposite directions. The result has $m = 2$ rows and $n = 3$ columns.

**Example 2**

```
Input:  A = [[0.0, 0.0, 0.0], [1.0, 2.0, 2.0]]
        B = [[2.0, 4.0, 4.0]]
Output: [[0.0], [1.0]]
```

`A[0]` is the zero vector, so its similarity is defined as $0$. `A[1]` and `B[0]` differ only in length, so their similarity is $1$.

## Constraints

- $m, n, d \ge 1$.
- Apply the zero-vector rule exactly; never divide by zero and never return `NaN`.
- Do not add a small epsilon to the denominator: vectors can be tiny (entries around $10^{-7}$) and their similarity must still be exact. Vectors can also be large (entries around $10^{9}$).
- The output must be $m \times n$, not $n \times m$.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.
