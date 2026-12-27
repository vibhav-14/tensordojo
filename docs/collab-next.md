# Your work queue

<!-- prettier-ignore-start -->

**Updated 2026-12-27. New rule: no algorithm puzzles, and Code Jam is cancelled (see lane C).** The work split has not changed. The maintainer now builds the whole app and nine of the courses. You build the rest of the content.

> **Stop any work on lane P** (the judge, the maths labs PR, the Library, the contest editor, the simulation engine, the redesign, contests). It is the maintainer's now. If you already changed something there, push it to a branch of its own and say so on the PR, so it isn't lost.

[`collaborating.md`](collaborating.md) has the general rules. This file is your to-do list and replaces every earlier version. The maintainer's list is [`maintainer-queue.md`](maintainer-queue.md), and [`remaining-work.md`](remaining-work.md) names everything that is left.

## How to work through it

There are four lanes. Keep **at most one open PR per lane**, and work in another lane while one waits for review.

| Lane | What | Start with |
|---|---|---|
| **A: system design** | `system-design` problems and simulators | A1, wave 3 part 2 |
| **B: courses** | five courses, 217 lessons | B1, Deep Learning Foundations module 1 |
| **C: problem bank** | databases, NLP and maths problems | C1, databases part 1 |
| **D: labs** | labs your lessons need | with the lesson that uses each |

**If you can only do one thing at a time, do B1 first.** Most other courses build on it.

Rules for every PR:
- Open it as a draft. Have a **fresh** agent, one that did not write the code, review it. Fix what it finds, put its verdict in the PR, then mark it ready.
- CI must be green. The maintainer merges; never merge your own PR.
- Commits carry no `Co-Authored-By` or "generated with" lines.
- Never name or copy another learning platform in code, content or commits. Openly licensed questions published by a company itself are allowed: see "Questions published by companies" in [`content/README.md`](../content/README.md). Such a problem names its company in `problem.yaml` (`company: Microsoft`), so learners can find it with the company filter. The validator then also requires the `## Source` section.

## Lane A: system design

The specs are in [`collab-system-design.md`](collab-system-design.md).

- [ ] **A1.** Wave 3, part 2: `context-window-fit`, `max-concurrent-requests`, `hotspot-zones`, `fare-calculator`. Branch `content/sd-wave3-2`.
- [ ] **A2.** Wave 4, cloud storage (8 problems). Branch `content/sd-cloud-storage`.
- [ ] **A3.** Wave 4, cloud networking (10 problems, in two PRs). Branch `content/sd-cloud-networking-1` and `-2`.
- [ ] **A4.** The first simulator, `sd-queueing-simulator`. Branch `content/sd-sim-queueing`.
- [ ] **A5.** The rest of wave 4, one track per PR: compute, observability, data pipelines, platform, distributed systems.
- [ ] **A6.** Wave 5, one app per PR, and the next simulators (`sd-llm-serving-simulator`, `sd-dispatch-map`).
- [ ] Add each merged problem to `content/study-plans/system-design-in-practice.yaml`.

## Lane B: courses

217 lessons are yours. One module per PR, in the order of each syllabus in [`syllabus/`](syllabus/). Finish a course's prerequisites first; the syllabus lists them for every lesson.

| Order | Course | Lessons left | Start at | Branch prefix |
|---|---|---|---|---|
| **B1** | Deep Learning Foundations | 44 | module 1, `tensors-and-frameworks`, with the course setup | `content/dlf-` |
| **B2** | Transformers and Language Models | 45 | module 1 | `content/tlm-` |
| **B3** | System Design Fundamentals | 79 | module 2 (module 1 is merged) | `content/sdf-` |
| **B4** | Reinforcement Learning | 19 | module 1 | `content/rl-` |
| **B5** | AI Research Methods | 30 | module 1 | `content/arm-` |

- **The maintainer's courses, so don't start them:** Inference Engineering, Production AI Systems, ML Engineering and MLOps, and all six robotics courses.
- **Small fix, any time:** the reading times in the syllabus for the first module of System Design Fundamentals no longer match the finished lessons. Update the syllabus.
- **Roadmaps:** when their courses are far enough along, add From NumPy to transformers, Language model engineer and Research engineer, from [`syllabus/roadmaps.md`](syllabus/roadmaps.md).

