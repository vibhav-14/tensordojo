A chat client resends the conversation each time it asks for a reply. Estimate how much a prompt cache changes the bill using a model that caches the most recent request prompt in full. The exercise considers one conversation and assumes that cached prompt is still available on the next call.

## Input

- `system_tokens` counts the tokens in the fixed system prompt.
- `turns` lists pairs `[user_tokens, reply_tokens]` in conversation order. Each pair gives only the new message and its generated reply.
- `input_price` and `output_price` are USD per million input and output tokens.
- `cached_discount` is the fraction of the input price waived on cached tokens.

## Output

Return a dictionary with two numeric values in USD. Use `without_cache` for full-price input billing and `with_cache` for discounted cached input.

## Rules

1. Each turn sends the system prompt, every earlier user message and reply, and the current user message.
2. The first turn has no cached prefix. On every later turn, the preceding turn's entire input prompt is the cached prefix. Its generated reply was absent from that prompt, so it enters the current prompt at the full input price.
3. With caching, charge the prefix at the input price times `1 - cached_discount` and the rest at the full input price. Without caching, charge all input at the full input price.
4. Charge each generated reply at the output price in both totals. Convert per-million prices to per-token charges without rounding.

## Examples

```text
system_tokens = 100, turns = [[200, 80], [120, 60]]
input_price = 4, output_price = 12, cached_discount = 0.5
Output: {"without_cache": 0.00488, "with_cache": 0.00428}
```

The prompts have 300 and 500 tokens. Only the second request has a cached prefix, covering 300 of its 500 tokens. Both billing models charge for 140 generated tokens.

```text
system_tokens = 50, turns = [[50, 10]]
input_price = 2, output_price = 8, cached_discount = 1
Output: {"without_cache": 0.00028, "with_cache": 0.00028}
```

There is no earlier prompt to reuse, so the two totals match even at a full discount.

## Constraints

- There are at most 1,000 turns. `system_tokens` and the counts in each pair are integers from 0 to 10^6. A zero-length message or reply contributes no tokens.
- An empty `turns` list costs zero in both modes. Every turn is a request, even when its new user message has zero tokens.
- Prices are finite numbers from 0 to 10^6 USD per million tokens. The discount is between 0 and 1 inclusive.
- The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
