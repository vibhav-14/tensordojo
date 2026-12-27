Attention by itself does not know where things are in an image. Microsoft's Swin Transformer looks at the image in small windows and adds a learned number to the attention score of every pair of cells. That number depends only on the offset between the two cells: how many rows and columns apart they are, and in which direction. So pairs with the same offset share one number, and all numbers fit in a small table.

Given the table, return the number for every pair of cells in a window.

## Formula

In a window of $H$ rows and $W$ columns, the row offset is between $-(H - 1)$ and $H - 1$, and the column offset between $-(W - 1)$ and $W - 1$. The table therefore has $(2H - 1)(2W - 1)$ entries. For cell $a$ in row $r_a$, column $c_a$, and cell $b$ in row $r_b$, column $c_b$, the number is at position

$$(r_a - r_b + H - 1) \cdot (2W - 1) + (c_a - c_b + W - 1)$$

counted from 0.

## Input

- `table`: the learned numbers, a list of length $(2H - 1)(2W - 1)$.
- `height`: $H$, the number of rows.
- `width`: $W$, the number of columns.

## Output

A square matrix with $HW$ rows and columns. The entry in row $a$ and column $b$ is the number for cells $a$ and $b$. Cells are numbered row by row, from the top left.

## Examples

```text
table = [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]
height = 2
width = 2
Output: [[0.4, 0.3, 0.1, 0.0], [0.5, 0.4, 0.2, 0.1], [0.7, 0.6, 0.4, 0.3], [0.8, 0.7, 0.5, 0.4]]
```

Each table entry is its position divided by 10, so the answer shows which position was used. Every cell has offset 0 from itself, so the whole diagonal is 0.4, the middle of the table. Cells 0 and 3 are one row and one column apart: position 0 in one direction and 8 in the other.

```text
table = [5, -1, 0, 2, 7]
height = 1
width = 3
Output: [[0.0, -1.0, 5.0], [2.0, 0.0, -1.0], [7.0, 2.0, 0.0]]
```

One row of three cells has only column offsets, from -2 to 2, so the table has 5 entries. Row 0 holds the offsets 0, -1 and -2.

## Constraints

- `height` and `width` are from 1 to 12.
- Answers are compared with a relative tolerance of $10^{-6}$.

## Source

Microsoft · [`WindowAttention` in Swin Transformer](https://github.com/microsoft/Swin-Transformer/blob/f82860bfb5225915aca09c3227159ee9e1df874d/models/swin_transformer.py#L104) · [MIT License](https://github.com/microsoft/Swin-Transformer/blob/f82860bfb5225915aca09c3227159ee9e1df874d/LICENSE)

Copyright (c) Microsoft Corporation. TensorDojo takes the table lookup out of the attention layer and handles one attention head. The statement, examples and tests are new. The model is described in [Swin Transformer](https://arxiv.org/abs/2103.14030) by Ze Liu and others.
