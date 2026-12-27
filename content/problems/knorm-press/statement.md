While a language model writes text, it stores a key and a value vector for every earlier token. This KV cache grows with the conversation and can fill the GPU's memory. NVIDIA's `kvpress` library collects ways to shrink it. One of the simplest looks only at the keys: tokens whose key vector has a **small** norm tend to receive the most attention, so keep those and remove the rest.

Compress the cache of one layer.

## Formula

With $n$ tokens and compression ratio $r$, each head keeps

$$n_{\text{kept}} = \max(1, \lfloor n (1 - r) \rfloor)$$

tokens: the ones whose key vectors $\mathbf{k}$ have the smallest $\lVert \mathbf{k} \rVert_2$.

## Input

- `keys`: cached keys with shape (heads, tokens, key dimension).
- `values`: cached values with shape (heads, tokens, value dimension).
- `compression_ratio`: the share $r$ of tokens to remove.

## Output

A dictionary:

- `kept`: for each head, the kept token positions, counted from 0, in **increasing order**.
- `keys` and `values`: the cache entries at those positions, in the same order.

Each head chooses for itself, so two heads may keep different tokens. If two keys in a head have the same norm, prefer the earlier token.

## Examples

```text
keys = [[[3, 4], [1, 0], [0, 2], [6, 8]]]
values = [[[1], [2], [3], [4]]]
compression_ratio = 0.5
Output: {"kept": [[1, 2]], "keys": [[[1, 0], [0, 2]]], "values": [[[2], [3]]]}
```

The norms are 5, 1, 2 and 10. Half of the 4 tokens stay: the ones at positions 1 and 2.

```text
keys = [[[1, 0], [5, 0], [2, 0]], [[9, 0], [0, 3], [0, 4]]]
values = [[[1], [2], [3]], [[4], [5], [6]]]
compression_ratio = 0.25
Output: {"kept": [[0, 2], [1, 2]], "keys": [[[1, 0], [2, 0]], [[0, 3], [0, 4]]], "values": [[[1], [3]], [[5], [6]]]}
```

Here $\lfloor 3 \times 0.75 \rfloor = 2$. The first head removes position 1 and the second removes position 0.

## Constraints

- There are 1 to 8 heads, 1 to 256 tokens and 1 to 16 dimensions for keys and for values. The two dimensions may differ.
- $0 \le r < 1$, and $r$ is a multiple of $1/16$, so $n(1 - r)$ has no rounding error.
- Entries are from -100 to 100. Two norms in a head are either exactly equal or differ by more than $10^{-6}$.
- Positions must match exactly. Other numbers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

NVIDIA · [`knorm_press.py`](https://github.com/NVIDIA/kvpress/blob/0c911702741198df6f5120efe9b4302b6969d849/kvpress/presses/knorm_press.py), [`scorer_press.py`](https://github.com/NVIDIA/kvpress/blob/0c911702741198df6f5120efe9b4302b6969d849/kvpress/presses/scorer_press.py) and [`utils.py`](https://github.com/NVIDIA/kvpress/blob/0c911702741198df6f5120efe9b4302b6969d849/kvpress/utils.py) in kvpress · [Apache License 2.0](https://github.com/NVIDIA/kvpress/blob/0c911702741198df6f5120efe9b4302b6969d849/LICENSE)

Copyright (c) 1993-2026 NVIDIA CORPORATION & AFFILIATES. TensorDojo handles one layer of one sequence with plain lists, returns the kept positions in increasing order and fixes how ties are broken. The statement, examples and tests are new.
