# Work brief: System design in practice

<!-- prettier-ignore-start -->

This brief is for the collaborator. It sits on top of [`docs/collaborating.md`](collaborating.md). The setup, PR flow, quality bar and ownership rules there all still apply. Read that guide first if you haven't.

## Your next job, in one paragraph

Build a broad track of practice problems tagged **`system-design`**. It covers the kind of system design questions asked at many different companies. Each problem reproduces one real mechanism that large systems depend on, across consumer apps and cloud infrastructure:
- **Consumer apps:** ride-hailing (Uber-like), food and grocery delivery (Zomato-like), e-commerce, social feeds, messaging, video streaming, payments, search and maps.
- **AI products:** chat assistants (ChatGPT- and Claude-like): rate limits, KV-cache memory, batching, streaming latency, cost.
- **Cloud infrastructure:** the services a cloud provider runs:
  - object and block storage, load balancers, DNS, CDNs, virtual networks;
  - container orchestration, autoscaling, metrics and logging pipelines;
  - distributed queues, consensus and config stores, multi-region failover;
  - quotas and rate limits, and billing metering.

The company names were only examples. The catalogue below is deliberately wide, and section 2 explains how to propose more.
Each problem is a deterministic Python function, so the existing judge grades it exactly like any other problem, and many of them are small simulations. You write a step-by-step simulation of the system, and the hidden tests check that it behaves exactly as specified. Later (phase 2) you build interactive simulators that people can play with in the browser.

**Priority:** start this now. Keep the Machine Learning Fundamentals PRs going in parallel, with at most two of your PRs open at once.

## 1. Rules specific to this track

1. **Tags.** Every problem has `system-design` plus exactly one track tag:
   - **Consumer apps:** `ride-hailing`, `food-delivery`, `e-commerce`, `social-feeds`, `messaging`, `video-streaming`, `payments`, `search`, `maps`
   - **AI products:** `llm-serving`
   - **Cloud infrastructure:** `cloud-storage`, `cloud-networking`, `cloud-compute`, `observability`, `data-pipelines`, `cloud-platform`
   - **Foundations:** `infrastructure` (core building blocks such as caches, queues and percentiles), `distributed-systems` (consensus, replication, clocks)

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

Slugs below are reserved for you. Build them in wave order (waves 4 and 5 may run in any order once waves 1–3 are done). One PR = up to 5 problems from the same track, on a branch named `content/sd-<track>-<n>`, for example `content/sd-llm-serving-1`.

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

| Slug | Difficulty | What the function does |
|---|---|---|
| `continuous-batching` | hard | **sim** · llm-serving. Requests arrive with prompt and output lengths. Each step decodes one token for every running request, up to `max_batch` and a `max_tokens_in_flight` budget. Waiting requests join at step boundaries, first come first served. Return each request's start and finish step. |
| `prefix-cache-hits` | medium | **sim** · llm-serving. Prompt prefixes are cached in blocks of `block_size` tokens under LRU with a block budget. Return the cached-token count for each request. |
| `replica-router` | medium | **sim** · llm-serving. Route each request to the GPU replica with the fewest outstanding tokens, ties by id. Return the assignments and each replica's peak load. |
| `goodput` | easy | llm-serving. The fraction and rate of requests meeting both a TTFT target and a TPOT target. |
| `driver-dispatch` | hard | **sim** · ride-hailing. Every `tick`, assign waiting riders to idle drivers greedily by pickup distance (tie-breaks given). Drivers free up after the trip. Return each rider's wait. |
| `trip-eta` | medium | ride-hailing. Fastest travel time on a small road graph whose edge speeds depend on the hour the edge is entered. |
| `rider-assignment` | hard | **sim** · food-delivery. Assign ready order batches to riders as they free up, soonest-to-restaurant first. Return each delivery time and each rider's utilisation. |
| `mm1-queue` | medium | **sim** · infrastructure. A single-server queue driven by pre-sampled inter-arrival and service times. Return each request's wait and the mean queue length. |
| `backoff-schedule` | easy | infrastructure. Retry delays with capped exponential backoff and full jitter, using the random values passed in. |
| `circuit-breaker` | medium | **sim** · infrastructure. Closed, open and half-open transitions over timestamped call outcomes, with thresholds and a cool-down. |

