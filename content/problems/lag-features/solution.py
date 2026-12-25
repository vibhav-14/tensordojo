def lag_features(
    series: list[int],
    lags: list[int],
) -> list[list[int]]:
    """Build past-only feature rows for the observed targets."""
    first = max(lags, default=0)
    return [[series[t - lag] for lag in lags] for t in range(first, len(series))]
