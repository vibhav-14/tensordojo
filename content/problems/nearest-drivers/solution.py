from collections import defaultdict
from heapq import heappush, heapreplace


def nearest_drivers(
    drivers: list[dict[str, int | bool]],
    rider_x: int,
    rider_y: int,
    cell_size: int,
    k: int,
) -> list[int]:
    """Find available drivers by searching occupied grid rings."""
    if k == 0:
        return []

    cells = defaultdict(list)
    for driver in drivers:
        if driver["available"]:
            x, y = driver["x"], driver["y"]
            cells[x // cell_size, y // cell_size].append((x, y, driver["id"]))

    center_x, center_y = rider_x // cell_size, rider_y // cell_size
    rings = defaultdict(list)
    for (cell_x, cell_y), occupants in cells.items():
        ring = max(abs(cell_x - center_x), abs(cell_y - center_y))
        rings[ring].append(occupants)

    best = []
    for ring in sorted(rings):
        for occupants in rings[ring]:
            for x, y, driver_id in occupants:
                distance = (x - rider_x) ** 2 + (y - rider_y) ** 2
                # The heap root is the least preferred driver retained so far.
                candidate = (-distance, -driver_id)
                if len(best) < k:
                    heappush(best, candidate)
                elif candidate > best[0]:
                    heapreplace(best, candidate)

        # Any unsearched driver must lie at or beyond one edge of this square.
        left = (center_x - ring) * cell_size
        right = (center_x + ring + 1) * cell_size
        bottom = (center_y - ring) * cell_size
        top = (center_y + ring + 1) * cell_size
        outside_distance = min(rider_x - left, right - rider_x, rider_y - bottom, top - rider_y)
        if len(best) == k and outside_distance ** 2 > -best[0][0]:
            break

    return [-driver_id for _, driver_id in sorted(best, reverse=True)]
