A route planner knows the hourly speed on each road. Sometimes waiting at a junction saves time overall. Find the earliest possible arrival including any time spent waiting.

## Input

- `roads` — Directed roads as `[from_id, to_id, metres, base_speed, special_hour, special_speed]`.
- `start` — Starting junction ID.
- `end` — Destination junction ID.
- `departure_min` — Starting minute measured from midnight.

## Output

Return one integer giving the minimum elapsed minutes, or `-1` if unreachable.

## Rules

1. Roads are one-way. Multiple roads may connect the same ordered pair of junctions. You may enter any outgoing road immediately or wait any whole number of minutes at a junction, including the start.
2. Both speeds are in metres per minute. For an entry at absolute minute `t`, the hour is `(t // 60) % 24`. Use `special_speed` during `special_hour` and `base_speed` otherwise. This schedule repeats daily.
3. Keep the entry speed for the entire road. Divide the road length by that speed and round **up** to a whole minute separately for each road. At the next junction, use the new arrival time to evaluate the next road.
4. Minimise arrival time minus `departure_min`. All equally quick routes give the same answer. If the two junction IDs match, the trip takes zero minutes even with no roads. If no route exists, return `-1`.

## Examples

```text
roads = [[0, 1, 260, 100, 2, 120], [1, 2, 800, 40, 1, 200], [0, 2, 1000, 100, 8, 150]]
start = 0
end = 2
departure_min = 56
Output: 8
```

The first road takes three minutes, reaching junction 1 at minute 59. Wait one minute for hour 1, then cover 800 metres in four minutes. The direct road takes ten minutes.

```text
roads = [[8, 9, 220, 10, 1, 90]]
start = 8
end = 9
departure_min = 119
Output: 3
```

Entering at minute 119 locks in 90 metres per minute. All three minutes of this trip use that speed even though hour 2 starts during the drive.

## Constraints

- There are 0 to 600 roads and at most 150 distinct junctions including the endpoints. Junction IDs are integers from 0 to 10,000.
- All times, lengths and speeds are integers. Lengths range from 1 to 2,000,000 metres. Both speeds range from 1 to 2,000 metres per minute.
- `departure_min` is between 0 and 1,439 inclusive. Each `special_hour` is between 0 and 23 inclusive. The trip may end on a subsequent day.
