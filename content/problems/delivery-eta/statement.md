When a delivery order enters a kitchen queue, the rider can start travelling to the restaurant immediately. Pick-up can happen only after the meal and the rider are both there. Estimate the elapsed time until the rider reaches the customer.

## Formula

1. Compute the food-ready time by multiplying `prep_seconds` by the number of orders ahead plus one, which includes the delivery order itself. The kitchen prepares orders one at a time, and each order ahead still needs its full prep time.
2. Compute the pick-up time as the later of the food-ready time and the rider's arrival. Both clocks start now. The party that arrives first waits, and if the times tie, pick-up happens at that second.
3. Add the travel time from the restaurant to the customer. Loading and handoff take zero additional seconds.

$$
\text{Delivery ETA} = \max(\text{food-ready time},\,\text{rider arrival time}) + \text{drop travel time}.
$$

## Input

- `orders_ahead`: the number of orders before this one in the kitchen queue.
- `prep_seconds`: the time for the kitchen to prepare any one order.
- `pickup_seconds`: the rider's travel time from their current location to the restaurant.
- `drop_seconds`: the rider's travel time from the restaurant to the customer.

## Output

Return the ETA in whole seconds from now, as one integer.

## Examples

### The rider waits for the meal

```json
{"orders_ahead":3,"prep_seconds":73,"pickup_seconds":225,"drop_seconds":318}
```

Output: `610`. The four orders take 292 seconds to prepare. The rider arrives after 225 seconds, waits until second 292, then travels for 318 more seconds.

### The meal waits for the rider

```json
{"orders_ahead":1,"prep_seconds":88,"pickup_seconds":256,"drop_seconds":147}
```

Output: `403`. The meal is ready after 176 seconds. The rider picks it up at second 256, then travels for 147 more seconds.

## Constraints

- Every input is an integer from 0 to 1,000,000 inclusive. All times are in seconds. No rounding is needed, and the result is compared exactly.
- A queue with zero orders ahead still includes the delivery order. Zero prep time makes the food ready immediately, even with orders ahead.
- Zero pick-up time means the rider is already at the restaurant. Zero drop time means the delivery is complete at pick-up.
