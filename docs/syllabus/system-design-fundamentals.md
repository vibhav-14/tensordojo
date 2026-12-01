# System Design Fundamentals

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Build in production · Slug: `system-design-fundamentals`

## Summary

How to design software systems that scale, stay available and remain affordable, taught as engineering rather than interview theatre. The course follows a request inward: requirements and estimation, then servers, networks, APIs and the techniques that keep a request path fast and safe (timeouts, backpressure, rate limits, caches and background queues). It then goes down into the data layer: relational and non-relational stores, partitioning, replication and consensus, and the storage engines underneath. Operations come next, because every later design depends on them, followed by specialised subsystems (search, streaming analytics, realtime, social, geospatial and media), fourteen complete design builds and five case studies of real systems and incidents. Each building block lesson states its guarantees, its costs and the failure it is most likely to cause.

## Prerequisites

- Comfortable programming in one language; basic familiarity with HTTP and SQL.
- `mathematics-for-machine-learning/asymptotic-notation` and `mathematics-for-machine-learning/probability-foundations` for the estimation and probabilistic data-structure lessons.

## Modules

1. Approaching a design (5 lessons)
2. Servers, networks and APIs (5)
3. Resilient request paths (5)
4. Caching (3)
5. Background work, queues and logs (4)
6. Relational data (8)
7. Beyond relational storage (6)
8. Agreement and coordination across machines (6)
9. How databases lay data on disk (5)
10. Running systems in production (5)
11. Keyword search (5)
12. Analytics and probabilistic data structures (3)
13. Domain patterns (5)
14. Design builds (14)
15. Case studies (5)

---

## Module 1: Approaching a design

Module slug: `approaching-a-design`. Goal: turn a vague request into requirements, numbers and a first architecture.

#### 1.1 `clarifying-requirements` — Functional and non-functional requirements
- **Objective:** Turn an open-ended product request into explicit functional requirements and measurable non-functional targets for scale, latency, availability, durability, consistency and cost.
- **Concepts:** users and use cases; core versus deferred features; read and write paths; non-functional requirements with numbers; availability "nines"; durability targets; consistency needs per feature; constraints and assumptions log.
- **Prerequisites:** none
- **Practice:** none (orientation lesson)
- **Labs:** idea: a requirements worksheet that flags non-functional requirements without numbers
- **Notation:** 99.9% availability ≈ 8.8 hours downtime per year
- **Length:** 20 min

#### 1.2 `estimation-and-latency-numbers` — Back-of-the-envelope estimation
- **Objective:** Estimate traffic, storage, bandwidth and machine counts from requirements, and use order-of-magnitude latency numbers for memory, disk, network and datacentre hops to sanity-check designs.
- **Concepts:** daily to per-second conversion; peak-to-average ratios; storage growth over time; bandwidth estimates; latency ladder (cache, memory, SSD, network, cross-region); powers of two and ten; Little's law preview.
- **Prerequisites:** `clarifying-requirements`, `mathematics-for-machine-learning/asymptotic-notation`
- **Practice:** new problem idea: `capacity-estimate` (QPS, storage per year and servers needed from inputs)
- **Labs:** `latency-ladder`; `capacity-estimator`
- **Notation:** QPS, $10^5$ seconds per day (approx.)
- **Length:** 25 min

#### 1.3 `trade-offs-and-guarantees` — Naming trade-offs and keeping it simple
- **Objective:** State each design decision as a benefit and a cost, distinguish availability, durability, consistency and cost as separate properties, and recognise when adding infrastructure makes a system worse.
- **Concepts:** trade-off statements; availability versus durability versus consistency versus cost; cost-aware architecture (compute, storage, egress, operations); operational burden of each component; when a single database or machine is enough; reversible versus irreversible decisions.
- **Prerequisites:** `estimation-and-latency-numbers`
- **Practice:** none
- **Labs:** idea: a design canvas where adding each component shows its cost, latency and failure contribution
- **Notation:** none new
- **Length:** 20 min

#### 1.4 `logical-architecture` — Modules, boundaries and service decomposition
- **Objective:** Draw a logical architecture of modules and data ownership before choosing technologies, and decide between a modular monolith and microservices.
- **Concepts:** components and responsibilities; data ownership; synchronous and asynchronous boundaries; modular monoliths; microservices and their costs; the repository pattern for isolating storage; evolving boundaries over time.
- **Prerequisites:** `trade-offs-and-guarantees`
- **Practice:** none
- **Labs:** idea: drag features into modules and see coupling warnings where modules share tables
- **Notation:** none new
- **Length:** 20 min

#### 1.5 `data-modelling-for-change` — Data models that survive change
- **Objective:** Design data models and APIs that can absorb new features, with extensible fields, versioning and clear identifiers, without painting the system into a corner.
- **Concepts:** entities and relationships; stable identifiers; extensible attributes versus schema bloat; enumerations and states; versioned records; backward-compatible changes; modelling for access patterns.
- **Prerequisites:** `logical-architecture`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 20 min

---

## Module 2: Servers, networks and APIs

Module slug: `servers-networks-apis`. Goal: understand how requests travel and how services talk.

#### 2.1 `server-concurrency` — Concurrency inside one server
- **Objective:** Compare process-per-request, thread pools, event loops and async I/O, distinguish concurrency from parallelism, and size worker pools.
- **Concepts:** processes and threads; blocking versus non-blocking I/O; event loops; async runtimes; concurrency versus parallelism; worker pool sizing with Little's law; connection pools; CPU-bound versus I/O-bound work.
- **Prerequisites:** `data-modelling-for-change`
- **Practice:** new problem idea: `pool-size` (worker count from arrival rate and service time)
- **Labs:** idea: a request timeline for a thread pool and an event loop under the same mixed load
- **Notation:** $L = \lambda W$
- **Length:** 25 min

#### 2.2 `scaling-up-and-out` — Vertical and horizontal scaling
- **Objective:** Decide when to scale a component vertically or horizontally, make services stateless to scale out, and understand the limits of each approach.
- **Concepts:** vertical scaling limits and simplicity; horizontal scaling and statelessness; session state externalisation; autoscaling signals; scaling databases versus application tiers; cost curves.
- **Prerequisites:** `server-concurrency`
- **Practice:** none
- **Labs:** `capacity-estimator` (scale-up versus scale-out cost)
- **Notation:** none new
- **Length:** 20 min

#### 2.3 `networking-essentials` — Networking essentials for system design
- **Objective:** Explain how DNS, TCP, UDP, TLS and HTTP/1.1, HTTP/2 and HTTP/3 work at the level needed for design decisions, including connection setup costs, head-of-line blocking and loss recovery.
- **Concepts:** DNS resolution and TTLs; TCP handshakes, reliability and congestion control; UDP and when it fits; TLS handshakes; HTTP/1.1 keep-alive; HTTP/2 multiplexing; HTTP/3 over QUIC; head-of-line blocking; round trips and latency.
- **Prerequisites:** `scaling-up-and-out`
- **Practice:** none
- **Labs:** `latency-ladder` (connection setup round trips)
- **Notation:** RTT
- **Length:** 30 min

