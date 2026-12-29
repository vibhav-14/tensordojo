---
slug: reshaping-indexing-joining
title: "Indexing, reshaping and joining tensors"
summary: "Trace a measurement through slices, axis swaps and batch assembly, then select a different time step for every clip."
estimated_minutes: 14
prerequisites: [tensor-library-basics]
problems: [matrix-transpose]
notation: [matrix-entry]
---

A detector marks the moment a bird starts calling in each clip. For one clip the call starts at time step 2, for another at step 0, and for the last at step 1. You have a table of sound levels and want one reading from each row. Selecting the same three columns across all rows would return nine numbers. Pairing each row with its own column gives just the three you need.

## Read a table by coordinates

Call the table $\mathbf{X}$. The matrix entry $X_{ij}$ holds the level for clip $i$ at time step $j$. Use zero-based coordinates throughout this lesson. The expression $\mathbf{X}[:, j]$ means every row at column $j$. The colon keeps that entire axis. In PyTorch, the table and the detector positions look like this.

```python
import torch

x = torch.tensor([[12, 17, 26, 15],
                  [31, 23, 14, 13],
                  [16, 28, 18, 11]])
starts = torch.tensor([2, 0, 1])
print(x[:, 1].tolist())
print(x[:, 1:3].tolist())
print(x[torch.arange(3), starts].tolist())
```

The column is `[17, 23, 28]`. The slice from 1 up to but excluding 3 gives `[[17, 26], [23, 14], [28, 18]]`. The paired indices select coordinates `(0, 2)`, `(1, 0)` and `(2, 1)`, producing `[26, 31, 28]`. In contrast, writing `x[:, starts]` would select columns 2, 0 and 1 for every clip.

A **boolean mask** records which entries meet a condition. For a mask $\mathbf{m}$ the same shape as the table, $\mathbf{X}[\mathbf{m}]$ collects the selected entries into a vector. Here `x[x >= 20]` gives `[26, 31, 23, 28]` in row order. The second row contributes twice. Once you keep only those values, the result no longer identifies which clip produced each one. To keep entire clips instead, `x[(x >= 20).sum(dim=1) >= 2]` counts qualifying readings per row and selects just the second row, with shape `(1, 4)`.

## Follow the storage

A **stride** tells you how many storage elements to move when an index increases by one. The original table stores its rows consecutively. Its shape is `(3, 4)` and `x.stride()` gives `(4, 1)`. Moving down a row advances four elements. Moving right advances one. Starting at the first reading, row 1 and column 2 sit six elements away, where the value is 14.

The slice `x[:, 1:3]` starts one element later. Its shape becomes `(3, 2)`, but its strides stay `(4, 1)`. The gap between selected pairs still belongs to the underlying table. This slice is a **view**. Writing into it changes the original. Reading with a list of indices or a boolean mask uses **advanced indexing** and returns a copy. Assignment directly through an index, such as `x[x < 15] = 0`, writes to the original tensor. Editing a separate variable holding the previously selected values would leave the table alone.

For a concrete example, start with two ways of selecting the first and third columns. The slice `x[:, ::2]` begins at column zero and takes every second reading. The list selection `x[:, [0, 2]]` names the same two columns. Both give the pair `[12, 26]` in the first row. Add one to the first entry of the list selection and the table still starts with 12. Add one to the first entry of the slice and the table now starts with 13. Use a fresh copy for this demonstration so later calculations still use the original readings.

A transpose exchanges two axes. The view `x.transpose(0, 1)` has shape `(4, 3)` and strides `(1, 4)`. Its first row contains `[12, 31, 16]`, the original first column. Its entries are four storage positions apart. Although the original matrix was contiguous in the usual row-major order, the transposed view is not.

## Change the shape or move the axes

Reshaping reads values in the tensor's logical order and groups them under new dimensions. For example, `x.reshape(4, 3)` starts with `[12, 17, 26]`. The result has the same shape as the transpose, yet its first row still comes from the first clip. Use a transpose when a coordinate should change jobs.

A shape change with `view` must be possible with the existing storage and suitable strides. For the original table, `x.view(-1)` infers the missing length as 12. For the transposed table the logical sequence starts at storage positions 0, 4, 8, 1. No single stride follows that sequence, so flattening it with `view(-1)` raises an error. Calling `reshape(-1)` lets PyTorch copy if necessary. To request contiguous storage explicitly, use `.contiguous()` before `view`. It can return the original tensor if the layout already fits.

For a batch with shape `(3, 4, 2)` in clip, time, channel order, `batch.permute(0, 2, 1)` selects the old axes in the specified order. The result has shape `(3, 2, 4)`. The expression `batch.flatten(start_dim=1)` instead preserves the clip axis and produces eight features per clip. Flattening after the permutation groups all four readings from one channel together before the next channel starts. The feature count alone cannot distinguish the two layouts.

## Assemble and divide batches

If you record a second channel in a table `right` with the same shape as `x`, then `torch.stack([x, right], dim=2)` inserts a new channel axis. It pairs the two readings at each clip and time. Concatenating with `torch.cat([x, right], dim=1)` extends an existing axis to eight positions, putting the second table after the first.

A single-channel table can carry an explicit channel axis too. Use `x.unsqueeze(2)` to turn `(3, 4)` into `(3, 4, 1)`. Later, `squeeze(2)` removes just that singleton dimension. An unrestricted `squeeze()` on a batch of one clip can accidentally remove the clip axis as well.

To divide a batch of five clips, `batch.split(2, dim=0)` uses a maximum size of two and gives groups of 2, 2 and 1. The call `batch.chunk(2, dim=0)` requests two groups and gives sizes 3 and 2. Chunking can return fewer groups than requested, for example when splitting five clips into seven chunks.

## Experiment with per-clip positions

Use `gather` to select one reading per row while keeping a column axis. For this two-dimensional table, the index tensor also needs two dimensions. Its shape determines the output shape. Each index supplies a column number because we gather along dimension 1.

```python
import torch

levels = torch.tensor([[12, 17, 26, 15],
                       [31, 23, 14, 13],
                       [16, 28, 18, 11]])
columns = torch.tensor([2, 0, 1]).unsqueeze(1)
chosen = levels.gather(1, columns)
marked = torch.zeros_like(levels)
marked.scatter_(1, columns, chosen)
print(chosen.squeeze(1).tolist())
print(marked.tolist())
print(torch.stack([levels, marked], dim=2)[0].tolist())
```

The selected values are again `[26, 31, 28]`. The **scatter** writes those values into the specified columns of a blank table. All other entries remain zero. This makes it possible to display the detected positions alongside the original readings. The first clip now contains `[[12, 0], [17, 0], [26, 26], [15, 0]]`.

Each destination here receives a single write. If several events target the same cell and their contributions should add, use `scatter_add_` on a zero-filled table. Ordinary `scatter_` with repeated destinations gives no reliable way to choose which competing value survives.