### Wave 3: scale and storage basics (8 problems)

| Slug | Difficulty | What the function does |
|---|---|---|
| `hash-ring-lookup` | medium | infrastructure. The owner node of each key on a consistent-hash ring with virtual nodes (hash function given), plus which keys move when a node is added. |
| `capacity-estimate` | easy | infrastructure. Average and peak requests per second, storage per year and servers needed, from user and payload figures. |
| `partition-skew` | easy | infrastructure. Load per partition and the skew ratio for a key-frequency table. |
| `power-of-two-choices` | medium | **sim** · infrastructure. Place requests on the less loaded of two sampled servers (indices given). Compare the maximum load with random placement. |
| `context-window-fit` | medium | llm-serving. Keep the system prompt and the newest messages that fit a token budget, dropping whole messages oldest first. |
| `max-concurrent-requests` | medium | llm-serving. How many requests of a given context length fit in GPU memory after model weights. |
| `hotspot-zones` | medium | food-delivery. Zones whose order count per 15-minute window exceeds a threshold in k consecutive windows. |
| `fare-calculator` | easy | ride-hailing. A trip fare from base, per-km, per-minute, minimum fare, surge and booking fee, with stated rounding. |

### Wave 4: cloud infrastructure (56 problems)

The services a cloud provider runs. Build these after waves 1–3, one track per PR, in any order.

#### Cloud storage (`cloud-storage`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `multipart-upload-assemble` | medium | Validate an object's uploaded parts (part numbers, sizes, checksums), then return the final object size and the missing or invalid parts. |
| `object-placement` | medium | Place object replicas on storage nodes across failure domains (racks or zones), choosing nodes by a given hash with no two replicas in one domain. |
| `erasure-code-overhead` | easy | Storage overhead, failures tolerated and read amplification for a (k data, m parity) erasure-coding scheme compared with n-way replication. |
| `xor-parity-rebuild` | medium | Rebuild one lost block from the surviving data blocks and an XOR parity block (bytes given as integer lists). |
| `lifecycle-transitions` | easy | Apply lifecycle rules (age to tier, age to delete) to a list of objects on a given date. Return each object's new tier or deletion. |
| `snapshot-cow` | medium | **sim**. A block volume with copy-on-write snapshots: apply writes and snapshot events, then return the blocks each snapshot shares or owns and the total space used. |
| `block-diff` | easy | The blocks to upload, given old and new block-hash lists for a file. |
| `versioned-get` | easy | Resolve a GET on a versioned bucket from a log of puts and delete markers, at "latest" or at a given version id. |

#### Cloud networking (`cloud-networking`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `lb-round-robin-weighted` | easy | Smooth weighted round-robin: the backend chosen for each of n requests, given weights. |
| `lb-least-connections` | medium | **sim**. Least-connections load balancing over timestamped request starts and ends, ties by backend id. Return the assignments. |
| `health-check-ejection` | medium | **sim**. Mark backends unhealthy after f consecutive failed checks and healthy after s passes. Return the healthy set after each round. |
| `dns-resolve-cache` | medium | **sim**. A resolver cache with TTLs: answer timestamped queries from the cache or from upstream records, following CNAME chains up to a depth limit. |
| `cdn-edge-cache` | medium | **sim**. Edge caches with TTL and LRU in front of an origin. Return the hit ratio, origin requests and bytes served per edge. |
| `cidr-allocate` | medium | Allocate non-overlapping subnets of requested sizes from a virtual network's CIDR block, first fit by address. Return each subnet's CIDR or "none". |
| `cidr-contains` | easy | Check whether IP addresses fall inside a list of CIDR ranges. Return the most specific match for each address. |
| `nat-port-alloc` | medium | **sim**. Allocate and release source ports on a NAT gateway per destination over timestamped connections, with port exhaustion handling. |
| `firewall-rule-match` | medium | Evaluate an ordered list of allow and deny rules (CIDR, port range, protocol) against packets. Return each verdict and the rule that matched. |
| `anycast-route` | easy | Choose the edge location for each client from round-trip-time tables, with a fallback when an edge is marked down. |