#### 2.4 `apis-and-service-communication` — API design and service communication
- **Objective:** Design API contracts with REST, RPC and event interfaces, choose synchronous or asynchronous communication between services, and version contracts safely.
- **Concepts:** resource-oriented REST; RPC with schemas (gRPC and protocol buffers); GraphQL in outline; pagination, filtering and errors; idempotent methods; event contracts and schemas; versioning and compatibility; synchronous versus asynchronous calls.
- **Prerequisites:** `networking-essentials`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 30 min

#### 2.5 `load-balancing` — Load balancers and API gateways
- **Objective:** Place load balancers and gateways correctly, compare balancing algorithms, and use consistent hashing when requests should stick to a backend.
- **Concepts:** layer 4 versus layer 7 balancing; round robin, least connections, power of two choices; health checks; gateways for authentication, rate limits and routing; consistent hashing for affinity; global load balancing and anycast in outline.
- **Prerequisites:** `apis-and-service-communication`
- **Practice:** new problem idea: `power-of-two-choices` (assign requests with two random choices and report max load)
- **Labs:** `consistent-hash-ring`
- **Notation:** none new
- **Length:** 25 min

---

## Module 3: Resilient request paths

Module slug: `resilient-request-paths`. Goal: keep request paths fast and correct when parts fail or slow down.

#### 3.1 `timeouts-retries-and-idempotency` — Timeouts, retries and idempotency
- **Objective:** Set timeouts from latency budgets, retry safely with exponential backoff and jitter, cap retry amplification, and make operations idempotent with keys so retries do no harm.
- **Concepts:** timeout budgets across call chains; retry storms and amplification; exponential backoff with jitter; retry budgets; idempotent operations; idempotency keys and deduplication windows; at-least-once delivery.
- **Prerequisites:** `load-balancing`
- **Practice:** new problem idea: `backoff-schedule` (retry delays with capped exponential backoff and full jitter from given random values)
- **Labs:** `timeout-and-retry-designer`
- **Notation:** $\text{delay}_k = \min(\text{cap}, \text{base} \cdot 2^k)$
- **Length:** 30 min

#### 3.2 `batching-and-backpressure` — Batching and backpressure
- **Objective:** Batch work to raise throughput at a controlled latency cost, and propagate backpressure so overloaded components slow their callers instead of collapsing.
- **Concepts:** batching windows and size limits; latency-throughput trade-off; bounded queues; backpressure signals; push versus pull; flow control; queueing delay growth near saturation.
- **Prerequisites:** `timeouts-retries-and-idempotency`
- **Practice:** none
- **Labs:** idea: a producer-consumer pipeline with queue bounds and a backpressure toggle under increasing load
- **Notation:** utilisation $\rho = \lambda/\mu$
- **Length:** 20 min

#### 3.3 `tail-latency` — Why the slowest requests matter
- **Objective:** Explain why tail latency dominates user experience in fan-out systems, measure and aggregate percentiles correctly, and reduce tails with hedging and other techniques.
- **Concepts:** percentiles and their meaning; fan-out amplification of tails; why averaging percentiles across hosts is wrong; histograms and mergeable latency sketches; hedged and tied requests; reducing variability at the source.
- **Prerequisites:** `batching-and-backpressure`, `mathematics-for-machine-learning/descriptive-statistics`
- **Practice:** new problem idea: `scatter-gather-tail` (probability a fan-out request exceeds a latency given per-call tail probability)
- **Labs:** idea: a fan-out simulator showing end-to-end p99 rising with the number of backends
- **Notation:** $P(\text{slow}) = 1 - (1 - p)^n$
- **Length:** 20 min

#### 3.4 `load-shedding-and-circuit-breakers` — Load shedding and circuit breakers
- **Objective:** Protect services under overload by shedding low-priority work early and stop cascading failures with circuit breakers and bulkheads.
- **Concepts:** overload and goodput collapse; admission control; priority-based shedding; circuit breaker states; bulkheads and isolation; graceful degradation and fallbacks; cascading failure patterns.
- **Prerequisites:** `tail-latency`
- **Practice:** new problem idea: `circuit-breaker` (state transitions for a breaker over a sequence of call outcomes)
- **Labs:** `timeout-and-retry-designer` (breaker mode)
- **Notation:** none new
- **Length:** 20 min

#### 3.5 `rate-limiting` — Rate limiting
- **Objective:** Implement token bucket, leaky bucket, fixed window and sliding window rate limiters, choose limiter keys and placement, and make limits work across many servers.
- **Concepts:** token and leaky buckets; fixed and sliding windows; sliding log versus sliding counter approximation; per-user, per-key and per-IP limits; limiter placement (edge, gateway, service); distributed counters; response headers and client behaviour.
- **Prerequisites:** `load-shedding-and-circuit-breakers`
- **Practice:** new problem idea: `token-bucket` (allow or reject a timestamped request stream)
- **Labs:** idea: a request stream hitting token-bucket and sliding-window limiters side by side, with bursts visible
- **Notation:** rate $r$, burst $b$
- **Length:** 25 min

---

## Module 4: Caching

Module slug: `caching`. Goal: make reads fast without serving wrong data.

#### 4.1 `caching-patterns` — Where caches belong and how they are filled
- **Objective:** Place caches at the client, CDN, gateway, application and database layers, and choose between cache-aside, read-through, write-through, write-behind and refresh-ahead patterns.
- **Concepts:** cache layers; hit rates and their effect on latency; cache-aside; read-through and write-through; write-behind risks; refresh-ahead; negative caching; what not to cache.
- **Prerequisites:** `rate-limiting`
- **Practice:** none
- **Labs:** `cache-simulator` (pattern mode)
- **Notation:** effective latency $= h\,t_{\text{hit}} + (1 - h)\,t_{\text{miss}}$
- **Length:** 25 min

#### 4.2 `distributed-caches-and-eviction` — Distributed caches, eviction and expiry
- **Objective:** Design a distributed cache cluster, choose eviction policies such as LRU, LFU and their approximations, and manage time-to-live expiry and cleanup.
- **Concepts:** partitioned cache clusters; LRU, LFU, FIFO and approximated variants; scan resistance; TTLs and lazy versus active expiry; memory overhead per entry; replication of cache nodes.
- **Prerequisites:** `caching-patterns`
- **Practice:** new problem idea: `lru-cache` (simulate an LRU cache and report hits and evictions)
- **Labs:** `cache-simulator`
- **Notation:** none new
- **Length:** 25 min

#### 4.3 `cache-consistency-and-stampedes` — Cache consistency, stampedes and failure
- **Objective:** Keep caches consistent with the source of truth, prevent stampedes on popular keys with locks, request coalescing and jittered expiry, and survive cache outages without overwhelming the database.
- **Concepts:** invalidation strategies; race conditions between writes and cache fills; versioned keys; thundering herds and stampedes; request coalescing; probabilistic early expiry; cache warming; fallback when the cache is down.
- **Prerequisites:** `distributed-caches-and-eviction`
- **Practice:** none
- **Labs:** `cache-simulator` (stampede mode)
- **Notation:** none new
- **Length:** 25 min

