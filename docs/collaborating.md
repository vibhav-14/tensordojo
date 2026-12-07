# Collaborating on TensorDojo

<!-- prettier-ignore-start -->

A guide for a second contributor joining the build. It covers what the project is, how the work is organised, what you own, and exactly how to get your work onto GitHub. Read it once end to end before you start.

## 1. What TensorDojo is

A free, open-source platform for learning machine learning by doing:

- **Practice problems.** Each problem asks you to write one NumPy or ML function in the browser. A sandboxed judge grades it against public and hidden test cases.
- **Study section.** Courses made of short lessons with worked maths, embedded interactive labs and self-check questions. Each lesson links to the practice problems that put it into code. Roadmaps and a topic map tie the courses together.
- **No paywall, ever.** There is no billing, no "Pro" tier and no AI tutor. Everything is free and will be open-sourced.

The full plan lives in [`workflow.md`](../workflow.md). The lesson-by-lesson syllabus for every course lives in [`docs/syllabus/`](syllabus/): 11 courses and about 530 lessons, with a robotics section planned.

### Where things stand

| Area | State |
|---|---|
| Phase A: problems, editor, judge, auth | done, on `main` |
| Phase B: profiles, stars, notes, problem of the day, study plans, visualisations | done, on `main` |
| Phase C platform: courses, lessons, labs, roadmaps, topic map | done, on `main` |
| Mathematics for ML, modules 1–4 (41 lessons) | done, on `main` |
| Mathematics for ML, modules 5–13 | **maintainer**, in progress |
| Notation shown inline in lessons and problems, replacing the separate Notation page | **maintainer**, in progress |
| Readings, Library page, robotics section, 3-D simulations | **maintainer**, planned |
| **Machine Learning Fundamentals course** | **you** (section 3) |
| **New practice problems for that course** | **you** (section 3) |

## 2. The stack in one minute

A pnpm monorepo:

| Path | What |
|---|---|
| `apps/web` | Next.js 16 (App Router), React 19, Tailwind 4, CodeMirror editor, Markdown with KaTeX |
| `apps/api` | Hono on Node, Drizzle ORM, Postgres (PGlite in tests and local dev), better-auth |
| `apps/judge` | Python FastAPI judge that runs submissions in a Docker sandbox (a `local-unsafe` mode exists for local dev only) |
| `packages/shared` | TypeScript DTOs shared by web and API |
| `content/` | All problems, courses, lessons, labs and roadmaps as plain files. **This is where almost all of your work goes.** |

Content is code. Lessons are Markdown files with YAML front matter, and problems are folders of YAML, Markdown, Python and JSON. Two validators check every file with identical rules: `content/tools/validate.py`, and the TypeScript loader in the API. The API syncs content into the database when it starts. [`content/README.md`](../content/README.md) documents every format: read its "Problem format", "Study section", "Courses and modules" and "Lessons" sections before writing anything.

## 3. What you own

You own one whole course end to end, plus the new practice problems that course calls for. Nobody else touches these files, so you will not hit merge conflicts with the maintainer.

### Stream A: the Machine Learning Fundamentals course

- **Syllabus:** [`docs/syllabus/machine-learning-fundamentals.md`](syllabus/machine-learning-fundamentals.md). Every lesson is already specified: slug, objective, concepts, prerequisites, practice problems, lab, notation and length. Follow it. If you think the syllabus is wrong, say so in your pull request rather than changing it silently.
- **Where the files go:** `content/courses/machine-learning-fundamentals/`. Create `course.yaml`, then one folder per module with a `module.yaml` and one `.md` file per lesson. Copy the shape of `content/courses/mathematics-for-machine-learning/`, which is finished and reviewed.
- **Order:** module by module, 1 to 6. **One module = one branch = one pull request.**
- **Symbols:** each lesson lists the symbols it uses. Reuse existing entries wherever they exist. Add only ML-specific symbols, in `content/notation/ml-<module-slug>.yaml`, with slugs that start with `ml-`. See the ownership table in section 5. The site shows these entries inline, in a "Symbols used here" panel on each lesson and problem.
- **Prerequisites on maths lessons that don't exist yet:** some of your lessons list prerequisites like `mathematics-for-machine-learning/expectation`, which is in a maths module still being written. If the validator rejects a link because the target lesson isn't on `main` yet, drop that link and list it under "Deferred prerequisites" in your PR description. The maintainer adds it back once the maths lesson lands.

### Stream B: new practice problems

