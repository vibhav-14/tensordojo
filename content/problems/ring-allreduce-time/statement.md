An inference server splits a projection across several accelerators. Each device needs the sum of all partial outputs. In a ring all-reduce, neighbouring devices pass chunks around the ring so that every device ends up with the sum. Estimate how long the communication takes.

## Formula

1. The reduce-scatter phase combines partial sums and leaves each device with one finished chunk. The all-gather phase distributes those chunks. Each phase takes `devices - 1` steps, run in sequence.
2. All devices send and receive concurrently in each step. Count a single link transfer on the critical path. Split the full tensor into `devices` equal chunks, allowing fractional bytes in this idealised model.
3. Write $n$ for `message_bytes`, $p$ for `devices`, $B$ for `bandwidth_bytes_per_second` and $L$ for `latency_us`. Define the step time and total time in microseconds by

$$
t_{\mathrm{step}} := L + 10^6 \frac{n}{pB}, \qquad
t_{\mathrm{total}} = 2(p-1)t_{\mathrm{step}}.
$$

Each step pays its start-up cost even for a zero-byte message. Ignore computation and any overlap between successive steps. Keep intermediate values and the final answer unrounded.

## Input

- `message_bytes` — Size in bytes of the full input tensor on each device.
- `devices` — Number of devices in the ring.
- `bandwidth_bytes_per_second` — Sustained transfer rate of each link in bytes per second.
- `latency_us` — Fixed start-up cost per communication step in microseconds.

## Output

Return a single float giving the elapsed time in microseconds.

## Examples

### Example 1

**Input**

```json
{"message_bytes": 12000, "devices": 4, "bandwidth_bytes_per_second": 1500000000, "latency_us": 0.75}
```

**Output**

```json
16.5
```

Each step sends 3,000 bytes over one link in 2 microseconds. Including start-up, the six steps take `6 * (2 + 0.75) = 16.5` microseconds.

### Example 2

**Input**

```json
{"message_bytes": 4096, "devices": 1, "bandwidth_bytes_per_second": 120000000, "latency_us": 3.5}
```

**Output**

```json
0.0
```

Both phases have zero steps on one device, so even the start-up cost vanishes.

## Constraints

- `0 <= message_bytes <= 10^15`, `1 <= devices <= 4096` and `1 <= bandwidth_bytes_per_second <= 10^15`.
- `0 <= latency_us <= 10^6`. Latency may be fractional.
- Answers use relative tolerance `1e-6` and absolute tolerance `0`.