---

## Module 5: Background work, queues and logs

Module slug: `background-work`. Goal: move work off the request path reliably.

#### 5.1 `queues-and-streams` — Queues versus logs
- **Objective:** Choose between task queues and event logs, design product event buses, and monitor queue lag and consumer health.
- **Concepts:** delegating work asynchronously; task queues with acknowledgements; event logs with partitions and offsets; consumer groups; ordering guarantees; delivery semantics; dead-letter queues; queue lag as a health signal.
- **Prerequisites:** `cache-consistency-and-stampedes`
- **Practice:** new problem idea: `consumer-lag` (lag per partition from produced and committed offsets)
- **Labs:** idea: producers and consumers on a partitioned log with lag gauges as consumers fail and recover
- **Notation:** offset, lag
- **Length:** 25 min

#### 5.2 `job-scheduling-and-work-queues` — Job schedulers and database-backed queues
- **Objective:** Run delayed and periodic jobs reliably with a distributed scheduler, and build a simple, correct work queue on a relational database using row locking that skips locked rows.
- **Concepts:** cron-style scheduling at scale; at-most-once and at-least-once execution; leases and heartbeats for workers; skip-locked work queues; visibility timeouts; retries and poison jobs; when a database queue is enough.
- **Prerequisites:** `queues-and-streams`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 5.3 `workflows-and-rule-engines` — Workflow orchestration and rule engines
- **Objective:** Coordinate multi-step processes with DAG-based or durable workflow engines, and build trigger frameworks that evaluate rules on product events.
- **Concepts:** DAGs and dependencies; durable execution and replay; sagas and compensation; orchestration versus choreography; rule representation and evaluation; event-triggered actions; idempotent steps.
- **Prerequisites:** `job-scheduling-and-work-queues`
- **Practice:** new problem idea: `dag-order` (topological execution order or cycle detection)
- **Labs:** idea: a DAG editor that runs tasks in dependency order with injected failures and retries
- **Notation:** none new
- **Length:** 25 min

#### 5.4 `fan-out-and-contention` — Fan-out patterns and contended resources
- **Objective:** Apply fan-out on write, fan-out on read and scatter-gather patterns, and handle heavy contention on shared resources such as inventory during flash sales.
- **Concepts:** fan-out on write versus read; scatter-gather; contention on hot rows; reservation and hold patterns; atomic decrements; queue-based admission; overselling prevention.
- **Prerequisites:** `workflows-and-rule-engines`
- **Practice:** none
- **Labs:** idea: a flash-sale simulator comparing naive updates, row locks and a reservation queue for oversells and latency
- **Notation:** none new
- **Length:** 25 min

---

## Module 6: Relational data

Module slug: `relational-data`. Goal: use relational databases well and know how they work inside.

#### 6.1 `relational-modelling` — Relational schema design
- **Objective:** Design normalised relational schemas with keys, constraints and relationships, denormalise deliberately for reads, and handle deletion with soft-delete patterns where appropriate.
- **Concepts:** tables, keys and foreign keys; normal forms; one-to-many and many-to-many; constraints as correctness; deliberate denormalisation; soft delete and its pitfalls (unique constraints, query filters, retention).
- **Prerequisites:** `fan-out-and-contention`
- **Practice:** none
- **Labs:** none
- **Notation:** PK, FK
- **Length:** 25 min

#### 6.2 `indexes-and-b-trees` — Indexes and B-trees
- **Objective:** Explain how B-tree indexes make lookups and range scans fast, design composite and covering indexes for queries, and paginate large result sets with keyset pagination.
- **Concepts:** B-tree structure and fan-out; point and range lookups; composite index column order; covering indexes; index write cost; hash indexes; offset pagination problems; keyset (cursor) pagination.
- **Prerequisites:** `relational-modelling`
- **Practice:** new problem idea: `keyset-page` (next page of rows after a cursor sorted by two keys)
- **Labs:** idea: a B-tree that grows and splits as keys are inserted, with a lookup path highlighted
- **Notation:** $O(\log_b n)$
- **Length:** 25 min

#### 6.3 `query-planning` — How queries are planned and executed
- **Objective:** Read query plans, understand how the planner chooses scans and joins using statistics, and fix slow queries.
- **Concepts:** parsing and planning; sequential versus index scans; nested loop, hash and merge joins; cardinality estimates and statistics; reading execution plans; common slow-query causes.
- **Prerequisites:** `indexes-and-b-trees`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 6.4 `transactions-and-isolation` — Transactions, isolation levels and locking
- **Objective:** Use transactions for correctness, explain the anomalies each isolation level allows, and choose locking strategies including optimistic concurrency.
- **Concepts:** atomicity, consistency, isolation, durability; dirty reads, non-repeatable reads, phantoms, write skew; isolation levels; row and range locks; deadlocks; pessimistic versus optimistic concurrency with version columns.
- **Prerequisites:** `query-planning`
- **Practice:** none
- **Labs:** idea: two interleaved transactions stepped by the learner under different isolation levels, showing which anomalies appear
- **Notation:** ACID
- **Length:** 30 min

#### 6.5 `mvcc` — Multi-version concurrency control
- **Objective:** Explain how databases keep multiple row versions so readers do not block writers, how snapshots are chosen, and what vacuuming or garbage collection costs.
- **Concepts:** row versions; transaction ids and visibility rules; snapshot isolation; serialisable snapshot isolation in outline; long-running transactions and bloat; garbage collection of old versions.
- **Prerequisites:** `transactions-and-isolation`
- **Practice:** none
- **Labs:** idea: a version chain for one row with snapshots from several transactions selecting different versions
- **Notation:** none new
- **Length:** 20 min

#### 6.6 `write-ahead-logging` — Write-ahead logging and recovery
- **Objective:** Explain how a write-ahead log makes commits durable and crash recovery possible, and how the same log feeds replication and change data capture.
- **Concepts:** log-before-data rule; commit and fsync; checkpoints; redo and undo recovery; group commit; log shipping for replicas; change data capture from the log.
- **Prerequisites:** `mvcc`
- **Practice:** none
- **Labs:** idea: a simulated crash at a chosen moment followed by recovery replaying the log
- **Notation:** WAL, LSN
- **Length:** 20 min

#### 6.7 `scaling-relational-databases` — Scaling relational databases
- **Objective:** Scale a relational database with read replicas, connection pooling, read routing, functional partitioning and sharding, and use a relational database as a simple key-value store when that is enough.
- **Concepts:** read replicas and replication lag; read-your-writes routing; connection poolers; vertical partitioning by feature; sharding relational data; cross-shard queries; key-value tables on SQL; when to stay on one database.
- **Prerequisites:** `write-ahead-logging`
- **Practice:** none
- **Labs:** `replication-quorum` (primary-replica lag mode)
- **Notation:** none new
- **Length:** 25 min

