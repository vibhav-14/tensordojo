A chat service charges separately for input and generated tokens. A cached input token receives an input-price discount, while generated tokens always use the output price. Calculate the charge for one request.

## Input

- `input_tokens` includes every input token, including cache hits.
- `output_tokens` counts generated tokens.
- `cached_input_tokens` is the number of input tokens that hit the cache.
- `input_price` and `output_price` are USD per million input and output tokens respectively.
- `cached_discount` is the fraction of the input price waived on cached tokens. For example, 0.75 leaves 25 percent of that price payable.

## Output

Return the total charge in USD as a number.

## Rules

1. Separate the cached tokens from the rest of the prompt.
2. Charge uncached input at the full input price and cached input at the input price times `1 - cached_discount`.
3. Charge generated tokens at the output price. Add the charges and apply the per-million conversion.

## Examples

```text
input_tokens = 1600, output_tokens = 300, cached_input_tokens = 600
input_price = 4, output_price = 10, cached_discount = 0.75
Output: 0.0076
```

The 600 cache hits cost the same as 150 full-price input tokens. Add those to the 1,000 uncached tokens, then add the separate charge for 300 generated tokens.

```text
input_tokens = 5000, output_tokens = 200, cached_input_tokens = 5000
input_price = 2, output_price = 15, cached_discount = 0
Output: 0.013
```

With zero discount, all 5,000 input tokens are billed at the full rate even though they hit the cache.

## Constraints

- Token counts are integers from 0 to 10^9. Cached input cannot exceed total input.
- Prices are finite numbers from 0 to 10^6 USD per million tokens. The discount is between 0 and 1 inclusive.
- Do not round to cents. The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
