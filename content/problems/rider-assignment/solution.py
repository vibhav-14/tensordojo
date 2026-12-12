def rider_assignment(
    riders: list[list[int]], batches: list[list[int]]
) -> dict[str, list[int] | list[float]]:
    places = [tuple(point) for point in riders]
    available = [0] * len(riders)
    busy = [0] * len(riders)
    deliveries = [0] * len(batches)
    for i in sorted(range(len(batches)), key=lambda index: batches[index][0]):
        ready, x, y, end_x, end_y = batches[i]
        minute = max(ready, min(available))
        pickup, rider = min(
            (abs(px - x) + abs(py - y), j)
            for j, (px, py) in enumerate(places)
            if available[j] <= minute
        )
        travel = pickup + abs(end_x - x) + abs(end_y - y)
        deliveries[i] = minute + travel
        available[rider] = deliveries[i]
        busy[rider] += travel
        places[rider] = (end_x, end_y)

    horizon = max(deliveries, default=0)
    fractions = [minutes / horizon if horizon else 0.0 for minutes in busy]
    return {"delivery_minutes": deliveries, "utilisation": fractions}
