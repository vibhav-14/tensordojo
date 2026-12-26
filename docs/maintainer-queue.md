# The maintainer's queue

<!-- prettier-ignore-start -->

**Updated 2026-12-26.** This is the maintainer's half of the work: all of the app, and the courses on serving models, running them in production, and robotics. The collaborator's half is [`collab-next.md`](collab-next.md). Everything left, by name, is in [`remaining-work.md`](remaining-work.md).

| Lane | What | Start with |
|---|---|---|
| **P: platform** | app code: the redesign, contests, simulation formats, judge follow-ups | P5, the new design |
| **M: courses** | nine courses, 298 lessons, with their problems, labs and simulations | M1, Inference Engineering module 4 |

Every PR gets a fresh review and green CI before it merges, the same as the collaborator's.

## Lane P: platform

**Merged on 2026-12-26:** judge time limits and isolation (PR #39), the 3-D simulation engine (#40), four maths labs (#38), the Library and lesson readings (#28), and the locked contest editor (#27).

### P1. Judge follow-ups

Branch `fix/judge-followups`. The isolation work is merged, with every point of its review (S1 to S6). These are the known leftovers.

- [ ] Removing a slow container can take longer than the API waits for the judge (60 s). Bound it, or answer before cleaning up.
- [ ] A submission that passes its output pipe to another process can keep the harness waiting without a limit.
- [ ] The 5 s wall limit can fail an honest solution on an overloaded host. Measure it on the production machine.
- [ ] Test the sandbox under gVisor before launch.

### P4. The 3-D simulation engine: the rest

The engine, its runner and three simulations are on `main`: a two-link arm, a 1-D Kalman filter and a quadrotor's attitude. Build the rest of `workflow.md`, Phase C additions, part 3, as separate PRs:

- [ ] the `sim.yaml` format, in both validators;
- [ ] the `sim` lesson directive;
- [ ] learner controllers in Python, in the browser.

### P5. The new design: "Tensor"

The clickable mockup and its source are on branch `design/tensor-mockup`, in `docs/design/tensor/`. Open `tensor.html` in a browser; the bar at the top switches between Home, Problems, Lesson and Solve, and between night and day.

One PR each:

1. [x] `design/1-foundation`: colours and fonts in `apps/web/app/globals.css`, the header, the logo and the home page with the 3-D block city. Merged in #43. Use `--action` for the main button, `--accent` for interface highlights and `--data` for charts, labs and simulations.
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

The plan is [`plan-tensor-competes.md`](plan-tensor-competes.md). The locked editor and its event log are merged. Start after P1. An entry in that log is evidence for a person to read, never a penalty by itself; `contest-integrity.md` lists what each entry can innocently mean.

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
| **M1** | Inference Engineering | 36 | module 4 (modules 1 to 3 are merged) | `content/ie-` |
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
- **Readings** for these courses. Inference Engineering module 3 has them; modules 1 and 2 mostly do not yet.

<!-- prettier-ignore-end -->
