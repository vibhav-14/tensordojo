---
slug: vectorisation-and-einsum
title: "Vectorised tensor code"
summary: "Score a batch of observations against several templates, compare the result with a loop and measure where vectorisation saves time."
estimated_minutes: 16
prerequisites: [reshaping-indexing-joining, mathematics-for-machine-learning/broadcasting]
problems: [cosine-similarity-matrix, min-max-normalize]
notation: [shape-tuple, matrix-product, einsum, trace, outer-product]
---

Two monitoring stations each take three readings during a shift. Each reading has a temperature channel and a vibration channel. The technicians have prepared four patterns for each station. They want a table of scores, one for every combination of reading and pattern at the **same station**. The station matters because the machines have different normal operating temperatures.

One way to specify a score is to multiply matching channels and add the products. For a reading $(3,5)$ and a pattern $(2,-1)$ the score is $3\cdot2+5\cdot(-1)=1$. This is a dot product. There are 24 scores in the two tables, so a reference implementation could repeat that calculation 24 times. A vectorised implementation tells a library how to compute a whole table in one operation. Writing the reference first gives you a way to check exactly which pairs the library compared.

## Make an axis ledger

Use the letter $b$ for a station in the batch, $q$ for a reading, $k$ for a pattern and $d$ for a channel. Uppercase letters give the lengths of those axes. The reading tensor has shape $(B,Q,D)$ and the pattern tensor has shape $(B,K,D)$. The result should have shape $(B,Q,K)$.

Writing down the result first makes two decisions visible. The channel disappears because the products are summed over it. The station appears exactly once because both operands must use the same station. An output with two independent station axes would score each site against patterns from other sites. Even if you kept only the matching entries afterwards, computing all those unwanted comparisons would cost time and memory.

## Centre the readings before comparing

A persistent temperature offset can dominate a score. Subtract the station's mean reading from every observation, separately for each channel. For example, let the three readings at one station be $(3,5)$, $(6,2)$ and $(3,2)$. The channel means are $(4,3)$, giving centred readings $(-1,2)$, $(2,-1)$ and $(-1,-1)$. The first pattern now gives scores $-4$, $5$ and $-1$. Their sum is zero. That follows from subtracting the mean and then applying the same linear operation to every row.

In PyTorch, `x.mean(dim=1, keepdim=True)` averages over readings and keeps their axis at size one. Subtracting the result from `x` combines shapes $(2,3,2)$ and $(2,1,2)$. Broadcasting aligns trailing axes. The singleton dimension allows all three rows at each station to use that station's channel means. PyTorch calls the option `keepdim`. The corresponding NumPy keyword is `keepdims`.

Dropping that dimension gives shape $(2,2)$. With three readings this fails because the two stations now line up with the three readings. With **two** readings the same code runs. Every first reading then uses station zero's mean, even at station one. A test with different axis lengths exposes the error quickly. A second test with equal lengths and distinct station offsets catches the case where the code runs and silently returns wrong values.

## Batch the matrix product

At a single station, stack the centred readings as rows of $\mathbf A$ and store patterns as columns of $\mathbf B$. Their matrix product $\mathbf A\mathbf B$ contains every score for that site. The stored pattern tensor has patterns along its penultimate axis, so the code swaps the last two axes before multiplying.

```python
import torch

x = torch.tensor([[[3., 5.], [6., 2.], [3., 2.]],
                  [[8., 1.], [8., 4.], [2., 4.]]])
patterns = torch.tensor([[[2., -1.], [1., 0.], [0., 1.], [1., 1.]],
                         [[1.,  1.], [0., 1.], [2., 0.], [1., -1.]]])
centred = x - x.mean(dim=1, keepdim=True)
scores = centred @ patterns.transpose(-2, -1)
print(scores.shape)
print(scores[0, :, 0])
```

The output shape is `torch.Size([2, 3, 4])` and the printed column contains the three scores worked out above. Matrix multiplication acts on the last two axes. The leading axes follow the broadcasting rules. A single shared bank of shape $(4,2)$ would also work after transposing it, but would apply the same patterns at both sites. Choose that shape only when sharing is intended.

## Use labels for longer expressions

The same operation can be written as `torch.einsum("bqd,bkd->bqk", centred, patterns)`. In an explicit Einstein summation string the comma separates inputs. The letters after the arrow specify the output axes in order. A letter shared between inputs pairs their coordinates, and a letter absent from the output is summed away. Here `b` pairs the stations and survives, while `d` pairs the channels and disappears.

If the stations each run several independent banks of sensors, add an axis `h` to both tensors. The expression becomes `bhqd,bhkd->bhqk`. Keeping `h` on the right preserves separate scores for every bank. Removing it would add scores across banks, a different calculation even though both expressions run.

The same notation describes operations with very different outputs.

- In `ii->` a repeated letter within one square matrix selects its diagonal. No output letters remain, so the diagonal is summed. This is the trace $\operatorname{tr}(\mathbf A)$. A matrix with rows $(4,7)$ and $(-3,2)$ has trace six.
- In `i,j->ij` the two vectors have independent axes and both survive. The result is the outer product $\mathbf u\mathbf v^\top$. For $(2,-1)$ and $(3,5)$ its rows are $(6,10)$ and $(-3,-5)$.

A direct broadcast could build every pair of vectors, multiply their channels and then sum. In eager execution the intermediate product can occupy $BQKD$ numbers. With eight stations, 128 readings, 256 patterns and 64 channels, that is 16,777,216 float32 values, or 64 MiB. The scores occupy just 1 MiB. Batched matrix multiplication allows a kernel to accumulate partial sums without storing that entire product.

## Experiment with a loop as the reference

Run this block on a CPU. The loop shares only the centring step with the compact calculation. Its four indices make every pairing explicit.

```python
import torch
from torch.utils.benchmark import Timer

g = torch.Generator().manual_seed(43)
x = torch.randn(2, 7, 5, generator=g, dtype=torch.float64)
a = x - x.mean(dim=1, keepdim=True)
p = torch.randn(2, 4, 5, generator=g, dtype=x.dtype)

def reference(a, p):
    out = a.new_empty(a.size(0), a.size(1), p.size(1))
    for b in range(a.size(0)):
        for q in range(a.size(1)):
            for k in range(p.size(1)):
                out[b, q, k] = sum(
                    a[b, q, d] * p[b, k, d] for d in range(a.size(2))
                )
    return out

def batched(a, p):
    return a @ p.transpose(-2, -1)

expected = reference(a, p)
for result in (batched(a, p), torch.einsum("bqd,bkd->bqk", a, p)):
    torch.testing.assert_close(result, expected, rtol=1e-10, atol=1e-12)

for fn in (reference, batched):
    timer = Timer("fn(a, p)", globals={"fn": fn, "a": a, "p": p})
    print(fn.__name__, timer.blocked_autorange(min_run_time=0.2).median)
```

The times are median seconds per call on your machine. Python has to interpret each inner iteration and dispatch many small tensor operations. A batched call gives compiled code enough work to reuse data and perform several operations together. The benefit depends on the sizes, the hardware and the library.

Floating-point additions in a different order can change the last few digits. The absolute tolerance handles values near zero, while the relative tolerance scales with larger values. Run again with two readings and change the offset of one station. The unchanged station's scores should stay fixed. This checks the independence of the stations even if both implementations share a mistake in the centring step.
