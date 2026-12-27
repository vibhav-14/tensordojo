A distributed key-value store splits its keys into regions, and each region has a leader. A scheduler has to know where every region is, so every leader sends it a heartbeat from time to time.

The scheduler cannot trust every heartbeat. If the network is partitioned, an isolated batch of nodes may still send obsolete information. Meanwhile, the others elect new leaders and split their regions. Two nodes may then both say that they lead a region. Which one is more credible?

Every region carries two counters for this, together called its **epoch**. `version` grows when the region splits or merges, and `conf_ver` grows when its replicas change. Use them to keep the scheduler's records up to date.

## Input

- `heartbeats`: dictionaries in the order they arrive, with
  - `region`: the ID of the region.
  - `start` and `end`: the region holds the keys $k$ with `start` $\le k <$ `end`.
  - `version` and `conf_ver`: its epoch.
  - `leader`: the ID of the node that sent the heartbeat.

The scheduler knows no regions at the beginning.

## Output

A dictionary with

- `accepted`: one boolean per heartbeat, false if it is stale.
- `regions`: what the scheduler knows at the end, as rows `[region, start, end, leader]`, sorted by `start`.

## Rules

For each heartbeat:

1. If the scheduler knows a region with the **same ID**, compare the heartbeat with that region only. It is stale if at least one of its `version` and `conf_ver` is less than the known one.
2. If it does not know the ID, find **all known regions that overlap** with the keys of the heartbeat. Both `version` and `conf_ver` must be greater than or equal to those of every one of them, or the heartbeat is stale.
3. Ignore a stale heartbeat. Otherwise, remove every known region that overlaps with the new keys, and the old record of the same ID. Then store the new one.

Two regions that only touch, such as 0 to 50 and 50 to 100, do not overlap.

## Examples

```text
heartbeats = [
  {"region": 1, "start": 0, "end": 100, "version": 1, "conf_ver": 1, "leader": 1},
  {"region": 2, "start": 50, "end": 100, "version": 2, "conf_ver": 1, "leader": 2},
  {"region": 1, "start": 0, "end": 100, "version": 1, "conf_ver": 1, "leader": 1},
  {"region": 1, "start": 0, "end": 50, "version": 2, "conf_ver": 1, "leader": 3},
]
Output: {"accepted": [True, True, False, True], "regions": [[1, 0, 50, 3], [2, 50, 100, 2]]}
```

Region 1 splits at 50, which raises the version. The upper half becomes region 2, whose heartbeat arrives first. It overlaps with the old record of region 1, which is removed. The third heartbeat comes from the isolated old leader. The scheduler does not know region 1 now, but the keys overlap with region 2, which has a newer version. Then the new leader of region 1 reports.

```text
heartbeats = [
  {"region": 1, "start": 0, "end": 100, "version": 1, "conf_ver": 2, "leader": 4},
  {"region": 1, "start": 0, "end": 100, "version": 2, "conf_ver": 1, "leader": 5},
  {"region": 1, "start": 0, "end": 100, "version": 1, "conf_ver": 2, "leader": 6},
]
Output: {"accepted": [True, False, True], "regions": [[1, 0, 100, 6]]}
```

The second heartbeat has a higher version, but its `conf_ver` is lower, so it is stale. The third has the same epoch as the record, so it is accepted, and the leader changes.

## Constraints

- 0 to 1,000 heartbeats.
- $0 \le$ `start` $<$ `end` $\le 10^9$. All other values are integers from 1 to $10^9$.
- The answer must match exactly.

## Source

PingCAP · [Project 3, part C: "Collect region heartbeat", from the TinyKV course](https://github.com/talent-plan/tinykv/blob/cf7ed8da34fea520c7e2f909e23bd5c27414961a/doc/project3-MultiRaftKV.md) · [Apache License 2.0](https://github.com/talent-plan/tinykv/blob/cf7ed8da34fea520c7e2f909e23bd5c27414961a/LICENSE)

Copyright 2022 PingCAP, Inc. The check and the reasons for it are adapted from the course, where you write it in Go. In the course, keys are bytes, and a function you are given removes the overlapping regions. TensorDojo uses integers as keys, spells that step out, and stores every heartbeat that is not stale, where the course lets you skip those that change nothing. The examples and tests are new.
