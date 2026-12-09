# Your work queue

<!-- prettier-ignore-start -->

The ordered to-do list for the collaborator. Work from the top. When you finish an item, tick it in your PR description; the maintainer updates this file as items merge. The rules are unchanged: [`collaborating.md`](collaborating.md) has the general ones, and [`collab-system-design.md`](collab-system-design.md) has the system design track.

## How to run two lanes at once

You have two independent lanes. Keep **one open PR per lane**, so at most two at a time:

| Lane | What | Branch prefix |
|---|---|---|
| **A: system design** | `system-design` problems, then simulators | `content/sd-` |
| **B: courses** | Machine Learning Fundamentals, then the next courses | `content/mlf-`, then `content/dlf-` … |

While one lane's PR waits for review, work in the other lane. **Never merge your own PR.** Open it as a draft, wait for the maintainer's review comment, fix, then mark it ready. The maintainer merges.

## Lane A: system design

### A1. Fix PR #2 (LLM-serving)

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

### B1. Machine Learning Fundamentals, module 2: Regression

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

> Read docs/collaborating.md, docs/collab-system-design.md and docs/collab-next.md. Work the queue in docs/collab-next.md from the top, running lane A and lane B in parallel with at most one open PR per lane. For each item: branch from a fresh main, do the work, run validate.py, the content tests, lint and typecheck, check the "mistakes the reviews keep finding" list, commit with no AI attribution, push, and open a DRAFT PR with the checklist filled in. Never merge your own PR. When a review comment arrives, fix every blocker and should-fix item on the same branch, then mark the PR ready. While one lane waits for review, continue in the other lane.

<!-- prettier-ignore-end -->
