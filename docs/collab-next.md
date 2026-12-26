# Your work queue

<!-- prettier-ignore-start -->

**Updated 2026-12-26. From today, all the building work is yours, including the app itself.** The maintainer has stopped building and only reviews and merges, so nobody else is editing these files or branches.

[`collaborating.md`](collaborating.md) has the general rules. This file is the to-do list. It replaces every earlier version.

## How to work through it

There are five lanes. Keep **at most one open PR per lane**, and work in another lane while one waits for review.

| Lane | What | Start with |
|---|---|---|
| **P: platform** | app code: unfinished branches, the redesign, contests | P1, the judge fix |
| **A: system design** | `system-design` problems and simulators | A1, wave 3 part 2 |
| **B: courses** | every course that is not finished | B1, Deep Learning Foundations module 1 |
| **C: problem bank** | databases and maths problems | C1, databases part 1 |
| **D: labs and simulations** | labs and 3-D simulations your lessons need | after P4 |

**If you can only do one thing at a time, do lane P in order first.** It holds nearly finished work, and P1 is a security fix.

Rules for every PR:
- Open it as a draft. Have a **fresh** agent, one that did not write the code, review it. Fix what it finds, put its verdict in the PR, then mark it ready.
- CI must be green. The maintainer merges; never merge your own PR.
- Commits carry no `Co-Authored-By` or "generated with" lines.
- Never name or copy another learning platform in code, content or commits.

## Lane P: platform

P1 to P4 already have branches with most of the work done. **Continue on the existing branch; do not start again.** For example:

```sh
git fetch origin
git switch slice/judge-function-isolation
git merge origin/main
```

Where a PR is listed, push to its branch and the PR updates itself. The full review is a comment on that PR. Check each finding against the code yourself before fixing it, and say so in the PR if you think one is wrong.

### P1. Judge time limits and isolation: [PR #39](https://github.com/vibhav-14/tensordojo/pull/39)

Branch `slice/judge-function-isolation`. This stops a submission from beating the time limit or interfering with the judge. **No rated contest may run until it is merged.** The security review found no way to get an unearned "accepted".

- [ ] **Fix the one failing CI test** (447 passed, 1 failed): `tests/test_docker_integration.py::test_a_detached_grandchild_does_not_survive_a_crashed_case`. The first case crashes and leaves a detached process behind. The second case should pass on a fresh worker, but it is reported as `not_run`. The cause is not known yet. Find it; don't loosen the test. It runs only on Linux with Docker, so use CI if you have no Docker.
- [ ] Fix **S1**, **S2** and **S5** from the review, each with its test.
- [ ] Fix the review's nits, or say in the PR why not.
- [ ] Get another fresh security review of the final diff before you mark it ready.
- [ ] Then, in a separate PR (`fix/judge-followups`): **S3**, **S4** and **S6**. S4 must land before any problem uses `checker: float`.

### P2. Four maths labs: [PR #38](https://github.com/vibhav-14/tensordojo/pull/38)

Branch `slice/maths-labs-1`. The labs are finished and the maths is correct, but some on-screen messages are wrong for inputs learners will try. None of the review's findings has been fixed yet.

- [ ] **Fix the one failing CI test:** `apps/web/e2e/visualizations.spec.ts:177`. It clicks a button named "Step", and with the new labs the style guide page has two. Make the test pick the one it means.
- [ ] Fix all 8 should-fix items, each with a test that fails first, and the weak tests the review lists.
- [ ] Finding 8: put `touch-none` on the drag handles only, in `matrix-transform-2d.tsx` too.
- [ ] Fix the nits, except nit 10 (a later clean-up) and nit 11 (P5 gives every lab a picture). For nit 12, use "anticlockwise".
- [ ] Extend `registry-content.test.ts` to cover `labs.yaml` and the lab keys in lessons.
- [ ] Add a browser test that opens an edited lesson at 360 px and checks that nothing in the lab card is cut off.

### P3. Library page, then the contest editor

