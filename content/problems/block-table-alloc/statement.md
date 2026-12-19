A model server reserves space for the keys and values (KV) of each request. It splits each request into logical blocks and maps them to physical cache blocks. Logical neighbours can be far apart in memory. Simulate admission and record the block table of each request.

## Rules

1. Start with every physical block free. Block IDs are the integers from `0` up to, but excluding, `num_blocks`. Process requests by increasing arrival time, breaking ties by smaller request ID. The input can be unsorted.
2. Before admitting arrivals at a time, return **all** blocks held by requests whose release time is at or before that time. An accepted request holds its blocks from arrival up to, but excluding, release.
3. Reserve enough whole blocks for `tokens`, rounding the quotient `tokens / block_size` up to the next integer if fractional. The final block belongs exclusively to that request, even if partly unused.
4. Let $F$ be the set of free block IDs. If the request needs more than $|F|$ blocks, reject it immediately. Leave the pool unchanged and continue with the next arrival. Rejected requests never retry and release nothing.
5. Otherwise, fill the table in logical block order. For each entry take $\min F$ and remove that ID from $F$. A release makes its IDs available for reuse without changing any recorded table.

## Input

- `requests` — Requests as `[arrival_ms, release_ms, tokens]`. The zero-based input index is the request ID.
- `num_blocks` — Number of physical blocks in the cache.
- `block_size` — Number of token positions in one physical block.

## Output

Return a dictionary with two lists.

- `tables` contains one list of physical block IDs per request in **input order**. Each list records the assignment at admission, even after release. A rejected request has an empty list.
- `rejected` contains the IDs of rejected requests in **processing order**.

## Examples

### Example 1

**Input**

```json
{"requests": [[0, 4, 3], [1, 6, 4], [4, 8, 5]], "num_blocks": 3, "block_size": 4}
```

**Output**

```json
{"tables": [[0], [1], [0, 2]], "rejected": []}
```

At 4 ms, request 0 releases block 0. Request 1 still holds block 1. The five tokens of request 2 fit in blocks 0 and 2.

### Example 2

**Input**

```json
{"requests": [[3, 7, 1], [0, 5, 5], [2, 6, 4]], "num_blocks": 3, "block_size": 3}
```

**Output**

```json
{"tables": [[2], [0, 1], []], "rejected": [2]}
```

Request 1 arrives first and takes two blocks. Request 2 needs two more at 2 ms, so it is rejected. Request 0 arrives at 3 ms and takes the one remaining block.

## Constraints

- There are 0 to 200 requests, each with integer fields. An empty trace gives two empty lists.
- `0 <= arrival_ms < release_ms <= 10^9` and `1 <= tokens <= 10^6`.
- `0 <= num_blocks <= 128` and `1 <= block_size <= 4096`. With zero blocks every request is rejected.
- All IDs and list orders must match exactly.
