In an online kart-racing game, a player who keeps leaving the track loses time and should finish near the back. A player who does so and still ends up on the podium might be cheating.

Every event of a race goes into one stream. Calculate the off-track count of each player in each game and minute, and the finishing place of each player in each game. Then join the two with an **interval join**, which only matches rows that are close enough in time, and flag the potential cheaters.

## Input

- `events`: dictionaries with
  - `time`: when it happened, in milliseconds.
  - `type`: what happened. Only `"went_off_track"` and `"completed_race"` matter here. Ignore the others.
  - `game` and `player`: two IDs, which are integers.
  - `place`: the place of the player at that time. For `"completed_race"`, it is the finishing place.
- `min_off_track`: how often a player must leave the track within one minute.
- `max_place`: the worst finishing place that is still suspicious.

Events can arrive late, so the list is **not** sorted by time.

## Output

A list of rows `[window_start, game, player, off_track_count, place]`, sorted by `window_start`, then by game, then by player. `place` is the finishing place.

## Rules

- **Windows.** Time is cut into fixed minutes of 60,000 ms. The first starts at 0 and covers 0 to 59,999, the next starts at 60,000, and so on.
- **Counts.** For every window, game and player, count the `"went_off_track"` events.
- **Window time.** The row for a window gets the time of the last millisecond in it, $w = \text{window\_start} + 59\,999$.
- **Join.** Match the row with the `"completed_race"` event of the same player in the same game, if its time $t$ satisfies

$$w - 60\,000 \;\le\; t \;\le\; w + 600\,000$$

- **Filter.** Keep the row if the count is at least `min_off_track` and the finishing place is at most `max_place`.

## Examples

```text
events = [
  {"time": 5000, "type": "went_off_track", "game": 1, "player": 7, "place": 4},
  {"time": 20000, "type": "went_off_track", "game": 1, "player": 7, "place": 4},
  {"time": 59999, "type": "went_off_track", "game": 1, "player": 7, "place": 4},
  {"time": 30000, "type": "went_off_track", "game": 1, "player": 8, "place": 2},
  {"time": 59000, "type": "went_off_track", "game": 1, "player": 8, "place": 2},
  {"time": 60000, "type": "went_off_track", "game": 1, "player": 8, "place": 2},
  {"time": 200000, "type": "completed_race", "game": 1, "player": 7, "place": 1},
  {"time": 205000, "type": "completed_race", "game": 1, "player": 8, "place": 2},
]
min_off_track = 3
max_place = 3
Output: [[0, 1, 7, 3, 1]]
```

Player 7 leaves the track 3 times in the first minute and still wins. Player 8 does it 3 times as well, but one of them falls into the next minute.

```text
events = [
  {"time": 60000, "type": "went_off_track", "game": 2, "player": 4, "place": 6},
  {"time": 119999, "type": "went_off_track", "game": 2, "player": 4, "place": 6},
  {"time": 720000, "type": "completed_race", "game": 2, "player": 4, "place": 1},
]
min_off_track = 2
max_place = 3
Output: []
```

Player 4 leaves the track twice in the minute that starts at 60,000, for which $w = 119{,}999$. The race ends at 720,000, one millisecond after the last time that still matches.

## Constraints

- 0 to 5,000 events, with times from 0 to $10^9$.
- A player completes a game at most once.
- `min_off_track` and `max_place` are at least 1.
- The answer must match exactly.

## Source

Confluent · [`player_off_track_detection.sql`, from the course "From Batch to Streaming: Modern Data Engineering Pipelines"](https://github.com/confluentinc/learn-data-engineering-exercises/blob/f3eaf6bfe6be64d985f7bc3be3ad03a154a3e001/sql/player_off_track_detection.sql) · [Apache License 2.0](https://github.com/confluentinc/learn-data-engineering-exercises/blob/f3eaf6bfe6be64d985f7bc3be3ad03a154a3e001/LICENSE)

The repository has no copyright line. The kart-racing game, the windows, the join and the filter are Confluent's, whose exercise is written in Flink SQL. TensorDojo makes the two limits an input (Confluent uses 4 and 3), sorts the result, and explains the times at the edges of the windows and the join. The task follows the comments in Confluent's query. The rest of the statement, the examples and the tests are new.
