def delivery_eta(
    orders_ahead: int, prep_seconds: int, pickup_seconds: int, drop_seconds: int
) -> int:
    """Return the expected seconds until a rider delivers the order."""
    food_ready = (orders_ahead + 1) * prep_seconds
    return max(food_ready, pickup_seconds) + drop_seconds
