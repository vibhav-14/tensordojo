# Work brief: System design in practice

<!-- prettier-ignore-start -->

This brief is for the collaborator. It sits on top of [`docs/collaborating.md`](collaborating.md). The setup, PR flow, quality bar and ownership rules there all still apply. Read that guide first if you haven't.

## Your next job, in one paragraph

Build a new track of practice problems tagged **`system-design`**. Each problem reproduces one real mechanism that very large apps depend on:
- ride-hailing apps like Uber: dispatch, surge pricing, ETAs;
- food-delivery apps like Zomato: order batching, rider assignment, delivery ETAs;
- AI chat assistants like ChatGPT and Claude: rate limits, KV-cache memory, batching, streaming latency, cost.

Each problem is a deterministic Python function, so the existing judge grades it exactly like any other problem, and many of them are small simulations. You write a step-by-step simulation of the system, and the hidden tests check that it behaves exactly as specified. Later (phase 2) you build three interactive simulators that people can play with in the browser.

**Priority:** start this now. Keep the Machine Learning Fundamentals PRs going in parallel, with at most two of your PRs open at once.

## 1. Rules specific to this track

1. **Tags.** Every problem has `system-design` plus exactly one track tag:
   - `ride-hailing`
   - `food-delivery`
   - `llm-serving`
   - `infrastructure`

   You may add an existing topic tag too, such as `probability` or `metrics`.
2. **Company names.** Titles and slugs stay generic, for example "Ride-Hailing Dispatch", not "Uber Dispatch". In the statement you may say "apps such as Uber" once, to set the scene. **Never claim how a real company actually built something.** Write "a ride-hailing app could…", not "Uber does…". All scenarios, numbers and city names are invented.
3. **Originality.** Don't copy from system design interview books, engineering blogs, courses or other practice sites: no statements, diagrams turned into text, numbers or test cases. The mechanisms are standard (token bucket, consistent hashing, LRU), but the wording and examples must be yours. This is the same rule as section 3 of the main guide.
4. **Determinism.** The judge compares outputs exactly, within a tolerance. So:
   - **No randomness inside the function.** Any random draw comes in as an input, for example `rand_values: list[float]` or a pre-sampled arrival list.
   - **State every tie-break rule.** For example: "earliest arrival first, then lowest id".
   - **State units and rounding.** Seconds or milliseconds? Integers or floats? Round where?
   - **Order event processing explicitly** when two events share a timestamp, for example: "completions before arrivals at the same time".
5. **Simulation problems** (marked **sim** in the catalogue below) are discrete-event or step-by-step simulations:
   - **Statement:** describe the system as a short numbered list of rules the simulation must follow, plus the exact output format.
   - **Size:** keep inputs small enough that a clear O(n log n) solution runs in well under a second. Use a medium-sized hidden case to catch accidentally quadratic solutions only where the problem is about efficiency.
6. **Tests.** At least 3 public and at least 6 hidden cases. Every simulation problem also needs:
   - a hidden case where two events share a timestamp;
   - a hidden case for empty or idle input;
   - a hidden case named after the most likely wrong approach, for example "processing arrivals before completions double-counts a slot".

   Generate expected values with `gen_expected.py`; never type them by hand.
7. **Format.** Use the existing problem format (`content/README.md` → "Problem format"):
   - Set `is_premium: false` on every problem; everything on this site is free.
   - Fill in `notation: [...]` wherever the statement uses maths symbols.
   - Use `related: [...]` to link problems in the same track.

## 2. The catalogue

Slugs below are reserved for you. Build them in wave order. One PR = up to 5 problems from the same track, on a branch named `content/sd-<track>-<n>`, for example `content/sd-llm-serving-1`.

### Wave 1: start here (12 problems)

