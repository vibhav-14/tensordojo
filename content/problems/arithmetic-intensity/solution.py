def arithmetic_intensity(m: int, k: int, n: int, dtype_bytes: int,
                         peak_flops_per_second: int, bandwidth_bytes_per_second: int) -> dict[str, float | str]:
    """Compute matmul intensity and classify the roofline bottleneck."""
    flops = 2 * m * k * n
    traffic_bytes = dtype_bytes * (m * k + k * n + m * n)
    # Compare the two ideal times by cross-multiplying their positive denominators.
    compute = flops * bandwidth_bytes_per_second
    memory = traffic_bytes * peak_flops_per_second
    if compute > memory:
        bottleneck = "compute"
    elif compute < memory:
        bottleneck = "memory"
    else:
        bottleneck = "balanced"
    return {"flops_per_byte": flops / traffic_bytes, "bottleneck": bottleneck}