- The syllabus marks some practice items as `idea:` or "new problem idea". These are problems that don't exist yet. Build the ones your course needs.
- **Where the files go:** `content/problems/<slug>/`, containing `problem.yaml`, `statement.md`, `starter.py`, `solution.py` and `tests.json`. Generate the expected outputs with `content/tools/gen_expected.py`, never by hand. Include hidden test cases and edge cases (empty input, ties, large values, numerical stability).
- Put problems in their own pull request, or in the PR of the module that first uses them. Keep each PR small enough to review: one module, or about 5 problems.

### Quality bar (every lesson and problem is reviewed against this)

1. **Correct.** Every formula, worked number and self-check answer is right. Check worked numbers with a quick NumPy script.
2. **Exactly one right answer per self-check.** Each wrong choice gets an explanation that is actually true.
3. **Symbols defined before use.** No symbol appears before the lesson (or an earlier lesson) explains it.
4. **Original.** Write everything yourself: prose, examples, numbers, exercises. Do not copy or closely paraphrase any book, course, documentation page or website, including NumPy, PyTorch and scikit-learn docs and other learning platforms. Invent your own numbers for worked examples instead of reusing famous ones. Cite real sources only as further reading. This rule matters most of all, because the project will be open-sourced.
5. **Right length.** A lesson's stated reading time should roughly match its word count (about 200 words per minute, plus time for the maths). Lessons so far run 1,000–1,500 words with 2–4 checks.
6. **Safe Markdown only.** No raw HTML, no images, and links only to allowed schemes. The validator enforces this.

## 4. Setting up

You need Node 24 with pnpm 9 (run `corepack enable`), Python 3.12, and Git. Docker is optional: without it, you run the judge in `local-unsafe` mode for local development, and CI covers Docker and Postgres.

```sh
git clone https://github.com/vibhav-14/tensordojo.git
cd tensordojo
pnpm install --frozen-lockfile
cp .env.example .env            # then point DATABASE_URL at PGlite, e.g. DATABASE_URL=pglite://./.data/local

# judge (needed for tests and for running problems locally)
python -m venv apps/judge/.venv
apps/judge/.venv/Scripts/python -m pip install -e "./apps/judge[dev]"   # Windows
# apps/judge/.venv/bin/python -m pip install -e "./apps/judge[dev]"     # macOS / Linux

# content tools
pip install numpy               # or use content/.venv as described in content/README.md
```

Run the site locally in three terminals:

```sh
# 1. judge (dev only, runs code unsandboxed)
cd apps/judge && JUDGE_ENV=development JUDGE_PORT=4210 JUDGE_SANDBOX=local-unsafe JUDGE_ALLOW_UNSAFE_LOCAL=1 node scripts/dev.mjs
# 2. API: migrates, syncs content, serves on 4200 (set PORT=4200, WEB_ORIGIN=http://localhost:3200, JUDGE_URL=http://127.0.0.1:4210 in .env)
cd apps/api && pnpm db:migrate && pnpm db:seed && pnpm dev
# 3. web on 3200
cd apps/web && NEXT_PUBLIC_API_URL=http://localhost:4200 API_URL=http://localhost:4200 pnpm exec next dev --port 3200
```

Open http://localhost:3200/learn. Restart the API after you change content, so the sync runs again.

## 5. The workflow, step by step

The repository is private, so the maintainer has to add you as a collaborator first: GitHub → Settings → Collaborators. You will get an invite by email.

1. **Start from fresh `main`:**
   ```sh
   git switch main && git pull
   git switch -c content/mlf-m01-learning-problem
   ```
   Name branches `content/mlf-mNN-<module-slug>` for lessons and `content/problems-<topic>` for problems.
2. **Write** the module's lessons, symbols and any problems.
3. **Check locally.** All of these must pass before you push:
   ```sh
   python content/tools/validate.py
   pnpm --filter @tensordojo/api test -- content
   pnpm lint && pnpm typecheck
   ```
   If you touched anything outside `content/`, also run `pnpm -r build && pnpm -r test`.
4. **Look at it** in the local site: every lesson renders, the maths displays, and every self-check has the right answer.
5. **Commit** in small, clear commits that say why, for example `content(mlf): add the learning-problem module`. Do not add `Co-Authored-By` or "generated with" lines to commits.
6. **Push and open a pull request into `main`:**
   ```sh
   git push -u origin content/mlf-m01-learning-problem
   gh pr create --base main --title "content(mlf): module 1, the learning problem" --body "<what's in it, deferred prerequisites, anything you're unsure about>"
   ```
7. **CI runs on every pull request.** It builds, tests, lints, typechecks, validates content and runs the judge with Docker and Postgres. Fix anything red.
8. **The maintainer reviews and merges.** Expect review comments on accuracy, answer keys and originality, as described in section 3. Push fixes to the same branch. Never push directly to `main`, never force-push `main`, and don't merge your own PRs.
9. After it merges, start the next module from fresh `main`.

