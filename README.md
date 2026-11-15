# TensorDojo

A coding-practice platform for NumPy and ML problems. Users solve problems in a browser editor and a server-side judge grades their submissions.

## Layout

| Path              | What                                                    |
| ----------------- | ------------------------------------------------------- |
| `apps/web`        | Next.js (App Router, Tailwind CSS) front end, port 3000 |
| `apps/api`        | Hono API on Node, port 4000                             |
| `apps/judge`      | Python judge package (pytest)                           |
| `packages/shared` | Shared TypeScript types and the API response envelope   |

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
| `pnpm build`     | Builds every package                                 |
| `pnpm test`      | Vitest (api, shared) and pytest (judge)              |
| `pnpm lint`      | ESLint                                               |
| `pnpm typecheck` | `tsc --noEmit` in every TypeScript package           |
| `pnpm format`    | Prettier                                             |

`pnpm test`, `pnpm typecheck` and `pnpm dev` build `packages/shared` first, because the apps consume its compiled output.

Health check: `curl http://localhost:4000/api/health` returns `{"status":"success","data":{"ok":true}}`.
