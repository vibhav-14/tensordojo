A serving worker can let a new request join the batch as soon as another request finishes. Simulate the worker's admission decisions under both a request limit and a token reservation limit.

## Input

- `requests` contains `[arrival_step, prompt_tokens, output_tokens]` records. The input may be out of chronological order.
- `max_batch` is the maximum number of running requests.
- `max_tokens_in_flight` is the worker's total token reservation capacity.

## Output

Return `[start_step, finish_step]` for each request in its original input position. Both steps are inclusive. An empty request list gives an empty result.

## Rules

1. At the start of a step, free the slots and reservations of all requests that finished at the end of the previous step.
2. Add that step's arrivals to the end of the waiting queue. Among arrivals at the same step, use input order.
3. Examine the front of the queue. Admit it if there is a free slot and room to reserve `prompt_tokens + output_tokens`. Repeat with the next waiting request until the queue is empty or its front cannot fit. A smaller request farther back must wait too. The reservation stays fixed until the request finishes.
4. Every running request emits one output token during the step, including those just admitted. Prompts contribute to reservations and consume no steps in this model. A request finishes at the end of the step in which it emits its last token.

## Examples

```text
requests = [[2, 2, 2], [0, 4, 3], [2, 2, 1], [4, 6, 1]]
max_batch = 2
max_tokens_in_flight = 10
Output: [[3, 4], [0, 2], [3, 3], [5, 5]]
```

The step-0 request reserves seven tokens until the end of step 2. At step 2 the four-token request waits at the front even though the three-token request would fit. Both start at step 3. The final request needs seven tokens and starts at step 5.

```text
requests = [[7, 1, 1], [7, 1, 2], [10, 0, 1]]
max_batch = 1
max_tokens_in_flight = 12
Output: [[7, 7], [8, 9], [10, 10]]
```

The two step-7 arrivals compete for one slot. The first emits its only token at step 7, and the second emits at steps 8 and 9. The last request arrives after that slot is free.

## Constraints

- There are at most 5,000 requests. Arrival steps are integers from 0 to 1,000,000,000, and the worker starts empty.
- Prompt counts are integers from 0 to 10,000. Output lengths are integers from 1 to 10,000.
- `max_batch` is an integer from 1 to 5,000. `max_tokens_in_flight` is an integer from 1 to 100,000,000. Each request's reservation fits the token limit by itself.
- Idle intervals can span millions of steps. You can jump to the next arrival or release because decode emits exactly one token per running request per step.
