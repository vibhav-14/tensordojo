# TensorDojo — build workflow

How this repository is being built: one orchestrating session dispatches coding agents in parallel waves, checks each result itself, and merges only what passes. This file is the map; update the status table whenever a slice changes state.

## Roles

| Role         | Who                             | Does                                                                                                     |
| ------------ | ------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Orchestrator | main session                    | writes briefs, dispatches agents, runs every done-check itself, resolves merges, keeps this file current |
| Coder        | one Opus coding agent per slice | builds exactly one slice inside the paths it owns, tests it, commits to its own branch, reports          |
| Reviewer     | fresh read-only agent per slice | gets only the diff, the brief and a checklist; returns findings and a verdict                            |

## Rules every coder brief carries

1. No nested agents: a coder never spawns another agent or reviewer.
2. Path ownership: a coder edits only the paths its slice owns (table below). Anything else is a request to the orchestrator.
3. Tests first for defined behaviour; the brief names the done-check and the coder pastes its real output.
4. Atomic commits that say why, on the slice's branch. No pushes, no remotes, no AI attribution lines.
5. Open-source hygiene: no secrets, no machine-specific paths, config through `.env` with `.env.example` kept current, original content only.
6. Report format: what changed, done-check output, anything not done or not verified.

## Slice lifecycle

```
brief ──> coder (own branch / worktree) ──> report
                                              │
                      orchestrator re-runs the done-check
                                              │
                         reviewer reads the diff ──> findings
                                              │
                  fix round (same coder) if needed ──> merge to main
                                              │
                         full test suite on main ──> next wave
```

A slice is "done" only when the orchestrator has re-run its done-check on `main` after the merge. A coder's report is a claim, not proof.

## Parallel waves (Phase A — the core loop)

Slices in the same wave own disjoint paths, so they run at the same time. From wave 2 on, each coder works in its own git worktree under `.worktrees/` (gitignored) on its own branch (`slice/<n>-<name>`), created by the orchestrator with `git worktree add`.

```
Wave 1   [1  scaffold]            [2a seed content]
              │                         │
Wave 2   [2b schema + loader]   [5 judge worker]   [7a web foundation]
              │                         │                  │
Wave 3   [3  auth]              [4 catalogue API + page]
              │                         │
Wave 4   [6  run / submit API]  [7b problem workspace page]
              │                         │
Wave 5   [ Phase A end-to-end check: sign up, solve a problem, see it ticked ]
```

| Slice              | Wave   | Owns (paths)                                                                                                                                                | Depends on | Done-check (summary)                                                |
| ------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------- |
| 1 Scaffold         | 1      | repo root config, shells of `apps/*`, `packages/shared`, CI, compose                                                                                        | —          | install, build, test, lint, typecheck green; `/api/health` answers  |
| 2a Seed content    | 1      | `content/`                                                                                                                                                  | —          | 10 original problems; `validate.py` passes and catches broken input |
| 2b Schema + loader | merged | on `main`; 7 review fixes landed; real Postgres runs in CI only                                                                                             |
| 5 Judge worker     | merged | on `main`; 10 security fixes landed; 215 tests pass, Docker suite runs in CI (`JUDGE_REQUIRE_DOCKER=1`)                                                     |
| 7a Web foundation  | merged | on `main`; 5 review fixes landed; 52 unit + 20 e2e pass                                                                                                     |
| 3 Auth             | merged | on `main`; 9 review fixes (rate-limit IP, disabled endpoints, input caps, 503 on session-store outage)                                                      |
| 4 Catalogue        | merged | on `main`; 7 review fixes; wave 3 on main: API 175 / web 110 / 37 e2e green                                                                                 |
| 6 Run / submit     | merged | on `main` after 4 review rounds: hidden cases graded in a separate judge call; only per-case status leaves it; residual channels documented in `mapping.ts` |
| 7b Workspace page  | merged | on `main`; 9 review fixes; 48 e2e pass including the unmocked solve test                                                                                    |

### Contracts pinned up front

Parallel slices agree through contracts written before the wave starts, not through each other's code.

