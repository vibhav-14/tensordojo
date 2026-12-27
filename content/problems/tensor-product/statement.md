Kronecker products build large structured matrices from small ones: quantum simulators combine gates with them, and compact neural network layers use them to store fewer weights. Implement `tensor_product(a, b)`. In this exercise the tensor product of two matrices is their **Kronecker product**. Each entry of the first matrix determines a whole block of the result. Place a copy of the second matrix in that block and multiply every value in the copy by the entry.

## Formula

Let $A$ have shape $n \times m$ and $B$ have shape $k \times l$. Block $(i,j)$ is $A_{ij} B$. With zero-based indices, row $r$ and column $s$ within that block correspond to row $ik+r$ and column $jl+s$ of the result.

$$
(A \otimes B)_{ik+r,\,jl+s} = A_{ij} B_{rs}.
$$

## Input

- `a` is an $n \times m$ matrix $A$.
- `b` is a $k \times l$ matrix $B$.

## Output

Return an $(n \cdot k) \times (m \cdot l)$ matrix $A \otimes B$, the tensor product of $A$ and $B$.

## Examples

```
Input:  a = [[2, -1]], b = [[3], [4]]
Output: [[6, -3], [8, -4]]
```

The first column is twice $B$. The second column is $-B$.

```
Input:  a = [[0, 2], [-1, 0]], b = [[1, 3], [4, 5]]
Output: [[0, 0, 2, 6], [0, 0, 8, 10], [-1, -3, 0, 0], [-4, -5, 0, 0]]
```

The zero entries of $A$ produce two square blocks of zeros. The upper right block is $2B$ and the lower left block is $-B$.

## Constraints

- Both inputs are rectangular, with each dimension between 1 and 10 inclusive.
- Entries are real numbers with absolute value at most $10^4$.
- The output must match the requested shape. Relative tolerance is $10^{-6}$ and absolute tolerance is $10^{-8}$.

## Source

Microsoft Quantum Katas · [Introduction to Linear Algebra, exercise 12](https://github.com/microsoft/QuantumKatas/blob/1a4740ff70ceffebde73d1434b2dedbe27643300/tutorials/LinearAlgebra/LinearAlgebra.ipynb) · [MIT license](https://github.com/microsoft/QuantumKatas/blob/1a4740ff70ceffebde73d1434b2dedbe27643300/LICENSE)

Copyright (c) Microsoft Corporation. TensorDojo uses real-valued lists in place of the notebook's complex matrices and adds the bounds, examples and judge tests.
