At a neighbourhood pickup counter, a rider can carry several ready orders from one restaurant in the same bag. Holding the first order briefly may fill the bag, but each batch has a departure deadline. Simulate this batching policy from a record of when each order became ready. Assume a rider is available whenever a batch dispatches.

## Input

- `orders`: rows of `[order_id, restaurant_id, ready_at_seconds]` in any order. Ready times are elapsed whole seconds from the beginning of the simulation.
- `window_seconds`: the most whole seconds a batch can wait after its first order is ready.
- `bag_capacity`: the most orders that fit in one bag.

## Rules

Keep a separate open batch for each restaurant. Restaurants never share a batch. Compare order and restaurant IDs lexicographically and case-sensitively, by character code.

1. At each timestamp, process newly ready orders before any deadline at that timestamp. For ready orders at the same restaurant and timestamp, process order IDs in ascending order.
2. If a restaurant has no open batch when its next order is ready, open one. Set its deadline to that order's ready time plus `window_seconds`. Adding another order leaves the deadline unchanged.
3. Add each ready order to its restaurant's open batch. If adding it fills the bag, dispatch the batch at that order's ready time. The next order opens a new batch, even at the same timestamp.
4. After processing all ready orders at a timestamp, dispatch any still-open batches whose deadline is that timestamp. Advance time as needed to dispatch partial batches, including after the last input order.
5. Sort the resulting batches by dispatch timestamp, then by restaurant ID, then by the first order ID in the batch. This sort breaks ties in the returned list only.

## Output

Return a list of batches. Each batch is an object with three fields, `restaurant_id`, `dispatch_at_seconds`, and `order_ids`. Within each batch, list the order IDs in the order they joined.

## Examples

### An order is ready at the deadline

```json
{"orders":[["D3","fern",14],["C1","bay",15],["D1","fern",10]],"window_seconds":4,"bag_capacity":2}
```

```json
[
  {"restaurant_id":"fern","dispatch_at_seconds":14,"order_ids":["D1","D3"]},
  {"restaurant_id":"bay","dispatch_at_seconds":19,"order_ids":["C1"]}
]
```

The Fern batch opens at 10 seconds. D3 is ready at its deadline and joins D1 before the batch dispatches at 14. The Bay batch has just one order and waits until 19.

### A zero-second window

```json
{"orders":[["S3","owls",5],["S2","owls",4],["S1","owls",4],["S0","pine",4]],"window_seconds":0,"bag_capacity":3}
```

```json
[
  {"restaurant_id":"owls","dispatch_at_seconds":4,"order_ids":["S1","S2"]},
  {"restaurant_id":"pine","dispatch_at_seconds":4,"order_ids":["S0"]},
  {"restaurant_id":"owls","dispatch_at_seconds":5,"order_ids":["S3"]}
]
```

S1 and S2 become ready together and can share a bag even with zero wait. Pine leaves at the same time in its own batch.

## Constraints

- There are 0 to 1,000 orders. Each order ID is unique. Each order or restaurant ID consists of 1 to 8 ASCII letters or digits.
- Ready times and `window_seconds` are integers from 0 to 86,400 inclusive. A dispatch may happen after 86,400. There is no rounding.
- `bag_capacity` is an integer from 1 to 1,000 inclusive. Each order takes one space.
- Empty input returns `[]`. Output timestamps, IDs, and list order are compared exactly.
