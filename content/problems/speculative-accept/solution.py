from decimal import Decimal


def speculative_accept(
    draft_probs: list[float],
    target_probs: list[float],
    draws: list[float],
) -> dict[str, int]:
    """Count consecutive draft tokens accepted before the first rejection."""
    accepted = 0
    for draft, target, draw in zip(draft_probs, target_probs, draws):
        # The draft probability is positive, so compare without division.
        if Decimal(str(draw)) * Decimal(str(draft)) >= Decimal(str(target)):
            break
        accepted += 1
    return {"accepted": accepted}
