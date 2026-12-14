def goodput(
    latencies_ms: list[list[float]], ttft_target_ms: float, tpot_target_ms: float, window_ms: int
) -> dict[str, float]:
    met_targets = sum(ttft <= ttft_target_ms and tpot <= tpot_target_ms for ttft, tpot in latencies_ms)
    fraction = met_targets / len(latencies_ms) if latencies_ms else 0.0
    return {"fraction": fraction, "goodput_per_second": met_targets * 1000 / window_ms}