#### 6.8 `online-schema-changes` — Schema evolution and online index builds
- **Objective:** Change schemas and add indexes on large live tables without downtime, using expand-and-contract migrations, backfills and online index builds.
- **Concepts:** expand-and-contract (parallel change); backward-compatible migrations; backfills in batches; online index creation; shadow tables and cut-over; migration ordering with application deploys.
- **Prerequisites:** `scaling-relational-databases`
- **Practice:** none
- **Labs:** idea: a migration plan builder that flags steps unsafe while old and new code run together
- **Notation:** none new
- **Length:** 25 min

---

## Module 7: Beyond relational storage

Module slug: `beyond-relational`. Goal: choose and partition data stores for scale.

#### 7.1 `choosing-a-data-store` — Choosing a data store
- **Objective:** Choose between relational, key-value, document, wide-column, columnar analytical, graph and search stores by access pattern, consistency need and scale, and recognise when a graph database is not needed.
- **Concepts:** access-pattern-first design; key-value and document stores; wide-column stores; columnar analytical stores; graph databases and adjacency lists in SQL; time-series stores; polyglot persistence costs.
- **Prerequisites:** `online-schema-changes`
- **Practice:** none
- **Labs:** idea: a decision tree that recommends a store from answers about access patterns
- **Notation:** none new
- **Length:** 25 min

#### 7.2 `partitioning-and-hot-keys` — Partitioning and hot keys
- **Objective:** Partition data by range or hash, choose partition keys that spread load, detect hot partitions and mitigate them with key salting and splitting.
- **Concepts:** horizontal partitioning; range versus hash partitioning; partition key choice; secondary indexes across partitions; rebalancing; hot keys and celebrity problems; salting and adaptive splitting.
- **Prerequisites:** `choosing-a-data-store`
- **Practice:** new problem idea: `partition-skew` (load per partition and skew ratio for a key distribution)
- **Labs:** `consistent-hash-ring` (hot-key mode)
- **Notation:** none new
- **Length:** 25 min

#### 7.3 `consistent-hashing` — Hash rings and minimal reshuffling
- **Objective:** Implement consistent hashing with virtual nodes, show that adding or removing a node moves only a small share of keys, and compare it with rendezvous hashing and bounded-load variants.
- **Concepts:** modulo hashing and mass reshuffling; hash rings; virtual nodes and balance; rendezvous hashing; bounded-load consistent hashing; replication on the ring.
- **Prerequisites:** `partitioning-and-hot-keys`
- **Practice:** new problem idea: `hash-ring-lookup` (owner node for keys on a ring with virtual nodes)
- **Labs:** `consistent-hash-ring`
- **Notation:** none new
- **Length:** 25 min

#### 7.4 `unique-id-generation` — Generating unique identifiers
- **Objective:** Generate unique IDs at scale with database sequences and ticket servers, random UUIDs, time-ordered UUIDs and timestamp-machine-sequence schemes, and explain why time-based IDs do not prove event order.
- **Concepts:** auto-increment and ticket servers; random UUIDs and index locality; time-ordered identifiers; timestamp, worker and sequence bit layouts; clock skew and backwards clocks; ordering guarantees and their limits.
- **Prerequisites:** `consistent-hashing`
- **Practice:** new problem idea: `snowflake-decode` (extract timestamp, worker and sequence fields from a 64-bit id)
- **Labs:** idea: a bit-layout editor showing lifetime, nodes and IDs per millisecond for each layout
- **Notation:** none new
- **Length:** 20 min

#### 7.5 `bloom-filters` — Probably present, definitely absent: Bloom filters
- **Objective:** Implement a Bloom filter, compute its false-positive rate from size and hash count, and use it to avoid expensive lookups for keys that are definitely absent.
- **Concepts:** bit arrays and multiple hashes; no false negatives; false-positive rate; optimal number of hashes; counting Bloom filters for deletion; uses in storage engines, caches and seen-item filtering.
- **Prerequisites:** `unique-id-generation`, `mathematics-for-machine-learning/probability-foundations`
- **Practice:** new problem idea: `bloom-filter` (insert and query with given hash functions)
- **Labs:** idea: insert keys into a Bloom filter and watch bit occupancy and false-positive rate rise
- **Notation:** $p \approx (1 - e^{-kn/m})^k$, $k^* = \frac{m}{n}\ln 2$
- **Length:** 20 min

#### 7.6 `storage-tiering` — Hot, warm and cold storage
- **Objective:** Move data between storage tiers by access frequency, design archival and retrieval paths, and estimate the cost savings.
- **Concepts:** access frequency and data temperature; memory, SSD, HDD and object storage tiers; lifecycle policies; archival formats; retrieval latency and cost; compliance retention.
- **Prerequisites:** `bloom-filters`
- **Practice:** none
- **Labs:** `capacity-estimator` (tiering cost mode)
- **Notation:** none new
- **Length:** 15 min

---

## Module 8: Agreement and coordination across machines

Module slug: `coordination-across-machines`. Goal: understand what can and cannot be guaranteed when machines and networks fail.

#### 8.1 `failures-and-time` — Partial failure and the order of events
- **Objective:** Reason about crash, omission and partition failures, explain why wall clocks cannot order events reliably, and use logical and vector clocks to capture causality.
- **Concepts:** partial failure; crash-stop versus crash-recovery; network partitions; unreliable failure detection; clock drift and skew; time synchronisation limits; Lamport clocks; vector clocks; hybrid logical clocks in outline.
- **Prerequisites:** `storage-tiering`
- **Practice:** new problem idea: `vector-clock-compare` (classify two vector clocks as before, after or concurrent)
- **Labs:** idea: a space-time diagram where messages update Lamport and vector clocks
- **Notation:** $L(e)$, $VC[i]$, $e_1 \rightarrow e_2$
- **Length:** 30 min

#### 8.2 `replication` — Replication strategies
- **Objective:** Compare single-leader, multi-leader and leaderless replication, synchronous and asynchronous modes, and quorum reads and writes, and predict their behaviour under failure.
- **Concepts:** leader-follower replication; replication lag and its anomalies; synchronous versus asynchronous; multi-leader conflicts; leaderless quorums; read repair and anti-entropy; conflict resolution (last write wins, merges, CRDTs in outline).
- **Prerequisites:** `failures-and-time`
- **Practice:** new problem idea: `quorum-overlap` (check whether read and write quorums guarantee overlap)
- **Labs:** `replication-quorum`
- **Notation:** $R + W > N$
- **Length:** 30 min

#### 8.3 `consistency-models-and-cap` — Consistency models, CAP and PACELC
- **Objective:** Distinguish linearisability, sequential, causal and eventual consistency and session guarantees, and use CAP and PACELC to reason about trade-offs during partitions and normal operation.
- **Concepts:** linearisability; serialisability versus linearisability; causal consistency; eventual consistency; read-your-writes and monotonic reads; CAP theorem stated precisely; PACELC latency-consistency trade-off.
- **Prerequisites:** `replication`
- **Practice:** none
- **Labs:** `replication-quorum` (consistency checker)
- **Notation:** none new
- **Length:** 25 min