| Slug | Track | Difficulty | What the function does |
|---|---|---|---|
| `token-bucket` | llm-serving | easy | Allow or reject each timestamped request for one API key, given bucket capacity and refill rate. Return a list of booleans. |
| `request-cost` | llm-serving | easy | Cost of one chat call from input tokens, output tokens, per-million-token prices and a cached-input discount. |
| `conversation-cost` | llm-serving | medium | Total cost of a multi-turn chat where each turn resends the full history, with and without a prompt cache. |
| `latency-metrics` | llm-serving | easy | Time to first token (TTFT), time per output token (TPOT) and end-to-end latency from a request's send time and token timestamps. |
| `kv-cache-memory` | llm-serving | easy | Bytes of KV cache per token and per request from layers, KV heads, head size, dtype bytes and context length. |
| `geohash-encode` | ride-hailing | medium | Geohash string of a latitude/longitude at a given precision. |
| `nearest-drivers` | ride-hailing | medium | The k closest available drivers to a rider, searching a uniform grid of cells outwards ring by ring, with ties broken by driver id. Return the driver ids. |
| `surge-multiplier` | ride-hailing | medium | A per-zone price multiplier from open requests and idle drivers, using a stated formula with a floor, a cap and smoothing against the previous value. |
| `order-batching` | food-delivery | medium | Group orders from the same restaurant that are ready within a time window, up to a bag capacity, into delivery batches (rules given). |
| `delivery-eta` | food-delivery | easy | Delivery ETA from the restaurant's queue ahead, prep time per order, rider pickup travel and drop travel, using a stated "the slowest path wins" rule. |
| `lru-cache` | infrastructure | easy | Simulate an LRU cache of a given capacity over a key stream. Report hits, misses and evicted keys in order. |
| `percentile-latency` | infrastructure | easy | p50, p95 and p99 from latency samples using one stated percentile definition (nearest-rank). |

### Wave 2: simulations (10 problems)

| Slug | Track | Difficulty | What the function does |
|---|---|---|---|
| `continuous-batching` | llm-serving | hard | **sim**. A step-by-step simulation of an LLM server. Requests arrive with prompt and output lengths. Each step decodes one token for every running request, up to `max_batch` requests and a `max_tokens_in_flight` memory budget. Waiting requests join at step boundaries, first come first served. Return each request's start step and finish step. |
| `prefix-cache-hits` | llm-serving | medium | **sim**. Requests share prompt prefixes, cached in blocks of `block_size` tokens under LRU with a block budget. Return the cached-token count for each request. |
| `replica-router` | llm-serving | medium | **sim**. Route each request to the GPU replica with the fewest outstanding tokens, breaking ties by replica id. Return the assignments and each replica's peak load. |
| `goodput` | llm-serving | easy | The fraction and rate of requests meeting both a TTFT target and a TPOT target, from per-request metrics. |
| `driver-dispatch` | ride-hailing | hard | **sim**. Riders and drivers appear over time on a grid. Every `tick` seconds, assign waiting riders to idle drivers greedily by shortest pickup distance (tie-breaks given). Drivers become idle again after the trip. Return each rider's wait time. |
| `trip-eta` | ride-hailing | medium | The fastest travel time across a small road graph whose edge speeds depend on the hour the edge is entered (Dijkstra with time-dependent weights). |
| `rider-assignment` | food-delivery | hard | **sim**. Assign ready order batches to riders as they free up, preferring the rider who can reach the restaurant soonest. Return the delivery time of each order and each rider's utilisation. |
| `mm1-queue` | infrastructure | medium | **sim**. Given pre-sampled inter-arrival and service times, simulate a single-server queue. Return each request's waiting time and the mean queue length. The statement may also compare the result with the textbook formula. |
| `backoff-schedule` | infrastructure | easy | Retry delays with capped exponential backoff and full jitter, using the random values passed in. |
| `circuit-breaker` | infrastructure | medium | **sim**. Closed, open and half-open state transitions over a timestamped sequence of call outcomes, with thresholds and a cool-down period. |

### Wave 3: scale and storage (8 problems)

| Slug | Track | Difficulty | What the function does |
|---|---|---|---|
| `hash-ring-lookup` | infrastructure | medium | The owner node of each key on a consistent-hash ring with virtual nodes, using a hash function the statement defines. Also report which keys move when a node is added. |
| `capacity-estimate` | infrastructure | easy | Requests per second (average and peak), storage per year and servers needed, from daily users, actions per user, payload size and per-server throughput. |
| `partition-skew` | infrastructure | easy | Load per partition and the skew ratio for a key-frequency table and a partition function. |
| `power-of-two-choices` | infrastructure | medium | **sim**. Place requests on servers by sampling two servers (indices given) and choosing the less loaded. Compare the maximum load with random placement. |
| `context-window-fit` | llm-serving | medium | Keep the system prompt and the newest messages that fit a token budget, dropping whole messages oldest first (rules given). Return the kept message ids. |
| `max-concurrent-requests` | llm-serving | medium | How many requests of a given context length fit in GPU memory after model weights, using the KV-cache formula. |
| `hotspot-zones` | food-delivery | medium | Count orders per (zone, 15-minute window). Return the zones that exceed a threshold in k consecutive windows. |
| `fare-calculator` | ride-hailing | easy | A trip fare from base fare, per-km and per-minute rates, minimum fare, surge multiplier and a booking fee, with stated rounding. |

