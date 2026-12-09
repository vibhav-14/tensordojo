from itertools import groupby
from operator import itemgetter


def order_batching(
    orders: list[list[str | int]], window_seconds: int, bag_capacity: int
) -> list[dict]:
    """Group ready orders into restaurant batches in dispatch order."""
    ready_orders = sorted(
        (restaurant_id, ready_at, order_id) for order_id, restaurant_id, ready_at in orders
    )
    batches = []
    for restaurant_id, restaurant_orders in groupby(ready_orders, key=itemgetter(0)):
        order_ids = []
        deadline = 0
        for _, ready_at, order_id in restaurant_orders:
            if order_ids and ready_at > deadline:
                batches.append((deadline, restaurant_id, order_ids))
                order_ids = []
            if not order_ids:
                deadline = ready_at + window_seconds

            order_ids.append(order_id)
            if len(order_ids) == bag_capacity:
                batches.append((ready_at, restaurant_id, order_ids))
                order_ids = []

        if order_ids:
            batches.append((deadline, restaurant_id, order_ids))

    batches.sort(key=lambda batch: (batch[0], batch[1], batch[2][0]))
    return [
        {
            "restaurant_id": restaurant_id,
            "dispatch_at_seconds": dispatch_at,
            "order_ids": order_ids,
        }
        for dispatch_at, restaurant_id, order_ids in batches
    ]
