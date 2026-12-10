During autoregressive decoding, an accelerator generates one token and feeds it into the next step. Estimate how quickly it could produce one token if each step streams the full model weights from device memory at peak bandwidth. This idealised lower bound helps separate memory traffic from scheduling and compute overhead.

## Formula

1. Assume each step reads exactly `weight_bytes` and emits one token for one request.
2. Divide `weight_bytes` by `bandwidth_bytes_per_second` to get seconds per output token.
3. Multiply by 1,000 to return milliseconds. Ignore KV-cache traffic, other memory traffic, compute time and all scheduling overhead.

## Input

- `weight_bytes` is the number of weight bytes streamed for each token.
- `bandwidth_bytes_per_second` is the rate in bytes per second. The units already match.

## Output

Return a single float in milliseconds per output token. Keep fractional milliseconds without rounding.

## Examples

### Example 1

**Input**

```json
{"weight_bytes": 4800000000, "bandwidth_bytes_per_second": 600000000000}
```

**Output**

```json
8.0
```

The ideal read takes 0.008 seconds, or 8 ms.

### Example 2

**Input**

```json
{"weight_bytes": 300000000, "bandwidth_bytes_per_second": 900000000000}
```

**Output**

```json
0.3333333333333333
```

The smaller weight transfer takes a third of a millisecond.

## Constraints

- `0 <= weight_bytes <= 10^15`. When it is zero, return `0.0`.
- `1 <= bandwidth_bytes_per_second <= 10^15`.
- Both inputs are integers. Answers are compared with relative tolerance `1e-6` and absolute tolerance `0`.
