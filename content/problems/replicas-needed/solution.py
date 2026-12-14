from fractions import Fraction
from math import ceil


def replicas_needed(peak_request_rate: int, goodput_per_replica: int, headroom_factor: float) -> int:
    """Return the smallest fleet whose goodput covers the padded peak."""
    padded_peak = peak_request_rate * Fraction(str(headroom_factor))
    return ceil(padded_peak / goodput_per_replica)
