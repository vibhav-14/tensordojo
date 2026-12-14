A ride-hailing service matches riders and drivers in rounds. A short pickup can move a later request ahead of an earlier one. Simulate all rounds to find how long each rider waits to board.

## Input

- `drivers` — Starting grid positions as `[x, y]`, in driver ID order starting at zero.
- `requests` — Trips as `[arrival_min, pickup_x, pickup_y, drop_x, drop_y]` in request ID order starting at zero.
- `tick` — Minutes between dispatch rounds.

## Output

Return a list of integer wait times in minutes, one per request in input order.

## Rules

One block takes one minute. Travel time is the sum of the absolute differences in the two coordinates. All drivers start idle at minute zero and stay in place between jobs.

1. Dispatch at minute zero and every `tick` minutes thereafter. Before matching, release all drivers whose trips have ended by this minute and include every unassigned request that has arrived by this minute. Input order need not be chronological.
2. Among **all** waiting request and idle driver pairs, take the shortest trip to pickup. Break ties by earlier request arrival, then smaller request ID, then smaller driver ID. Assign that pair and repeat with the remaining riders and drivers until one side is empty.
3. A matched driver leaves immediately. Pickup time is the dispatch minute plus travel time to pickup. The rider's wait is pickup time minus request arrival time.
4. After pickup the driver travels directly to the drop-off. The driver becomes idle there at the exact end of the trip and can take another request at the next dispatch round, including a round at that same minute. Continue until all requests have been assigned.

## Examples

```text
drivers = [[0, 0]]
requests = [[1, 4, 0, 5, 0], [3, 1, 0, 3, 0]]
tick = 4
Output: [8, 2]
```

At minute 4 the driver is one block from the second rider and four from the first. The second rider boards at minute 5 and gets out at minute 7. The first rider boards at minute 9 after the next dispatch at minute 8.

```text
drivers = [[0, 0], [4, 0]]
requests = [[0, 2, 0, 7, 0], [0, 2, 0, 0, 2]]
tick = 3
Output: [2, 2]
```

Both drivers start two blocks from the pickup. Driver 0 takes request 0 and the other driver takes request 1. Both riders board at minute 2.

## Constraints

- There are 1 to 16 drivers and 0 to 300 requests. An empty request list gives `[]`.
- All inputs are integers. Arrival times range from 0 to 1,000,000,000. Coordinates range from -1,000 to 1,000. Pickup and drop-off locations differ for each trip.
- `tick` is between 1 and 1,000 inclusive. Idle gaps may be long. Jump to a round when a match is possible.
