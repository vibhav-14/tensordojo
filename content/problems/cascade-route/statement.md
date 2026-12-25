A help desk can afford a second opinion on only some tickets. Both classifiers have already been evaluated offline. Implement `cascade_route` to replay a routing policy and calculate what the desk would spend and how often its final answer would be right.

## Formula

1. Run the first model on every ticket and pay `first_cost` each time.
2. Keep its answer when its confidence equals or exceeds `threshold`. Otherwise pay `second_cost` as well and replace the answer with the second model’s choice, even when that makes a correct answer wrong.
3. Use the same ticket index for both lists of outcomes. The routing decision sees only the first model’s confidence.
4. Divide the number of correct final answers by the number of tickets. For an empty batch, both cost and accuracy are zero.

## Input

- `confidence` — Confidence of the first model on each ticket.
- `first_correct` — Whether the first model chose the right category, encoded as 1 or 0.
- `second_correct` — Whether the second model would choose correctly on each original ticket.
- `threshold` — Minimum confidence to keep the first answer.
- `first_cost` — Cost of one call to the first model in cents.
- `second_cost` — Additional cost of one call to the second model in cents.

## Output

Return a dictionary with `cost_cents`, the total cost of the batch in cents, and `accuracy`, the fraction of correct final answers.

## Examples

### Example 1

**Input**

```json
{"confidence": [0.3, 0.7, 0.9, 0.2], "first_correct": [0, 0, 1, 0], "second_correct": [1, 1, 0, 1], "threshold": 0.7, "first_cost": 2, "second_cost": 9}
```

**Output**

```json
{"cost_cents": 26, "accuracy": 0.75}
```

Tickets 0 and 3 get a second call. Four initial calls and two extra calls cost 26 cents. The final outcomes are 1, 0, 1 and 1.

### Example 2

**Input**

```json
{"confidence": [0.8, 0.4], "first_correct": [1, 1], "second_correct": [0, 0], "threshold": 0.6, "first_cost": 3, "second_cost": 5}
```

**Output**

```json
{"cost_cents": 11, "accuracy": 0.5}
```

Only ticket 1 goes to the second model. It loses a correct prediction. Two initial calls cost 6 cents and the extra call costs 5 cents.

## Constraints

- The three lists have the same length from 0 to 10,000.
- Confidences and the threshold lie in `[0, 1]`. Compare them directly.
- Each price is an integer from 0 to 1,000 cents.
- Keep results unrounded. The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
