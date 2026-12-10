A matrix product can spend more time moving data than multiplying it. Estimate its arithmetic intensity, the number of floating-point operations per byte moved, and compare it with the accelerator's ratio of peak compute throughput to peak memory bandwidth.

## Formula

1. Form the product $\mathbf{A}\mathbf{B}$, where $\mathbf{A}$ is $m \times k$ and $\mathbf{B}$ is $k \times n$. Use the usual roofline count `2 * m * k * n`, which counts a multiply and an add per inner-loop term even when hardware fuses them.
2. Assume each input is read once and the result is written once. Count `dtype_bytes * (m * k + k * n + m * n)` bytes, using the same scalar width in both inputs and the result.
3. Divide the operation count by the byte count to get FLOPs per byte. The device's balance point is `peak_flops_per_second / bandwidth_bytes_per_second`, in the same units.
4. Return `"memory"` below the balance point, `"compute"` above it, and `"balanced"` on exact equality. Classify the bottleneck with exact integer arithmetic. Compare `2 * m * k * n * bandwidth_bytes_per_second` with `bytes * peak_flops_per_second`, where `bytes` is the count from step 2. Floating-point division can round distinct ratios to the same value.

## Input

- `m`, `k`, `n` are the positive matrix dimensions.
- `dtype_bytes` is the number of bytes per scalar.
- `peak_flops_per_second` and `bandwidth_bytes_per_second` are positive rates in the units named by the parameters.

## Output

Return a dictionary with `flops_per_byte` as a float and `bottleneck` as `"memory"`, `"compute"` or `"balanced"`.

## Examples

### Example 1

**Input**

```json
{"m": 3, "k": 4, "n": 4, "dtype_bytes": 1, "peak_flops_per_second": 4800, "bandwidth_bytes_per_second": 1200}
```

**Output**

```json
{"flops_per_byte": 2.4, "bottleneck": "memory"}
```

The matrices cost 96 FLOPs and 40 bytes. The accelerator balance point is 4 FLOPs per byte, so memory is the bottleneck.

### Example 2

**Input**

```json
{"m": 8, "k": 8, "n": 8, "dtype_bytes": 1, "peak_flops_per_second": 3600, "bandwidth_bytes_per_second": 1800}
```

**Output**

```json
{"flops_per_byte": 5.333333333333333, "bottleneck": "compute"}
```

This product costs 1,024 FLOPs and 192 bytes. Its intensity of about 5.33 FLOPs per byte exceeds the balance point of 2.

## Constraints

- All inputs are integers. `1 <= m, k, n <= 1_000_000`.
- `dtype_bytes` is one of `1`, `2`, `4`, `8`.
- Both device rates are between `1` and `10^15`, inclusive.
- The `flops_per_byte` output uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