- **Problem content format** — `content/README.md` (folder per problem: `problem.yaml`, `statement.md`, `starter.py`, `solution.py`, `tests.json`).
- **API envelope** — `{status: "success", data}` or `{status: "error", message, code}`; codes in `packages/shared`.
- **Judge request and result types** — `packages/shared/src/judge.ts`, owned by slice 5. The judge is an internal HTTP service (`POST /execute`, shared-secret header) that the API calls synchronously; a queue is deferred until load requires one.
- **HTTP DTOs** (problem list, problem detail, run, submit) — `packages/shared/src/api-types.ts`, owned by slice 4 and written to the shapes in the wave-3 brief so wave 4 can build both sides at once.
- **Invariant:** expected outputs, hidden test cases and reference solutions never leave the API.

## Status

| Slice              | State  | Notes                                                                                                                                                       |
| ------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Scaffold         | merged | on `main`; reviewed; non-conflicting fixes applied, API-side fixes after 2b                                                                                 |
| 2a Seed content    | merged | on `main`; validator re-run green (10/10)                                                                                                                   |
| 2b Schema + loader | merged | on `main`; 7 review fixes landed; real Postgres runs in CI only                                                                                             |
| 5 Judge worker     | merged | on `main`; 10 security fixes landed; 215 tests pass, Docker suite runs in CI (`JUDGE_REQUIRE_DOCKER=1`)                                                     |
| 7a Web foundation  | merged | on `main`; 5 review fixes landed; 52 unit + 20 e2e pass                                                                                                     |
| 3 Auth             | merged | on `main`; 9 review fixes (rate-limit IP, disabled endpoints, input caps, 503 on session-store outage)                                                      |
| 4 Catalogue        | merged | on `main`; 7 review fixes; wave 3 on main: API 175 / web 110 / 37 e2e green                                                                                 |
| 6 Run / submit     | merged | on `main` after 4 review rounds: hidden cases graded in a separate judge call; only per-case status leaves it; residual channels documented in `mapping.ts` |
| 7b Workspace page  | merged | on `main`; 9 review fixes; 48 e2e pass including the unmocked solve test                                                                                    |

States: queued → in progress → reported → verified → reviewed → merged.

### Environment notes

- Wave 4 started from the trial-merged wave 3 branch while wave 3's fix rounds ran, so four agents worked at once on disjoint paths; parallel Playwright runs use `E2E_WEB_PORT`/`E2E_API_PORT` to avoid port clashes.
- Before wave 3, `createApp(config, deps)` gained a fixed request-context seam (`db` injected, `user` starts null) so auth and the catalogue can mount routers independently.
- Wave 2 was trial-merged on `integration/wave2` (full suite green) before review fixes; conflicts were limited to `pnpm-lock.yaml` (regenerated) and `.env.example`.
- Local Docker is currently unavailable on the main development machine; CI is the source of truth for container checks. Container-dependent checks (judge sandbox, real Postgres) run in CI on Ubuntu; locally the judge uses the `local-unsafe` backend (dev only, opt-in) and the database uses PGlite.

### Phase A result

