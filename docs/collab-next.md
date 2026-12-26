# Your work queue

<!-- prettier-ignore-start -->

The ordered to-do list for the collaborator. Work from the top. When you finish an item, tick it in your PR description; the maintainer updates this file as items merge. The rules are unchanged: [`collaborating.md`](collaborating.md) has the general ones, and [`collab-system-design.md`](collab-system-design.md) has the system design track.

## Do these next (updated 2026-12-10)

## Right now (2026-12-25): your next moves

**Merged since the last update:** #16 (evaluation), #18 (labs 2), #22 (production ML 1), #23 (System Design in Practice). Nice work: #22 needed no fixes at all.

1. **Finish [#24](https://github.com/vibhav-14/tensordojo/pull/24) (unsupervised learning).** There is one fix: add `norm-l2` and `expectation` to the `notation:` lists named in the review. Then mark it ready.
2. **Open one PR in each lane now (four at once):**

| Lane | Open now | Branch |
|---|---|---|
| A | **Wave 3, part 1:** `hash-ring-lookup`, `capacity-estimate`, `partition-skew`, `power-of-two-choices` | `content/sd-wave3-1` |
| B | **MLF module 6, structured data**, with `lag-features` and `ndcg-at-k`. **This finishes ML Fundamentals.** | `content/mlf-m06-structured-data` |
| C | **Production ML, part 2:** `cascade-route`, `self-host-breakeven`, `cohens-kappa`, `population-stability-index`, `group-metrics`, `redact-emails`, `schema-check` | `content/pb-production-2` |
| D | **Labs, part 3:** `pca-projector`, `threshold-and-roc`. Then embed `gaussian-ellipse` (mixture mode, if you add one) and `pca-projector` in the module 5 lessons that want them. | `content/labs-3` |

3. **When those merge, the next batch:**
   - **A:** wave 3 part 2, then wave 4 cloud storage (8 problems), then cloud networking (10 problems), then the `sd-queueing-simulator`.
   - **B:** Deep Learning Foundations, starting with course setup plus module 1 (`tensors-and-frameworks`), then modules 2 and 3.
   - **C:** databases parts 1 to 4 (20 problems), then maths problems part 1 (C5).
   - **D:** `dlf-*` labs for your Deep Learning Foundations lessons as you write them.

**20 of your PRs** are merged so far. Keep the same habits: open drafts, run the wrong approach yourself, check the notation in both directions, and leave the merging to the maintainer.

**Status (2026-12-14).** 14 of your PRs are merged (#1–#14). #15–#18 are drafts in review; the maintainer merged `main` into them, so CI should go green. Below is everything still on your list, **in order per lane**. Keep at most one open PR per lane (four at a time), and never merge your own.

### First: follow-ups owed from post-merge reviews (small; do these first)

| PR | Branch | What (details are in the review comment on the merged PR) |
|---|---|---|
| #11 | `content/sd-apps-2-fixes` | `trip-eta`: a three-parallel-roads hidden test (fastest in the middle). `rider-assignment` test-8: rename it. |
| #12 | `content/mlf-m03-fixes` | `rbf-kernel-matrix` test-5: non-integer coordinates. `hinge-loss` tag: `optimization`. Rename hinge-loss test-9. `boosting-residuals` test-10: an asymmetric leaf. |
| #14 | `content/labs-1-fixes` | Swap `aria-live` for `useAnnouncer`/`LiveStatus`. Add both labs to `A11Y_PAGES` and the 360 px list in `labs.spec.ts`. A noise-free fit test. Seed scrambling, the bias caption and the test-file layout. |

You may combine all three into one PR if you prefer, on branch `content/review-followups-1`.

### The queue

| # | Lane | Job | Branch |
|---|---|---|---|
| 1 | A | **Study plan** `system-design-in-practice.yaml` covering every merged system-design problem | `content/sd-study-plan` |
| 2 | A | **Wave 3, part 1:** `hash-ring-lookup`, `capacity-estimate`, `partition-skew`, `power-of-two-choices` | `content/sd-wave3-1` |
| 3 | A | **Wave 3, part 2:** `context-window-fit`, `max-concurrent-requests`, `hotspot-zones`, `fare-calculator` | `content/sd-wave3-2` |
| 4 | A | **Wave 4, cloud storage:** the 8 problems in that table of `collab-system-design.md` | `content/sd-cloud-storage` |
| 5 | A | **Wave 4, cloud networking:** the 10 problems | `content/sd-cloud-networking` (two PRs of 5 is fine) |
| 6 | A | **The first simulator:** `sd-queueing-simulator` (section 3 of `collab-system-design.md`) | `content/sd-sim-queueing` |
| 7 | B | **MLF module 5:** unsupervised learning, plus `kmeans-step`, `gmm-responsibilities`, `zscore-outliers` | `content/mlf-m05-unsupervised-learning` |
| 8 | B | **MLF module 6:** structured data, plus `lag-features`, `ndcg-at-k`. **This completes ML Fundamentals.** | `content/mlf-m06-structured-data` |
| 9 | B | **Deep Learning Foundations: course setup plus module 1** (`tensors-and-frameworks`), with its problems | `content/dlf-m01-tensors-and-frameworks` |
| 10 | B | **DLF module 2** (`networks-by-hand`) | `content/dlf-m02-networks-by-hand` |
| 11 | B | **DLF module 3** (`training-craft`) | `content/dlf-m03-training-craft` |
| 12 | C | **Production ML, part 1:** `chunk-text`, `fit-context`, `recall-at-k`, `reciprocal-rank-fusion`, `product-quantize` | `content/pb-production-1` |
| 13 | C | **Production ML, part 2:** `cascade-route`, `self-host-breakeven`, `cohens-kappa`, `population-stability-index`, `group-metrics`, `redact-emails`, `schema-check` | `content/pb-production-2` |
| 14 | C | **Databases, part 1:** `btree-page-split`, `wal-replay`, `hash-join`, `sort-merge-join`, `deadlock-detect` | `content/pb-databases-1` |
| 15 | C | **Databases, part 2:** `mvcc-visibility`, `isolation-anomaly`, `strict-2pl-schedule`, `query-plan-cost`, `cardinality-estimate` | `content/pb-databases-2` |
| 16 | C | **Databases, part 3:** `connection-pool-sim`, `replication-lag`, `resharding-moves`, `bloom-filter`, `log-kv-compact` | `content/pb-databases-3` |
| 17 | C | **Databases, part 4:** `sstable-merge`, `keyset-page`, `binary-record-lookup`, `partition-map-route`, `crc-verify` | `content/pb-databases-4` |
| 18 | C | **Maths problems (C5), part 1:** the 8 problems for maths modules 1–2 (language of mathematics, arrays and tensors) | `content/pb-maths-1` |
| 19 | D | **Labs, part 3:** `pca-projector`, `threshold-and-roc` | `content/labs-3` |

After this queue:
- **Lane A:** the rest of wave 4 (compute, observability, data pipelines, platform, distributed systems) and wave 5, plus the next simulators (`sd-llm-serving-simulator`, `sd-dispatch-map`).
- **Lane B:** DLF modules 4–7, then Transformers and Language Models.
- **Lane C:** the rest of the maths problems (C5) and C4.
- **Lane D:** labs for your DLF lessons as you write them. Every new lab key starts with your course prefix, for example `dlf-…`. Record each key in the PR, then follow the lane D rules.

### Things the reviews keep catching (read before each PR)

1. A test named after a mistake that the mistake still passes. **Run the wrong approach yourself** and confirm it fails.
2. Integer inputs that make a float pitfall disappear, because int64 stays exact. Use non-integer inputs when a test is about floating point.
3. Symbols listed in `notation` but never used in the text, or used in the text but not listed.
4. Labs: use `useAnnouncer`, never `aria-live` on a summary that changes on every step. Add every new lab to the a11y and 360 px e2e lists.

### Lane D: labs (you own these 6 lab keys, plus any new `<course-prefix>-…` lab keys for your own courses)

These are the interactive widgets your ML Fundamentals lessons list under "Labs needed". The maintainer is no longer building them; **they are yours.**

**What each lab needs**
- A pure `<key>-math.ts` model with unit tests, and a component.
- Follow the pattern of `apps/web/components/visualizations/set-operations.tsx` and `matrix-transform-2d.tsx`: an explore card, controls, a load boundary and tests.
- Keyboard-usable, axe-clean (WCAG A/AA) in light and dark, no sideways scroll at 360 px, and no animation when reduced motion is preferred.
- New files only, under `apps/web/components/visualizations/`, named after the lab key.

**Registering it.** The only edits allowed outside your new files are append-only:
- one entry in `registry.ts` per key;
- one entry per key at the end of `content/labs/labs.yaml`, with the right category (an API test requires the two lists to match);
- the lab directive in **your own** lessons that listed it under "Labs needed".

**What each lab shows**

| Key | The learner… | It shows… |
|---|---|---|
| `least-squares-fit` | drags points | the fitted line, the residuals as vertical segments, and the sum of squares updating live |
| `bias-variance-polyfit` | picks a polynomial degree, then resamples training sets | many fitted curves at once, and bias², variance and noise bars |
| `decision-boundary` | adds points of two classes, picks logistic regression or k-NN, and changes k or the regularisation | the shaded decision regions |
| `gaussian-ellipse` | sets the mean and covariance (a matrix kept positive-definite) | the density ellipses, plus samples |
| `pca-projector` | rotates the projection direction over a 2-D cloud | the projected variance, and the first principal component |
| `threshold-and-roc` | slides the threshold over two score distributions | the confusion matrix, precision/recall and a point moving along the ROC curve |

**Before each PR:** run the full chain (`pnpm -r build && pnpm -r test && pnpm lint && pnpm typecheck`) and `apps/web/e2e/labs.spec.ts` on your own ports.

### B1.5 details (done, merged in PR #6): maths prerequisites and symbols that now exist

- **Prerequisites to add back:**
  - `mathematics-for-machine-learning/expectation` in `supervised-learning-setup.md`;
  - `descriptive-statistics` in `features-and-preprocessing.md`;
  - `estimators` in `bias-variance-tradeoff.md`;
  - `gradient-descent` and `regularisation-as-optimisation` in the regression lessons, if they aren't linked already.
- **Symbols:** where module 1 glossed $\mathbb{E}$ and $\operatorname{Var}$ inline, list the notation slugs `expectation` and `variance` in the lesson front matter, so they show in "Symbols used here". The gloss can stay, but keep each lesson's list to symbols its body really uses.
- **From the PR #4 review (optional):** in `regularised-regression.md` (around line 206), change "because their difference anticipates the small revision" to "because the revised targets lie exactly along the second column, and the two columns differ only slightly."
- From now on, before you write "Deferred prerequisites" in a PR, check `content/courses/mathematics-for-machine-learning/`. The maths course is complete, so maths prerequisites should never need deferring again.

## How to run two lanes at once

You have four independent lanes. Keep **one open PR per lane**, so at most four at a time:

| Lane | What | Branch prefix |
|---|---|---|
| **A: system design** | `system-design` problems, then simulators | `content/sd-` |
| **B: courses** | Machine Learning Fundamentals, then the next courses | `content/mlf-`, then `content/dlf-` … |
| **C: problem bank** | AI infrastructure, production ML and database problems | `content/pb-` |
| **D: labs** | interactive lab widgets your lessons need | `content/labs-` |

While one lane's PR waits for review, work in the other lane. **Never merge your own PR.** Open it as a draft, wait for the maintainer's review comment, fix, then mark it ready. The maintainer merges.

## Lane A: system design

### A1. Fix PR #2 (LLM-serving): ✅ done, merged

This is small; do it first. Review: [PR #2 comment](https://github.com/vibhav-14/tensordojo/pull/2#issuecomment-7560918533).
- [ ] **Should-fix:**
  - `conversation-cost/statement.md:40`: say that every turn is a request, even when its new user message has zero tokens, and that an empty `turns` list costs zero.
  - Add the hidden case `system_tokens=40, turns=[[0, 6], [5, 0]], input_price=10, output_price=2, cached_discount=0.5`, named "a first turn with an empty message still sends the system prompt". Regenerate with `gen_expected.py`.
- [ ] **Nits:**
  - Rename the three test names listed in the review.
  - Fix the token-bucket wording.
  - Copy the example key order in latency-metrics from `tests.json`.
  - Move the numbered rules out of `## Output` into `## Rules` (or `## Formula`).
  - Cross-link the five problems in `related`.
- [ ] Push to the same branch, check that CI is green, and mark the PR ready.

### A2. Follow-up to PR #3 (ride-hailing)

PR #3 was merged before review. Review: [PR #3 comment](https://github.com/vibhav-14/tensordojo/pull/3#issuecomment-7560931979).
- [ ] Use branch `content/sd-ride-hailing-1-fixes`, fresh from `main`.
- [ ] `nearest-drivers`: add the hidden case "searching one extra ring still misses a closer driver two rings out". Drivers: id 1 at (9, 9), id 2 at (19, 19), id 3 at (−11, 0). Rider at (0, 0), `cell_size` 10, `k` 1, so the answer is `[3]`. Generate the expected value with `gen_expected.py`.
- [ ] `surge-multiplier/tests.json:208`: rename test-11 to "skipping the final clamp leaves 5 above the lowered cap of 4".
- [ ] Open a draft PR.

### A3. Finish wave 1: food delivery and infrastructure (4 problems)

One PR, branch `content/sd-wave1-rest`:
- [ ] `order-batching` (food-delivery, medium)
- [ ] `delivery-eta` (food-delivery, easy)
- [ ] `lru-cache` (infrastructure, easy)
- [ ] `percentile-latency` (infrastructure, easy)

The specs are in `collab-system-design.md` section 2, wave 1.

### A4. Wave 2: simulations (10 problems, three PRs)

- [ ] `content/sd-llm-serving-2`: `continuous-batching`, `prefix-cache-hits`, `replica-router`, `goodput`
- [ ] `content/sd-apps-2`: `driver-dispatch`, `trip-eta`, `rider-assignment`
- [ ] `content/sd-infra-2`: `mm1-queue`, `backoff-schedule`, `circuit-breaker`

### A5. Study plan, then wave 3

- [ ] After wave 2 merges, add `content/study-plans/system-design-in-practice.yaml`, covering every merged `system-design` problem in a sensible order.
- [ ] Wave 3: 8 problems, two PRs of 4.

### A6. The first simulator

- [ ] `sd-queueing-simulator`, as its own PR. Follow section 3 of `collab-system-design.md`.

After that, wave 4 (cloud infrastructure) and wave 5 (more consumer apps) go one track per PR, plus the next simulators.

## Lane B: courses

### B1. Machine Learning Fundamentals, module 2: Regression: ✅ done, merged

Branch `content/mlf-m02-regression`.
- [ ] Lessons: every lesson in `docs/syllabus/machine-learning-fundamentals.md` under "Module 2: Regression" (module slug `regression`).
- [ ] New problems this module calls for: `polynomial-features`, `ridge-closed-form`, `r2-score`.
- [ ] ML symbols go in `content/notation/ml-mlf-regression.yaml`, with slugs that start with `ml-`.
- [ ] Maths is much further along now. Before listing a prerequisite as "deferred", check whether the maths lesson is on `main`: linear algebra, calculus, optimisation and statistics have mostly landed or are landing soon.

### B2 to B5. The rest of Machine Learning Fundamentals

One module per PR, in order:
- [ ] B2: `content/mlf-m03-classification`
- [ ] B3: `content/mlf-m04-evaluation`
- [ ] B4: `content/mlf-m05-unsupervised-learning`
- [ ] B5: `content/mlf-m06-structured-data`

### B6. Then Deep Learning Foundations

Start at module 1 (`content/dlf-m01-…`), and continue through the course order in `collaborating.md` section 3.

## Lane C: problem bank for AI infrastructure, production ML and databases (new, 2026-12-10)

A third lane of practice problems only. Each one is a deterministic Python function, graded by the existing judge. The specs below are already designed, so you can start straight away. **Every slug in these three tables is yours.** One PR per track, up to 5 problems each, on a branch named `content/pb-<track>-<n>`, for example `content/pb-ai-infra-1`.

Keep one open PR in this lane, so with lanes A and B you have at most three open at once. Use the same quality bar as the system design track: see `collab-system-design.md` sections 1 and 4, and the "mistakes" list below.

**Tags:** each problem gets one track tag, `ai-infra`, `production-ml` or `databases`, plus any existing topic tags that fit (`metrics`, `linear-algebra`, `probability` and so on). The AI-infra problems also get `system-design` when they are about serving.

### C1. AI infrastructure (`ai-infra`, 12 problems)

| Slug | Difficulty | What the function does |
|---|---|---|
| `decode-time-lower-bound` | easy | The minimum time per output token from model weight bytes and memory bandwidth (decoding is bandwidth-bound). |
| `arithmetic-intensity` | easy | FLOPs per byte for an (m, k) × (k, n) matmul at a given dtype, and whether it is compute- or memory-bound on a GPU with given peak FLOPs and bandwidth. |
| `replicas-needed` | easy | Replicas for a peak request rate, from per-replica goodput and a headroom factor. |
| `kv-cache-append` | medium | The attention output for one new token, given cached keys and values (NumPy). |
| `online-softmax` | medium | Single-pass softmax with a running maximum and sum over streamed chunks. It must match the two-pass result. |
| `tiled-matmul` | medium | Blocked matrix multiplication with a tile-size parameter; also return the count of tile loads. |
| `quantize-dequantize` | medium | Symmetric per-channel int8 quantisation and reconstruction, and the reconstruction error per channel. |
| `speculative-accept` | medium | The number of draft tokens accepted under speculative decoding, from draft and target probabilities and given uniform draws. |
| `block-table-alloc` | hard | **sim**. Allocate and free fixed-size KV-cache blocks for a request trace (a paged allocator). Return each request's block table and any rejections. |
| `longest-cached-prefix` | medium | The longest cached prefix length for each token list, given previously cached sequences (a trie). |
| `ring-allreduce-time` | easy | Estimated ring all-reduce time from message size, device count, bandwidth and latency. |
| `batched-lora` | medium | Apply a different LoRA adapter (A, B, scale) to each row of a batch (NumPy). |

### C2. Production ML (`production-ml`, 12 problems)

| Slug | Difficulty | What the function does |
|---|---|---|
| `chunk-text` | medium | Split a token list into overlapping chunks whose boundaries fall at sentence ends where possible (rules given). |
| `fit-context` | easy | Choose retrieved snippets by score to fit a token budget, with tie-breaks given. |
| `recall-at-k` | easy | Recall@k of approximate nearest-neighbour results against exact neighbours. |
| `reciprocal-rank-fusion` | easy | Fuse several ranked lists with reciprocal rank fusion (constant k given). |
| `product-quantize` | medium | Encode vectors with given sub-space codebooks, and decode them back (NumPy). |
| `cascade-route` | medium | The cost and accuracy of a two-model cascade at a confidence threshold, from per-example confidences and correctness. |
| `self-host-breakeven` | easy | The monthly token volume at which a GPU fleet becomes cheaper than per-token API pricing. |
| `cohens-kappa` | easy | Inter-annotator agreement from two label lists. |
| `population-stability-index` | easy | PSI between two binned distributions, with an epsilon for empty bins. |
| `group-metrics` | medium | Accuracy and true-positive rate per group, and the largest gap between groups. |
| `redact-emails` | medium | Mask email addresses and phone numbers in text by stated patterns. Return the redacted text and a count of each kind. |
| `schema-check` | easy | Report the rows that violate type and range rules for a feature table. |

### C3. Databases (`databases`, 20 problems)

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

Several of these slugs also appear as ideas in `docs/syllabus/inference-engineering.md`, `production-ai-systems.md`, `ml-engineering-and-mlops.md` and `system-design-fundamentals.md`. They are yours now, and those courses will link to your problems when their lessons are written.

### C4. After C1 to C3 and C5: problems for your own courses, built early

The new-problem ideas in your Deep Learning Foundations, Transformers and Language Models and Reinforcement Learning syllabi (about 55 problems) may be built ahead of their lessons, one module's worth per PR. When you write those lessons later, link to the problems that already exist.

### C5. Maths practice problems (`53` problems; added 2026-12-10)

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

## Mistakes the reviews keep finding: check these before every PR

1. **The statement contradicts the solution** somewhere small, such as an edge-case sentence. Re-read every "no…" or "never…" sentence against `solution.py`.
2. **A test name claims to catch a mistake the test can't catch.** For each "wrong approach" test, make sure the wrong implementation actually fails it.
3. **Hidden tests miss the common half-fix** for the classic bug. Think "what would a nearly-right solution do?" and add a case that only the fully right one passes.
4. **Rules sit under `## Output`.** Put rules in `## Rules` or `## Formula`. `## Output` describes the return value only.
5. **Symbols are listed in `notation:` but never appear in the body.** List only the symbols the text really uses.
6. **Statement examples don't match the generated tests.** Copy the examples from `tests.json` after running `gen_expected.py`.
7. **Reading times run long** for the word count: about 200 words a minute plus time for the maths.
8. **Famous textbook numbers get reused,** like the kidney-stone table or the classic geohash example. Always invent your own.

## A starting prompt for your agent

> Read docs/collaborating.md, docs/collab-system-design.md and docs/collab-next.md. Work the queue in docs/collab-next.md from the top, running lanes A, B, C and D in parallel with at most one open PR per lane. For each item: branch from a fresh main, do the work, run validate.py, the content tests, lint and typecheck, check the "mistakes the reviews keep finding" list, commit with no AI attribution, push, and open a DRAFT PR with the checklist filled in. Never merge your own PR. When a review comment arrives, fix every blocker and should-fix item on the same branch, then mark the PR ready. While one lane waits for review, continue in the other lane.

<!-- prettier-ignore-end -->