#### Cloud compute (`cloud-compute`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `bin-pack-scheduler` | medium | Place containers (CPU, memory requests) on nodes by best fit, with tie-breaks given. Return the placements and any unschedulable pods. |
| `pod-scheduler-filters` | hard | A two-phase scheduler: filter nodes by taints, labels and capacity, then score by stated rules. Return the chosen node for each pod. |
| `autoscaler-replicas` | easy | Desired replicas from current replicas, current and target utilisation, with a tolerance band and min/max limits. |
| `autoscaler-sim` | hard | **sim**. Run an autoscaler over a load trace with a scale-up delay, a cool-down and a stabilisation window. Return the replicas over time and any SLO-violating intervals. |
| `rolling-update-plan` | medium | The step-by-step plan for a rolling update with max-surge and max-unavailable. Return the old and new replica counts at each step. |
| `spot-preemption-sim` | medium | **sim**. Jobs run on spot instances with given preemption times and checkpoint intervals. Return each job's completion time and the work lost. |
| `cold-start-latency` | medium | **sim**. Serverless invocations with keep-warm timeouts and a concurrency limit. Return each invocation's latency (cold or warm start) and the cold-start rate. |
| `job-dag-schedule` | medium | Schedule a DAG of jobs on k workers (list scheduling, given priorities). Return the start times and the makespan, or report a cycle. |

#### Observability (`observability`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `metrics-rollup` | easy | Roll up raw timestamped samples into fixed windows with sum, count, min, max and mean, keeping empty windows. |
| `histogram-quantile` | medium | Estimate a quantile from cumulative histogram buckets by linear interpolation (stated rules for the edge buckets). |
| `error-budget-burn` | easy | The remaining error budget and burn rate from request counts and an SLO. |
| `burn-rate-alert` | medium | **sim**. A multi-window burn-rate alert (a long and a short window must both exceed a threshold). Return the alert start and end times. |
| `log-sampling` | medium | Deterministic log sampling: keep every error, a fixed fraction of the rest by hash of the trace id, and whole traces together. |
| `trace-critical-path` | hard | The critical path and its duration through a trace's span tree with parallel children. |
| `cardinality-guard` | medium | **sim**. Admit metric series until a per-metric label-cardinality limit is reached. Return the dropped series and per-metric counts. |

#### Data pipelines (`data-pipelines`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `consumer-lag` | easy | Lag per partition and in total from produced and committed offsets. |
| `partition-rebalance` | medium | Assign partitions to consumers by a stated sticky rule after members join or leave. Return the new assignment and how many partitions moved. |
| `exactly-once-dedupe` | medium | **sim**. Drop duplicate messages by idempotency key within a retention window. Return the delivered message ids. |
| `tumbling-window-agg` | easy | Per-key counts in tumbling event-time windows. |
| `watermark-late-events` | hard | **sim**. Event-time windows with a watermark and an allowed lateness. Return the window results, the late updates and the dropped events. |
| `dead-letter-routing` | medium | **sim**. Retry failed messages with backoff up to n attempts, then route them to a dead-letter queue. Return the final disposition of each message. |
| `backpressure-sim` | medium | **sim**. A producer and consumer with a bounded buffer and a drop or block policy. Return the throughput, the drops and the buffer occupancy over time. |