#### 8.4 `consensus-and-leader-election` — Consensus and leader election
- **Objective:** Explain why consensus is needed, walk through a leader-based consensus protocol with terms, elections and log replication, and use coordination services for leader election and configuration.
- **Concepts:** the consensus problem; majority quorums; leader election with terms; log replication and commit index; safety versus liveness; membership changes; coordination services; split-brain prevention.
- **Prerequisites:** `consistency-models-and-cap`
- **Practice:** none
- **Labs:** idea: a five-node cluster where the learner kills nodes and partitions links while an election and log replication play out
- **Notation:** term, commit index
- **Length:** 30 min

#### 8.5 `locks-leases-and-fencing` — Distributed locks, leases and fencing tokens
- **Objective:** Use leases for mutual exclusion across machines, explain why pauses and clock issues break naive locks, protect resources with fencing tokens, and evaluate multi-node lock algorithms critically.
- **Concepts:** leases and expiry; process pauses and stale lock holders; fencing tokens checked by the resource; locks built on consensus systems; critiques of lock algorithms that rely on timing; when to avoid distributed locks altogether.
- **Prerequisites:** `consensus-and-leader-election`
- **Practice:** new problem idea: `fencing-check` (accept or reject writes by monotonically increasing token)
- **Labs:** idea: a timeline where a paused client resumes after its lease expired and fencing blocks its write
- **Notation:** none new
- **Length:** 25 min

#### 8.6 `membership-and-discovery` — Membership, gossip and service discovery
- **Objective:** Track which nodes are alive with heartbeats and gossip, discover services through registries and metadata services, and locate data with distributed hash tables.
- **Concepts:** heartbeats and failure detectors; gossip dissemination and convergence; membership protocols; service registries and health checks; metadata services; distributed hash tables and routing tables.
- **Prerequisites:** `locks-leases-and-fencing`
- **Practice:** new problem idea: `gossip-rounds` (rounds until all nodes know a rumour under a fixed contact schedule)
- **Labs:** idea: nodes exchanging gossip in rounds with infection spreading across the cluster
- **Notation:** $O(\log n)$ rounds
- **Length:** 25 min

---

## Module 9: How databases lay data on disk

Module slug: `inside-storage-engines`. Goal: understand how data is laid out on disk and in object stores.

#### 9.1 `storage-engine-basics` — Storage engine constraints and simple engines
- **Objective:** Describe the constraints that shape storage engines (random versus sequential I/O, durability, read and write amplification) and build simple engines such as an append-only file with an index and a read-only binary lookup file.
- **Concepts:** sequential versus random I/O; page and block sizes; fsync and durability; read, write and space amplification; a file-backed dictionary; custom binary formats with fixed-width records; read-only sorted files with binary search; memory mapping.
- **Prerequisites:** `membership-and-discovery`
- **Practice:** new problem idea: `binary-record-lookup` (binary search over fixed-width sorted records in a byte buffer)
- **Labs:** none
- **Notation:** read, write and space amplification
- **Length:** 25 min

#### 9.2 `log-structured-storage` — Log-structured storage with hash indexes
- **Objective:** Build a log-structured key-value store that appends writes and keeps an in-memory hash index of offsets, and handle compaction, deletion and crash recovery.
- **Concepts:** append-only data files; in-memory key-to-offset index; tombstones; segment merging and compaction; hint files for fast restart; limits (keys must fit in memory, no range scans).
- **Prerequisites:** `storage-engine-basics`
- **Practice:** new problem idea: `log-kv-compact` (compact a log of puts and deletes into live entries)
- **Labs:** `lsm-tree-visualiser` (single-log mode)
- **Notation:** none new
- **Length:** 20 min

#### 9.3 `lsm-trees` — Log-structured merge trees
- **Objective:** Explain how LSM trees combine a write-ahead log, an in-memory memtable and sorted immutable files, how reads use sparse indexes and Bloom filters, and how compaction strategies trade amplification factors.
- **Concepts:** memtable and flush; sorted string tables; sparse indexes; Bloom filters on the read path; levelled versus size-tiered compaction; write, read and space amplification; LSM trees versus B-trees.
- **Prerequisites:** `log-structured-storage`, `bloom-filters`
- **Practice:** new problem idea: `sstable-merge` (merge sorted runs keeping the newest value per key)
- **Labs:** `lsm-tree-visualiser`
- **Notation:** none new
- **Length:** 30 min

#### 9.4 `object-storage-internals` — Inside an object store
- **Objective:** Explain how an object storage service separates metadata from data, maps objects to partitions, stores data in append-only streams with byte-range indexes, and supports immutable versioned objects.
- **Concepts:** object storage versus databases and file systems; metadata service and partition map; range partitioning versus consistent hashing for metadata; append-only stream layer; byte-range indexes into large files; immutable versioned objects; multipart uploads; listing at scale.
- **Prerequisites:** `lsm-trees`
- **Practice:** new problem idea: `partition-map-route` (find the partition and server for a key from a range map)
- **Labs:** idea: an object upload traced through the front end, metadata partition and stream layer
- **Notation:** none new
- **Length:** 30 min

#### 9.5 `durability-and-integrity` — Durability, erasure coding and checksums
- **Objective:** Quantify durability from replication and erasure coding, place replicas across failure domains, and protect data from silent corruption with end-to-end checksums and scrubbing.
- **Concepts:** replication factor and failure domains; erasure coding and storage overhead; repair bandwidth; durability estimates; silent corruption; end-to-end checksums; background scrubbing.
- **Prerequisites:** `object-storage-internals`
- **Practice:** new problem idea: `crc-verify` (detect corrupted blocks by comparing checksums)
- **Labs:** idea: a set of disks where the learner fails drives and sees whether data survives under replication or erasure coding
- **Notation:** $(k, m)$ erasure code, overhead $\frac{k + m}{k}$
- **Length:** 25 min

---

## Module 10: Running systems in production

Module slug: `running-in-production`. Goal: run systems that stay up and recover when they do not.

#### 10.1 `observability` — Observability: logs, metrics and traces
- **Objective:** Instrument distributed systems with structured logs, metrics and traces, choose what to measure, and use the signals together to debug production issues.
- **Concepts:** structured logging; metric types (counters, gauges, histograms); cardinality limits; golden signals; distributed tracing and context propagation; sampling; dashboards versus alerts.
- **Prerequisites:** `durability-and-integrity`
- **Practice:** none
- **Labs:** idea: a trace waterfall for a slow request where the learner finds the culprit span
- **Notation:** none new
- **Length:** 25 min

#### 10.2 `slos-and-incident-response` — SLOs, error budgets and incident response
- **Objective:** Define service-level indicators and objectives, manage error budgets, alert on burn rates, and run incidents and blameless post-incident reviews.
- **Concepts:** SLIs and SLOs; error budgets and policies; burn-rate alerting; on-call practices; incident roles and communication; mitigation before diagnosis; post-incident reviews and follow-ups.
- **Prerequisites:** `observability`
- **Practice:** new problem idea: `error-budget-burn` (remaining budget and burn rate from request counts)
- **Labs:** idea: an error-budget chart with incidents where the learner sets alert thresholds
- **Notation:** burn rate
- **Length:** 25 min

