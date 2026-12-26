A support assistant has already reserved room for the question and answer. Implement `fit_context` to pack the remaining space with retrieved snippets according to a fixed relevance policy.

## Rules

1. The zero-based input index identifies a snippet. Visit snippets by decreasing score. For equal scores prefer fewer tokens, then the smaller index.
2. Start with `budget` tokens available. Accept a snippet if its full cost fits, including an exact fit. Subtract the cost only when accepted. Skip oversized snippets and continue. Never truncate or revisit a snippet.
3. This greedy policy gives priority to score, even when several cheaper alternatives could achieve a higher combined score. For $m$ chosen snippets with costs $c_1,\ldots,c_m$, the budget applies to the total $\sum_{j=1}^{m} c_j$.
4. Zero-cost snippets are eligible even when the budget is exhausted. With no snippets or no affordable snippets, return an empty list.

## Input

- `scores` — Relevance score of each snippet.
- `lengths` — Token cost of each snippet, including any separator.
- `budget` — Tokens available for retrieved text.

## Output

Return the zero-based indices of the chosen snippets in acceptance order.

## Examples

### Example 1

**Input**

```json
{"scores": [0.3, 0.95, 0.81], "lengths": [2, 6, 4], "budget": 8}
```

**Output**

```json
[1, 0]
```

Snippet 1 takes six tokens. Snippet 2 would exceed the two remaining tokens, so skip it and accept snippet 0.

### Example 2

**Input**

```json
{"scores": [0.8, 0.8, 0.8, 0.2], "lengths": [4, 2, 2, 1], "budget": 5}
```

**Output**

```json
[1, 2, 3]
```

Among the three top scores the two shorter snippets come first, ordered by index. Their four tokens leave exactly one token for snippet 3.

## Constraints

- `scores` and `lengths` have equal lengths from 0 to 256. Scores are finite numbers in `[0, 1]` with at most six decimal places. Compare them directly.
- Costs and budget are integers from 0 to 10000 tokens. The returned indices and order must match exactly.
