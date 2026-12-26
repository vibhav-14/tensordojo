How many requests should a service accept at once? A fixed number is wrong as soon as traffic or hardware changes. Netflix's `concurrency-limits` library measures instead. When responses take much longer than the fastest one seen, requests must be waiting in a queue, so the limit comes down. When little or nothing is waiting, it goes up. The idea comes from TCP Vegas, which controls network congestion in the same way.

Replay a list of finished requests and return the limit after each one.

## Formula

With current limit $L$, fastest response time so far $r_{\min}$ and this response time $r$, the estimated queue is

$$q = \left\lceil L\left(1 - \frac{r_{\min}}{r}\right) \right\rceil$$

The step size grows slowly with the limit:

$$s = \max(1, \lfloor \log_{10} L \rfloor)$$

## Input

- `rtts_ms`: the response time of each request, in milliseconds.
- `in_flight`: how many requests were in progress when each one was measured.
- `dropped`: whether each request was dropped.
- `initial_limit`: the limit before the first request.
- `max_limit`: the highest limit allowed.

## Output

A list with the limit after each request.

## Rules

Apply the first rule that matches each request:

1. If it is the first request, or faster than every earlier one, store its time as $r_{\min}$. The limit does not change, even if the request was dropped.
2. If it was dropped, subtract $s$.
3. If $2 \times$ `in_flight` is less than $L$, change nothing. The service is not busy enough to tell whether the limit is right.
4. If $q \le s$, add $6s$: there is no real queue.
5. If $q < 3s$, add $s$.
6. If $q > 6s$, subtract $s$.
7. Otherwise, change nothing.

After rules 2 to 7, keep the limit between 1 and `max_limit`.

## Examples

```text
rtts_ms = [100, 100, 125]
in_flight = [20, 20, 26]
dropped = [false, false, false]
initial_limit = 20
max_limit = 1000
Output: [20, 26, 26]
```

The first request sets $r_{\min} = 100$. The second is just as fast, so $q = 0$ and the limit grows by $6 \times 1$. For the third, $q = \lceil 26 \times 0.2 \rceil = 6$. That is neither below 3 nor above 6, so the limit stays.

```text
rtts_ms = [50, 100, 100, 60]
in_flight = [40, 40, 5, 40]
dropped = [false, false, false, true]
initial_limit = 40
max_limit = 200
Output: [40, 39, 39, 38]
```

The second request took twice the fastest time, so $q = 20$ and the limit drops by 1. The third ran while the service was nearly idle, so it is ignored. The fourth was dropped.

## Constraints

- The three lists have the same length, from 0 to 2,000.
- Response times are integers from 1 to 100,000. `in_flight` values are integers from 0 to 100,000.
- $1 \le$ `initial_limit` $\le$ `max_limit` $\le 100000$.
- The answer must match exactly. Floating-point rounding can push $q$ up by one, so compute it as the ceiling of the whole-number fraction $L(r - r_{\min}) / r$.

## Source

Netflix · [`VegasLimit.java` in concurrency-limits](https://github.com/Netflix/concurrency-limits/blob/78a74b9878d38c4c048b0304ce12a162ab7b7222/concurrency-limits-core/src/main/java/com/netflix/concurrency/limits/limit/VegasLimit.java) · [Apache License 2.0](https://github.com/Netflix/concurrency-limits/blob/78a74b9878d38c4c048b0304ce12a162ab7b7222/LICENSE)

Copyright 2018 Netflix, Inc. TensorDojo turns the class into one function that replays a list, takes the starting and highest limits as inputs, uses the default settings otherwise, leaves out the random re-measuring of the fastest time and computes the queue exactly. The statement, examples and tests are new.