**First, [PR #28](https://github.com/vibhav-14/tensordojo/pull/28), the Library page.** Branch `slice/readings-library`. It must merge **before** #27 and keeps migration `0006`.
- [ ] The last commit is unfinished work that nobody has reviewed. It groups the Library by course and topic. Go through the review comment item by item and check what is done.
- [ ] Two deliberate breaks were not caught by the API tests: removing the ordering by slug, and removing the ordering by lesson position. Add tests for them if they matter.
- [ ] Check the citation corrections in the review against the sources themselves.

**Then [PR #27](https://github.com/vibhav-14/tensordojo/pull/27), the locked contest editor.** Branch `slice/d2-locked-editor`.
- [ ] After #28 merges, merge `main` and regenerate this branch's migration as `0007`.
- [ ] Blockers B1 to B3 and the API items (S2, S3, S8, S9, N1) are committed; the 60 API tests run for them passed. The web items (S1, S4 to S7, S10 and the nits) are written in the last commit, but the full tests have not been confirmed. Check them all, and S11, against the review.
- [ ] Work through "Needs a real browser" at the end of the review, in Chrome, Firefox and Safari where you can.
- [ ] Get a fresh review of the whole PR.

### P4. The 3-D simulation engine

Branch `slice/sim-engine`, pushed, **no PR yet and never reviewed**. It has the engine, a runner with faults and plots, and three simulations: a two-link arm, a 1-D Kalman filter and a quadrotor's attitude.

- [ ] Merge `main`, run its unit tests and `apps/web/e2e/sims.spec.ts`. The last work was on a page overflow at 360 px that came from the site header; confirm it is gone.
- [ ] Open a draft PR with desktop and 360 px screenshots, and get a fresh review.
- [ ] Then build the rest of `workflow.md`, Phase C additions, part 3, as separate PRs: the `sim.yaml` format in both validators, the `sim` lesson directive, and learner controllers in Python in the browser.

### P5. The new design: "Tensor"

The maintainer chose this look. The clickable mockup and its source are on branch `design/tensor-mockup`, in `docs/design/tensor/`. Open `tensor.html` in a browser; the bar at the top switches between Home, Problems, Lesson and Solve, and between night and day.

Start after P2 to P4 merge, because they change the same pages. One PR each:

1. [ ] `design/1-foundation`: colours and fonts in `apps/web/app/globals.css`, the header, the logo and the home page with the 3-D block city.
2. [ ] `design/2-problems`: the Problems page, with topic towers that filter the list. Also fix the filter labels, which are blank until JavaScript loads (`components/ui/select.tsx`).
3. [ ] `design/3-learn`: course, lesson and roadmap pages, with a picture for every course.
4. [ ] `design/4-solve`: the problem workspace, with the block that lights up when a solution is accepted.
5. [ ] `design/5-rest`: labs (a real picture for each, not the shared placeholder), contests, profile and sign-in.

What must hold:
- Real data only. The mockup's progress is made up; a signed-out visitor must not see fake progress as their own.
- Load three.js only on pages that use it, and show a still picture when WebGL is missing or reduced motion is on.
- Everything the city does also works by keyboard and for screen readers, for example through a normal list of topics.
- Accessibility checks pass in both themes, and nothing scrolls sideways at 360 px.

### P6. Contests: similarity check, review queue, ratings

The plan is [`plan-tensor-competes.md`](plan-tensor-competes.md). Start after P1 and P3.

- [ ] `fix/similarity-engine`: fix the 5 blockers in the review on [PR #25](https://github.com/vibhav-14/tensordojo/pull/25). **Do not connect the engine to contests until a fresh review passes:** today it would flag honest people.
- [ ] Phase D3: editor replay storage and the review queue for moderators.
- [ ] The rest of phase D4: flag rules, disqualification and appeals. A person always decides, never the software.
- [ ] Phase D5: ratings, virtual contests, editorials and the practice archive.
- [ ] Ask the maintainer before D6 (proctoring).

### P7. Do not start these without the maintainer

Deployment, the production database, the domain, email sending, the licence and making the repository public. There is no billing, no paid tier and no AI tutor, ever.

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

About 524 lessons are left. One module per PR, in the order of each syllabus in [`syllabus/`](syllabus/). Finish a course's prerequisites first; the syllabus lists them for every lesson.

| Order | Course | Lessons left | Start at | Branch prefix |
|---|---|---|---|---|
| **B1** | Deep Learning Foundations | 44 | module 1, `tensors-and-frameworks`, with the course setup | `content/dlf-` |
| **B2** | Transformers and Language Models | 45 | module 1 | `content/tlm-` |
| **B3** | Inference Engineering | 45 | module 2 (module 1 is merged) | `content/ie-` |
| **B4** | Production AI Systems | 46 | module 2, `serving-and-scaling` (module 1 is merged; keep the older lesson `what-changes-in-production`) | `content/pais-` |
| **B5** | System Design Fundamentals | 79 | module 2 (module 1 is merged) | `content/sdf-` |
| **B6** | ML Engineering and MLOps | 18 | module 1 | `content/mle-` |
| **B7** | Reinforcement Learning | 19 | module 1 | `content/rl-` |
| **B8** | Robotics Foundations | 25 | module 2 (module 1 is merged) | `content/rf-` |
| **B9** | Sensors and Calibration, State Estimation, Drones, ML for Robots, Safety-Critical Autonomy | 173 | in that order, after P4 | `content/sc-`, `se-`, `ar-`, `mlr-`, `sca-` |
| **B10** | AI Research Methods | 30 | module 1 | `content/arm-` |

- **Robotics and defence scope.** Teach what makes these systems reliable, secure, verifiable and lawful. **Never** weapon targeting, munition guidance, lethality, evading detection or countermeasures, or attack tactics. Say in each of these PRs that you checked it against this line.
- **ML for Robots** has its syllabus in [PR #37](https://github.com/vibhav-14/tensordojo/pull/37), which the maintainer merges.
- **Open question, ask the maintainer:** the robustness lesson in Safety-Critical Autonomy requires `deep-learning-foundations/adversarial-examples`.
- **Small fix, any time:** the reading times in the syllabi for the first modules of Inference Engineering, System Design Fundamentals and Production AI Systems no longer match the finished lessons. Update the syllabi.

**B11. Readings, once #28 is merged.** Give every lesson a "Go deeper" list, one course per PR on `content/readings-<course>`. Follow `workflow.md`, Phase C additions, part 1. Open every source and check that it exists, that the chapter covers the topic, and that the link is a legal, official copy. Never cite from memory.

## Lane C: problem bank

The AI infrastructure and production ML problems are finished. One PR per row, about 5 problems each. Use the quality bar in `collab-system-design.md`, sections 1 and 4.

| # | Job | Branch |
|---|---|---|
| **C1** | Databases 1: `btree-page-split`, `wal-replay`, `hash-join`, `sort-merge-join`, `deadlock-detect` | `content/pb-databases-1` |
| **C2** | Databases 2: `mvcc-visibility`, `isolation-anomaly`, `strict-2pl-schedule`, `query-plan-cost`, `cardinality-estimate` | `content/pb-databases-2` |
| **C3** | Databases 3: `connection-pool-sim`, `replication-lag`, `resharding-moves`, `bloom-filter`, `log-kv-compact` | `content/pb-databases-3` |
| **C4** | Databases 4: `sstable-merge`, `keyset-page`, `binary-record-lookup`, `partition-map-route`, `crc-verify` | `content/pb-databases-4` |
| **C5** | Maths problems, one PR per maths module | `content/pb-maths-<module>` |
| **C6** | The new-problem ideas in the syllabi of the courses in lane B, one module per PR | `content/pb-<course>-<n>` |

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

## Lane D: labs and simulations

- [ ] **Labs for your lessons.** [`syllabus/labs.md`](syllabus/labs.md) maps every lab to the lessons that use it. Build a lab when you write its lesson. Start new keys with the course prefix, for example `dlf-…`.
- [ ] **Robotics simulations,** after P4: the same file lists 133 simulations and the 14 shared scenes they use. Build the shared scenes first.

What each lab needs:
- A pure `<key>-math.ts` model with unit tests, and a component. Follow `set-operations.tsx` and `matrix-transform-2d.tsx` in `apps/web/components/visualizations/`.
- One entry in `registry.ts` and one at the end of `content/labs/labs.yaml`. PR #38 uses positions 13 to 16, so the next free one is 17.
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

> Read docs/collaborating.md, then docs/collab-next.md. All building work is ours now. Start with lane P in order: P1 is PR #39 on the existing branch slice/judge-function-isolation. Read the review comment on the PR, check each finding against the code, fix it with a test that fails first, and find the cause of the failing Docker test. While a PR waits for review, work on lanes A, B and C, with at most one open PR per lane. For each item: use the existing branch if one is listed, otherwise branch from a fresh main; do the work; run the checks in docs/collaborating.md section 5; have a fresh agent review the diff; fix every blocker and should-fix item; commit with no AI attribution lines; push; and open or update a DRAFT PR with the review verdict. Mark it ready when CI is green. Never merge your own PR.

<!-- prettier-ignore-end -->
