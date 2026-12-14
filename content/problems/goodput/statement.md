A serving dashboard uses two latency targets to count requests that delivered an acceptable response. Calculate how many of the observed requests met both targets, as a fraction and as a rate per second.

## Input

- `latencies_ms` lists `[ttft_ms, tpot_ms]` pairs for the requests observed in the window. TTFT is time to the first output token. TPOT is the average time per output token after the first. Both measurements are already available for every listed request.
- `ttft_target_ms` and `tpot_target_ms` are the maximum allowed values, in milliseconds.
- `window_ms` is the full observation window length in milliseconds, including any time with no requests.

## Output

Return a dictionary with keys `fraction` and `goodput_per_second`, both containing numbers. `fraction` is between zero and one. The rate is in requests per second.

## Rules

1. A request meets the targets when its TTFT is at most `ttft_target_ms` and its TPOT is at most `tpot_target_ms`. Equality passes either check.
2. `fraction` is the number of passing requests divided by the number of observed requests. When the list is empty, use zero.
3. `goodput_per_second` is the number of passing requests divided by the window length in seconds. Convert `window_ms` by dividing by 1,000.

## Examples

```text
latencies_ms = [[30, 12], [36, 9], [24, 12]]
ttft_target_ms = 30
tpot_target_ms = 12
window_ms = 2500
Output: {"fraction": 0.6666666666666666, "goodput_per_second": 0.8}
```

The second request exceeds the TTFT target. Two of the three pass, so the fraction is two thirds. The window lasts 2.5 seconds, giving 0.8 passing requests per second.

```text
latencies_ms = [[11, 20], [32, 8]]
ttft_target_ms = 30
tpot_target_ms = 15
window_ms = 750
Output: {"fraction": 0.0, "goodput_per_second": 0.0}
```

The first request misses the TPOT target and the second misses the TTFT target. Each request fails one check, so both outputs are zero.

## Constraints

- There are at most 10,000 measurements. Latencies and targets are finite numbers from 0 to 1,000,000 milliseconds.
- `window_ms` is an integer from 1 to 1,000,000,000.
- Keep fractional results. The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
