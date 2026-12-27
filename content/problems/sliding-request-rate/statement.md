A rate limiter must know how fast each client is sending requests. Storing the time of every request is exact, but it uses a lot of memory. Counting per period uses little, but the count falls to zero at every new period, so a burst across the boundary slips through. Cloudflare's Pingora, the library behind its proxy servers, can blend the two latest periods instead. This needs only two counts per client and still gives a smooth estimate.

Replay a list of requests and return the client's estimated rate right after each one.

## Formula

Let $f$ be the part of the current period that has passed, from 0 to 1. The estimated number of requests in the last `interval_ms` milliseconds is

$$\text{estimate} = \text{previous} \cdot (1 - f) + \text{current}$$

It treats the previous period's requests as evenly spread, so $1 - f$ of them still count. The rate in requests per second is

$$\text{rate} = \frac{\text{estimate} \cdot 1000}{\text{interval\_ms}}$$

## Input

- `times_ms`: the arrival time of each request, in milliseconds.
- `clients`: the client that sent each request.
- `interval_ms`: the length of a period.

## Output

A list with the sending client's rate right after each request.

## Rules

The first period starts at time 0. All clients share the same periods. For each request at time $t$:

1. Compare $t$ with the start of the current period.
   - If at least one interval has passed, a new period starts **at $t$**, not at a multiple of the interval. The current counts become the previous counts, and the current counts are cleared.
   - If at least two intervals have passed, the old counts are too old to use, so the previous counts are cleared as well.
2. Add 1 to the client's current count.
3. Compute the client's rate with $f = (t - \text{start}) / \text{interval\_ms}$.

## Examples

```text
times_ms = [0, 400, 1000, 1250]
clients = ["a", "a", "a", "a"]
interval_ms = 1000
Output: [1.0, 2.0, 3.0, 3.5]
```

The request at 1000 starts a new period: the previous count is 2 and none of that period has faded yet, so the estimate is $2 \cdot 1 + 1 = 3$. At 1250 a quarter of the new period has passed, so the estimate is $2 \cdot 0.75 + 2 = 3.5$.

```text
times_ms = [100, 200, 700, 1000]
clients = ["a", "b", "a", "b"]
interval_ms = 500
Output: [2.0, 2.0, 4.0, 2.8]
```

The request at 700 starts a period at 700, not at 500. Client `a` had 1 request before and has 1 now, so 2 requests in half a second is a rate of 4. At 1000, $f = 300 / 500 = 0.6$, so client `b` has $1 \cdot 0.4 + 1 = 1.4$ requests, a rate of 2.8.

## Constraints

- `times_ms` and `clients` have the same length, from 0 to 1,000.
- Times are integers from 0 to $10^9$ and never decrease. `interval_ms` is an integer from 1 to 3,600,000.
- A client that has not been seen has a count of 0.
- Answers are compared with a relative tolerance of $10^{-6}$.

## Source

Cloudflare · [`rate.rs` in pingora-limits](https://github.com/cloudflare/pingora/blob/cdf55a0f6e9daa73f4814e11e0ca88ea8069b77d/pingora-limits/src/rate.rs) · [Apache License 2.0](https://github.com/cloudflare/pingora/blob/cdf55a0f6e9daa73f4814e11e0ca88ea8069b77d/LICENSE)

Copyright 2026 Cloudflare, Inc. TensorDojo replays a list of arrival times instead of reading the clock, keeps an exact count for each client where the original uses an approximate one (a count-min sketch), and always uses the library's proportional estimate. The statement, examples and tests are new.
