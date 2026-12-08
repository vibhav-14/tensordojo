A ride-hailing service can charge above its base fare when a zone has more open requests than idle drivers. A single update uses the current demand and supply in each zone and its previous multiplier. Compute the updated multipliers without changing the snapshots.

## Formula

1. If `open_requests` is zero, set the target to 1, even when no drivers are idle. If there are open requests and no idle drivers, set the target to the current `cap`.
2. In other cases, compute the demand-to-supply ratio by dividing `open_requests` by `idle_drivers`. Clamp it to $\min(\text{cap},\max(1,\text{ratio}))$ to get the target.
3. Compute the blended multiplier as `(1 - alpha) * previous + alpha * target`. An `alpha` of zero gives the new target no weight. An `alpha` of one gives it all the weight.
4. Apply the same floor and cap to the blended multiplier. This ensures that a previous value above a newly lowered cap does not survive in the final value.

## Input

- `zones` is a list of snapshots, one record per zone. Each record has integer counts `open_requests` and `idle_drivers` and a numeric `previous` multiplier.
- `cap` is the highest multiplier now allowed for any zone.
- `alpha` is the weight assigned to the target, in $[0,1]$.

## Output

A list of updated multipliers, in the same order as the input zones. Every multiplier lies in $[1,\text{cap}]$. With an empty zones list, return an empty list.

## Examples

Input:

~~~python
zones = [
    {"open_requests": 15, "idle_drivers": 5, "previous": 1.4},
    {"open_requests": 2, "idle_drivers": 4, "previous": 1.8},
    {"open_requests": 3, "idle_drivers": 0, "previous": 1},
]
cap = 2.4
alpha = 0.5
~~~

Output: `[1.9, 1.4, 1.7]`

The three targets are 2.4, 1 and 2.4. Each updated multiplier averages its target with its previous value.

Input:

~~~python
zones = [
    {"open_requests": 7, "idle_drivers": 4, "previous": 2},
    {"open_requests": 3, "idle_drivers": 6, "previous": 1.2},
]
cap = 4
alpha = 1
~~~

Output: `[1.75, 1.0]`

The first zone has a ratio of 1.75, and the second hits the floor. Full target weight means the previous values have no effect.

## Constraints

- There are 0 to 2,000 zones. Counts are integers from 0 to 1,000,000 inclusive.
- `previous` and `cap` are finite numbers from 1 to 10 inclusive, and `previous` may exceed the current `cap`.
- All multipliers, ratios and weights are dimensionless. Do not round intermediate or final values. Use ordinary division when computing the ratio.
- The relative and absolute comparison tolerances are both $10^{-9}$.