#### 10.3 `safe-change-and-migrations` — Shipping change without outages
- **Objective:** Ship changes safely with progressive rollouts, feature flags and fast rollback, and migrate data and traffic between systems, including draining reads from a monolith to a new service without code edits.
- **Concepts:** canary and progressive rollouts; blue-green deployments; feature flags; rollback plans; dual writes and their hazards; shadow reads and comparison; traffic shifting through proxies; database migration runbooks.
- **Prerequisites:** `slos-and-incident-response`, `online-schema-changes`
- **Practice:** none
- **Labs:** idea: a rollout dial with error metrics where the learner decides when to advance or roll back
- **Notation:** none new
- **Length:** 30 min

#### 10.4 `backups-and-disaster-recovery` — Backups and disaster recovery
- **Objective:** Design backups that actually restore, set recovery point and recovery time objectives, and plan multi-region disaster recovery from backup-and-restore to active-active.
- **Concepts:** full, incremental and point-in-time backups; restore testing; RPO and RTO; backup isolation from production credentials; disaster recovery tiers; multi-region failover; game days.
- **Prerequisites:** `safe-change-and-migrations`
- **Practice:** none
- **Labs:** idea: a disaster scenario where the learner picks a DR tier and sees data lost and downtime
- **Notation:** RPO, RTO
- **Length:** 25 min

#### 10.5 `security-privacy-and-multitenancy` — Security, privacy and multi-tenancy
- **Objective:** Apply authentication, authorisation, encryption and abuse prevention to a design, implement data retention and deletion for privacy, and isolate tenants in shared infrastructure.
- **Concepts:** authentication and session tokens; authorisation models; encryption in transit and at rest; secrets management; abuse and fraud prevention; data minimisation, retention and verified deletion; tenant isolation models (shared, pooled, siloed); noisy neighbours.
- **Prerequisites:** `backups-and-disaster-recovery`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 30 min

---

## Module 11: Keyword search

Module slug: `keyword-search`. Goal: build keyword search systems from index to ranking.

#### 11.1 `inverted-indexes` — Inverted indexes
- **Objective:** Build an inverted index with posting lists, answer boolean queries by intersecting postings, and speed queries with stop-word handling, tiered indexes and champion lists.
- **Concepts:** tokenisation and normalisation for search; posting lists; boolean query evaluation; posting list intersection and skip pointers; compression in outline; stop words; tiered indexes and champion lists.
- **Prerequisites:** `security-privacy-and-multitenancy`
- **Practice:** new problem idea: `posting-intersect` (intersect sorted posting lists)
- **Labs:** idea: documents indexed live into posting lists, with a boolean query traced through them
- **Notation:** none new
- **Length:** 25 min

#### 11.2 `relevance-ranking` — Ranking with TF-IDF and BM25
- **Objective:** Score documents by term frequency and inverse document frequency, implement BM25 with length normalisation, and tune its parameters.
- **Concepts:** term frequency; inverse document frequency; vector-space scoring; BM25 saturation and length normalisation; parameters $k_1$ and $b$; field weighting.
- **Prerequisites:** `inverted-indexes`, `mathematics-for-machine-learning/exp-log-and-sigmoid`
- **Practice:** new problem idea: `bm25-score` (BM25 scores for documents and a query)
- **Labs:** idea: a query against a small corpus with sliders for BM25 parameters and live re-ranking
- **Notation:** $\operatorname{idf}(t) = \log\frac{N - n_t + 0.5}{n_t + 0.5}$, $k_1$, $b$
- **Length:** 25 min

#### 11.3 `query-processing-and-relevance` — Query understanding, feedback and evaluation
- **Objective:** Process queries with normalisation, expansion and relaxation, learn from click and dwell signals, and evaluate search quality offline and online.
- **Concepts:** query parsing and normalisation; synonyms and expansion; query relaxation without losing precision; click models and position bias; learning to rank in outline; precision and recall at k, mean reciprocal rank, NDCG; online interleaving tests.
- **Prerequisites:** `relevance-ranking`, `machine-learning-fundamentals/recommender-basics`
- **Practice:** new problem idea: `mean-reciprocal-rank` (MRR over a set of ranked result lists)
- **Labs:** none
- **Notation:** MRR, NDCG@$k$
- **Length:** 25 min

#### 11.4 `search-infrastructure` — Crawling, indexing pipelines and index sharding
- **Objective:** Build the pipeline that feeds a search index, from crawling and change capture to index updates, and shard and replicate indexes for scale.
- **Concepts:** crawlers, politeness and frontier management; deduplication; change data capture into the index; near-real-time versus batch indexing; document versus term sharding; replicas and query routing; reindexing without downtime.
- **Prerequisites:** `query-processing-and-relevance`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 11.5 `search-features` — Autocomplete, spelling correction and related searches
- **Objective:** Build autocomplete with prefix structures and popularity ranking, correct misspellings with edit distance and noisy-channel models, and add related and recent searches.
- **Concepts:** tries and prefix indexes; top-k completions; edit distance; candidate generation and ranking for spelling correction; query logs for related searches; per-user recent searches and privacy.
- **Prerequisites:** `search-infrastructure`
- **Practice:** new problem idea: `edit-distance` (Levenshtein distance between two strings)
- **Labs:** idea: typing into a box with live trie traversal and ranked completions
- **Notation:** none new
- **Length:** 25 min

---

## Module 12: Analytics and probabilistic data structures

Module slug: `probabilistic-counting`. Goal: count, rank and summarise huge event streams with bounded memory.

#### 12.1 `counting-at-scale` — Counting views, impressions and reactions
- **Objective:** Count high-volume events such as views, impressions and live reactions accurately enough and cheaply, using sharded counters, bucketed time windows and derived aggregates.
- **Concepts:** raw events versus derived analytics; sharded counters; batching increments; bucketed time-window aggregation; late and duplicate events; exactly-once versus approximate counting; live reaction streams.
- **Prerequisites:** `search-features`
- **Practice:** new problem idea: `window-counts` (counts per fixed time bucket from timestamped events)
- **Labs:** idea: a live counter fed by a burst of events showing sharded counter contention and aggregation lag
- **Notation:** none new
- **Length:** 25 min

#### 12.2 `cardinality-and-frequency-sketches` — HyperLogLog and count-min sketches
- **Objective:** Estimate distinct counts with HyperLogLog and item frequencies with count-min sketches, find top-k heavy hitters, and merge sketches across machines.
- **Concepts:** cardinality estimation by leading zeros; HyperLogLog registers and error; mergeability; count-min sketch and overestimation bounds; heavy hitters with a heap; space-accuracy trade-offs.
- **Prerequisites:** `counting-at-scale`, `bloom-filters`
- **Practice:** new problem idea: `count-min` (update and query a count-min sketch with given hashes)
- **Labs:** `sketch-lab`
- **Notation:** standard error $\approx 1.04/\sqrt{m}$, $\varepsilon = e/w$, $\delta = e^{-d}$
- **Length:** 30 min

