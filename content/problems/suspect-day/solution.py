import numpy as np


def suspect_day(values: list[float], subjects_per_day: int, days_per_week: int) -> dict:
    """Find the day of the week whose mean differs most from the other days."""
    data = np.asarray(values, dtype=float).reshape(-1, days_per_week, subjects_per_day)
    totals = data.sum(axis=(0, 2))
    per_day = data.size // days_per_week
    means = totals / per_day
    other_means = (totals.sum() - totals) / (data.size - per_day)
    day = int(np.argmax(np.abs(means - other_means)))
    return {"day": day, "mean": means[day], "other_mean": other_means[day]}
