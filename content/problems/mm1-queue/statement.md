A single worker handles thumbnail requests. A monitor reports a short queue even though several callers waited. Can the report be right? Replay one finite trace from an M/M/1 simulation and measure the queue over time. The gaps and service times have already been sampled and recorded in whole milliseconds. Use them directly, without drawing more samples or applying a steady-state formula.

## Input

- `interarrival_ms` — Gaps between arrivals in milliseconds, starting from time zero.
- `service_ms` — Service durations in milliseconds, one per request in arrival order.

## Output

Return a dictionary with `waits_ms` (integer waits in input order) and `mean_queue_length` (the time average of the number waiting).

## Rules

1. At time zero the worker is idle and the queue is empty. The first gap gives the first arrival time. Add each subsequent gap to the previous arrival time, even if the worker is still busy.
2. At a shared timestamp, finish any service ending then, keep existing waiters at the front and append new requests in input order. An idle worker starts the first available request immediately and works on it without interruption until it finishes.
3. A request waits from arrival until service starts. Its own service time contributes nothing to its wait. Count only requests still waiting when measuring queue length.
4. Observe from time zero until the last completion at time $T$, including every idle period. Each millisecond that one request waits contributes one request-millisecond to the area under the queue length curve. For $n$ requests with waits $w_1$ through $w_n$, the time average is $\frac{1}{T}\sum_{i=1}^{n}w_i$. Keep the result unrounded.
5. For an empty trace return an empty wait list and a mean of zero.

## Examples

```text
interarrival_ms = [2, 1, 2]
service_ms = [5, 2, 1]
Output: {"waits_ms": [0, 4, 4], "mean_queue_length": 0.8}
```

Requests arrive at 2, 3 and 5 ms. Service starts at 2, 7 and 9 ms. Two requests wait together from 5 to 7 ms. The total waiting area is 8 request-milliseconds over 10 ms, so the mean queue length is 0.8.

```text
interarrival_ms = [0, 4]
service_ms = [4, 2]
Output: {"waits_ms": [0, 0], "mean_queue_length": 0.0}
```

The second request arrives as the first finishes at 4 ms. Both requests start immediately. The worker is busy throughout, but the waiting queue stays empty.

## Constraints

- Both lists have the same length, from 0 to 2,000. All times are integers.
- Each gap is between 0 and 100,000 ms. Each service takes between 1 and 100,000 ms.
- The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