Phase A is complete on `main`: sign up, open a problem, write NumPy code, run it against public and custom cases, submit it for grading by the sandboxed judge, and see it ticked in the catalogue. `apps/web/e2e/solve.spec.ts` proves that path with nothing mocked (real API, database and judge; the judge's Docker sandbox in CI).

Final local results on `main`: API 262, web 181, judge 235 (+24 Docker tests that run in CI), shared 4, browser 48, content 10/10.

First CI run on GitHub (2026-11-28) passed in about 8 minutes: real Postgres 16 migrated and seeded twice (second seed a no-op), judge 259 passed with the Docker sandbox suite running instead of skipping, content 10/10, browser 48 including the solve test grading real code in the Docker sandbox.

Known follow-ups before any public deployment: configure `TRUSTED_IP_HEADER`/`TRUSTED_PROXIES` for the auth rate limiter, move in-memory rate limits to shared storage before running more than one API instance, gVisor for the judge, and choose a licence.

## Phase B: retention features

Several Phase B features need new tables, and parallel slices generating migrations would collide in drizzle's journal. So one foundation slice lands the schema, content format and every Phase B DTO first; the feature slices then build in parallel against those fixed contracts.

```
Wave B1   [B1 foundation: schema, migration 0001, study-plan content, DTOs]   [11 visualisations]
               |
Wave B2   [8 profiles + leaderboard]   [9 stars, notes, POTD]   [10 study plans + topic lists]
               |
          [ Phase B merge, CI ]
```

| Slice                        | Wave | Owns (paths)                                                                                                                                                 | Depends on |
| ---------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| B1 Foundation                | B1   | `apps/api/src/db/schema`, `apps/api/drizzle` (0001), `apps/api/src/content`, `content/study-plans`, `content/tools`, Phase B DTOs appended to `api-types.ts` | none       |
| 11 Visualisations            | B1   | `apps/web/components/visualizations`, workspace statement mount, `ProblemDetailDto.visualizationKey`, three problem `visualization:` keys                    | none       |
| 8 Profiles + leaderboard     | B2   | `apps/api/src/profiles`, `/profiles/[username]`, `/leaderboard`, `/settings`, user-menu link                                                                 | B1         |
| 9 Stars, notes, POTD         | B2   | `apps/api/src/engagement`, star/notes UI in catalogue and workspace, home POTD card                                                                          | B1         |
| 10 Study plans + topic lists | B2   | `apps/api/src/study-plans`, `/study-plans`, `/study-plans/[slug]`, `/problem-list/[tag]`                                                                     | B1         |

Header navigation links for the new pages are added by the orchestrator at merge time, so no slice links to a page that does not exist yet.

### Phase B result

Phase B is merged on `main` (2026-11-30). Every slice went through a fresh review and a fix round before merging onto `integration/phase-b`; the orchestrator then added the cross-slice pieces: header links (Problems, Study plans, Leaderboard; below 640 px only Problems, with the footer linking the rest), study plan progress refreshed after a first solve, the shared `lib/use-viewer-id.ts` so server-rendered pages keep the server's viewer until the browser session answers, and a 60 s API test setup timeout.

Local results on the merged code: API 463, web 383, judge 235 (+24 Docker tests in CI), shared 36, browser 79, content 10/10 problems and 2/2 study plans.

Product decisions recorded during review: choosing a first username also starts the once-a-day change limit (closes a burst loophole; no instant typo fix); released usernames are immediately claimable; notes allow only basic formatting and http(s) links; anonymous profile, leaderboard, plan and POTD responses are cacheable for 30-300 s with `Vary: Cookie`, signed-in ones never.

## Phase C: study section

TensorDojo stays completely free and open source: no billing, no Pro tier, no AI tutor. Phase C adds a study section: structured courses that teach the ideas behind the practice problems, with interactive labs and reference tools around them.

**Originality rule.** The study section takes its _shape_ from comprehensive ML-learning sites (courses split into modules and lessons, roadmaps, interactive labs, a notation reference, a topic map), but every lesson, diagram, lab and piece of copy is written for TensorDojo. Nothing is copied or paraphrased from another site's material: most such material is commercial and copyrighted, and copying it would also make the repository impossible to publish. Standard topics (linear algebra, probability, attention) are fair game; someone else's explanations, examples, exercises and visual designs are not. Each content brief carries this rule and each content review checks it.

**What sets it apart:** every lesson links to the practice problems that exercise it, and solving those problems counts towards lesson progress, so studying and practising are one loop.

### Features

| Feature          | What it is                                                                                                                                                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Courses          | A course is an ordered set of modules; a module is an ordered set of lessons. Course index, module and lesson pages.                                                                                                       |
| Lessons          | Markdown with KaTeX maths, code blocks, callouts, embedded interactive labs, short self-check questions (answers revealed on demand, not graded server-side), "Practice this" links to problems, and prev/next navigation. |
| Progress         | Signed-in users mark lessons done; a lesson's linked problems being solved shows alongside. Course and module progress bars; "Continue" goes to the first unfinished lesson.                                               |
| Roadmaps         | Ordered paths across courses (for example "Maths for ML", "From NumPy to transformers") with milestones.                                                                                                                   |
| Labs             | An index of interactive widgets (the Phase B visualisation registry, extended). Labs can be embedded in lessons or opened full page.                                                                                       |
| Notation library | Replaced by inline explainers: each lesson and problem explains the symbols it uses in a collapsed "Symbols used here" panel, read from `content/notation/*.yaml`.                                                         |
| Topic map        | A prerequisite graph of lessons across courses, keyboard navigable, with the viewer's progress overlaid.                                                                                                                   |

Not in Phase C: a daily paper digest and a blog (they need a steady editorial stream, not a build), accounts beyond the existing ones, and anything paid.

### Content format

Content lives in the repository like problems do, validated by `content/tools/validate.py` and the API loader and synced by the seed: `content/courses/<course>/course.yaml`, `content/courses/<course>/<module>/module.yaml`, `content/courses/<course>/<module>/<lesson>.md` (front matter: slug, title, summary, prerequisites, problems, labs, notation, estimated minutes), `content/roadmaps/*.yaml` and `content/notation/*.yaml`. Lesson Markdown may embed only registered labs and check-question blocks through a small, validated directive syntax; no raw HTML.

### Waves

```
Wave C1   [C1 foundation: schema + migration 0002, content formats, validator + loader + sync, DTOs, three sample lessons]
               |
Wave C2   [C2a course + lesson pages, progress]   [C2b roadmaps + topic map]   [C2c notation library + labs index]
               |
Wave C3+  [content batches: about 12 original lessons per coder, reviewed for accuracy and originality, plus new labs]
```

| Slice                      | Wave | Owns (paths)                                                                                                                                                                                                                                | Depends on |
| -------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| C1 Study foundation        | C1   | `apps/api/src/db/schema` (study tables), `apps/api/drizzle` (0002), `apps/api/src/content` (courses, roadmaps, notation), `content/courses`, `content/roadmaps`, `content/notation`, `content/tools`, study DTOs appended to `api-types.ts` | none       |
| C2a Courses and progress   | C2   | `apps/api/src/study`, `/learn`, `/learn/[course]`, `/learn/[course]/[lesson]`, lesson renderer and directives                                                                                                                               | C1         |
| C2b Roadmaps and topic map | C2   | `apps/api/src/roadmaps`, `/roadmaps`, `/roadmaps/[slug]`, `/topics/map`                                                                                                                                                                     | C1         |
| C2c Notation and labs      | C2   | `apps/api/src/notation`, `/notation`, `/labs`, `/labs/[key]`, new lab registrations                                                                                                                                                         | C1         |
| C3 Content batches         | C3+  | `content/courses/**` only, one module or batch per coder                                                                                                                                                                                    | C2a        |

**Coverage goal: the most complete free ML curriculum there is.** The syllabus must cover every topic taught by the leading paid ML-learning sites, their premium tiers included, organised and titled TensorDojo's own way and written from scratch. A curriculum slice builds that syllabus and an internal, untracked coverage checklist (topic names only) to prove nothing is missing; topics are ideas and free to teach, but no other site's text, examples, exercises or structure is reused.

The study section has two halves:

- **Learn**: Mathematics for machine learning (first, because it underpins the existing problems), deep learning foundations, transformers and language models, AI research methods and paper reading, inference engineering, and robotics foundations.
- **Build in production** (its own section, not a course in the list above): system design fundamentals and classic case studies, then production AI systems: model serving and scaling, RAG and retrieval, agents and tool use, evaluation and monitoring, cost and latency engineering, reliability and failure modes, data pipelines and feedback loops, safety, privacy and governance.

Content is the long pole: a thorough maths course is well over a hundred lessons. Each content coder writes a batch of about 12 lessons; a reviewer checks mathematical accuracy, that every self-check answer is right, that linked problems exist, and originality; the orchestrator merges batches as they pass.

### Phase C additions (planned 2026-12-05)

**1. Readings from the best books and research papers.** Every lesson gains a curated "Go deeper" list, and the study section gains a Library page that collects them.

- Each reading names the source (book title, authors, edition, chapter and section; or paper title, authors, venue, year, arXiv or DOI), says in our own words what it covers and why it is worth the reader's time, and marks its level (intro, core, advanced, frontier).
- Links go only to legal, official copies: author- or publisher-hosted free editions, arXiv, open-access proceedings, or the publisher's page for paid books. Never mirrors or scanned copies.
- Lessons teach from these sources, they do not reproduce them: no copied passages, figures or exercises. Short quotations only where a definition must be exact, attributed, and rarely.
- Format: optional `readings` list in lesson front matter (`kind: book | paper | notes | video`, `title`, `authors`, `year`, `where` (chapter/section or venue), `url`, `level`, `why`). Both validators check required fields, `https` URLs, and a per-lesson cap of 8 readings. The Library page groups readings by course and topic, with filters for level and kind.
- A reading-curation pass per course (one agent per course) proposes the list against the syllabus; a reviewer checks that each reading is real, that the cited chapter covers the claimed topic, and that the link is legitimate.

**2. A third section: Robotics and autonomous systems.** It joins Learn and Build in production, and absorbs the existing `robotics-foundations` course.

| Course                                        | Covers                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Robotics foundations (existing)               | kinematics, dynamics, control, planning, ROS-style architectures                                                                                                                                                                                                                                                                                                                                                                                                  |
| Sensors and calibration                       | sensor models and noise; IMU (accelerometer and gyroscope bias and scale), magnetometer hard- and soft-iron calibration, barometer, GNSS; camera intrinsics and distortion, stereo and multi-camera extrinsics, camera-LiDAR and camera-IMU extrinsics, hand-eye calibration, robot kinematic calibration; time synchronisation; validating a calibration                                                                                                         |
| State estimation and sensor fusion            | Bayes filters, Kalman/EKF/UKF, complementary filters, particle filters, factor graphs, visual-inertial odometry, SLAM                                                                                                                                                                                                                                                                                                                                             |
| Aerial robotics: drones                       | multirotor dynamics, motors and propellers, flight-controller architecture, attitude and position control, PID and cascaded-loop tuning, ESC and motor calibration, pre-flight checks, failsafes and geofencing, simulation and hardware-in-the-loop, logging and flight-log analysis, airspace rules and safe testing                                                                                                                                            |
| Machine learning for robots                   | perception for manipulation and navigation, imitation learning, reinforcement learning for control, sim-to-real transfer and domain randomisation, learned dynamics models, vision-language-action models, evaluating robot policies                                                                                                                                                                                                                              |
| Safety-critical and defence-relevant autonomy | system safety engineering (hazard analysis, FMEA, safety cases), verification and validation of ML components, robustness and adversarial defence, assurance and certification frameworks, human-machine teaming and meaningful human control, security of robotic systems (secure boot, link encryption, tamper detection, defending against spoofing and jamming), testing in simulation and ranges, ethics, international humanitarian law and export controls |

Scope line for the last course: TensorDojo teaches the engineering that makes autonomous systems reliable, secure, verifiable and lawful. It does not teach weapon targeting, munition guidance, lethality, evading detection or countermeasures, or attack tactics, and content batches for this section get an extra review against that line.

Hardware is optional: every course runs in simulation (open simulators and recorded sensor datasets), with notes for learners who have a drone or robot arm.

**3. Live simulations for the robotics section.** Every robotics course gets interactive simulations that run live in the browser, embedded in lessons and listed under `/labs`. The learner changes parameters, or writes a controller or estimator, and watches the system respond in real time.

- **Engine.** A small client-side simulation runtime in `apps/web`: a fixed-step physics loop (RK4, with a semi-implicit Euler option) in a Web Worker. Every robotics sim renders as a 3-D scene in WebGL via three.js (react-three-fiber in the React tree). Learners can orbit, zoom and pan, and switch to follow-cam or first-person (onboard) views. Scenes have lighting and shadows, and overlay vectors, frames (TF axes), trajectories and covariance ellipsoids. Live 2-D plots of states and errors sit beside the scene. Models load as glTF and are rendered at adaptive quality; a low-power mode keeps it smooth on laptops, and WebGPU is used where available. Even planar topics (a 2-link arm, a differential-drive robot, a 1-D Kalman filter) are shown in a 3-D world. Runs are deterministic: seeded noise, so a run can be replayed, shared by URL and checked in tests. It provides play, pause, step, slow-motion, reset, live plots of states and errors, and fault injection (sensor bias, noise, dropout, delay, wind gusts, motor loss).
- **Learner code.** Learners write the controller or filter in Python. It runs in the browser through Pyodide in a worker, called once per control tick with a time budget; if a tick runs too long, the sim pauses with a clear message. No server round trip, so the loop stays live. Graded versions also run headless on the judge, using the same scenario files and pass criteria (for example: settles within 2 s, overshoot under 10 %, tracking error under 5 cm).
- **Content format.** Scenarios are content-as-code, `content/sims/<key>/sim.yaml`: model, parameters, ranges, noise, faults, a starter controller and pass criteria. They are validated by both validators like labs, and embedded in a lesson with a `sim` directive.
- **Simulations per course** (first set; the syllabus extension slice expands it lesson by lesson):
  - _Robotics foundations_: a 2-link arm's forward and inverse kinematics; joint PID control; a cart-pole; a differential-drive robot following a path; A* and RRT planners on an editable map.
  - _Sensors and calibration_: the learner calibrates live, simulated sensors.
    - IMU: six-position accelerometer calibration, and estimating gyro bias from a still period.
    - Magnetometer: a hard- and soft-iron ellipse fit, from raw points to a sphere.
    - Camera: a virtual checkerboard for intrinsics and distortion.
    - Extrinsics: camera-LiDAR alignment, and hand-eye calibration on a simulated arm.
    - Time synchronisation: a time-offset estimator.
    - Each one shows the residual errors before and after.
  - _State estimation and sensor fusion_: a 1-D and 2-D Kalman filter with a covariance ellipse; EKF localisation against landmarks; a complementary filter versus an EKF for attitude; a particle filter on a map; a small pose-graph SLAM.
  - _Aerial robotics: drones_:
    - A quadrotor in 3-D with motor and propeller models.
    - Cascaded PID tuning (rate, then attitude, then position), with step responses.
    - ESC and motor thrust-curve calibration.
    - Wind and gust rejection.
    - Failsafe behaviour: link loss, low battery, geofence return-to-home.
    - Replaying a recorded flight log against the sim.
  - _Machine learning for robots_: training a small policy in the browser (cart-pole or reach) with live reward curves; domain randomisation sliders that show the gap between sim and "real"; imitation learning from recorded demonstrations.
  - _Safety-critical autonomy_: runtime monitors and safety envelopes (a filter that overrides an unsafe command); GNSS spoofing and IMU fault detection with a fallback; sensor-degradation sweeps for V&V. Defensive only, under the scope line above.
- **3-D sensor sims.** The scene also drives simulated sensors: a virtual camera rendered from the 3-D scene (for checkerboard calibration and visual odometry), a ray-cast LiDAR point cloud, and IMU and GNSS readings derived from the rigid-body state. Calibration and estimation labs work on data the learner can see being produced in 3-D.
- **Heavier work** (full ROS/Gazebo-class scenes, photoreal camera sims) stays optional: lessons link to open simulators that learners run locally, with step-by-step setup notes. The in-browser sims cover everything needed to finish a course.

**Sequencing.** After the C2 platform merges: (a) a small format slice adds `readings` and the Library page, and a `robotics` section value; (b) a syllabus extension slice writes `docs/syllabus/` files for the four new robotics courses in the same per-lesson format, naming the simulation each lesson uses; (c) a simulation engine slice builds the runtime, the `sim.yaml` format, the `sim` directive, Pyodide controllers and headless judge grading, proved with three sims (2-link arm, 1-D Kalman filter, quadrotor attitude PID); (d) reading curation runs per course alongside content batches; (e) robotics content batches, each shipping its lessons' sims, run after the maths course's foundations they depend on (linear algebra, probability, calculus).

## Phase D: Tensor Competes (planned)

A Compete tab for timed programming contests with a locked, monitored editor and no AI assistance. The full plan, covering formats, judge extensions, layered anti-cheat, ratings and phases D1–D6, is in [`docs/plan-tensor-competes.md`](docs/plan-tensor-competes.md).

## Later phases

Phase D (SQL and GPU tracks, assessments, GitHub sync, hardening) follows the same lifecycle, planned wave by wave when Phase C is underway. Billing and an AI tutor are out of scope: TensorDojo is free.

## Before the repository goes public

- [ ] Choose a licence (MIT / Apache-2.0 for maximum reuse, or AGPL-3.0 to keep hosted forks open) and add `LICENSE`.
- [ ] Add `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md` (the judge runs untrusted code, so a private reporting channel matters).
- [ ] Secret scan over the full git history; confirm only `.env.example` is tracked.
- [ ] Confirm every problem in `content/` is original and passes `validate.py`.
- [ ] Internal planning notes stay untracked (`.gitignore`, "internal notes").
- [ ] README: what it is, architecture diagram, local setup, how to add a problem.
- [ ] Sandbox hardening reviewed (gVisor or equivalent) and documented before any public deployment.
