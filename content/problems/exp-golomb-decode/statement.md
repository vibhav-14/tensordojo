A video file is full of small numbers, and most are close to zero. H.264 video stores many of them in **Exp-Golomb** codes, where small numbers take fewer bits and zero takes only one. Its headers always use them, and in its simpler coding mode so do block types and motion. Cisco's open-source H.264 library, `openh264`, has a short function that reads one.

Write the reader. There are no separators in the stream, so each code has to say how long it is.

## Formula

A code starts with $z$ zeros, then a 1, then $z$ more bits. Read those last $z$ bits as a binary number $b$ (with $z = 0$, $b = 0$). The unsigned value is

$$u = 2^z - 1 + b$$

A signed number is first stored as an unsigned one. To get it back:

$$s = \begin{cases} (u + 1)/2 & \text{if } u \text{ is odd} \\ -u/2 & \text{if } u \text{ is even} \end{cases}$$

## Input

- `bits`: the stream, as a string of `0` and `1`.
- `kinds`: which numbers to read, in order: `"u"` for unsigned, `"s"` for signed.

## Output

A dictionary:

- `values`: the decoded numbers.
- `bits_read`: how many bits those numbers used in total.

If the stream ends before a code is complete, stop there. Return the numbers decoded before it, and do not count the bits of the broken code. Bits left over after the last number are ignored.

## Examples

```text
bits = "1010011"
kinds = ["u", "u", "s"]
Output: {"values": [0, 1, -1], "bits_read": 7}
```

The codes are `1`, `010` and `011`. The last one has $z = 1$ and $b = 1$, so $u = 2$ and the signed value is $-1$.

```text
bits = "0010100011"
kinds = ["u", "u"]
Output: {"values": [4], "bits_read": 5}
```

The first code is `00101`: $z = 2$ and $b = 1$, so $u = 3 + 1 = 4$. The second starts with three zeros and a 1, but only one of its last three bits is there.

## Constraints

- `bits` has 0 to 20,000 characters, and `kinds` has 0 to 5,000 entries.
- A code starts with at most 31 zeros, unless the stream runs out first.
- The answer must match exactly.

## Source

Cisco · [`dec_golomb.h` in openh264](https://github.com/cisco/openh264/blob/d6f1960cdd746f6dc2702d90a4162d483b932782/codec/decoder/core/inc/dec_golomb.h) · [BSD 2-Clause License](https://github.com/cisco/openh264/blob/d6f1960cdd746f6dc2702d90a4162d483b932782/LICENSE)

Copyright (c) 2009-2013, Cisco Systems. TensorDojo reads a string in place of packed bytes, decodes a whole list of numbers in one call and stops cleanly at a code that is cut off, where the original may fill in zeros or report an error. The statement, examples and tests are new.
