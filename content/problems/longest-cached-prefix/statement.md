An inference server snapshots its prompt cache before routing a batch. For each query, find how many opening tokens can reuse work from a single cached sequence. The intended data structure is a trie, a tree with one token per edge and a shared path for common prefixes.

## Formula

1. Every prefix of a cached sequence is reusable, including the entire sequence. Match whole integer token IDs in order from the first position of both sequences.
2. Compare a query with a cached sequence until the first mismatch or the end of either list. The number of matching initial tokens is their common prefix length.
3. Take the largest such length over the cached sequences. Duplicate sequences and ties give the same length. An empty cache, an empty query or a missing first token gives zero.
4. Use the same cache snapshot for every query. Queries never populate or evict entries. An empty query batch gives an empty list.

## Input

- `cached` — Sequences already stored in the prompt cache.
- `queries` — Prompts whose cached prefix lengths are requested.

## Output

Return a list of integers in query order. Each integer is the length of the longest reusable prefix in tokens.

## Examples

### Example 1

**Input**

```json
{"cached": [[7, 4, 5], [7, 4, 9, 3]], "queries": [[7, 4, 9, 1], [7, 4], [4, 5]]}
```

**Output**

```json
[3, 2, 0]
```

The first query follows the second cached sequence for three tokens. The next query ends after two shared tokens. The last query starts with 4, which occurs only inside a cached sequence.

### Example 2

**Input**

```json
{"cached": [[5], [5, 8, 1]], "queries": [[5, 6], [5, 8, 1], [2, 2], [2, 2]]}
```

**Output**

```json
[1, 3, 0, 0]
```

The first query matches the entire short sequence, and the second follows the longer branch. Two identical queries with an unseen first token each get zero.

## Constraints

- Each outer list has between 0 and 5000 entries. Inner lists may be empty. There are at most 100000 tokens across both inputs combined.
- Token IDs are integers in `[0, 1000000]`. Zero is a regular token.
- Aim for linear time in the total number of sequences and tokens. The counts are compared exactly.
