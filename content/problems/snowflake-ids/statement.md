Many machines must create IDs at the same time, without asking each other and without ever repeating one. Twitter's Snowflake service did it by packing three things into one whole number: the time, the machine and a counter. Because the time comes first, sorting one machine's IDs also sorts them by creation time.

Replay the requests that reach one machine and return the ID each one gets.

## Formula

An ID is made of four fields. From the highest bits to the lowest:

1. milliseconds since the service's own start, `1288834974657` (in November 2010)
2. `datacenter_id`, 5 bits
3. `worker_id`, 5 bits
4. the sequence number, `sequence_bits` bits

With $s$ = `sequence_bits`, and $t$ the time of the ID in milliseconds since 1970 (the clock reading, or the next millisecond after a wait), that is

$$\text{id} = (t - 1288834974657) \cdot 2^{s+10} + \text{datacenter} \cdot 2^{s+5} + \text{worker} \cdot 2^{s} + \text{sequence}$$

## Input

- `clock_ms`: the clock reading at each request, in milliseconds since 1970.
- `datacenter_id`: this machine's data centre.
- `worker_id`: this machine's number within the data centre.
- `sequence_bits`: the size of the sequence field. Twitter used 12.

## Output

A list with one entry per request: the ID as a string of decimal digits, or `"rejected"`. IDs are strings because JavaScript and many JSON readers lose the last digits of numbers this large.

## Rules

Remember the time used by the last ID. For each request:

1. If the clock reads **earlier** than that time, reject the request. Nothing else changes.
2. If it reads the **same** time, add 1 to the sequence number. If the field is full, the number goes back to 0 and the machine waits: use the next millisecond as the time of this ID.
3. If it reads a **later** time, or this is the first request, the sequence number is 0.

A wait also counts as time used. A later request that still reads the old millisecond is rejected by rule 1.

## Examples

```text
clock_ms = [1288834974658, 1288834974658, 1288834974659]
datacenter_id = 1
worker_id = 2
sequence_bits = 12
Output: ["4333568", "4333569", "8527872"]
```

The first request comes 1 ms after the start, so its ID is $2^{22} + 1 \cdot 2^{17} + 2 \cdot 2^{12} = 4333568$. The second is in the same millisecond and gets the next number. The third is in a new millisecond, so its sequence number is 0 again.

```text
clock_ms = [1288834974667, 1288834974667, 1288834974667, 1288834974667, 1288834974668]
datacenter_id = 0
worker_id = 1
sequence_bits = 1
Output: ["20482", "20483", "22530", "rejected", "22531"]
```

One bit allows two IDs per millisecond. The third request finds the field full and waits until 11 ms after the start. The fourth reads 10 ms, which is now in the past, so it is rejected. The fifth reads 11 ms, the time last used, and gets sequence number 1.

## Constraints

- Up to 500 requests. Every reading is at least `1288834974657` and below `3400000000000`.
- `datacenter_id` and `worker_id` are from 0 to 31. `sequence_bits` is from 1 to 12.
- The answer must match exactly.

## Source

Twitter (now X) · [`IdWorker.scala` in Snowflake](https://github.com/twitter-archive/snowflake/blob/b3f6a3c6ca8e1b6847baa6ff42bf72201e2c2231/src/main/scala/com/twitter/service/snowflake/IdWorker.scala) · [Apache License 2.0](https://github.com/twitter-archive/snowflake/blob/b3f6a3c6ca8e1b6847baa6ff42bf72201e2c2231/LICENSE)

Copyright 2010-2012 Twitter, Inc. TensorDojo replays a list of clock readings instead of reading the clock, makes the size of the sequence field an input, treats a wait as exactly one millisecond where the original keeps reading the clock until it moves on, returns `"rejected"` where the original raises an error, and returns IDs as strings. The statement, examples and tests are new.
