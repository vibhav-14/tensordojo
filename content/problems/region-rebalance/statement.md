All data in a distributed key-value store is split into several regions, and every region has multiple replicas on different servers, called stores. Where should every replica go? A scheduler takes on this responsibility. It checks periodically whether there is an imbalance, and moves regions away from stores that hold too much.

Implement one round of the **balance-region scheduler**. It makes at most one move.

## Input

- `stores`: dictionaries with
  - `id`: the ID of the store.
  - `size`: the total size of all replicas on it.
  - `up`: whether the store is in service.
  - `down_time`: for how many seconds it has been out of contact.
- `regions`: dictionaries with
  - `id` and `size`: the ID of the region and the size of one replica.
  - `leader`: the store with the replica that answers requests.
  - `followers`: the stores with the other replicas.
  - `pending`: those of its stores whose replica has fallen behind. It can include the leader's.
- `max_down_time`: how long a store may be out of contact.

A store can hold regions that are not in the list, so do not calculate its size from them.

## Output

`[region, from_store, to_store]` with the three IDs, or `[]` if nothing should move.

## Rules

1. **Suitable stores.** A suitable store is up, and its down time is not longer than `max_down_time`. All other stores are neither a source nor a target.
2. **Source.** Go through the suitable stores from the largest size to the smallest. The first one that has a replica of any region in the list is the source.
3. **Region.** Among the regions with a replica on the source, first try to select one whose replica there is pending, because pending may mean that the disk is overloaded. If there is none, select one whose replica there is a follower. If there is none either, select one whose leader is there.
4. **Target.** The target is the suitable store with the smallest size that has no replica of this region yet.
5. **Is it worth it?** If the difference is too small, the scheduler may want to move the region back next time. The source must be larger than the target by **more than** two times the size of the region.

If there is no target in step 4, or the move is not worth it in step 5, the round ends without a move. The scheduler does not try another region or store.

Wherever several stores or regions are equally good, the one with the lowest ID wins.

## Examples

```text
stores = [
  {"id": 1, "size": 90, "up": True, "down_time": 0},
  {"id": 2, "size": 50, "up": True, "down_time": 0},
  {"id": 3, "size": 20, "up": True, "down_time": 0},
]
regions = [
  {"id": 7, "size": 10, "leader": 1, "followers": [2], "pending": []},
  {"id": 8, "size": 10, "leader": 2, "followers": [1], "pending": []},
]
max_down_time = 1800
Output: [8, 1, 3]
```

Store 1 is the largest. It holds the leader of region 7 and a follower of region 8, so region 8 is selected. Its replicas are on stores 1 and 2, which leaves store 3. The difference of 90 − 20 = 70 is more than 2 · 10.

```text
stores = [
  {"id": 1, "size": 100, "up": True, "down_time": 0},
  {"id": 3, "size": 60, "up": True, "down_time": 0},
  {"id": 4, "size": 5, "up": True, "down_time": 7200},
]
regions = [{"id": 1, "size": 20, "leader": 1, "followers": [], "pending": []}]
max_down_time = 1800
Output: []
```

Store 4 is the emptiest, but it has been out of contact for too long. Store 3 is next. The difference of 100 − 60 = 40 is not more than 2 · 20.

## Constraints

- 1 to 200 stores and 0 to 2,000 regions. IDs are positive integers. No two stores share an ID, and no two regions do, but a store and a region can have the same one.
- The replicas of a region are on different stores, all of them in `stores`.
- Sizes and times are integers from 0 to $10^9$.
- The answer must match exactly.

## Source

PingCAP · [Project 3, part C: "Implement region balance scheduler", from the TinyKV course](https://github.com/talent-plan/tinykv/blob/cf7ed8da34fea520c7e2f909e23bd5c27414961a/doc/project3-MultiRaftKV.md) · [Apache License 2.0](https://github.com/talent-plan/tinykv/blob/cf7ed8da34fea520c7e2f909e23bd5c27414961a/LICENSE)

Copyright 2022 PingCAP, Inc. The scheduler and the reasons for its steps are adapted from the course, where you write it in Go. The course picks a random region where several qualify. TensorDojo takes the lowest ID, ends the round when the selected region cannot move, and leaves out the target number of replicas per region. Some tests follow the course's own (Copyright 2017 PingCAP, Inc.), and the examples and other tests are new.
