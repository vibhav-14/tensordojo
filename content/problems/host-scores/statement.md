A client can send each request to one of several servers. Picking the one with the fewest open requests works well until a server breaks: it answers with errors at once, so it never looks busy and attracts even more traffic. Palantir's HTTP library Dialogue also remembers recent failures. Each server gets a score, and requests go to the server with the lowest score first.

Replay what happens and return the scores after each event.

## Formula

$$\text{score} = \text{open requests} + \lfloor F + 0.5 \rfloor$$

$F$ is the server's failure value. It loses half its size every 30 seconds, in 10 equal steps: at each full multiple of 3 seconds, every failure value is multiplied by $0.5^{1/10} \approx 0.933$.

## Input

- `times_s`: the time of each event, in whole seconds.
- `events`: the kind of each event.
  - `"start"`: a request is sent to the server.
  - `"ok"`: a request ends well.
  - `"client_error"`: a request ends with an error that is probably the caller's fault.
  - `"server_error"`: a request ends with an error of the server.
- `hosts`: the server of each event, numbered from 0.
- `host_count`: the number of servers.

## Output

A list with one entry per event. Each entry is a list with the score of every server right after that event.

## Rules

Every server starts at time 0 with no open requests and $F = 0$. For each event at time $t$:

1. Shrink the failure values: multiply them by $0.5^{1/10}$ once for every multiple of 3 seconds that has been reached since the event before. The multiple at $t$ itself counts.
2. `"start"` adds one open request to its server. The other three events remove one.
3. `"server_error"` adds 10 to the server's $F$, and `"client_error"` adds 0.1.
4. Compute the score of every server.

Step 1 comes before step 3, so a new failure has its full value at first.

## Examples

```text
times_s = [0, 1, 2, 2, 30, 50]
events = ["start", "start", "server_error", "start", "ok", "ok"]
hosts = [0, 1, 0, 1, 1, 1]
host_count = 2
Output: [[1, 0], [1, 1], [10, 1], [10, 2], [5, 1], [3, 0]]
```

The error at second 2 adds 10 to server 0. By second 30 there have been 10 steps, at 3, 6, ..., 30, so 10 has become 5. By second 50 there have been 16, and 3.30 rounds to 3. All this time server 1 has the lower score and would get the traffic.

```text
times_s = [0, 0, 1, 31]
events = ["start", "start", "client_error", "server_error"]
hosts = [0, 1, 0, 1]
host_count = 2
Output: [[1, 0], [1, 1], [0, 1], [0, 10]]
```

A client error adds only 0.1, which rounds to 0: one bad request says little about the server. The error of server 1 at second 31 comes after the step at 30, so it counts in full.

## Constraints

- The three lists have the same length, from 0 to 1,000. `host_count` is from 1 to 20.
- Times are integers from 0 to $10^6$ and never decrease.
- A server never ends more requests than it has open.
- The answer must match exactly. No failure value is close enough to a half for rounding errors to matter.

## Source

Palantir · [`BalancedScoreTracker.java`](https://github.com/palantir/dialogue/blob/9e0042e2972323a0969ff10bb26f59a6ddbfb2ce/dialogue-core/src/main/java/com/palantir/dialogue/core/BalancedScoreTracker.java) and [`CoarseExponentialDecayReservoir.java`](https://github.com/palantir/dialogue/blob/9e0042e2972323a0969ff10bb26f59a6ddbfb2ce/dialogue-core/src/main/java/com/palantir/dialogue/core/CoarseExponentialDecayReservoir.java) in Dialogue · [Apache License 2.0](https://github.com/palantir/dialogue/blob/9e0042e2972323a0969ff10bb26f59a6ddbfb2ce/LICENSE)

(c) Copyright 2020 Palantir Technologies Inc. All rights reserved. TensorDojo replays a list of events with whole seconds instead of reading the clock, sorts responses into three kinds, and returns the scores without picking a server. The statement, examples and tests are new.
