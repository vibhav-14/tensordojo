An image model that finds objects returns a mask for each one: a grid with a 1 for every pixel of the object. Masks are large, but neighbouring pixels are usually equal, so it is enough to store how long each run of equal pixels is. Meta's Segment Anything uses this run-length encoding for the masks it finds, in the uncompressed form of the COCO image data set.

Encode one mask.

## Input

- `mask`: a list of rows of equal length. Each entry is 0 or 1.

## Output

A list of run lengths. The first is always the length of a run of 0s, the second of a run of 1s, then 0s again, and so on.

## Rules

1. Read the mask **column by column**: the first column from top to bottom, then the second, and so on. A run can continue from the bottom of one column to the top of the next.
2. If the first pixel is 1, there is no run of 0s at the start, so the list begins with 0.
3. No other length is 0, and all lengths add up to the number of pixels.

## Examples

```text
mask = [[0, 1, 1], [0, 1, 0], [0, 0, 0]]
Output: [3, 2, 1, 1, 2]
```

The columns are 0, 0, 0, then 1, 1, 0, then 1, 0, 0. Read in one line, that is three 0s, two 1s, one 0, one 1 and two 0s.

```text
mask = [[1, 1], [0, 1]]
Output: [0, 1, 1, 2]
```

The columns are 1, 0 and 1, 1. The first pixel is 1, so the list starts with 0. Then come one 1, one 0 and two 1s.

## Constraints

- The mask has 1 to 200 rows and 1 to 200 columns.
- The answer must match exactly.

## Source

Meta · [`mask_to_rle_pytorch` in Segment Anything](https://github.com/facebookresearch/segment-anything/blob/dca509fe793f601edb92606367a655c15ac00fdf/segment_anything/utils/amg.py#L107) · [Apache License 2.0](https://github.com/facebookresearch/segment-anything/blob/dca509fe793f601edb92606367a655c15ac00fdf/LICENSE)

Copyright (c) Meta Platforms, Inc. and affiliates. All rights reserved. TensorDojo encodes one mask instead of a batch and returns only the run lengths, without the size. The statement, examples and tests are new.
