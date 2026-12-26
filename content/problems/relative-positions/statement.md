Attention by itself does not know where things are in an image. Microsoft's Swin Transformer looks at the image in small windows and adds a learned number to the attention score of every pair of cells. That number depends only on how far apart the two cells are, not on where they are. So pairs with the same offset share one number, and all numbers fit in a small table.

Build the lookup: for every pair of cells in a window, the position of its number in the table.

## Formula

In a window of $H$ rows and $W$ columns, the row offset is between $-(H - 1)$ and $H - 1$, and the column offset between $-(W - 1)$ and $W - 1$. The table therefore has $(2H - 1)(2W - 1)$ entries. For cell $a$ in row $r_a$, column $c_a$, and cell $b$ in row $r_b$, column $c_b$, the position is

$$(r_a - r_b + H - 1) \cdot (2W - 1) + (c_a - c_b + W - 1)$$

## Input

- `height`: $H$, the number of rows.
- `width`: $W$, the number of columns.

## Output

A square matrix with $HW$ rows and columns. The entry in row $a$ and column $b$ is the position for cells $a$ and $b$. Cells are numbered row by row, from the top left.

## Examples

```text
height = 2
width = 2
Output: [[4, 3, 1, 0], [5, 4, 2, 1], [7, 6, 4, 3], [8, 7, 5, 4]]
```

The table has $3 \cdot 3 = 9$ entries. Every cell has offset 0 from itself, so the whole diagonal is 4, the middle of the table. Cells 0 and 3 are one row and one column apart: position 0 from one side and 8 from the other.

```text
height = 1
width = 3
Output: [[2, 1, 0], [3, 2, 1], [4, 3, 2]]
```

One row of three cells has only column offsets, from -2 to 2, so the table has 5 entries.

## Constraints

- `height` and `width` are from 1 to 12.
- The answer must match exactly.

## Source

Microsoft · [`WindowAttention` in Swin Transformer](https://github.com/microsoft/Swin-Transformer/blob/f82860bfb5225915aca09c3227159ee9e1df874d/models/swin_transformer.py#L104) · [MIT License](https://github.com/microsoft/Swin-Transformer/blob/f82860bfb5225915aca09c3227159ee9e1df874d/LICENSE)

Copyright (c) Microsoft Corporation. TensorDojo takes the index calculation out of the attention layer and makes it a function of the window size. The statement, examples and tests are new. The model is described in [Swin Transformer](https://arxiv.org/abs/2103.14030) by Ze Liu and others.
