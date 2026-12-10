A serving team wants enough replicas to handle a forecast peak, with room for a short burst. Use measured goodput, the request rate each replica can complete within the latency objective, to size the fleet.

## Formula

1. Multiply `peak_request_rate` by `headroom_factor` to get the padded request rate. A factor of `1.25` adds 25% capacity to the forecast.
2. Divide by `goodput_per_replica`. Every replica contributes the same goodput and their capacities add.
3. Round up once at the end. An exact multiple uses exactly that many replicas. Use the factor's exact decimal value to avoid adding a replica at an integer boundary. In Python, `Fraction(str(headroom_factor))` recovers that decimal value as an exact fraction. A zero peak needs zero replicas.

## Input

- `peak_request_rate` is the forecast peak in requests per second.
- `goodput_per_replica` is the useful capacity of one replica in requests per second.
- `headroom_factor` is a dimensionless multiplier.

## Output

Return the minimum replica count as an integer.

## Examples

### Example 1

**Input**

```json
{"peak_request_rate": 120, "goodput_per_replica": 40, "headroom_factor": 1.25}
```

**Output**

```json
4
```

The team plans for 150 requests per second. Each replica handles 40 per second, so four replicas cover demand.

### Example 2

**Input**

```json
{"peak_request_rate": 160, "goodput_per_replica": 80, "headroom_factor": 1.5}
```

**Output**

```json
3
```

A padded peak of 240 requests per second needs exactly three replicas at 80 per second.

## Constraints

- `0 <= peak_request_rate <= 10^9` and `1 <= goodput_per_replica <= 10^9`. Both are integers.
- `1 <= headroom_factor <= 10`, with at most six decimal places.
- The expected replica count is compared exactly.
