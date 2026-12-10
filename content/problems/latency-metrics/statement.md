A chat client timestamps each generated token as it arrives. Use those observations to measure the initial wait, the gap between tokens, and the time until the last token arrived.

## Input

- `send_ms` is the send timestamp, in milliseconds.
- `token_times_ms` lists arrival timestamps in milliseconds in nondecreasing order. Repeated timestamps represent tokens arriving together.

## Output

Return a dictionary of the available measurements, in milliseconds.

Omit `tpot_ms` when exactly one token arrives. Return an empty dictionary when no token arrives.

## Rules

1. `ttft_ms` is time to first token, measured from the send timestamp to the first arrival.
2. `tpot_ms` is time per output token after the first, measured as the mean of the gaps between consecutive arrivals. Divide the span from first to last arrival by the number of gaps.
3. `end_to_end_ms` is the time from send to last arrival. This exercise measures the token stream and ignores any time after its last token.

## Examples

```text
send_ms = 500, token_times_ms = [540, 565, 601]
Output: {"ttft_ms": 40, "end_to_end_ms": 101, "tpot_ms": 30.5}
```

The gaps are 25 and 36 ms, so their mean is 30.5 ms.

```text
send_ms = 700, token_times_ms = [735]
Output: {"ttft_ms": 35, "end_to_end_ms": 35}
```

The first token is also the last. There is no inter-token gap to average.

## Constraints

- There are at most 10,000 arrival timestamps. All timestamps are integers from 0 to 10^13. No arrival is earlier than the send timestamp.
- Equal timestamps contribute zero-length gaps for each adjacent pair.
- Keep fractional means. The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
