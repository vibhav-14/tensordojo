A monitoring system stores a time and a value for every measurement, for millions of series. Most series are measured at a steady pace, such as once a minute, so the times are almost completely predictable. Beringei, a time series database that Facebook (now Meta) built from its Gorilla research, uses that. It stores how much the gap between two times **changed**, which is usually 0 and then takes a single bit.

Compress a list of timestamps in the same way.

## Formula

For timestamps $t_0, t_1, \dots$ the gap and its change are

$$\Delta_i = t_i - t_{i-1}, \qquad c_i = \Delta_i - \Delta_{i-1}$$

The first timestamp has no gap before it, so use $\Delta_0 = 60$. That makes $c_1 = \Delta_1 - 60$.

## Input

- `timestamps`: Unix times in seconds, never decreasing.

## Output

One string of `0` and `1` characters: the codes of all timestamps, one after another. An empty list gives an empty string.

## Rules

1. Write $t_0$ as a 31-bit binary number.
2. For every later timestamp, if $c_i = 0$, write `0`.
3. Otherwise zero is not needed any more, so close the hole it leaves: let $v = c_i - 1$ if $c_i > 0$, and $v = c_i$ if $c_i < 0$.
4. Use the first line below for which $|v| < 2^{n-1}$. Write its prefix, then $v + 2^{n-1}$ as an $n$-bit binary number.
   - prefix `10`, $n = 7$
   - prefix `110`, $n = 9$
   - prefix `1110`, $n = 12$
   - prefix `1111`, $n = 32$

Binary numbers are written with the highest bit first and with leading zeros.

## Examples

```text
timestamps = [1450000000, 1450000060, 1450000120, 1450000181]
Output: "101011001101101001111101000000000101000000"
```

After the 31 bits of the first time come two gaps of 60, written as `0` and `0`. The last gap is 61, so $c = 1$ and $v = 0$. That gives the prefix `10` and $0 + 64$ in 7 bits, `1000000`.

```text
timestamps = [5, 65, 60065, 60125]
Output: "00000000000000000000000000001010111110000000000000001110101000100011111101111111111111110001010111011100"
```

The second gap is 60000, so $c = 59940$ and $v = 59939$, which needs the 32-bit form. The last gap is back to 60, so $c = -59940$. It is negative, so $v = -59940$ too, which also needs the 32-bit form.

## Constraints

- Up to 500 timestamps, integers from 0 to $2^{31} - 1$. Equal neighbours are allowed.
- The answer must match exactly.

## Source

Meta (published as Facebook) · [`TimeSeriesStream::appendTimestamp` in Beringei](https://github.com/facebookarchive/beringei/blob/75c3002b179d99c8709323d605e7d4b53484035c/beringei/lib/TimeSeriesStream.cpp#L111) · [BSD 3-Clause License](https://github.com/facebookarchive/beringei/blob/75c3002b179d99c8709323d605e7d4b53484035c/LICENSE)

Copyright (c) 2016-present, Facebook, Inc. All rights reserved. TensorDojo compresses only the timestamps, not the values stored between them, keeps every timestamp where the original can drop one that comes too soon after the last, and returns the bits as text instead of packing them into bytes. The statement, examples and tests are new.
