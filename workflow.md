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

## Later phases

Phase C (billing, AI tutor) and Phase D (SQL and GPU tracks, assessments, GitHub sync, hardening) follow the same lifecycle, planned wave by wave when Phase B is merged.

## Before the repository goes public

- [ ] Choose a licence (MIT / Apache-2.0 for maximum reuse, or AGPL-3.0 to keep hosted forks open) and add `LICENSE`.
- [ ] Add `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md` (the judge runs untrusted code, so a private reporting channel matters).
- [ ] Secret scan over the full git history; confirm only `.env.example` is tracked.
- [ ] Confirm every problem in `content/` is original and passes `validate.py`.
- [ ] Internal planning notes stay untracked (`.gitignore`, "internal notes").
- [ ] README: what it is, architecture diagram, local setup, how to add a problem.
- [ ] Sandbox hardening reviewed (gVisor or equivalent) and documented before any public deployment.