#### Cloud platform (`cloud-platform`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `tiered-rate-limit` | medium | **sim**. Rate limits at three levels (per user, per org, global) checked in order. Return each request's verdict and which limit rejected it. |
| `sliding-window-limit` | medium | A sliding-window-log rate limiter compared with a fixed-window limiter over the same request stream. Return both verdict lists. |
| `quota-enforce` | easy | Monthly quota usage and overage per account, from usage events and plan limits. |
| `billing-metering` | medium | Aggregate metered usage (compute-seconds, GB-months, requests) into an invoice with tiered unit prices and free allowances. |
| `multi-region-failover` | hard | **sim**. Route traffic between regions using health signals with a hold-down timer and failback rules. Return the active region over time and the requests lost. |
| `feature-flag-rollout` | easy | Deterministic percentage rollout: whether each user id sees a flag, from a stated hash, a percentage and an allow/deny list. |
| `canary-analysis` | medium | Compare canary and baseline error rates and latency against thresholds. Return pass, fail or inconclusive, with the reasons. |
| `config-rollout-waves` | medium | **sim**. Push a config to regions in waves, halting when a wave's health check fails. Return the regions updated and where the rollout stopped. |

#### Distributed systems (`distributed-systems`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `raft-leader-election` | hard | **sim**. Raft-style elections with given election timeouts, node failures and message delays. Return the leader and term over time. |
| `quorum-overlap` | easy | Whether read quorum r and write quorum w over n replicas guarantee overlap, and the failures tolerated for reads and for writes. |
| `vector-clock-compare` | easy | Classify two vector clocks as before, after, equal or concurrent. |
| `lease-fencing` | medium | **sim**. Leases with expiry and fencing tokens: accept or reject each write by token order. |
| `gossip-rounds` | medium | **sim**. Rounds until every node knows a rumour, under a fixed contact schedule. |
| `two-phase-commit` | medium | **sim**. A coordinator and participants with given votes and crashes. Return the outcome and each participant's final state. |
| `lww-register-merge` | easy | Merge last-writer-wins registers from several replicas, with ties broken by replica id. |
| `snowflake-decode` | easy | Extract the timestamp, worker and sequence fields from 64-bit ids with a stated layout. |

### Wave 5: more consumer apps (26 problems)

#### E-commerce (`e-commerce`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `inventory-reserve` | medium | **sim**. Reserve stock at checkout with reservation timeouts, releasing it on expiry. Return each order's outcome and the final stock. |
| `flash-sale-queue` | hard | **sim**. A virtual waiting room that admits users at a fixed rate to a limited stock. Return each user's admission time and result. |
| `cart-price` | medium | Cart total with item discounts, coupon stacking rules, tax by category and rounding, all stated. |
| `recommend-co-purchase` | medium | Top-k "bought together" items from order baskets, by co-occurrence count, ties broken by id. |

#### Social feeds (`social-feeds`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `feed-fan-out-cost` | medium | Write and read cost of fan-out-on-write versus fan-out-on-read for a follower graph, with a celebrity threshold for the hybrid. |
| `merge-feeds` | medium | A k-way merge of time-sorted timelines into one feed page with a cursor. |
| `like-counter-shards` | easy | Sharded counters: route increments to shards and sum them. Return the counts and the hottest shard. |
| `notification-digest` | medium | **sim**. Batch notifications per user into digests with quiet hours and a per-hour cap. Return the send times. |

#### Messaging (`messaging`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `message-ordering` | medium | **sim**. Per-conversation sequence numbers: deliver in order, buffer gaps, and report the messages still waiting. |
| `read-receipts` | easy | Last-read pointers per member, and the unread count per member for a group chat. |
| `presence-heartbeat` | medium | **sim**. Online, away and offline status from heartbeats with timeouts. Return the status changes. |
| `offline-sync` | medium | Merge a device's offline edits into the server log by sequence number and conflict rule. Return the final message list. |

#### Video streaming (`video-streaming`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `abr-bitrate` | medium | **sim**. Adaptive bitrate: pick each segment's rendition from measured throughput and the buffer level by a stated rule. Return the choices and the stall time. |
| `transcode-queue` | medium | **sim**. Schedule transcoding jobs (renditions per upload) on workers by priority. Return each video's ready time. |
| `segment-cache-tiers` | medium | **sim**. A two-tier cache (edge, then regional, then origin) for video segments. Return the hit rates per tier. |

