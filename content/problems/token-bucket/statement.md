A service admits requests for one API key using a token bucket. A full bucket lets the service accept a short burst, and refilling over time sets the sustained rate. Return the admission decision for every request.

## Input

- `times_ms` is the list of request timestamps in milliseconds, in nondecreasing order.
- `capacity` is the maximum number of tokens the bucket can hold.
- `refill_per_second` is how many tokens are added per second.

## Output

Return one Boolean per timestamp in input order. Use `True` for an admitted request and `False` for a rejected one.

## Rules

1. Start with a full bucket at time zero.
2. Before each decision, add the credit earned since the previous timestamp and cap the balance at `capacity`. Credit can be fractional.
3. If the balance is at least one token, admit the request and remove one token. Otherwise reject the request and leave the balance unchanged.
4. Process requests with equal timestamps in their input order. No credit accrues between them.

## Examples

```text
times_ms = [0, 0, 250, 500], capacity = 2, refill_per_second = 2
Output: [true, true, false, true]
```

The first two requests empty the bucket. It has half a token at 250 ms and one token at 500 ms.

```text
times_ms = [1200, 4200, 4200, 4200], capacity = 2, refill_per_second = 1
Output: [true, true, true, false]
```

After the gap, the bucket holds at most two tokens. Only two of the simultaneous arrivals are admitted.

## Constraints

- There are at most 10,000 timestamps, each an integer between 0 and 10^12 inclusive. An empty list returns an empty list.
- `capacity` and `refill_per_second` are integers between 0 and 10,000 inclusive. Zero capacity always rejects, and zero refill allows only the initial supply.
- Accept a request at exactly one token. Keep exact fractional credit at millisecond precision. One way to do this is to count thousandths of a token as integers.
- Decisions are compared exactly.
