After a brief outage, thousands of clients may retry a failed upload at once. To spread the traffic, each client waits for a random fraction of a growing time window. Reconstruct one client's retry delays using the supplied draws.

## Input

- `base_ms` — Initial retry window in milliseconds.
- `cap_ms` — Maximum window in milliseconds, even on the first retry.
- `draws` — Pre-sampled fractions in retry order, each at least zero and strictly below one.

## Output

Return a list of unrounded delays in milliseconds, one per retry in input order.

## Rules

1. The original attempt has already failed. Number retries from zero. For retry $i$, let $b$ be `base_ms` and $c$ be `cap_ms`. The window in milliseconds is $\min(c, b \cdot 2^i)$.
2. Full jitter means multiplying **that capped window** by `draws[i]`. This gives the delay after the previous failure. Do not accumulate delays into timestamps or generate any new random values.
3. Double the window for the next retry up to the cap, independently of the delay just chosen. A zero draw makes only that retry immediate. A zero base or cap makes every retry immediate.
4. An empty draw list means no retries. Return an empty list.

## Examples

```text
base_ms = 12
cap_ms = 30
draws = [0.25, 0.75, 0.5, 0.125]
Output: [3.0, 18.0, 15.0, 3.75]
```

The windows grow from 12 to 24 ms, then stop at 30 ms. The third draw produces 15 ms. Applying the cap only after multiplying by the draw would give 24 ms instead.

```text
base_ms = 16
cap_ms = 9
draws = [0.0, 0.5]
Output: [0.0, 4.5]
```

The cap applies from the first retry. Both windows are 9 ms, so the second delay is 4.5 ms even though the first was zero.

## Constraints

- Both `base_ms` and `cap_ms` are integers between 0 and 100,000 inclusive.
- There are 0 to 128 draws. Delays may be fractional.
- The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
