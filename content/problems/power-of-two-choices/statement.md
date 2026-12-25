A gateway assigns live captions to servers. For each stream it has already sampled two candidates. Does checking both candidates reduce the busiest server’s peak concurrency compared with using the first draw alone? Replay the same trace under both policies.

## Input

- `servers` — Number of servers, numbered from zero.
- `arrivals_ms` — Arrival times in milliseconds, in nondecreasing order.
- `durations_ms` — Time each request stays active in milliseconds.
- `choices` — Two pre-sampled server IDs per request, in draw order.

## Output

Return a dictionary with `assignments`, the two-choice server IDs in input order, and two integers, `two_choice_peak` and `random_peak`. Each peak is the largest number of simultaneous requests seen on any one server under that policy.

## Rules

1. Both simulations start with all servers idle. Every request starts immediately, stays on its assigned server for its given duration and runs independently of all others. Load is the number of active requests.
2. Before placing a request, remove every request ending at or before its arrival time. Process simultaneous arrivals in input order. Each placement increases its server’s load before the next decision, even at the same timestamp.
3. For the two-choice policy, use the less loaded candidate. On equal loads choose the smaller server ID. A repeated ID assigns one request to that server.
4. For the random baseline, always use the first ID of the pair. Its loads evolve independently. Make no further random draws.
5. Record the largest single-server load reached in each simulation over the entire trace. With no requests, return an empty assignment list and two zero peaks.

## Examples

```text
servers = 2
arrivals_ms = [0, 0, 2, 4]
durations_ms = [4, 2, 5, 2]
choices = [[1, 0], [0, 1], [1, 0], [0, 1]]
Output: {"assignments": [0, 1, 1, 0], "two_choice_peak": 1, "random_peak": 2}
```

The first two streams split across servers 0 and 1. At 2 ms server 1 becomes free, and at 4 ms server 0 becomes free. The baseline sends the first and third streams to server 1, where they overlap from 2 to 4 ms.

```text
servers = 3
arrivals_ms = [0, 1, 1]
durations_ms = [3, 2, 5]
choices = [[2, 2], [2, 1], [2, 1]]
Output: {"assignments": [2, 1, 1], "two_choice_peak": 2, "random_peak": 3}
```

The first stream must go to server 2. The next goes to idle server 1. The last sees both candidates at load 1, so it also goes to server 1. All first draws point to server 2.

## Constraints

- There are 1 to 1,000 servers. The three lists have equal length from 0 to 2,000. Every pair contains two valid integer server IDs.
- Arrival times are integers from 0 to 1,000,000,000 ms. Durations are integers from 1 to 1,000,000 ms.
- All outputs must match exactly.