#### Payments (`payments`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `idempotent-charge` | medium | **sim**. Process charge requests with idempotency keys. Retries return the original result. Return the net charges. |
| `ledger-balance` | easy | Validate that double-entry transactions balance and compute account totals. |
| `velocity-fraud-check` | medium | **sim**. Flag transactions over count or amount limits per card within sliding windows. |
| `settlement-batches` | easy | Group captured payments into daily settlement batches per merchant and currency, net of refunds. |

#### Search (`search`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `inverted-index` | easy | Build an inverted index with term frequencies from documents (tokenisation rules given). |
| `posting-intersect` | easy | Intersect sorted posting lists using the smallest-first strategy. |
| `bm25-score` | medium | BM25 scores for documents and a query, with k1 and b given. |
| `autocomplete-topk` | medium | The top-k completions for each prefix from query frequencies, ties broken alphabetically. |

#### Maps (`maps`)

| Slug | Difficulty | What the function does |
|---|---|---|
| `tile-coordinates` | easy | Map-tile x, y at zoom z for a latitude/longitude (Web Mercator, formula given). |
| `point-in-polygon` | easy | Ray-casting test for points against a service-area polygon. |
| `route-matrix` | medium | A travel-time matrix between a set of stops on a small road graph. |

### Proposing more

The list is meant to keep growing. To add a problem:
1. Pick a real mechanism, not a whole product. "Allocate NAT source ports" works; "Design a cloud" does not.
2. Make sure it can be a deterministic function, with any randomness passed in as input.
3. Check the slug isn't already taken in `content/problems/` or in this file.
4. Add a row to the right table in your PR, in this file, with the slug, difficulty and one line. The maintainer approves it in review.

Good sources of ideas are the cloud services and app features you use every day. Turn each into the one rule or algorithm at its heart, then write it in your own words with your own numbers.

Some of these slugs also appear as ideas in `docs/syllabus/system-design-fundamentals.md`, `production-ai-systems.md` and `inference-engineering.md`. **The slugs above are now yours**, and when those courses are written later, their lessons will link to your problems.

### A study plan for the track

After wave 1 merges, add `content/study-plans/system-design-in-practice.yaml`. It groups the track's problems in a sensible order: infrastructure basics, then each app track. The format is in `content/README.md` → "Study plan format". Update the file as each wave lands. This one study-plan file is yours. The other study plans stay the maintainer's.

## 3. Phase 2: interactive simulators (after wave 2)

Build the first three in order. The last four are next, once the first three are merged.

These are browser widgets ("labs") that a learner can play with. Each one also embeds on related problems through the problem's `visualization:` field. This is application code, so follow these boundaries exactly:

| Simulator key | What the learner does | What it shows |
|---|---|---|
| `sd-queueing-simulator` | Drags the arrival rate, service time and replica count. | A live queue animation, utilisation, and p50/p99 latency as utilisation climbs. Latency blows up as load approaches 100%. |
| `sd-llm-serving-simulator` | Sets the request mix, max batch size and KV-cache budget, and toggles continuous versus static batching. | Throughput (tokens/s) against TTFT and TPOT, GPU memory use, and the queue. |
| `sd-dispatch-map` | Drops riders and drivers on a city grid, changes demand and plays time forward. | Assignments, wait times, and the surge multiplier per zone as a heat map. |
| `sd-load-balancer` | Picks an algorithm (round robin, least connections, power of two choices), kills a backend and adds slow ones. | Per-backend load, tail latency and the effect of health-check ejection. |
| `sd-autoscaler` | Draws a traffic curve and sets the target utilisation, cool-down and scale-up delay. | The replica count chasing the load, over-provisioning cost and SLO breaches. |
| `sd-raft-election` | Crashes nodes, partitions the network and slows links. | Terms, votes and the leader changing over time. |
| `sd-cdn-cache` | Sets TTLs, cache size and request popularity skew. | Hit ratio per edge, origin load and the stampede when a hot object expires. |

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
