A publishing team can rent a fixed set of GPUs for a month or pay an API by usage. Implement `self_host_breakeven` to find the first token volume at which renting wins.

## Formula

1. The API bills exactly `tokens * api_rate / 1000000` cents for the month.
2. The fleet costs `fleet_cents` plus `tokens * local_rate / 1000000` cents. Assume the fleet has enough capacity for any volume considered.
3. Compare the bills without rounding either bill to whole cents or charging for whole blocks. A tie still favours the API.
4. Consider nonnegative whole numbers of tokens. If the fleet never costs strictly less, return `-1`.

## Input

- `fleet_cents` — Fixed monthly cost of the entire fleet in cents.
- `api_rate` — API price in cents per million tokens.
- `local_rate` — Variable fleet cost in cents per million tokens.

## Output

Return one integer, the number of tokens per month or the sentinel `-1`.

## Examples

### Example 1

**Input**

```json
{"fleet_cents": 360, "api_rate": 540, "local_rate": 300}
```

**Output**

```json
1500001
```

The fleet saves 240 cents per million tokens against a fixed cost of 360 cents. The bills tie at 1,500,000 tokens. One extra token tips the comparison.

### Example 2

**Input**

```json
{"fleet_cents": 1, "api_rate": 11, "local_rate": 8}
```

**Output**

```json
333334
```

The variable saving is 3 cents per million. At 333,333 tokens the saving is still below the fixed cent. At 333,334 it exceeds that cent.

## Constraints

- All three inputs are integers from 0 to 1,000,000 inclusive.
- Return an exact integer. Multiplying both bills by one million avoids fractional cents.
