A checkout service calls a shipping estimator. A circuit breaker stops sending traffic when the estimator repeatedly fails. Once a cool-down ends, it lets a few calls test whether the estimator has recovered. Replay the attempts and record both the admission decisions and the resulting states.

## Input

- `times_ms` — Nondecreasing call timestamps in milliseconds.
- `successes` — Whether each call would succeed if admitted.
- `failure_limit` — Consecutive closed-state failures needed to open the breaker.
- `probe_limit` — Successful half-open probes needed to close the breaker.
- `cooldown_ms` — How long the breaker blocks calls after opening, in milliseconds.

## Output

Return a dictionary with `allowed` (one boolean per call) and `states` (the state after each call as `closed`, `open` or `half-open`), both in input order.

## Rules

1. Start **closed** with zero failures. Process attempts in input order. Each admitted call finishes instantly, so later calls at the same timestamp see all earlier changes.
2. **Closed** admits every call. A success clears the failure count. A failure increments it. When the count reaches `failure_limit`, the breaker opens at that call's timestamp. The triggering call was admitted.
3. **Open** rejects calls during the cool-down. If the breaker opened at integer millisecond $s$ and `cooldown_ms` is $c$, it rejects subsequent calls in the closed interval $[s, s+c-1]$. Ignore rejected outcomes completely. They cannot restart the timer. At the first attempt at or after $s+c$, enter **half-open** with zero successful probes and immediately process that attempt as a probe.
4. **Half-open** admits each probe. A single failure opens the breaker again with a fresh cool-down and discards all probe progress. Each success adds one to the probe count. On reaching `probe_limit`, close immediately with zero failures. Time passing alone never adds a successful probe.
5. Record the admission decision and the state after applying the outcome or rejection. With no attempts, both lists are empty.

## Examples

These examples use JSON booleans. In Python use `True` and `False`.

```text
times_ms = [0, 1, 4, 6, 6]
successes = [false, false, true, true, true]
failure_limit = 2
probe_limit = 2
cooldown_ms = 5
Output: {"allowed": [true, true, false, true, true], "states": ["closed", "open", "open", "half-open", "closed"]}
```

Failures at 0 and 1 ms open the breaker. It ignores the success at 4 ms. At 6 ms the cool-down has ended, so the first probe succeeds. The next call at the same timestamp supplies the second success and closes the breaker.

```text
times_ms = [3, 7, 9, 11]
successes = [false, false, true, true]
failure_limit = 1
probe_limit = 1
cooldown_ms = 4
Output: {"allowed": [true, true, false, true], "states": ["open", "open", "open", "closed"]}
```

The first failure opens the breaker until 7 ms. The probe at 7 ms fails, so the new deadline is 11 ms. The 9 ms call is blocked. One successful probe at 11 ms closes the breaker immediately.

## Constraints

- Both lists have the same length, from 0 to 2,000. Timestamps are integers from 0 to 1,000,000 ms.
- Both limits are integers from 1 to 100. The cool-down is an integer from 1 to 100,000 ms.
- Booleans and state strings must match exactly.