#### 12.3 `sampling-and-quantile-sketches` — Reservoir sampling and quantile sketches
- **Objective:** Keep a uniform sample of an unbounded stream with reservoir sampling, and estimate percentiles of streaming data with mergeable quantile sketches.
- **Concepts:** reservoir sampling and its correctness; weighted sampling in outline; quantile sketches with adaptive centroids; mergeable latency histograms; accuracy at the tails; streaming percentile dashboards.
- **Prerequisites:** `cardinality-and-frequency-sketches`, `mathematics-for-machine-learning/descriptive-statistics`
- **Practice:** new problem idea: `reservoir-sample` (reservoir sampling with a given sequence of random draws)
- **Labs:** `sketch-lab` (quantile mode)
- **Notation:** none new
- **Length:** 25 min

---

## Module 13: Domain patterns

Module slug: `domain-patterns`. Goal: know the recurring patterns of realtime, social, geospatial and media systems.

#### 13.1 `realtime-delivery` — Realtime connections at scale
- **Objective:** Push updates to clients with WebSockets, server-sent events or long polling, and scale persistent connections with connection gateways and pub-sub fan-out.
- **Concepts:** polling, long polling, server-sent events, WebSockets; connection gateways; presence; pub-sub backplanes; reconnection and resumption; connection limits per host; mobile push notifications.
- **Prerequisites:** `sampling-and-quantile-sketches`
- **Practice:** none
- **Labs:** idea: a message published once and delivered to clients across several gateway nodes
- **Notation:** none new
- **Length:** 25 min

#### 13.2 `social-graphs-and-feeds` — Social graphs and feeds
- **Objective:** Model follow graphs, reactions, hashtags and tags, generate feeds by push, pull or hybrid strategies, and maintain unread counters efficiently.
- **Concepts:** follow graphs as adjacency lists; when a graph database is unnecessary; reaction and like modelling; hashtag extraction and tag stores; feed generation strategies and celebrity accounts; ranking feeds; unread and new-sender counters; photo tags stored in relative coordinates; live commentary threads.
- **Prerequisites:** `realtime-delivery`
- **Practice:** new problem idea: `merge-feeds` (k-way merge of time-sorted follower timelines)
- **Labs:** idea: a follower graph where the learner switches push, pull and hybrid modes and sees write and read costs
- **Notation:** none new
- **Length:** 30 min

#### 13.3 `geospatial-indexing` — Geospatial indexing
- **Objective:** Find nearby items with geohashes, hierarchical cell systems and in-memory geo indexes, and test whether points lie inside geofences with ray casting.
- **Concepts:** latitude and longitude; distance on a sphere; geohash encoding and prefix search; neighbouring cells; hierarchical hexagonal and spherical cell systems; quadtrees; in-memory geo indexes for hot paths; point-in-polygon with ray casting.
- **Prerequisites:** `social-graphs-and-feeds`
- **Practice:** new problem idea: `geohash-encode` (geohash of a point to a given precision); new problem idea: `point-in-polygon` (ray-casting test)
- **Labs:** `geohash-grid`
- **Notation:** haversine distance
- **Length:** 30 min

#### 13.4 `media-pipelines-and-cdns` — Media uploads, processing and delivery
- **Objective:** Upload large files directly to object storage with signed URLs and multipart uploads, process images and videos in pipelines, and deliver them through CDNs with adaptive bitrate streaming and access control.
- **Concepts:** pre-signed upload URLs; multipart and resumable uploads; image resizing on demand and avatar services; video transcoding ladders; segmenting and adaptive bitrate; CDN caching and placement; signed delivery URLs and DRM in outline; live streaming latency and real-time protocols.
- **Prerequisites:** `geospatial-indexing`
- **Practice:** none
- **Labs:** idea: a bandwidth trace driving an adaptive-bitrate player that switches renditions
- **Notation:** none new
- **Length:** 30 min

#### 13.5 `file-sync-and-content-addressing` — File sync and content addressing
- **Objective:** Synchronise files across devices by splitting them into blocks, addressing blocks by hash, versioning files as block lists, and resolving conflicts.
- **Concepts:** fixed-size and content-defined chunking; content addressing with hashes; deduplication; file versions as ordered block-hash lists; delta sync; conflict detection and resolution; metadata versus block storage.
- **Prerequisites:** `media-pipelines-and-cdns`
- **Practice:** new problem idea: `block-diff` (blocks to upload given old and new block-hash lists)
- **Labs:** idea: editing a file and seeing which blocks change and need upload
- **Notation:** none new
- **Length:** 25 min

---

## Module 14: Design builds

Module slug: `design-builds`. Goal: apply the building blocks to complete designs. Each build follows the same arc: requirements, estimates, API, data model, high-level design, deep dives on the two hardest parts, failure analysis and cost.

#### 14.1 `design-short-link-service` — Build: a short-link service
- **Objective:** Design a service that shortens links and redirects at high read volume, first on one machine and then at global scale.
- **Concepts:** ID generation and encoding; read-heavy caching; redirect status codes; analytics on clicks; abuse prevention; scaling from one machine to many regions.
- **Prerequisites:** `file-sync-and-content-addressing`
- **Practice:** new problem idea: `base62-encode` (encode and decode integer ids in base 62)
- **Labs:** `capacity-estimator`
- **Notation:** none new
- **Length:** 40 min

#### 14.2 `design-notification-system` — Build: multi-channel notifications
- **Objective:** Design a system that sends notifications across push, email and SMS from product events, with user preferences, rate limits, retries and a rule engine for triggers.
- **Concepts:** event intake; rule evaluation for triggers; templates and localisation; preferences and quiet hours; channel providers; retries and deduplication; delivery tracking.
- **Prerequisites:** `design-short-link-service`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 40 min

#### 14.3 `design-chat-system` — Build: a messaging app
- **Objective:** Design one-to-one and group messaging with delivery receipts, presence, ordering, offline sync and message storage at scale.
- **Concepts:** connection gateways; message ordering per conversation; delivery and read receipts; offline sync with cursors; group fan-out; message storage partitioned by conversation and time; end-to-end encryption in outline.
- **Prerequisites:** `design-notification-system`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 45 min

#### 14.4 `design-photo-feed` — Build: a photo-sharing feed
- **Objective:** Design a photo-sharing service with uploads, a follow graph, a ranked home feed, likes and comments.
- **Concepts:** media upload path; follow graph storage; hybrid feed generation; ranking signals; counters for likes; comment threads; CDN delivery.
- **Prerequisites:** `design-chat-system`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 45 min

#### 14.5 `design-ticket-booking` — Build: ticket booking and product listings
- **Objective:** Design a booking system for events with seat holds, payment windows and fairness under a rush, together with the product listing and search pages that feed it.
- **Concepts:** inventory modelling; temporary holds with expiry; preventing double booking; virtual waiting rooms; listing pages with caching; consistency between listing and checkout.
- **Prerequisites:** `design-photo-feed`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 45 min

