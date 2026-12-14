from math import exp


def online_softmax(chunks: list[list[float]]) -> list[float]:
    """Compute the global softmax with a running maximum and denominator."""
    running_max = -float("inf")
    total = 0.0
    saved_weights = []
    for chunk in chunks:
        for logit in chunk:
            new_max = max(running_max, logit)
            weight = exp(logit - new_max)
            total = total * exp(running_max - new_max) + weight
            saved_weights.append((weight, new_max))
            running_max = new_max

    # Convert each stored weight to the final scale as its output is written.
    return [weight * exp(scale - running_max) / total for weight, scale in saved_weights]
