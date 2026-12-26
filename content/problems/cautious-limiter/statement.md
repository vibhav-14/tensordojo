A client calls a server that slows down when it gets too many requests at once. The client cannot see the server's load, so it has to find a safe number by trial. Palantir's `dialogue` library lets the number creep up while requests succeed, and cuts it by at least a tenth, but never below 1, as soon as one is dropped. Growth also gets slower as the limit rises.

Replay the events. Say which requests were admitted and what the limit was after each event.

## Input

- `events`: pairs `[action, request]` in time order. The action is `start`, `success`, `drop` or `ignore`.
- `initial_limit`: the limit $L$ before the first event.

## Output

A dictionary with two lists:

- `admitted`: one boolean for each `start` event, in order.
- `limits`: the limit after every event, as a float.

## Rules

1. **`start`**: admit the request if the number of requests in flight is below $\lfloor L \rfloor$. An admitted request is in flight from now on. Remember $n$, the number in flight at that moment, **counting this request**.
2. **`success`**: the request is no longer in flight. If its remembered $n$ is at least $\lfloor 0.9 L \rfloor$, set $L \leftarrow L + 1/L$. Otherwise the client was not near its limit, so success proves nothing and $L$ stays.
3. **`drop`**: the request is no longer in flight. Set $L \leftarrow \max(1, \lfloor 0.9 L \rfloor)$.
4. **`ignore`**: the request is no longer in flight, and $L$ stays. This is for failures that say nothing about load.
5. If a request was not admitted, its later events change nothing. They still add an entry to `limits`.

## Examples

```text
events = [["start", "a"], ["start", "b"], ["start", "c"], ["success", "b"], ["start", "d"]]
initial_limit = 2
Output: {"admitted": [true, true, false, true], "limits": [2.0, 2.0, 2.0, 2.5, 2.5]}
```

Two requests fill the limit, so `c` is refused. When `b` started there were 2 in flight, and $2 \ge \lfloor 1.8 \rfloor$, so its success raises the limit by $1/2$. Then `d` takes the free place.

```text
events = [["start", "a"], ["success", "a"], ["start", "b"], ["drop", "b"]]
initial_limit = 10
Output: {"admitted": [true, true], "limits": [10.0, 10.0, 10.0, 9.0]}
```

Request `a` ran alone, far below the limit of 10, so its success changes nothing. The drop cuts the limit to 9.

## Constraints

- There are 0 to 2,000 events. Each id starts at most once and has at most one later event.
- `initial_limit` is an integer from 1 to 10,000.
- Use ordinary floating-point numbers for $L$. Limits are compared with a relative tolerance of $10^{-6}$.

## Source

Palantir · [`CautiousIncreaseAggressiveDecreaseConcurrencyLimiter.java` in dialogue](https://github.com/palantir/dialogue/blob/9e0042e2972323a0969ff10bb26f59a6ddbfb2ce/dialogue-core/src/main/java/com/palantir/dialogue/core/CautiousIncreaseAggressiveDecreaseConcurrencyLimiter.java) · [Apache License 2.0](https://github.com/palantir/dialogue/blob/9e0042e2972323a0969ff10bb26f59a6ddbfb2ce/LICENSE)

(c) Copyright 2020 Palantir Technologies Inc. TensorDojo replays a list of events in place of live calls from many threads, takes the starting limit and the kind of each outcome as inputs, and leaves out the upper bound of 1,000,000 and requests that bypass the limit. The statement, examples and tests are new.
