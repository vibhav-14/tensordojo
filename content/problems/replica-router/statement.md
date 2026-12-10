A gateway sends requests to GPU replicas. Each replica processes its own outstanding token work at the same fixed rate. Simulate a router that chooses whichever replica currently has the fewest outstanding tokens.

## Input

- `requests` contains `[arrival_ms, tokens]` records. The timestamp is in milliseconds, and `tokens` is how much new work the request adds. The input may be out of order.
- `replica_count` is the number of replicas. Their integer IDs start at zero.
- `tokens_per_ms` is the processing rate of each replica, in tokens per millisecond.

## Output

Return a dictionary with two lists. `assignments` contains one replica ID per request in its original input position. `peak_loads` contains the maximum outstanding tokens of each replica, ordered by ID. A replica that receives no work has peak zero.

## Rules

1. Start with all replicas idle. Between arrival timestamps, each replica drains `elapsed_ms * tokens_per_ms` tokens, stopping at zero. Drain this work before processing new arrivals at the ending timestamp. Idle time does not carry over as extra capacity.
2. Process requests sharing a timestamp in input order, with no draining between them. For each request, choose the replica with the fewest outstanding tokens. Break ties by lowest replica ID, including when multiple replicas are idle.
3. Add all of the request's tokens to the chosen replica immediately. Record the new outstanding load if it is a peak. Loads only decrease between arrivals, so checking after each assignment finds every peak.

## Examples

```text
requests = [[0, 8], [0, 4], [0, 6], [2, 5], [4, 2]]
replica_count = 2
tokens_per_ms = 2
Output: {"assignments": [0, 1, 1, 0, 1], "peak_loads": [9, 10]}
```

The first three requests leave loads of 8 and 10 tokens. At 2 ms the loads have fallen to 4 and 6, so replica 0 takes five tokens and reaches nine. At 4 ms replica 1 has the smaller load and takes the final request.

```text
requests = [[8, 4], [4, 3], [4, 9], [6, 1]]
replica_count = 2
tokens_per_ms = 3
Output: {"assignments": [0, 0, 1, 0], "peak_loads": [4, 9]}
```

Both replicas are idle by 8 ms, so replica 0 receives that request even though it is listed first. The requests at 4 ms are processed first and establish the nine-token peak on replica 1.

## Constraints

- There are at most 5,000 requests. Arrival times are integers from 0 to 1,000,000,000. Request sizes are integers from 1 to 1,000,000 tokens.
- `replica_count` is an integer from 1 to 64. `tokens_per_ms` is an integer from 1 to 1,000,000.
- The arrival times can be far apart. Compute the amount drained over a gap without simulating each millisecond.