Need a problem that isn't in this list? Propose it in a PR description or an issue first. Some of these slugs also appear as ideas in `docs/syllabus/system-design-fundamentals.md`, `production-ai-systems.md` and `inference-engineering.md`. **The slugs above are now yours**, and when those courses are written later, their lessons will link to your problems.

### A study plan for the track

After wave 1 merges, add `content/study-plans/system-design-in-practice.yaml`. It groups the track's problems in a sensible order: infrastructure basics, then each app track. The format is in `content/README.md` → "Study plan format". Update the file as each wave lands. This one study-plan file is yours. The other study plans stay the maintainer's.

## 3. Phase 2: interactive simulators (after wave 2)

These are browser widgets ("labs") that a learner can play with. Each one also embeds on related problems through the problem's `visualization:` field. This is application code, so follow these boundaries exactly:

| Simulator key | What the learner does | What it shows |
|---|---|---|
| `sd-queueing-simulator` | Drags the arrival rate, service time and replica count. | A live queue animation, utilisation, and p50/p99 latency as utilisation climbs. Latency blows up as load approaches 100%. |
| `sd-llm-serving-simulator` | Sets the request mix, max batch size and KV-cache budget, and toggles continuous versus static batching. | Throughput (tokens/s) against TTFT and TPOT, GPU memory use, and the queue. |
| `sd-dispatch-map` | Drops riders and drivers on a city grid, changes demand and plays time forward. | Assignments, wait times, and the surge multiplier per zone as a heat map. |

**Where the code goes**
- All new files go in `apps/web/components/visualizations/system-design/`: one component, a pure `*-math.ts` model, and tests for both.
- The simulation logic lives in the pure model. Run it with a seeded pseudo-random generator, so tests are deterministic.

**Registering a simulator.** This is append-only, and these are the only edits you may make outside your folder:
- one entry per key in `apps/web/components/visualizations/registry.ts`;
- one entry per key at the end of `content/labs/labs.yaml`, with `category: system-design`.

Every key starts with `sd-`. An API test checks that the two lists match.

**What a simulator must do**
- Work by keyboard and pass axe with no WCAG A/AA violations, in light and dark themes.
- Show no sideways scroll at 360 px wide.
- Keep animation off when the user prefers reduced motion.
- Copy the patterns in `set-operations.tsx` and `matrix-transform-2d.tsx`: an explore card, controls, a load boundary and tests.

**Checks before the PR:** run the full chain, and the e2e `labs.spec.ts` on your own ports, as described in section 5 of the main guide.

**Start with the queueing simulator.** Send it as its own PR before the other two, so the maintainer can confirm the approach.

## 4. Done checklist for every PR in this track

Copy this into the PR description and tick each item:

- [ ] Only my paths changed: `content/problems/<my slugs>/`, `content/study-plans/system-design-in-practice.yaml`, and in phase 2 `apps/web/components/visualizations/system-design/**` plus my appended entries in `registry.ts` and `labs.yaml`.
- [ ] Every problem has `system-design` plus one track tag, `is_premium: false`, a `notation` list where symbols appear, and `related` links.
- [ ] Every statement has: the scenario, the function contract, numbered rules, tie-breaks, units, edge cases, and examples copied from the generated tests.
- [ ] Each problem has at least 3 public and at least 6 hidden tests, generated with `gen_expected.py`. Simulation problems include the same-timestamp case, the empty case and the named wrong-approach case.
- [ ] `python content/tools/validate.py`, `pnpm --filter @tensordojo/api test -- content`, and `pnpm lint && pnpm typecheck` all pass locally.
- [ ] No real company's internals are claimed, and nothing is copied from books, blogs or other sites.
- [ ] Commits carry no AI attribution lines. The PR is a draft until CI is green.

## 5. A starting prompt for your agent

> Read docs/collaborating.md, docs/collab-system-design.md and content/README.md. On a branch content/sd-llm-serving-1 from a fresh main, build these wave-1 problems: token-bucket, request-cost, conversation-cost, latency-metrics, kv-cache-memory. Follow the track rules in section 1 and the done checklist in section 4 of docs/collab-system-design.md. Generate the expected values with gen_expected.py. Make validate.py and the content tests pass. Commit with no AI attribution, push, and open a draft PR with the checklist filled in. Then do the same for the ride-hailing, food-delivery and infrastructure wave-1 problems on their own branches, keeping at most two of my PRs open at once.

<!-- prettier-ignore-end -->
