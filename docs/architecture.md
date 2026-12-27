# System design: running TensorDojo for many people, at almost no cost

**Status 2026-12-27:** design agreed as the target; nothing is deployed. The build order is at the end. Host limits below were read from the hosts' own pages on this date and must be checked again before launch.

## The idea in one paragraph

Almost everything on the site is the same for every visitor and changes only when we publish. So we build those pages once and serve them as plain files from Cloudflare's network, where they are free and cannot overload anything of ours. Practice code runs in the learner's own browser. What is left for our servers is small: signing in, saving progress, and contests.

```mermaid
flowchart LR
  B["Browser<br/>runs practice code"]
  subgraph CF["Cloudflare (one address for everything)"]
    S["Static files<br/>pages, scripts, Python runtime"]
    W["Edge Worker<br/>/api/* only"]
  end
  A["API containers<br/>0 to N copies"]
  P["Postgres (Neon)<br/>through its pooler"]
  J["Judge (Docker)<br/>only during contests"]
  B --> S
  B -->|signed-in actions| W --> A --> P
  A -->|contest code| J
```

## What each part does

| Part                                     | Runs on                                                                                                                     | Why                                                                                                                                                                                                |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages, lessons, problem statements, labs | Static files on Cloudflare                                                                                                  | Requests to static files are free and not limited. A visitor who is not signed in never reaches our API or database.                                                                               |
| Running and checking practice code       | The browser (Pyodide: Python and NumPy)                                                                                     | Every learner brings their own computer, so cost does not grow with users, and strangers' code never touches our machines.                                                                         |
| `/api/*` entry                           | A small Cloudflare Worker                                                                                                   | Keeps site and API on one address, so sign-in cookies are first-party. Refuses oversized and too-frequent requests before they cost anything, and adds a secret header so nobody can go around it. |
| API                                      | The existing Node app in a container that scales from zero (Google Cloud Run is the first choice; any container host works) | Free Workers allow 10 ms of CPU per request, too little for hashing a password. The API keeps no state in memory, so more copies can start at any time.                                            |
| Data                                     | Neon Postgres, through its connection pooler                                                                                | The app already uses Postgres. The pooler lets many API copies share few database connections.                                                                                                     |
| Contest judge                            | One Docker machine, switched on for a contest                                                                               | Contest results have to be trusted, so they are checked on our side, with a queue.                                                                                                                 |

## How a page is built

- `next build` writes every page as a file (`output: "export"`). A page asks the API for its content once, as a visitor would (`apps/web/lib/prebuilt.tsx`); if the API does not have it, the build stops, so a broken site is never published. An address with no page is a real 404.
- A page never knows at build time who will read it. The API sets a readable `tensordojo.signed_in` cookie next to the real session cookie; it holds no secret and grants nothing. Without it the browser asks the API nothing. With it, the page first shows the visitors' copy and then loads the learner's own.
- What cannot be known ahead is loaded by the browser: the account pages, the leaderboard, public profiles (one page for every name) and the state of a contest. A contest created after the build has no page until the next one.
- **Build the site again after a contest starts and after it ends.** At the start its problems appear in signed-in learners' lists, but their practice pages do not exist until then (the contest's own pages do). At the end a build lets everybody run them in the browser.
- `apps/web/lib/hosting.ts` writes the host's rules (security headers, caching, redirects) from the same code `next dev` uses.

## Rules that keep it fast

1. **A page view never touches the database.** The free database plan includes 100 compute hours a month and sleeps when idle; anonymous reading must not wake it.
2. **Your own progress loads after the page.** The page is the same file for everyone; solved marks, stars and notes are fetched separately, only when signed in. If the API is down, reading and practising still work.
3. **The site is built from this repository**, against a database that is filled from `content/` and thrown away afterwards. Publishing content is a build, not a change to the live database.
4. **No state in API memory.** Sessions and sign-in limits live in the database. We do not cache sessions in a cookie: that saves one short lookup but keeps a signed-out session working for some minutes.
5. **API and database sit in the same city.** A request makes several queries, and each one pays the distance.
6. **Every limit has a planned answer:** a friendly "try again shortly" with `Retry-After`, never a hung page.

## What happens to cheating

Practice tests reach the browser, so a practice result can be faked. The code is public anyway. Therefore:

- A practice solve counts for the learner's own progress, and is stored as **not verified**.
- The leaderboard counts only **verified** solves, which come from the judge.
- Tests of a contest problem are never sent to a browser before the contest has ended.

## How far each step goes

| Stage   | Monthly cost                  | What limits it first                                                                                                                                                                         |
| ------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Launch  | Free, plus a domain if wanted | 100,000 API requests a day through the free Worker. Pages and practice runs are not limited. Assuming about 15 API requests per signed-in visit, that is about 6,000 signed-in visits a day. |
| Growing | about $5 plus database use    | Workers Paid removes the daily limit; Neon's pay-as-you-go plan removes the sleep and the hour limit.                                                                                        |
| Large   | grows with use                | Database writes. Then: a read replica for profiles and the leaderboard, submissions partitioned by month, old submitted code moved to object storage.                                        |

The 15 requests per visit is an assumption until the load test measures it.

## Failure plan

| If this fails          | Visitors see                                                        | We do                                                                                                      |
| ---------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| API or database        | Pages and practice work; progress is not saved and the page says so | Restart, or go back to the previous version                                                                |
| A bad release          | Errors on the new version                                           | Go back to the previous version of the site or API; database changes must work with both versions          |
| Data loss              | Missing progress                                                    | Restore. The free plan keeps only 6 hours of history, so a nightly encrypted dump goes to separate storage |
| Judge during a contest | "The judge is busy"                                                 | Submissions wait in the queue; the contest can be extended, before it ends                                 |

## Before opening to the public

Password reset and email verification, a privacy page and account deletion, a secret scan of the repository's history, an alert when the site or API stops answering, and a hard spending limit (at most N API copies).

## Build order

1. **Practice code in the browser:** the runner, saving self-checked results, verified and unverified solves.
2. **Static pages:** every public page built ahead of time, with personal data loaded afterwards.
3. **Production API:** container, edge Worker, sign-in limits in the database, clean shutdown.
4. **Deployment:** automatic release from `main`, nightly backup, load test, alerts, step-by-step guide.
5. **Go live:** needs the owner's accounts (Cloudflare, Neon, the container host) and a domain if wanted.

Sources read on 2026-12-27: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [static assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [Cloud Run pricing](https://cloud.google.com/run/pricing), [Neon plans](https://neon.com/docs/introduction/plans), [Neon pooling](https://neon.com/docs/connect/connection-pooling), [Pyodide](https://pyodide.org/en/stable/usage/downloading-and-deploying.html).
