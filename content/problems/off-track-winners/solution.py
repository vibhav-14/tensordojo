from collections import Counter


def off_track_winners(
    events: list[dict], min_off_track: int, max_place: int
) -> list[list[int]]:
    """Join off-track counts per minute with the finishing places."""
    minute = 60_000
    counts, finishes = Counter(), {}
    for event in events:
        racer = (event["game"], event["player"])
        if event["type"] == "went_off_track":
            counts[(event["time"] // minute * minute, *racer)] += 1
        elif event["type"] == "completed_race":
            finishes[racer] = (event["time"], event["place"])

    flagged = []
    for (start, *racer), count in sorted(counts.items()):
        if count < min_off_track or tuple(racer) not in finishes:
            continue
        finish, place = finishes[tuple(racer)]
        window_time = start + minute - 1
        in_time = window_time - minute <= finish <= window_time + 10 * minute
        if in_time and place <= max_place:
            flagged.append([start, *racer, count, place])
    return flagged
