A scoring service receives feature rows from several import jobs. One exporter turns numbers into strings and another drops trailing cells. Implement `schema_check` to identify every row that must be held back.

## Formula

1. A valid row has exactly one cell per rule. Pair cells and rules by position.
2. A rule `["number", low, high]` accepts a numeric value between the two limits, including both endpoints. The rule `["integer", low, high]` additionally requires the value to have no fractional part. Both `2` and `2.0` qualify as integers. Booleans never qualify as numbers.
3. The rule `["boolean"]` accepts only `true` or `false`. The rule `["string"]` accepts any string, including the empty string. No rule accepts `null`. Do not convert strings to other types or round values.
4. Report a row once if any check fails. With no rules, only empty rows are valid.

## Input

- `rows` — Records in arrival order, with one cell per feature when valid.
- `schema` — Ordered column rules, one list per feature.

## Output

Return a list of zero-based row indices in increasing order. Return an empty list when all rows pass or there are no rows.

## Examples

### Example 1

**Input**

```json
{"rows": [[0, true], ["9", false], [11, 1], [10, false]], "schema": [["number", 0, 10], ["boolean"]]}
```

**Output**

```json
[1, 2]
```

Row 0 is at the lower bound and row 3 is at the upper bound. Row 1 stores a number as text. Row 2 exceeds the limit and also has a numeric flag, but contributes only one index.

### Example 2

**Input**

```json
{"rows": [[1.25, "lot"], [2], [3, ""]], "schema": [["integer", 0, 5], ["string"]]}
```

**Output**

```json
[0, 1]
```

The first row contains a fractional count. The second has too few cells. The last row has a valid count and an empty string.

## Constraints

- There are 0 to 512 rows. Each row and the schema contain 0 to 32 entries.
- Each cell is a finite number, a boolean, a string of at most 128 characters or `null`. All rules are valid. The lower bound is at most the upper bound.
- Across all rows, string cells contain at most 100,000 characters in total.
- Numerical inputs are integers or multiples of 0.25 between -1,000,000 and 1,000,000. The judge compares the index list exactly.