### Rules that keep two people from colliding

The maintainer is working on these at the same time as you:
- the maths course: `content/courses/mathematics-for-machine-learning/**`, plus its `content/notation/*.yaml` files;
- the application code: `apps/**` and `packages/**`;
- the content validators and `content/README.md`;
- labs;
- roadmaps;
- the existing problems.

The table below lists every shared resource and who owns it. Nothing outside your column should ever change in your PRs.

| Resource | Yours | Maintainer's |
|---|---|---|
| Course folder | `content/courses/machine-learning-fundamentals/**` | every other course |
| Notation files | new files named `content/notation/ml-<module-slug>.yaml` | all other notation files |
| Notation slugs | ML-specific symbols only (hypothesis class, risk, loss, metrics, kernels…). Start every slug with `ml-`, e.g. `ml-empirical-risk`. | general maths symbols: probability, expectation, variance, calculus, linear algebra, sets, sums |
| Practice problems | only the new slugs your syllabus lists (`kfold-indices`, `polynomial-features`, `ridge-closed-form`, `r2-score`, `knn-predict`, `multinomial-naive-bayes`, `hinge-loss`, `rbf-kernel-matrix`, `best-split`, `majority-vote`, `boosting-residuals`, `precision-recall-f1`, `roc-auc`, `expected-calibration-error`, `successive-halving`, `kmeans-step`, `gmm-responsibilities`, `zscore-outliers`, `lag-features`, `ndcg-at-k`) | the existing problems in `content/problems/`. You may link to them from lessons, but don't edit them. |
| Labs | none: labs are application code | all labs, including the ones your syllabus names (`bias-variance-polyfit`, `decision-boundary`, `gaussian-ellipse`, `least-squares-fit`, `pca-projector`, `threshold-and-roc`) |
| Code, validators, `content/README.md`, roadmaps, `labs.yaml`, study plans, `workflow.md`, `docs/syllabus/**` | none | all of them |

What to do when you need something from the maintainer's side:
- **A general maths symbol that isn't on `main` yet,** such as $\mathbb{E}$ before the probability module lands: use it in your lesson with a one-line plain-English gloss. List it under "Symbols needed from maths" in your PR. Don't create the entry yourself.
- **A lab that isn't registered yet:** leave the lab out of the lesson, write the idea in prose, and list it under "Labs needed" in your PR. The maintainer builds the lab and adds the embed.
- **A link to a maths lesson that isn't on `main` yet:** list it under "Deferred prerequisites", as described in section 3.
- **Symbols on a problem page:** problems are getting an optional `notation: [slug, ...]` field that shows the symbols on the problem page. Once it's on `main` (check `content/README.md`), fill it in on your new problems.
- **Anything else** (a code change, a validator rule, a fix to another course): open an issue or mention it in your PR instead of editing it.

Keeping your branch current:
- Pull `main` before each new branch.
- If your PR falls behind, run `git merge main` into it. Don't rebase a branch that someone has already reviewed.
- If `validate.py` reports a duplicate slug after a merge, rename **your** slug.

## 6. If you use Claude Code (or another coding agent)

This is how the maintainer works, and it suits content well:

- **Draft with a cheaper model, review with a stronger one.** A Sonnet agent drafts a module; a fresh Opus agent reviews it against the quality bar in section 3. The review verdict is "merge", "merge after fixes" or "blocked". The drafting agent then fixes every blocker and should-fix item.
- **Brief each agent with the syllabus section for its module,** the content formats in `content/README.md`, the quality bar above and the rule "only edit these paths".
- **Keep a short state file** (untracked, for example `notes/RESUME.md`, listed in `.git/info/exclude`) with what's done, what's in flight and the next step. Then a usage-limit stop costs nothing to resume from.
- **Commit work in progress** (`wip: ...`) before a session might stop.
- **Have agents verify their arithmetic** with a NumPy script instead of trusting mental maths.

A starting prompt for your agent:

> Read docs/collaborating.md and content/README.md. Draft module N of the Machine Learning Fundamentals course from docs/syllabus/machine-learning-fundamentals.md into content/courses/machine-learning-fundamentals/, on branch content/mlf-mNN-<slug> from main. Only edit the paths docs/collaborating.md assigns to me. Meet the quality bar in section 3, check every worked number with NumPy, make validate.py and the content tests pass, then commit (no AI attribution lines) and stop for review.

## 7. Contact

Questions about scope, the syllabus or a review comment go to the maintainer (GitHub: `vibhav-14`), either in the PR or in an issue.

<!-- prettier-ignore-end -->
