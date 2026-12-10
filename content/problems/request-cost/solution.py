def request_cost(
    input_tokens: int,
    output_tokens: int,
    cached_input_tokens: int,
    input_price: float,
    output_price: float,
    cached_discount: float,
) -> float:
    """The unrounded request cost in USD."""
    uncached_tokens = input_tokens - cached_input_tokens
    billed_input_tokens = uncached_tokens + cached_input_tokens * (1 - cached_discount)
    return (billed_input_tokens * input_price + output_tokens * output_price) / 1_000_000