#### 14.6 `design-payment-system` — Build: payments and a ledger
- **Objective:** Design a payment flow with a double-entry ledger, idempotent API calls, integration with external processors, and reconciliation.
- **Concepts:** double-entry ledgers; payment state machines; idempotency keys; external processor callbacks; reconciliation jobs; exactly-once illusions; auditability and compliance.
- **Prerequisites:** `design-ticket-booking`
- **Practice:** new problem idea: `ledger-balance` (validate that double-entry transactions balance and compute account totals)
- **Labs:** none
- **Notation:** none new
- **Length:** 45 min

#### 14.7 `design-search-service` — Build: catalogue search
- **Objective:** Design a search service for a product catalogue or document corpus, from indexing pipeline to ranking, autocomplete and evaluation.
- **Concepts:** indexing pipeline; index sharding and replication; query path latency budget; ranking and personalisation; autocomplete; relevance evaluation; freshness.
- **Prerequisites:** `design-payment-system`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 45 min

#### 14.8 `design-recommendation-service` — Build: a recommendation service
- **Objective:** Design a recommendation system with candidate generation, ranking and filtering of already-seen items, and an offline-online training and serving loop.
- **Concepts:** candidate generation (collaborative, content-based, embedding retrieval); ranking models; seen-item filtering with Bloom filters or exact sets; feature stores; online experiments; feedback loops.
- **Prerequisites:** `design-search-service`, `machine-learning-fundamentals/recommender-basics`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 45 min

#### 14.9 `design-ride-matching` — Build: nearby search and ride matching
- **Objective:** Design a ride-hailing backend that tracks driver locations, finds nearby drivers, matches riders and drivers, and handles surges.
- **Concepts:** high-frequency location updates; geospatial indexes; matching algorithms; dispatch state machines; surge handling; geofenced regions.
- **Prerequisites:** `design-recommendation-service`
- **Practice:** none
- **Labs:** `geohash-grid`
- **Notation:** none new
- **Length:** 45 min

#### 14.10 `design-video-platform` — Build: video upload and streaming
- **Objective:** Design a video upload and streaming platform with transcoding, adaptive streaming, view counting and recommendations.
- **Concepts:** resumable uploads; transcoding pipeline; storage tiers for popular and long-tail videos; CDN strategy; view counting; content protection.
- **Prerequisites:** `design-ride-matching`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 45 min

#### 14.11 `design-file-sync-service` — Build: cross-device file sync
- **Objective:** Design a service that keeps files synchronised across devices with block-level deduplication, versioning, sharing and conflict handling.
- **Concepts:** block storage and metadata; change notification; delta sync; version history; sharing permissions; conflict copies.
- **Prerequisites:** `design-video-platform`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 45 min

#### 14.12 `design-collaborative-editor` — Build: real-time co-editing
- **Objective:** Design a real-time collaborative document editor that merges concurrent edits, shows presence and keeps history.
- **Concepts:** operational transformation and CRDTs in outline; server ordering; presence and cursors; offline edits; snapshots and history; permissions.
- **Prerequisites:** `design-file-sync-service`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 45 min

#### 14.13 `design-distributed-log` — Build: a distributed log
- **Objective:** Design a partitioned, replicated commit log with ordered partitions, consumer offsets, retention and compaction.
- **Concepts:** partitions and segments; leader and follower replicas; in-sync replicas and acknowledgements; consumer groups and offsets; retention and log compaction; throughput tuning.
- **Prerequisites:** `design-collaborative-editor`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 45 min

#### 14.14 `design-metrics-platform` — Build: a metrics and observability platform
- **Objective:** Design a platform that ingests metrics, logs and traces from many services, stores them cost-effectively and answers dashboard and alert queries.
- **Concepts:** ingestion pipelines; time-series storage and downsampling; label cardinality control; percentile aggregation with sketches; alert evaluation; retention tiers.
- **Prerequisites:** `design-distributed-log`
- **Practice:** none
- **Labs:** `sketch-lab`
- **Notation:** none new
- **Length:** 45 min

---

## Module 15: Case studies

Module slug: `case-studies`. Goal: learn from real systems and real failures, described from public sources.

#### 15.1 `case-leaderless-key-value-store` — Case study: a highly available leaderless key-value store
- **Objective:** Study a classic published design for an always-writable key-value store, and identify how consistent hashing, quorums, vector clocks, hinted handoff and anti-entropy fit together.
- **Concepts:** availability-first requirements; partitioning and replication on a ring; sloppy quorums and hinted handoff; versioning with vector clocks and client-side merges; Merkle-tree anti-entropy; lessons for modern stores.
- **Prerequisites:** `design-metrics-platform`, `replication`
- **Practice:** none
- **Labs:** `replication-quorum`
- **Notation:** none new
- **Length:** 35 min

#### 15.2 `case-idempotent-payment-apis` — Case study: idempotency keys in a payments API
- **Objective:** Study how a public payments API makes retries safe with client-supplied idempotency keys, and design the server-side storage and recovery logic.
- **Concepts:** network failure ambiguity; idempotency key lifecycle; storing request fingerprints and responses; atomic phases and recovery points; key expiry; client retry guidance.
- **Prerequisites:** `case-leaderless-key-value-store`
- **Practice:** none
- **Labs:** `timeout-and-retry-designer`
- **Notation:** none new
- **Length:** 30 min

#### 15.3 `case-message-storage-at-scale` — Case study: storing trillions of chat messages
- **Objective:** Study how a large chat service evolved its message storage across databases as volume grew, and the partitioning, hot-partition and compaction problems it met.
- **Concepts:** partitioning messages by channel and time bucket; hot partitions from busy channels; read amplification; garbage collection and compaction pauses; request coalescing services; migration strategy.
- **Prerequisites:** `case-idempotent-payment-apis`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 30 min

#### 15.4 `case-startup-architecture-evolution` — Case study: how a startup's architecture grows
- **Objective:** Trace how a fast-growing consumer app's architecture evolved from a single server to a sharded, cached, multi-service system, and identify which changes were forced by real limits.
- **Concepts:** starting simple; vertical scaling first; adding caches and replicas; sharding a relational database; moving media to object storage and CDNs; team and operational constraints; avoiding premature complexity.
- **Prerequisites:** `case-message-storage-at-scale`
- **Practice:** none
- **Labs:** `capacity-estimator`
- **Notation:** none new
- **Length:** 30 min

#### 15.5 `case-database-deletion-incident` — Case study: a production database deletion and failed backups
- **Objective:** Study a publicly documented incident in which a production database was accidentally deleted and several backup mechanisms failed, and derive the operational practices that would have limited the damage.
- **Concepts:** human error under pressure; untested backups; replication is not a backup; recovery time in practice; transparent incident communication; restore drills and access controls.
- **Prerequisites:** `case-startup-architecture-evolution`, `backups-and-disaster-recovery`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

<!-- prettier-ignore-end -->
