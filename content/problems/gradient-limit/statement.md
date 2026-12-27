A service that accepts too many requests at once gets slower for everyone. Netflix's `concurrency-limits` library finds the right number by itself. [One of its methods](/problems/vegas-limit) compares each response with the fastest one ever seen. This newer method compares it with the usual response time instead, so it copes better when some requests are naturally slower than others.

Replay a list of finished requests and return the limit after each one.

## Formula

For a request with response time $r$, let $u$ be the usual response time, already updated with $r$ (rule 1), and $L$ the current limit. The gradient says how much of the limit to keep:

$$g = \max\left(0.5,\ \min\left(1,\ \frac{1.5\,u}{r}\right)\right)$$

It is 1 until a response takes more than 1.5 times the usual time. The new limit moves a fifth of the way to $L g + 4$, where the 4 allows a short queue and lets the limit grow:

$$L \leftarrow 0.8\,L + 0.2\,(L g + 4)$$

## Input

- `rtts_ms`: the response time of each request, in milliseconds.
- `in_flight`: how many requests were in progress when each one was measured.
- `initial_limit`: the limit before the first request.
- `min_limit`, `max_limit`: the lowest and highest limit allowed.

## Output

A list with the limit after each request. The limit is a decimal number and is not rounded.

## Rules

For each request, in this order:

1. Update the usual response time $u$. For the first 10 requests it is the mean of all response times so far. After that, $u \leftarrow u + \frac{2}{601}(r - u)$.
2. Compute $g$ with this $u$.
3. If $u > 2r$, multiply $u$ by 0.95 for the requests that follow. Traffic has calmed down, and the usual time should fall faster. This does not change $g$, which is 1 in that case. After any of the first nine requests it has no lasting effect, because rule 1 computes the mean afresh. After the tenth it does.
4. If `in_flight` is less than $L / 2$, the limit stays as it is. The service is not busy enough to tell whether the limit is right.
5. Otherwise update $L$ with the formula, then keep it between `min_limit` and `max_limit`.

## Examples

```text
rtts_ms = [100, 100, 400]
in_flight = [20, 20, 30]
initial_limit = 20
min_limit = 10
max_limit = 200
Output: [20.8, 21.6, 21.32]
```

The first two responses are as fast as usual, so $g = 1$ and the limit grows by 0.8 each time. The third raises the usual time to 200. Then $g = 1.5 \cdot 200 / 400 = 0.75$ and the limit becomes $0.8 \cdot 21.6 + 0.2 \cdot (21.6 \cdot 0.75 + 4) = 21.32$.

```text
rtts_ms = [100, 300, 300, 20]
in_flight = [40, 40, 5, 40]
initial_limit = 40
min_limit = 20
max_limit = 60
Output: [40.8, 41.6, 41.6, 42.400000000000006]
```

The usual time after the second request is 200, so $g = 1.5 \cdot 200 / 300 = 1$: a response of 300 is still fine. The third request ran while the service was nearly idle, so the limit stays. The fourth is fast, and the limit grows again.

## Constraints

- The two lists have the same length, from 0 to 2,000.
- Response times are integers from 1 to 100,000. `in_flight` values are integers from 0 to 100,000.
- $1 \le$ `min_limit` $\le$ `initial_limit` $\le$ `max_limit` $\le 100000$.
- Answers are compared with a relative tolerance of $10^{-6}$.

## Source

Netflix · [`Gradient2Limit.java`](https://github.com/Netflix/concurrency-limits/blob/78a74b9878d38c4c048b0304ce12a162ab7b7222/concurrency-limits-core/src/main/java/com/netflix/concurrency/limits/limit/Gradient2Limit.java) and [`ExpAvgMeasurement.java`](https://github.com/Netflix/concurrency-limits/blob/78a74b9878d38c4c048b0304ce12a162ab7b7222/concurrency-limits-core/src/main/java/com/netflix/concurrency/limits/limit/measurement/ExpAvgMeasurement.java) in concurrency-limits · [Apache License 2.0](https://github.com/Netflix/concurrency-limits/blob/78a74b9878d38c4c048b0304ce12a162ab7b7222/LICENSE)

Copyright 2018 Netflix, Inc. TensorDojo turns the class into one function that replays a list, takes the three limits as inputs, uses the default settings otherwise, and returns the exact limit where the original cuts off the decimals. The statement, examples and tests are new.
