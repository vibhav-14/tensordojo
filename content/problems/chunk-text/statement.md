A search index stores short passages. Keep neighbouring passages connected by repeating a few tokens and prefer a complete sentence at the end of each passage. Implement `chunk_text` on the token IDs already supplied.

## Rules

1. Start at offset $s=0$. For a document of $n$ tokens the exclusive limit is $L=\min(n,s+\text{max\_tokens})$. An end offset of 4 means the sentence includes the token at index 3.
2. If the entire remaining suffix fits, emit it once and finish, even if there are earlier sentence ends in that suffix. An empty document produces no chunks.
3. Otherwise let $o$ be `overlap`. Among sentence ends $e$ satisfying $s+o<e\le L$, choose the latest, $\max e$. If none qualify, cut at $L$. This lets a long sentence span multiple chunks and guarantees forward progress.
4. Emit `tokens[s:e]` with the chosen cut as `e`. Continue at `e - overlap`, even if that start falls within a sentence. All offsets refer to the original document.

## Input

- `tokens` — Token IDs in document order.
- `sentence_ends` — Exclusive end offsets of complete sentences in the original document.
- `max_tokens` — Maximum tokens in one chunk.
- `overlap` — Number of tokens repeated across adjacent chunks.

## Output

Return a list of nonempty token lists, in the order they are emitted.

## Examples

### Example 1

**Input**

```json
{"tokens": [11, 7, 2, 8, 6, 3, 4, 9], "sentence_ends": [2, 4, 7], "max_tokens": 5, "overlap": 1}
```

**Output**

```json
[[11, 7, 2, 8], [8, 6, 3, 4, 9]]
```

The first limit is 5, so the latest usable end is 4. The next chunk starts at index 3 and the five remaining tokens fit exactly.

### Example 2

**Input**

```json
{"tokens": [8, 3, 5, 4, 2, 6, 1], "sentence_ends": [2, 5], "max_tokens": 4, "overlap": 2}
```

**Output**

```json
[[8, 3, 5, 4], [5, 4, 2], [4, 2, 6, 1]]
```

The end at offset 2 would repeat the entire first chunk. Cut at 4 and restart at 2. Offset 5 now works, then the final chunk starts at 3.

## Constraints

- The document contains 0 to 512 tokens, each an integer from 0 to 10000. Token IDs may repeat.
- Sentence ends are strictly increasing integers from 1 through the document length. The list may be empty and the last sentence can be incomplete.
- `max_tokens` is an integer from 1 to 64 and `0 <= overlap < max_tokens`. Match all token IDs and their order exactly.
