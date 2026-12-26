# The maintainer's queue

<!-- prettier-ignore-start -->

**Updated 2026-12-26.** This is the maintainer's half of the work: all of the app, and the courses on serving models, running them in production, and robotics. The collaborator's half is [`collab-next.md`](collab-next.md). Everything left, by name, is in [`remaining-work.md`](remaining-work.md).

| Lane | What | Start with |
|---|---|---|
| **P: platform** | app code: unfinished branches, the simulation engine, the redesign, contests | P1, the judge fix |
| **M: courses** | nine courses, 307 lessons, with their problems, labs and simulations | M1, Inference Engineering module 2 |

Every PR gets a fresh review and green CI before it merges, the same as the collaborator's.

## Lane P: platform

P1 to P4 already have branches with most of the work done, so continue on those. The full review is a comment on each PR.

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

The clickable mockup and its source are on branch `design/tensor-mockup`, in `docs/design/tensor/`. Open `tensor.html` in a browser; the bar at the top switches between Home, Problems, Lesson and Solve, and between night and day.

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
- [ ] Decide whether to build D6 (proctoring).

### P7. Launch: not started until the owner says so

Deployment, the production database, the domain, email sending, the licence and making the repository public. There is no billing, no paid tier and no AI tutor, ever.

## Lane M: courses

One module per PR, in the order of each syllabus.

| Order | Course | Lessons left | Start at | Branch prefix |
|---|---|---|---|---|
| **M1** | Inference Engineering | 45 | module 2 (module 1 is merged) | `content/ie-` |
| **M2** | Production AI Systems | 46 | module 2, `serving-and-scaling` (module 1 is merged; keep the older lesson `what-changes-in-production`) | `content/pais-` |
| **M3** | ML Engineering and MLOps | 18 | module 1 | `content/mle-` |
| **M4** | Robotics Foundations | 25 | module 2 (module 1 is merged) | `content/rf-` |
| **M5** | Sensors and Calibration, State Estimation, Drones, ML for Robots, Safety-Critical Autonomy | 173 | in that order, after P4 | `content/sc-`, `se-`, `ar-`, `mlr-`, `sca-` |

- **Problems:** 196 new ones come with these courses. `max-concurrent-requests`, which Inference Engineering needs, is the collaborator's (A1).
- **Labs:** the inference, production AI and robotics labs in [`syllabus/labs.md`](syllabus/labs.md).
- **3-D scenes, after P4:** the 14 shared scenes in the same file, in its build order.
- **Lessons that depend on the collaborator's courses:** leave the link out, list it under "Deferred" in the PR, and add it when the target merges.
- **Robotics and defence scope.** Teach what makes these systems reliable, secure, verifiable and lawful. **Never** weapon targeting, munition guidance, lethality, evading detection or countermeasures, or attack tactics. Every PR says it was checked against this line.
- **Open question:** the robustness lesson in Safety-Critical Autonomy requires `deep-learning-foundations/adversarial-examples`.
- **Small fix:** the reading times in the syllabi for the first modules of Inference Engineering and Production AI Systems no longer match the finished lessons.
- **Roadmaps:** Inference engineer, Production AI engineer, Machine learning engineer, Robotics engineer.
- **Readings,** once #28 is merged, for these courses.

<!-- prettier-ignore-end -->
