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

| Slice              | Wave         | Owns (paths)                                                                                                       | Depends on | Done-check (summary)                                                          |
| ------------------ | ------------ | ------------------------------------------------------------------------------------------------------------------ | ---------- | ----------------------------------------------------------------------------- |
| 1 Scaffold         | 1            | repo root config, shells of `apps/*`, `packages/shared`, CI, compose                                               | —          | install, build, test, lint, typecheck green; `/api/health` answers            |
| 2a Seed content    | 1            | `content/`                                                                                                         | —          | 10 original problems; `validate.py` passes and catches broken input           |
| 2b Schema + loader | in fix round | verified on PGlite; review: approve with fixes (7 should-fix)                                                      |
| 5 Judge worker     | in fix round | 139 tests pass locally, Docker tests skip; security review: approve with fixes (10 should-fix, no escape found)    |
| 7a Web foundation  | in fix round | 37 unit + 17 e2e pass; review: approve with fixes (5 should-fix, no XSS found)                                     |
| 3 Auth             | 3            | `apps/api/src/auth`, `apps/api/src/middleware/session.ts`, `apps/web/app/auth`                                     | 2b, 7a     | sign-up, sign-in, `/api/me`, sign-out pass; unauthenticated call is 401       |
| 4 Catalogue        | 3            | `apps/api/src/routes/problems.ts`, `tags.ts`, `packages/shared/src/api-types.ts`, `apps/web/app/problems/page.tsx` | 2b, 7a     | no hidden data in responses; list filters work                                |
| 6 Run / submit     | 4            | `apps/api/src/routes/execution.ts`, judge client, rate limiter                                                     | 3, 4, 5    | accepted and wrong-answer flows; hidden cases never returned; 429 after limit |
| 7b Workspace page  | 4            | `apps/web/app/problems/[slug]`                                                                                     | 4, 7a      | browser test solves a seed problem end to end                                 |

### Contracts pinned up front

Parallel slices agree through contracts written before the wave starts, not through each other's code.

- **Problem content format** — `content/README.md` (folder per problem: `problem.yaml`, `statement.md`, `starter.py`, `solution.py`, `tests.json`).
- **API envelope** — `{status: "success", data}` or `{status: "error", message, code}`; codes in `packages/shared`.
- **Judge request and result types** — `packages/shared/src/judge.ts`, owned by slice 5. The judge is an internal HTTP service (`POST /execute`, shared-secret header) that the API calls synchronously; a queue is deferred until load requires one.
- **HTTP DTOs** (problem list, problem detail, run, submit) — `packages/shared/src/api-types.ts`, owned by slice 4 and written to the shapes in the wave-3 brief so wave 4 can build both sides at once.
- **Invariant:** expected outputs, hidden test cases and reference solutions never leave the API.

## Status

| Slice              | State        | Notes                                                                                                           |
| ------------------ | ------------ | --------------------------------------------------------------------------------------------------------------- |
| 1 Scaffold         | merged       | on `main`; reviewed; non-conflicting fixes applied, API-side fixes after 2b                                     |
| 2a Seed content    | merged       | on `main`; validator re-run green (10/10)                                                                       |
| 2b Schema + loader | in fix round | verified on PGlite; review: approve with fixes (7 should-fix)                                                   |
| 5 Judge worker     | in fix round | 139 tests pass locally, Docker tests skip; security review: approve with fixes (10 should-fix, no escape found) |
| 7a Web foundation  | in fix round | 37 unit + 17 e2e pass; review: approve with fixes (5 should-fix, no XSS found)                                  |
| 3 Auth             | queued       |                                                                                                                 |
| 4 Catalogue        | queued       |                                                                                                                 |
| 6 Run / submit     | queued       |                                                                                                                 |
| 7b Workspace page  | queued       |                                                                                                                 |

States: queued → in progress → reported → verified → reviewed → merged.

### Environment notes

- Wave 2 was trial-merged on `integration/wave2` (full suite green) before review fixes; conflicts were limited to `pnpm-lock.yaml` (regenerated) and `.env.example`.
- Local Docker is currently unavailable on the main development machine. Container-dependent checks (judge sandbox, real Postgres) run in CI on Ubuntu; locally the judge uses the `local-unsafe` backend (dev only, opt-in) and the database uses PGlite.

## Later phases

Phase B (profiles, leaderboard, stars, notes, study plans, visualisations), Phase C (billing, AI tutor) and Phase D (SQL and GPU tracks, assessments, GitHub sync, hardening) follow the same lifecycle. They are planned wave by wave when Phase A is merged.

## Before the repository goes public

- [ ] Choose a licence (MIT / Apache-2.0 for maximum reuse, or AGPL-3.0 to keep hosted forks open) and add `LICENSE`.
- [ ] Add `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md` (the judge runs untrusted code, so a private reporting channel matters).
- [ ] Secret scan over the full git history; confirm only `.env.example` is tracked.
- [ ] Confirm every problem in `content/` is original and passes `validate.py`.
- [ ] Internal planning notes stay untracked (`.gitignore`, "internal notes").
- [ ] README: what it is, architecture diagram, local setup, how to add a problem.
- [ ] Sandbox hardening reviewed (gVisor or equivalent) and documented before any public deployment.