**B6. Readings.** The format is in `content/README.md`, under "Readings". Give every lesson in your five courses, and in the two finished ones (Mathematics for ML and Machine Learning Fundamentals), a "Go deeper" list, one course per PR on `content/readings-<course>`. Follow `workflow.md`, Phase C additions, part 1. Open every source and check that it exists, that the chapter covers the topic, and that the link is a legal, official copy. Never cite from memory.

## Lane C: problem bank

The AI infrastructure and production ML problems are finished. One PR per row, about 5 problems each. Use the quality bar in `collab-system-design.md`, sections 1 and 4.

| # | Job | Branch |
|---|---|---|
| **C1** | Databases 1: `btree-page-split`, `wal-replay`, `hash-join`, `sort-merge-join`, `deadlock-detect` | `content/pb-databases-1` |
| **C2** | Databases 2: `mvcc-visibility`, `isolation-anomaly`, `strict-2pl-schedule`, `query-plan-cost`, `cardinality-estimate` | `content/pb-databases-2` |
| **C3** | Databases 3: `connection-pool-sim`, `replication-lag`, `resharding-moves`, `bloom-filter`, `log-kv-compact` | `content/pb-databases-3` |
| **C4** | Databases 4: `sstable-merge`, `keyset-page`, `binary-record-lookup`, `partition-map-route`, `crc-verify` | `content/pb-databases-4` |
| **C5** | Maths problems, one PR per maths module | `content/pb-maths-<module>` |
| **C6** | The new-problem ideas in the syllabi of your lane B courses, one module per PR | `content/pb-<course>-<n>` |
| **C7** | NLP problems, from Microsoft's openly licensed AI course where it has a suitable exercise | `content/pb-nlp-<n>` |

### What a problem may be about (new rule, 2026-12-27)

**Only four areas: backend and data engineering, system design, AI and machine learning, and NLP.** No traditional algorithm puzzles: no contest questions, and nothing whose only point is a data structure or a trick. The full rule is "What belongs in the catalogue" in [`content/README.md`](../content/README.md).

- **Code Jam is cancelled.** Please don't open a PR for `content/pb-code-jam-1`. The Kick Start questions, including `gbus-count` and `team-training`, are removed from `main`, so `content/remove-team-training` isn't needed either.
- **Give syllabus ideas a real setting (C6).** For example, `edit-distance` belongs in spelling correction and `dag-order` in workflow scheduling. If an idea has no such setting, skip it.
- **Do C1 to C4 first.** The database problems are exactly what we want more of.

### NLP problems (C7)

