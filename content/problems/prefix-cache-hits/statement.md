An inference worker can reuse work for the opening tokens of a prompt. It keeps complete blocks in a cache and evicts the least recently used block when space runs out. Compute how much of each prompt the worker can reuse.

## Input

- `arrival_ms` gives each prompt's arrival timestamp in milliseconds. Timestamps may be out of order.
- `prompts[i]` is the list of token IDs arriving at `arrival_ms[i]`.
- `block_size` is the number of tokens per full block.
- `max_blocks` is the maximum number of blocks in the cache.

## Output

Return a list of cached-token counts, in the original prompt order. Each count is a whole multiple of `block_size`.

## Rules

1. Start with an empty cache. Process prompts in ascending timestamp order. Break ties by input order, completing one prompt's lookup and cache update before the next prompt.
2. Split the prompt into blocks from its first token. Ignore a trailing incomplete block. A block's cache key is the entire token prefix ending at that block. Two equal blocks preceded by different tokens have different keys.
3. Before updating the cache, count the consecutive full blocks that are already cached, starting at the beginning of the prompt. Stop counting at the first missing block, even if a longer prefix is still cached. The cached-token count is the number of blocks that matched multiplied by `block_size`.
4. Visit all of the prompt's full blocks from left to right, including blocks beyond the first miss. If the key is cached, make it the most recently used. Otherwise insert it as the most recently used and, if the cache is over capacity, evict its least recently used key. Each eviction removes exactly one key. The cache never holds a block when `max_blocks` is zero.

## Examples

```text
arrival_ms = [0, 2, 3, 7]
prompts = [[1, 8, 3, 9, 4], [1, 8, 3, 9, 5, 6], [1, 8, 0, 0], [1, 8, 3, 9, 5, 6]]
block_size = 2
max_blocks = 3
Output: [0, 4, 2, 2]
```

The third prompt touches the opening block and inserts a new second block. This evicts the second block used by the preceding prompt. The final prompt can reuse just two tokens even though its third block is still cached.

```text
arrival_ms = [8, 1, 1]
prompts = [[5, 7, 10], [5, 7, 4, 6], [5, 7, 4, 6]]
block_size = 2
max_blocks = 2
Output: [2, 0, 4]
```

The two prompts at 1 ms run in input order and the second reuses four tokens. The prompt at 8 ms uses only one full block. Its count is returned first because it appears first in the input.

## Constraints

- `arrival_ms` and `prompts` have the same length, from 0 to 5,000. Timestamps are integers from 0 to 1,000,000,000.
- Token IDs are integers from 0 to 1,000,000. Across all prompts there are at most 100,000 tokens.
- `block_size` is an integer from 1 to 256. `max_blocks` is an integer from 0 to 10,000.
- The cache stores one entry per block prefix. A prefix can be identified by the previous prefix's ID and the tokens of the new block, which avoids copying the full prefix at every boundary.
