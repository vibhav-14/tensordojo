A delivery service groups orders into batches before riders collect them. Each batch has one restaurant and one final stop. Simulate the dispatch queue and measure how much of the observation window each rider spends on a job.

## Input

- `riders` — Starting positions as `[x, y]` in rider ID order starting at zero.
- `batches` — Orders grouped as `[ready_min, restaurant_x, restaurant_y, drop_x, drop_y]` in batch ID order starting at zero.

## Output

Return a dictionary with `delivery_minutes`, a list of integer delivery timestamps in batch input order, and `utilisation`, a list of unrounded busy fractions in rider ID order.

## Rules

Riders start idle at minute zero. Travelling one block takes one minute. Add the absolute differences in the two coordinates to get the travel time between two points. Idle riders stay at their current positions.

1. Whenever deliveries finish or batches become ready, first release **all** riders finishing at that minute at their drop-off positions. Add all newly ready batches to the queue.
2. Take the earliest ready batch, breaking ties by smaller batch ID. Among riders idle now, choose whoever can reach its restaurant soonest. Break equal travel times by smaller rider ID. Assign immediately, even if a busy rider will soon finish closer to the restaurant.
3. The chosen rider goes directly to the restaurant, then to the drop-off. Pickup and handoff take no extra time. Record the absolute minute the rider reaches the drop-off. Both legs count as busy time.
4. Repeat at the same minute while ready batches and idle riders remain. Otherwise advance to the next event. Process batches until the final delivery.
5. For each rider, divide total busy minutes by the elapsed time from minute zero until the final delivery across **all** riders. Include initial idle time in this common window. With no batches every rider has utilisation zero.

## Examples

```text
riders = [[0, 0], [9, 0]]
batches = [[1, 1, 0, 4, 0], [1, 2, 0, 5, 0], [7, 4, 0, 5, 0]]
Output: {"delivery_minutes": [5, 11, 8], "utilisation": [0.45454545454545453, 0.9090909090909091]}
```

At minute 1 rider 0 takes the first batch, travelling one block to the restaurant and three more to deliver at minute 5. Rider 1 takes the second batch and travels ten blocks in total. The last batch starts at rider 0's current location at minute 7. The riders spend five and ten minutes busy in an eleven-minute window.

```text
riders = [[0, 0], [8, 0]]
batches = [[4, 2, 0, 3, 0]]
Output: {"delivery_minutes": [7], "utilisation": [0.42857142857142855, 0.0]}
```

Rider 0 starts at minute 4, reaches the restaurant at minute 6 and delivers at minute 7. The three busy minutes include both travel legs. Rider 1 stays idle.

## Constraints

- There are 1 to 64 riders and 0 to 2,000 batches. Batches may arrive out of input order.
- All inputs are integers. Ready times range from 0 to 100,000 minutes. Coordinates range from -100 to 100. Each drop-off differs from its restaurant.
- The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8` for fractions.
