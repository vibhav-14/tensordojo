# TensorDojo

A coding-practice platform for NumPy and ML problems. Practice code runs in the learner's own browser; contest submissions, and problems that are whole programs, are graded by a server-side judge.

## Layout

| Path              | What                                                    |
| ----------------- | ------------------------------------------------------- |
| `apps/web`        | Next.js (App Router, Tailwind CSS) front end, port 3000 |
| `apps/api`        | Hono API on Node, port 4000                             |
| `apps/judge`      | Python judge package (pytest)                           |
| `apps/edge`       | Cloudflare Worker: serves the site and its `/api/*`     |
| `packages/shared` | Shared TypeScript types and the API response envelope   |

## Where code runs

A practice problem that asks for a function runs in a Web Worker in the browser, with [Pyodide](https://pyodide.org) (Python and NumPy compiled for the web, MPL-2.0, served unmodified). It uses the judge's own `harness.py` and `compare.py`, so changing either changes both. `apps/web/scripts/prepare-python.ts` puts the files into `apps/web/public/` when Next starts or builds; the first time it downloads NumPy (about 3 MB) and checks its hash. A result the browser worked out is stored as not verified and does not count on the leaderboard. See [docs/architecture.md](docs/architecture.md).

## Prerequisites

- Node 24 and pnpm 9 (`corepack enable` picks up the pinned version)
- Python 3.12
- Docker, for Postgres and Redis

## Setup

```sh
pnpm install
cp .env.example .env
docker compose up -d          # Postgres 16 on 5432, Redis 7 on 6379

# The judge tests need pytest. `pnpm test` uses apps/judge/.venv when it
# exists, otherwise `python` from PATH.
python -m venv apps/judge/.venv
apps/judge/.venv/Scripts/python -m pip install "pytest>=8"   # Windows
# apps/judge/.venv/bin/python -m pip install "pytest>=8"     # Linux/macOS
```

## Commands

Run from the repo root. Each fans out to the workspace packages with `pnpm -r`.

| Command          | Does                                                 |
| ---------------- | ---------------------------------------------------- |
| `pnpm dev`       | Builds `shared`, then runs web and api in watch mode |
| `pnpm build`     | Builds every package except the site (see below)     |
| `pnpm test`      | Vitest (api, shared) and pytest (judge)              |
| `pnpm lint`      | ESLint                                               |
| `pnpm typecheck` | `tsc --noEmit` in every TypeScript package           |
| `pnpm format`    | Prettier                                             |

`pnpm test`, `pnpm typecheck` and `pnpm dev` build `packages/shared` first, because the apps consume its compiled output.

### Building the site

`next dev` renders pages as you ask for them. The published site is plain files: every page is built once, from the content an API has at that moment, into `apps/web/out`. So the API must be running, with the content seeded:

```sh
cd apps/web
API_URL=http://localhost:4000 NEXT_PUBLIC_API_URL= SITE_URL=http://localhost:3000 pnpm build
# Serve it as Cloudflare does, with the API behind it:
pnpm --filter @tensordojo/edge exec wrangler dev --port 3000 --var API_ORIGIN:http://localhost:4000 --var ORIGIN_SECRET:local
```

`API_URL` is where the build reads from, `SITE_URL` the address the site will have, and an empty `NEXT_PUBLIC_API_URL` means the browser finds the API on the site's own address. The browser tests build and serve the site this way.

Health check: `curl http://localhost:4000/api/health` returns `{"status":"success","data":{"ok":true}}`.
