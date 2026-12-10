A report service tracks how long each request takes. Its dashboard uses the 50th percentile to show a typical request and higher percentiles to show delays near the slow end. Compute three dashboard values using the **nearest-rank** definition.

## Formula

1. Sort the observations from shortest to longest, keeping duplicates as separate observations.
2. Calculate `rank = ceil(p / 100 * n)`, where `p` is 50, 95, or 99 and `n` is the number of observations. The ceiling rounds up to a whole number and leaves an already whole position as it is.
3. Read the observation at that position, counting the first observation as position 1. The result is one of the observed values.

## Input

- `samples_ms` is a list of observed request durations in milliseconds, in any order.

## Output

For a nonempty sample, return a dictionary with exactly three keys, `"p50"`, `"p95"`, and `"p99"`, for the 50th, 95th, and 99th percentiles. Each value is a latency in milliseconds. When the input has no observations, return an empty dictionary.

## Examples

### An even-sized sample

```text
samples_ms = [35.5, 11.25, 28, 90]
Output: {"p50": 28, "p95": 90, "p99": 90}
```

The sorted list is `[11.25, 28, 35.5, 90]`. The 50th percentile uses position 2. The 95th and 99th percentile positions both round up to 4.

### The two tail values can differ

```text
samples_ms = [25, 8, 18, 10, 20, 14, 19, 33, 12, 21, 16, 5, 13, 9, 17, 22, 23, 11, 30, 15, 24]
Output: {"p50": 17, "p95": 30, "p99": 33}
```

For 21 measurements, the three ranks are 11, 20, and 21. The 95th percentile selects the second-largest measurement and the 99th selects the largest.

## Constraints

- `samples_ms` contains at most 10,000 observations.
- Every duration is a finite number from 0 through 1,000,000,000 milliseconds. A duration may be zero or fractional.
- There is no rounding or interpolation of the returned durations. Numeric outputs are compared exactly.