- **Source:** [`microsoft/AI-For-Beginners`](https://github.com/microsoft/AI-For-Beginners), folder `lessons/5-NLP` (MIT licence). Follow "Questions published by companies" in [`content/README.md`](../content/README.md). For a finished example, look at [`early-stopping`](../content/problems/early-stopping).
- **Topics:** TF-IDF, skip-gram and CBOW training pairs, negative sampling, entity spans from BIO tags, and BLEU and ROUGE.
- **Build each problem once.** Where a syllabus already names one, use its slug: `rnn-forward`, `lstm-cell`, `bigram-perplexity` and `causal-mask` come with their lessons (C6).
- About 5 problems per PR. Each is one small NumPy or plain Python function with the usual hidden tests.
- Check that `main` has no problem on the same idea first. `bpe-encode`, `multinomial-naive-bayes`, `chunk-text`, `reciprocal-rank-fusion` and `redact-emails` already exist.
- Where the course only explains a topic and has no exercise, write an original problem and don't name a company.

### Database specs (tag `databases`, 20 problems)

| Slug | Difficulty | What the function does |
|---|---|---|
| `btree-page-split` | medium | Insert keys into B+ tree leaf pages of capacity m. Return the leaf pages and separator keys after every split. |
| `wal-replay` | medium | Replay a write-ahead log of begin, write, commit and abort records after a crash. Return the committed key-value state. |
| `mvcc-visibility` | hard | **sim**. Under snapshot isolation, return which version of each row every transaction sees, from begin and commit timestamps and the version chains. |
| `isolation-anomaly` | medium | Classify a schedule of reads and writes as having a lost update, dirty read, non-repeatable read or write skew, or none. |
| `deadlock-detect` | medium | Build the wait-for graph from lock requests. Return the cycles and the victim (the youngest transaction, ties by id). |
| `strict-2pl-schedule` | hard | **sim**. Simulate strict two-phase locking over operation requests. Return grants, waits and the commit order. |
| `hash-join` | easy | An inner equi-join of two tables using a hash table on the smaller side. Return the rows in the stated order. |
| `sort-merge-join` | medium | A sort-merge equi-join that handles duplicate keys on both sides. |
| `query-plan-cost` | medium | Choose a sequential scan or an index scan from table statistics, predicate selectivity and stated cost constants. Return the plan and its cost. |
| `cardinality-estimate` | medium | Estimate the rows a predicate returns from an equi-depth histogram, using a stated rule for partial buckets. |
| `connection-pool-sim` | medium | **sim**. A database connection pool with a maximum size and an acquire timeout over timestamped requests. Return each request's wait or timeout. |
| `replication-lag` | easy | Lag per replica in log positions and seconds, from primary and replica positions and timestamps. |
| `resharding-moves` | medium | Keys that move when going from n to n+1 shards, under modulo hashing and under a consistent-hash ring (hash given). |
| `bloom-filter` | easy | Insert and query keys in a Bloom filter with the given hash functions. Report false positives against a ground-truth set. |
| `log-kv-compact` | easy | Compact a log of puts and deletes into the live entries, keeping the newest value for each key. |
| `sstable-merge` | medium | Merge sorted runs, keeping the newest value per key and dropping tombstones at the last level. |
| `keyset-page` | easy | The next page of rows after a cursor, sorted by two keys (keyset pagination). |
| `binary-record-lookup` | medium | Binary search over fixed-width sorted records in a byte buffer. |
| `partition-map-route` | easy | Find the partition and server for each key from a range-partition map. |
| `crc-verify` | easy | Detect corrupted blocks by comparing stored checksums with ones computed by a stated simple checksum. |

### Maths specs (53 problems)

The maths course is complete, but its practice problems were never built. They are yours now. Each lesson in `docs/syllabus/mathematics-for-machine-learning.md` names the problem idea it wants; the slugs are below. When one of your problems merges, also add its slug to the `problems:` list of the maths lesson that names it. That one-line front-matter edit in the maths course is allowed for this lane only. Use one PR per maths module's worth of problems, on a branch named `content/pb-maths-<module>`. Use topic tags (`linear-algebra`, `probability`, `optimization`, `calculus`, `statistics`, `information-theory`) plus `maths`. Difficulty is your call, following the catalogue's style.

| Slug | What the function does (from the maths syllabus) |
|---|---|
| `unique-labels` | return the sorted set of distinct class labels in a dataset and its size |
| `points-in-region` | count the points satisfying a linear inequality |
| `mask-combine` | combine boolean feature masks with and, or and not |
| `hyperparameter-grid` | enumerate every combination from lists of options |
| `compose-pipeline` | apply a list of element-wise functions in order |
| `row-argmax` | row-wise argmax with lowest-index tie-breaking |
| `truth-table` | enumerate a formula's truth table over n variables |
| `linear-combination` | compute a weighted sum of vectors |
| `l2-normalize-rows` | normalise each row to unit length, guarding zero rows |
| `matvec` | matrix-vector product without NumPy's matmul |
| `matmul-naive` | triple-loop matrix product with shape checking |
| `trace-and-frobenius` | compute both for a square matrix |
| `einsum-batched-matmul` | implement a batched matrix product from an einsum spec |
| `rref` | reduced row echelon form with partial pivoting and a tolerance |
| `rotate-points` | rotate 2D points by an angle with a rotation matrix |
| `determinant-by-elimination` | determinant via row reduction, tracking swaps |
| `inverse-2x2` | inverse of a 2x2 matrix or an error for a singular one |
| `triangular-solve` | forward substitution for a lower-triangular system |
| `affine-layer` | compute $\mathbf{X}\mathbf{W}^\top + \mathbf{b}$ for a batch |
| `matrix-rank` | rank via elimination with a numerical tolerance |
| `is-orthogonal` | check $\mathbf{Q}^\top\mathbf{Q} \approx \mathbf{I}$ within a tolerance |
| `project-onto-line` | project rows of a matrix onto a direction |
| `gram-schmidt` | orthonormalise columns, skipping dependent ones |
| `eigen-2x2` | eigenvalues of a 2x2 matrix, real or complex |
| `power-iteration` | dominant eigenpair to a tolerance |
| `stationary-distribution` | stationary vector of a small transition matrix |
| `rank-k-approx` | best rank-k approximation and its Frobenius error |
| `pca-project` | project centred data onto the top k components |
| `cholesky` | Cholesky factor or an error when not positive definite |
| `condition-number` | spectral condition number via singular values |
| `finite-difference` | central-difference derivative estimate |
| `taylor-exp` | Taylor approximation of exp to n terms and its error |
| `trapezoid-integral` | trapezoid-rule integral of sampled values |
| `ema` | exponential moving average with optional bias correction |
| `scalar-autodiff` | a tiny reverse-mode autodiff for add, multiply and tanh |
| `momentum-step` | one SGD-with-momentum update |
| `adam-step` | one Adam update with bias correction |
| `newton-root` | Newton's method for a scalar root with a tolerance |
| `soft-threshold` | element-wise soft-thresholding operator |
| `n-choose-k` | exact binomial coefficients without overflow |
| `posterior-update` | posterior over discrete hypotheses after a sequence of observations |
| `inverse-cdf-sample` | map uniform samples to exponential samples |
| `marginals-from-joint` | row and column marginals and a conditional from a joint table |
| `importance-sampling-estimate` | weighted estimate of an expectation from proposal samples |
| `metropolis-step` | one Metropolis step for a 1D target with a fixed random draw |
| `wilson-interval` | Wilson score interval for an accuracy estimate |
| `bootstrap-ci` | percentile bootstrap interval with a seeded generator |
| `permutation-test` | two-sample permutation p-value with a seeded generator |
| `entropy` | entropy of each row of a probability matrix, handling zeros |
| `kl-divergence` | KL between discrete distributions with zero handling |
| `mutual-information` | mutual information from a joint count table |
| `perplexity` | perplexity from per-token log-probabilities |
| `wasserstein-1d` | 1D earth mover's distance between two equal-size samples |

## Lane D: labs

[`syllabus/labs.md`](syllabus/labs.md) maps every lab to the lessons that use it. The 36 maths, deep learning, transformer, reinforcement learning, research methods and system design labs are yours. Build one when you write its lesson. Start new keys with the course prefix, for example `dlf-…`. The robotics simulations are the maintainer's.

What each lab needs:
- A pure `<key>-math.ts` model with unit tests, and a component. Follow `set-operations.tsx` and `matrix-transform-2d.tsx` in `apps/web/components/visualizations/`.
- One entry in `registry.ts` and one at the end of `content/labs/labs.yaml`. The next free position is 17.
- Keyboard use, `useAnnouncer` for spoken updates, passing accessibility checks in light and dark, no sideways scroll at 360 px, and no animation when reduced motion is preferred.
- A place in the accessibility and 360 px lists in `apps/web/e2e/labs.spec.ts`.

## Mistakes the reviews keep finding: check these before every PR

1. **The statement contradicts the solution** somewhere small, such as an edge-case sentence. Re-read every "no…" or "never…" sentence against `solution.py`.
2. **A test name claims to catch a mistake the test can't catch.** For each "wrong approach" test, make sure the wrong implementation actually fails it.
3. **Hidden tests miss the common half-fix** for the classic bug. Think "what would a nearly-right solution do?" and add a case that only the fully right one passes.
4. **Rules sit under `## Output`.** Put rules in `## Rules` or `## Formula`. `## Output` describes the return value only.
5. **Symbols are listed in `notation:` but never appear in the body.** List only the symbols the text really uses.
6. **Statement examples don't match the generated tests.** Copy the examples from `tests.json` after running `gen_expected.py`.
7. **Reading times run long** for the word count: about 200 words a minute plus time for the maths.
8. **Famous textbook numbers get reused,** like the kidney-stone table or the classic geohash example. Always invent your own.
9. **Integer inputs hide a floating-point pitfall,** because int64 stays exact. Use non-integer inputs in those tests.

## A starting prompt for your agent

> Read docs/collaborating.md, then docs/collab-next.md. The work is split again: we do lanes A, B, C and D there, and the maintainer does the app and the other courses. Do not touch the PRs or branches in docs/maintainer-queue.md; if we have unpushed work on one of them, push it to a separate branch and tell the maintainer. Start with B1, module 1 of Deep Learning Foundations. While a PR waits for review, work in another lane, with at most one open PR per lane. For each item: branch from a fresh main; do the work; run the checks in docs/collaborating.md section 5; have a fresh agent review the diff; fix every blocker and should-fix item; commit with no AI attribution lines; push; and open a DRAFT PR with the review verdict. Mark it ready when CI is green. Never merge your own PR.

<!-- prettier-ignore-end -->
