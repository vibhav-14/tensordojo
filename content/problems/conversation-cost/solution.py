def conversation_cost(
    system_tokens: int,
    turns: list[list[int]],
    input_price: float,
    output_price: float,
    cached_discount: float,
) -> dict[str, float]:
    """Costs in USD under without_cache and with_cache."""
    prompt_tokens = system_tokens
    cached_prefix_tokens = 0
    total_input_tokens = 0
    total_output_tokens = 0
    total_cached_tokens = 0
    for user_tokens, reply_tokens in turns:
        prompt_tokens += user_tokens
        total_input_tokens += prompt_tokens
        total_output_tokens += reply_tokens
        total_cached_tokens += cached_prefix_tokens
        cached_prefix_tokens = prompt_tokens
        prompt_tokens += reply_tokens

    output_cost = total_output_tokens * output_price
    billed_input_tokens = total_input_tokens - total_cached_tokens * cached_discount
    return {
        "without_cache": (total_input_tokens * input_price + output_cost) / 1_000_000,
        "with_cache": (billed_input_tokens * input_price + output_cost) / 1_000_000,
    }
