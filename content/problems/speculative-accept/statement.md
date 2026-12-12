A small language model proposes a string of tokens. A larger model verifies those proposals together. Count the initial run of tokens that survive verification so the serving engine knows how much of the draft it can reuse.

## Formula

1. Visit the proposed tokens in order. At each position the two models score the same token given the same preceding tokens. Write $q$ for its draft probability, $p$ for its target probability and $u$ for the supplied draw.
2. Accept the token if $u < \min(1,p/q)$. A draw exactly on the threshold rejects. When the target probability is at least the draft probability, every allowed draw passes.
3. Compare the decimals exactly. Because the draft probability is positive and the draw is below one, the test is equivalent to `u * q < p`. In Python, converting each input with `Decimal(str(x))` before multiplying preserves the specified boundary.
4. Stop at the first rejection. Later proposals depend on the rejected token. Count only accepted draft tokens, excluding any replacement token or extra target token. An empty draft gives zero.

## Input

- `draft_probs` — Probability that the draft model assigned to each proposed token.
- `target_probs` — Probability that the target model assigned to the same token at each position.
- `draws` — One supplied uniform draw per proposed token, in proposal order.

## Output

Return a dictionary with one integer field, `accepted`, giving the length of the accepted prefix in tokens.

## Examples

### Example 1

**Input**

```json
{"draft_probs": [0.6, 0.3, 0.8], "target_probs": [0.3, 0.7, 0.2], "draws": [0.4, 0.99, 0.25]}
```

**Output**

```json
{"accepted": 2}
```

The first threshold is 0.5 and the first draw is smaller. The next token passes with probability one. The third draw equals its threshold of 0.25, so verification stops after two accepted tokens.

### Example 2

**Input**

```json
{"draft_probs": [0.2, 0.6, 0.1], "target_probs": [0, 0.7, 0.4], "draws": [0, 0.25, 0.5]}
```

**Output**

```json
{"accepted": 0}
```

The first token has zero target probability. Even a draw of zero fails the strict comparison. The two later proposals cannot extend the accepted prefix.

## Constraints

- The three lists have the same length, from 0 to 4096. Values at corresponding indices describe one proposal.
- Every draft probability lies in `(0, 1]`, every target probability in `[0, 1]`, and every draw in `[0, 1)`. Inputs have at most six decimal places.
- Use only the supplied draws. The count is compared exactly.
