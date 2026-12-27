# TensorDojo content

This directory holds the practice problems served by TensorDojo. Most problems ask the user to implement one small NumPy or ML function in the browser editor (*function problems*): a server-side judge calls the user's function with the JSON inputs stored here and compares the return value with the stored expected value. [Program problems](#program-problems) work on a stream instead: the user writes a whole program in Python or C++ that reads stdin and writes stdout, for example to process a log. Study plans group existing problems into guided sequences, and [contests](#contest-format) group them into timed rounds. The [study section](#study-section) teaches the ideas behind the problems: courses of lessons, a labs index, notation entries (explained inline on the lessons and problems that use them) and roadmaps.

Everything in this directory is plain files: you can add or fix a problem, a study plan or a lesson without touching application code.

```
content/
  README.md                 this guide
  problems/<slug>/          one folder per problem (format below)
  study-plans/<slug>.yaml   one file per study plan (format below)
  labs/labs.yaml            the labs index
  notation/<category>.yaml  notation entries, one file per category
  courses/<course>/         one folder per course, holding its modules and lessons
  roadmaps/<slug>.yaml      one file per roadmap
  contests/<slug>.yaml      one file per contest (format below)
  licenses/<source>.txt     licences of the company material below
  tools/
    gen_expected.py         fills in expected values by running solution.py
    validate.py             checks all content against the formats below
    study_content.py        the study section rules validate.py applies
    contest_content.py      the contest rules validate.py applies
    content_lib.py          helpers shared by the tools
```

## Requirements

- Python 3.10 or newer (problem code uses `X | Y` type hints).
- NumPy. The tools and every solution use only the standard library and NumPy.

If `python -c "import numpy"` fails, create a local virtual environment inside this directory. It is ignored by git (`.venv` is in the repo's `.gitignore`).

```bash
python -m venv content/.venv
# macOS / Linux
source content/.venv/bin/activate
# Windows (Git Bash)
source content/.venv/Scripts/activate
pip install numpy
```

All commands below are run from the repository root.

## Problem format

Every function problem lives in `content/problems/<slug>/` and has exactly these five files (program problems differ, see [Program problems](#program-problems)):

```
content/problems/<slug>/
  problem.yaml   metadata and the function contract
  statement.md   the problem text shown to the user
  starter.py     the code the editor opens with
  solution.py    the reference implementation
  tests.json     the test cases
```

### problem.yaml

| Key | Required | Value |
|---|---|---|
| `slug` | yes | kebab-case id, equal to the folder name |
| `title` | yes | display title |
| `difficulty` | yes | `easy`, `medium` or `hard` |
| `tags` | yes | non-empty list of kebab-case strings |
| `company` | no | the company whose published work the problem is built from, such as `Netflix`: at most 40 letters, digits, spaces, `&`, `.` or `-`, starting and ending with a letter or digit. Spell it the same way every time. See [Questions published by companies](#questions-published-by-companies) |
| `function.name` | yes | the Python function name the user implements |
| `function.parameters` | yes | list of `{name, type, description, example}`, in signature order |
| `function.returns` | yes | `{type, description}` |
| `tolerance` | no | `{rtol, atol}` for numeric comparison; defaults `rtol: 1.0e-6`, `atol: 1.0e-8` |
| `is_premium` | yes | `true` or `false` |
| `visualization` | yes | `null`, or a kebab-case key of a front-end visualization |
| `related` | yes | list of other problem slugs (may be empty) |
| `notation` | no | [notation](#notation) slugs the statement uses, each listed once, in the order the reader meets them; the problem page explains each one under "Symbols used here" |

`type` and `example` are human-readable strings (for example `"list[list[float]]"` and `"[[1, 2], [3, 4]]"`), not machine types.

Common tags: `activation-functions`, `linear-algebra`, `loss-functions`, `optimization`, `probability`, `metrics`, `neural-networks`, `data-processing`. Reuse an existing tag before inventing a new one. The site shows a tag's name by splitting the slug on hyphens and capitalising the first word, with known acronyms in capitals (`linear-algebra` is shown as "Linear algebra", `llm-serving` as "LLM serving"). The acronym list is in `apps/api/src/content/tag-name.ts`.

The file is ordinary YAML, but the tools read a deliberately small subset of it so they need no third-party packages: block mappings, block lists (`- name: x`), lists of scalars in brackets (`[a, b]`), and scalars. Put any string containing `:`, `#`, brackets or quotes in double quotes. The validator rejects anything outside the subset with a line number.

Rules of the subset (they apply to `problem.yaml` and study plans alike):

- No block scalars (`|`, `>`), anchors (`&`), aliases (`*`), tags (`!`), flow mappings (`{a: 1}`), nested bracket lists, strings over several lines, or `---` document markers.
- A bracket list may run over several lines, indented more than its key, with comments and a trailing comma.
- Keys are unquoted, and a value starts on the same line as its key.
- Double-quoted strings may use only JSON escapes (`\n`, `\t`, `\"`, `\\`, `\uXXXX`, ...). YAML-only escapes such as `\x41` are rejected.
- Unquoted values follow the YAML 1.2 core schema, as the app's parser does: `true`/`false`, `null`/`~`, decimal numbers, and also `0x1F` (hex), `0o17` (octal), `.inf` and `.nan`, which are numbers, not strings. Quote any string that could be read as one of these (`title: "0x1F"`).
- Integers and floats are different types: `1.0` is a float, so it is rejected where an integer is required (a study plan's `position`).
- Numbers must be finite where the format asks for a number (`tolerance` rejects `.inf`).

```yaml
slug: leaky-relu
title: "ReLU and Leaky ReLU"
difficulty: easy
tags: [activation-functions, neural-networks]
function:
  name: leaky_relu
  parameters:
    - name: x
      type: "float | list[float] | list[list[float]]"
      description: "A scalar or an array of any shape holding real numbers."
      example: "[-2.0, 0.0, 3.0]"
    - name: alpha
      type: "float"
      description: "Slope used for negative inputs. alpha = 0 gives the plain ReLU."
      example: "0.1"
  returns:
    type: "float | list[float] | list[list[float]]"
    description: "The activation of every element, with the same shape as x."
is_premium: false
visualization: null
related: [sigmoid]
```

### statement.md

Markdown with LaTeX math in `$...$` (inline) and `$$...$$` (display). Do not start with a `#` title: the app renders the title from `problem.yaml`. Use these sections, in this order:

1. A short description (no heading): what the function is and why it matters.
2. `## Formula`, when there is one.
3. `## Input`: every parameter.
4. `## Output`: the return value, including its shape.
5. `## Examples`: two worked examples, each with input, output and a line of explanation.
6. `## Constraints`: sizes, edge cases (for example how a zero vector or a constant column is handled), numerical-stability expectations and the comparison tolerance.

Define every edge case the tests exercise. A user must be able to pass every hidden test from the statement alone.

### starter.py

```python
import numpy as np


def leaky_relu(x: float | list, alpha: float) -> float | list:
    """Apply Leaky ReLU with negative slope alpha element-wise."""
    # Write code here
    pass
```

`import numpy as np`, the exact signature with type hints, a one-line docstring, and a body of `# Write code here` plus `pass`. The validator checks that the starter returns `None`, so it can never pass a test by accident.

### solution.py

The reference implementation, with the same signature as the starter. Rules:

- Standard library and NumPy only.
- Accept plain Python lists and scalars: the judge passes JSON-decoded values, so convert with `np.asarray(..., dtype=float)` inside the function.
- Return a NumPy array, a NumPy scalar or plain Python values. A scalar input should give a scalar output when the statement says so.
- Be numerically stable. Both tools run solutions with NumPy overflow, divide-by-zero and invalid-operation warnings turned into errors (underflow to zero is allowed), so an unstable reference fails loudly.
- Keep it short and readable. It may be shown as the reference answer.

### tests.json

A JSON array of test cases:

```json
[
  {
    "id": "test-1",
    "name": "leaky slope 0.1",
    "inputs": {
      "x": [-10.0, -1.0, 2.0],
      "alpha": 0.1
    },
    "expected": [-1.0, -0.1, 2.0],
    "is_public": true
  }
]
```

- `id`: unique within the problem (`test-1`, `test-2`, ...).
- `name`: a short description of what the case checks.
- `inputs`: one key per function parameter, exactly matching the names in `problem.yaml`. The judge calls the function with these as keyword arguments.
- `expected`: the reference output as plain JSON. NumPy arrays become nested lists, NumPy scalars become numbers, tuples become lists, dict keys are strings. **Never type expected values by hand**: write `null` and let `gen_expected.py` fill them in.
- `is_public`: `true` for cases shown to the user, `false` for hidden cases.
- No `NaN` or `Infinity` anywhere.

Every problem needs at least 3 public cases (simple, illustrative) and at least 5 hidden cases. Use the hidden cases for edge cases:

- scalar versus array inputs, where both are allowed;
- negative values and large magnitudes that break naive formulas (for example overflow in `exp`);
- single-element and single-row or single-column shapes;
- 2-D inputs and non-square matrices;
- at least one case that a common wrong implementation fails. Name it after the mistake it catches (for example "alpha above one is not max(x, alpha*x)").

### How answers are compared

The validator compares a returned value with `expected` the way the judge is meant to: the shapes must be identical and the numbers must satisfy `numpy.allclose(actual, expected, rtol, atol)` with the problem's tolerance. Ragged results such as `[weights, bias]` are compared item by item, strings by equality and objects key by key.

## Program problems

A program problem sets `kind: program` in `problem.yaml`. The judge runs the user's whole program once per test case, feeds it the case's `stdin`, and compares its stdout with `expected_stdout`. Everything above applies, except as listed here.

Files: `problem.yaml`, `statement.md`, `solution.py`, `tests.json`, plus one starter per listed language: `starter.py` for `python`, `starter.cpp` for `cpp`. A starter for a language that is not listed is an error. `solution.py` is always Python, so `gen_expected.py` and `validate.py` work without a compiler.

`problem.yaml` has no `function` key. Instead:

| Key | Required | Value |
|---|---|---|
| `kind` | yes | `program` (omitted or `function` means a function problem) |
| `languages` | yes | non-empty list of `python` and `cpp`, each at most once; the first is the editor's default |
| `limits` | no | `{time_ms, memory_mb}` per test: integers, `time_ms` from 500 to 10000 (default 2000; it includes starting the interpreter or program), `memory_mb` from 64 to 512 (default 256) |
| `checker` | yes | `exact` (equal after normalising line endings and trailing whitespace), `tokens` (equal whitespace-separated tokens) or `float` (tokens, with numbers compared within `tolerance`) |
| `tolerance` | no | `{rtol, atol}` as above, allowed only with `checker: float`; two integer tokens always compare exactly |

```yaml
slug: count-distinct-lines
title: "Count Distinct Lines"
difficulty: easy
kind: program
tags: [data-processing, infrastructure]
languages: [python, cpp]
checker: exact
is_premium: false
visualization: null
related: [redact-emails, schema-check]
```

A problem that needs other limits lists them as a block:

```yaml
limits:
  time_ms: 3000
  memory_mb: 512
```

Use this kind only when reading a stream is part of the task, such as processing a log, and tag it by its subject. The statement keeps the same sections; `## Input` and `## Output` describe the stdin and stdout formats, and `## Constraints` states the limits and how output is compared.

`tests.json` cases have exactly the keys `id`, `name`, `stdin`, `expected_stdout` and `is_public`. `stdin` and `expected_stdout` are strings of at most 65536 bytes (UTF-8). Write `"expected_stdout": null` and let `gen_expected.py` fill it in by running `solution.py` on `stdin` (as `python -I -B -X utf8`, line endings normalised to LF).

```json
{
  "id": "test-1",
  "name": "repeated words",
  "stdin": "4\napple\nbanana\napple\ncherry\n",
  "expected_stdout": "3\n",
  "is_public": true
}
```

A submission is judged in two calls, one for the public cases and one for the hidden ones, and each call must fit the judge's caps. For each group (public, hidden) the validators check:

- the number of cases times `limits.time_ms` is at most 20000 ms;
- the group's `stdin` and `expected_stdout`, written as JSON strings, total at most 1048576 bytes;
- its `expected_stdout` alone, as JSON strings, totals at most 524288 bytes (the judge reports at most 1 MB of output per call).

A program's stack may grow to a quarter of its memory limit (at most 256 MB), so a deep recursion is fine as long as stack and heap together stay inside `memory_mb`. Expected output is measured as the judge reports it: UTF-8, with every `<` counted as the six bytes of `\u003c`.

Starters read the input and print nothing, so they cannot pass. `validate.py` runs `solution.py` on every case (its output must pass the checker) and `starter.py` on the first case (it must not). It checks that `starter.cpp` exists and is formatted, but does not compile it.

`validate.py` and the API loader apply the same program rules with the same messages; `apps/api/src/content/program-format.test.ts` runs both on the same broken problems.

## What belongs in the catalogue

Problems teach the work that companies now hire for:

- **AI and machine learning,** including natural language processing, computer vision and the maths behind them;
- **AI infrastructure and LLM serving;**
- **backend and data engineering:** databases, caching, queues, rate limits, streaming, log and data processing;
- **system design.**

A problem should be a piece of a real system or model, and its statement should say where the learner would meet it. **Do not add traditional algorithm puzzles:** nothing from programming-contest archives, and nothing whose only point is a data structure or a trick (arrays, strings, graphs, dynamic programming, number games). An algorithm is welcome when the job needs it, such as a hash ring that spreads keys over servers.

## Adding a problem

1. Pick a kebab-case slug and create `content/problems/<slug>/`.
2. Write `problem.yaml`, `starter.py` and `solution.py`.
3. Write `tests.json` with `"expected": null` in every case.
4. Generate the expected values:

   ```bash
   python content/tools/gen_expected.py --only <slug>
   ```

5. Write `statement.md`. Copy the example outputs from the generated `tests.json` rather than computing them by hand.
6. Validate:

   ```bash
   python content/tools/validate.py --only <slug>
   ```

7. Run the full validation before opening a pull request:

   ```bash
   python content/tools/validate.py
   ```

All content must be original. Standard concepts (sigmoid, softmax, cross-entropy) are fine; do not copy problem statements, examples or tests from other sites. The one exception is below.

### Questions published by companies

A problem or self-check may come from a company's own published work when all of these hold:

1. **The company published it itself**, in a repository, paper or course of its own.
2. **Its licence allows changing and sharing it**, such as MIT, Apache 2.0 or CC BY. A page with no licence is not enough: link to it, or write an original problem from the idea.
3. **It is credited where the learner sees it.** A problem ends with a `## Source` section: the publisher, the original's name, a link pinned to a commit or version, the licence, and what was changed. A self-check has a one-line credit directly above it.
4. **`problem.yaml` names the company** in `company`, so learners can find it with the company filter.
5. **The licence text is in `licenses/`**, named after the source, with its copyright line if it has one. If the source has a `NOTICE` file, include that too.

Prefer a complete exercise the company wrote, such as one from its courses, with its own wording and numbers, over a problem built from its code. Check the reference solution against the original answers where there are any. The rules in "What belongs in the catalogue" apply here too, so contest archives are not a source.

Never use leaked, confidential or remembered interview questions, and never say or suggest that a company asks a question in its interviews.

Files use UTF-8, LF line endings, 2-space indentation in YAML and JSON, no trailing whitespace and exactly one trailing newline. The validator checks this.

## Study plan format

A study plan is an ordered path through existing problems, split into sections. Each plan is one file, `content/study-plans/<slug>.yaml`:

```yaml
slug: numpy-foundations
title: "NumPy Foundations"
description: "Get comfortable turning formulas into vectorised NumPy.\n\nNo prior machine learning is needed."
is_premium: false
position: 1
sections:
  - title: "Working with arrays"
    description: "Index, transpose and rescale arrays without writing a Python loop."
    problems: [matrix-transpose, min-max-normalize]
  - title: "Measuring error"
    problems: [mean-squared-error, binary-cross-entropy]
```

| Key | Required | Value |
|---|---|---|
| `slug` | yes | kebab-case id, equal to the file name without `.yaml` |
| `title` | yes | display title |
| `description` | yes | non-empty markdown string |
| `is_premium` | no | `true` or `false`; defaults to `false` |
| `position` | yes | non-negative integer; plans are listed by position, ties broken by slug |
| `sections` | yes | non-empty list of sections, in display order |
| `sections[].title` | yes | display title of the section |
| `sections[].description` | no | non-empty markdown string |
| `sections[].problems` | yes | non-empty list of problem slugs, in display order |

Rules:

- At least one section, and at least one problem in every section.
- Every problem slug names a folder in `content/problems/`.
- A problem appears at most once per plan (across all its sections). It may appear in several plans.
- No unknown keys at the top level or in a section.
- `study-plans/` holds only `<slug>.yaml` files (hidden files such as `.DS_Store` are ignored).

Plans use the same [YAML subset](#problemyaml) as `problem.yaml`, which has no block scalars (`|`, `>`). Write a description as one double-quoted line and use `\n` for line breaks, `\n\n` between paragraphs.

`validate.py` and the API's seed loader enforce the same plan rules, and the API tests run both on the same broken files. For study plans the loader also rejects block scalars, non-JSON escapes and a non-integer `position`, so it reads a plan exactly as `validate.py` does. The other subset rules (anchors, tags, flow mappings and so on) are enforced only by `validate.py`, which CI runs on every change. For `problem.yaml` the loader does not add these subset checks, so always run `validate.py`.

A plan is matched to the database by `slug`. Editing a plan replaces its sections on the next seed; removing the file archives the plan (it is hidden, not deleted) and restoring the file brings it back.

A seed refuses to archive every live plan at once: if `study-plans/` is missing or empty while the database still lists plans, it fails with a message about `CONTENT_DIR`. To retire all plans on purpose, run the seed with `--allow-empty-study-plans` (`pnpm --filter @tensordojo/api db:seed -- --allow-empty-study-plans`).

## Study section

The study section teaches the ideas behind the problems. It has two halves: **learn** (courses such as Mathematics for Machine Learning) and **build** (production systems). Its content is four kinds of file:

```
labs/labs.yaml                               the labs index
notation/<category>.yaml                     notation entries
courses/<course>/course.yaml                 a course and its modules, in order
courses/<course>/<module>/module.yaml        a module and its lessons, in order
courses/<course>/<module>/<lesson>.md        one lesson: front matter, then Markdown
roadmaps/<slug>.yaml                         an ordered path through lessons
```

**Write everything yourself.** Standard topics (sets, gradients, attention) are free to teach, but every explanation, example, exercise and piece of copy must be original, apart from [questions published by companies](#questions-published-by-companies). Do not copy or paraphrase another course, book or website, and do not name other learning sites anywhere in the repository.

All of these files use the [YAML subset](#problemyaml) and the text format rules (UTF-8, LF line endings, no trailing whitespace, exactly one trailing newline). Every mapping is strict: an unknown key is an error. Every slug is kebab-case and equals its folder or file name. Each directory may hold only the files described here; hidden files such as `.DS_Store` are ignored. A missing directory means there is none of that kind.

LaTeX is full of backslashes, and double-quoted YAML strings accept only JSON escapes, so `"\in"` is rejected. Write LaTeX in **single quotes**, where a backslash is just a character (`'\in'`); inside single quotes, write an apostrophe as two (`'it''s'`).

### Labs

`labs/labs.yaml` lists the interactive widgets a lesson can embed. Each `key` is a key of the web app's visualisation registry (`apps/web/components/visualizations/registry.ts`); an API test fails unless the two lists match exactly, so registering a new widget and listing it here go in the same change.

```yaml
- key: activation-explorer
  title: "Activation Explorer"
  summary: "Plot sigmoid, tanh, ReLU and leaky ReLU on one set of axes."
  category: functions
  position: 1
```

| Key | Required | Value |
|---|---|---|
| `key` | yes | kebab-case, unique, a registered visualisation key |
| `title` | yes | display title |
| `summary` | yes | non-empty markdown string |
| `category` | yes | kebab-case group, such as `functions`, `probability` or `optimization` |
| `position` | yes | integer from 0 to 1000000; the index is sorted by position, ties by key |

The file holds a non-empty list. `labs/` may hold only `labs.yaml`.

### Notation

Each `notation/<category>.yaml` (for example `sets.yaml`, `sums.yaml`, `linear-algebra.yaml`) holds a non-empty list of entries; the file name is the category. There is no separate notation page: a lesson or problem that lists an entry in its `notation` front matter shows it in a "Symbols used here" panel, with the symbol, how to read it, its meaning and its example.

```yaml
- slug: element-of
  symbol_latex: '\in'
  reading: "is an element of"
  meaning: '$x \in A$ says that the object $x$ is one of the members of the set $A$.'
  example_latex: '3 \in \{1, 2, 3\}'
  position: 1
```

| Key | Required | Value |
|---|---|---|
| `slug` | yes | kebab-case, unique across every notation file |
| `symbol_latex` | yes | the symbol as KaTeX source |
| `reading` | yes | how to say it out loud |
| `meaning` | yes | non-empty markdown string; maths in `$...$` |
| `example_latex` | no | a small example as KaTeX source |
| `position` | yes | integer from 0 to 1000000; sort order within the category |

### Courses and modules

A course is a folder under `courses/` with a `course.yaml` and one folder per module:

```yaml
slug: mathematics-for-machine-learning
title: "Mathematics for Machine Learning"
summary: "The mathematics behind the practice problems, built up from the notation itself."
section: learn
position: 1
modules: [language-of-mathematics]
```

| Key | Required | Value |
|---|---|---|
| `slug` | yes | kebab-case, equal to the folder name |
| `title` | yes | display title |
| `summary` | yes | non-empty markdown string |
| `section` | yes | `learn` or `build` |
| `position` | yes | integer from 0 to 1000000; courses are listed by position, ties by slug |
| `modules` | yes | non-empty list of module slugs, in order, each listed once |

Each module is a folder `courses/<course>/<module>/` with a `module.yaml` and one Markdown file per lesson:

```yaml
slug: language-of-mathematics
title: "The language of mathematics"
summary: "Read and write the notation the rest of the course uses."
lessons: [how-to-read-maths, number-systems, reading-set-notation]
```

| Key | Required | Value |
|---|---|---|
| `slug` | yes | kebab-case, equal to the folder name |
| `title` | yes | display title |
| `summary` | yes | non-empty markdown string |
| `lessons` | yes | non-empty list of lesson slugs, in order, each listed once |

The lists and the files must agree in both directions: every listed module has a folder with a `module.yaml`, every listed lesson has a `<lesson>.md`, every module folder is listed by its course and every `.md` file is listed by its module. A course folder holds only `course.yaml` and module folders; a module folder holds only `module.yaml` and lesson files. A lesson slug is unique within its course, across all its modules, so `course/lesson` names one lesson.

### Lessons

A lesson file starts with YAML front matter between two `---` lines, followed by the Markdown body:

````markdown
---
slug: functions-and-mappings
title: "Functions and mappings"
summary: "Read a function's signature and compose functions in the right order."
estimated_minutes: 25
prerequisites: [reading-set-notation]
problems: [sigmoid, leaky-relu]
labs: [activation-explorer]
notation: [element-of, cartesian-product]
---

A function is a rule that sends each member of one set to exactly one member of another.
````

| Key | Required | Value |
|---|---|---|
| `slug` | yes | kebab-case, equal to the file name without `.md` |
| `title` | yes | display title |
| `summary` | yes | non-empty markdown string |
| `estimated_minutes` | yes | integer from 1 to 120 |
| `prerequisites` | no | lessons to study first: `course/lesson`, or a bare lesson slug for a lesson in the same course. May cross courses. |
| `problems` | no | problem slugs (folders in `problems/`) that practise the lesson. Link only problems that genuinely exercise it. |
| `labs` | no | lab keys from `labs/labs.yaml` that the lesson uses |
| `notation` | no | notation slugs the lesson introduces or relies on |
| `readings` | no | up to 8 books, papers, notes or videos for going deeper; see [Readings](#readings) |

Each list defaults to empty and may not name the same item twice. Prerequisites must not form a cycle, a lesson cannot be its own prerequisite, and every reference must exist.

#### Readings

`readings` lists the best places to go deeper. The lesson page shows them under "Go deeper", grouped by level, and the `/library` page collects every reading across courses, with the lessons that cite it.

```yaml
readings:
  - kind: book
    title: "Mathematics for Machine Learning"
    authors: ["Marc Peter Deisenroth", "A. Aldo Faisal", "Cheng Soon Ong"]
    year: 2020
    where: "Chapter 2, Linear Algebra"
    url: "https://mml-book.com"
    level: intro
    why: "A careful first pass over vectors, matrices and linear maps, aimed at ML."
```

| Key | Required | Value |
|---|---|---|
| `kind` | yes | `book`, `paper`, `notes` (lecture or course notes) or `video` |
| `title` | yes | the work's title, at most 200 characters |
| `authors` | yes | 1 to 20 names, each at most 100 characters |
| `year` | yes | integer from 1700 to 2100: the edition or publication year |
| `where` | yes | the chapter or section that covers the lesson, or the venue for a paper; at most 200 characters |
| `url` | for all but books | the work's home page, as an `https://` URL of at most 500 characters; the chapter goes in `where`, not in the link |
| `level` | yes | `intro`, `core`, `advanced` or `frontier` (current research) |
| `why` | yes | one short sentence, in our own words, on what the reader gets from it; at most 200 characters |

All text is plain text, shown as written, so HTML tags, Markdown links and `$maths$` are rejected, as are control and invisible characters and any space but a plain one. A bare `<` or a price is fine ("Is P<NP?", "$5 or $6"). A URL must be `https`, with a dotted host and only URL characters (no spaces, quotes, `<`, `>` or `\`).

Two readings are the same work when they share a URL, or, without one, the same title (trimmed, whitespace collapsed, A to Z lower-cased) and year. A lesson may not cite the same work twice. The Library merges readings across lessons the same way, so every lesson must describe a work identically:

- Put the work's home page in `url` and the chapter or section in `where`. A chapter's own link would list the book twice.
- The same work with a different `kind`, `title`, `authors` or `year` in another lesson is rejected.
- The same title, authors and year with a different `url`, or with one missing, is rejected too. Even a trailing slash counts.

Link only to legal, official copies: author- or publisher-hosted free editions, arXiv, open-access proceedings, open course notes, or the publisher's page for a paid book. Never a mirror or a scanned copy. Cite only works you have checked exist, with the right authors, year and chapter; leave out a reading you are unsure of.

The body is Markdown with KaTeX maths: `$...$` inline and `$$...$$` for display. Use `##` and `###` headings (the page renders the title), fenced code blocks, lists, tables and links.

**Raw HTML is not allowed**: outside code spans, fenced code and maths, any `<` followed by a letter, `/`, `!` or `?` is rejected. That also rules out HTML comments and `<https://...>` autolinks (write `[text](url)`). The one exception is an angle-bracket link destination, `[text](<url with spaces>)`. So that nothing can hide from this check, the validators recognise code and maths more strictly than a renderer does:

- Inline maths is `$...$` only when the opening `$` is not followed by a space and the closing `$` is not preceded by a space or followed by a digit. "It costs $5 or $6" is therefore not maths, and anything between the two prices is checked. Write `$x < y$`, not `$ x < y $`.
- Display maths (`$$...$$`) and code spans never cross a blank line, and a code span closes only on a backtick run of the same length as its opening. A stray backtick cannot hide later paragraphs.
- A backtick fence whose info string contains a backtick (```` ```x``` ````) is not a fence. A fence is closed only by a line of the same character, at least as long as the opening, with nothing after it, so a `~~~` fence can contain ```` ``` ```` lines and a ```` ```` ```` fence can contain ```` ``` ```` fences. Use fenced code blocks rather than indented ones.

Inside maths, `<` is fine, so write comparisons as maths.

**Images are not allowed**, local or remote: the site has no image pipeline yet, and a remote image would leak readers' visits to another server. Draw with a lab instead. **Links** (inline links, reference definitions such as `[ref]: https://example.com`, and angle-bracket destinations) may point only at:

- `http://`, `https://` or `mailto:` URLs;
- relative paths such as `../other-lesson` or `/learn`;
- in-page anchors such as `#worked-example`.

Any other scheme (`javascript:`, `data:`, `vbscript:`, ...) is rejected, as is a protocol-relative `//host/path`. A relative path may not contain `:`, `&` or `\` before its first `/`, `?` or `#`, because an entity or a backslash escape could otherwise spell out a scheme. Autolinks are covered by the raw HTML rule.

The same three rules (raw HTML, images, links) apply to every text field the site renders as Markdown: the `summary` of a lab, course, module, lesson and roadmap, a notation entry's `meaning`, a roadmap step's `description`, a check block's `question`, `explanation` and `choices`, and a study plan's `description` and section `description`s. (`accept` entries are only compared with what the reader types, never rendered, so they are not checked.) A field's message names the field instead of a line, and reports each problem once.

The body may use two directives, both written as fenced code blocks. They are the only syntax beyond Markdown.

A **lab block** embeds an interactive lab. Its only line names a lab that the front matter's `labs` lists:

````markdown
```lab
key: activation-explorer
```
````

A **check block** is a short self-check question whose answer the reader reveals on demand; it is not graded. Its content is YAML (the same subset) with these keys:

| Key | Required | Value |
|---|---|---|
| `question` | yes | non-empty markdown string |
| `choices` | no | 2 to 6 non-empty markdown strings; omit it for a free-response question |
| `answer` | yes | with `choices`: the index of the right choice, counting from 0. Without: the expected answer as a non-empty string of at most 100 characters (quote numbers, `answer: "3"`) |
| `accept` | no | free-response only: 1 to 10 other answers to accept, each a non-empty string of at most 100 characters |
| `explanation` | yes | non-empty markdown string saying why the answer is right |

````markdown
```check
question: 'With $A = \{1, 2\}$ and $B = \{2, 3\}$, what is $A \cap B$?'
choices:
  - '$\{2\}$'
  - '$\{1, 2, 3\}$'
answer: 0
explanation: 'Only $2$ is in both sets.'
```
````

A free-response answer is matched after normalising both the reader's text and each accepted answer: trim the ends, collapse every run of whitespace to one space, and lower-case (JavaScript `toLowerCase`, Python `lower`). So `"Concept  Drift "` matches `answer: "concept drift"`. List spellings that normalisation does not cover, such as `"3.0"` next to `"3"` or a synonym, in `accept`. The validators reject an accepted answer that normalises to the answer or to an earlier one, and choices that normalise to the same text.

Checks are a reading aid, not a test: the answer and explanation ship to the browser inside the lesson body, so a curious reader can see them. That is fine for free content; never put anything secret in a check.

Every check answer must be right: work it out again before you commit, and say in the explanation why the other choices are wrong when that helps.

### Roadmaps

A roadmap is an ordered path through lessons, possibly across courses. Each is one file, `roadmaps/<slug>.yaml`:

```yaml
slug: maths-for-ml
title: "Maths for ML"
summary: "A path through the mathematics that machine learning assumes."
section: learn
position: 1
steps:
  - title: "Speak the language of sets"
    description: "Read membership, set-builder notation and set operations."
    lessons: [mathematics-for-machine-learning/reading-set-notation]
```

| Key | Required | Value |
|---|---|---|
| `slug` | yes | kebab-case, equal to the file name without `.yaml` |
| `title` | yes | display title |
| `summary` | yes | non-empty markdown string |
| `section` | yes | `learn`, `build` or `both` |
| `position` | yes | integer from 0 to 1000000; roadmaps are listed by position, ties by slug |
| `steps` | yes | non-empty list of steps, in order |
| `steps[].title` | yes | display title |
| `steps[].description` | yes | non-empty markdown string |
| `steps[].lessons` | yes | non-empty list of `course/lesson` references (always with the course) |

Every referenced lesson must exist, and a lesson appears at most once per roadmap.

### How the study section is checked and synced

`validate.py` (through `tools/study_content.py`) and the API's seed loader (`apps/api/src/content/study-loader.ts`) apply the same rules with the same messages, including the text format rules, and the API tests run both on the same broken files. The loader does not check the less common YAML subset rules (anchors, tags, flow mappings), so always run `validate.py`; CI runs it on every change. Both report each problem against the file that holds it, with the field path or the file line (`line 17: check block: answer: ...`).

The seed syncs the study section after problems and study plans, in the same transaction, in this order: labs, notation, courses with their modules and lessons, then roadmaps. Rows are matched by lab key, notation slug, course slug, course and module slug, course and lesson slug, and roadmap slug. A row whose file did not change is not touched (each has a content hash). A changed course rewrites its modules; a changed lesson rewrites its row and replaces its problem, prerequisite, lab and notation links; a changed roadmap replaces its steps.

**A lesson's identity is its course slug and its lesson slug.** Editing a lesson, reordering it or moving it to another module of the same course keeps that identity, so readers keep their progress. Renaming the lesson's file (its slug), renaming its course, or moving it to another course creates a new lesson with no progress; the old lesson is archived and the readers' progress stays on that archived row. Do not rename published lessons or courses casually.

Nothing is ever deleted. A lab, notation entry, course, module, lesson or roadmap that disappears from the files is archived (hidden) and comes back if the file returns; a reader's lesson progress survives either way.

Like study plans, a seed refuses to archive every live row of a kind at once: if `labs/`, `notation/`, `courses/` or `roadmaps/` is missing or empty while the database still has live rows of that kind, it fails with a message about `CONTENT_DIR`. To retire a whole kind on purpose, pass the matching flag: `--allow-empty-labs`, `--allow-empty-notation`, `--allow-empty-courses` or `--allow-empty-roadmaps` (for example `pnpm --filter @tensordojo/api db:seed -- --allow-empty-roadmaps`).

## Contest format

A contest is a timed round over an ordered set of existing problems, scored ICPC style: entrants are ranked by problems solved, then by penalty time. Each contest is one file, `content/contests/<slug>.yaml`:

```yaml
slug: warm-up-round-1
title: "Warm-up Round 1"
summary: "A short, unrated round to try the contest format.\n\nThree problems in two hours."
starts_at: 2026-11-28T16:00:00Z
ends_at: 2026-11-28T18:00:00Z
format: icpc
rated: false
problems:
  - label: A
    slug: sigmoid
  - label: B
    slug: mean-squared-error
    points: 100
```

| Key | Required | Value |
|---|---|---|
| `slug` | yes | kebab-case id, equal to the file name without `.yaml` |
| `title` | yes | display title |
| `summary` | yes | non-empty markdown string, with the same Markdown rules as a lesson body |
| `starts_at` | yes | start time in UTC, written exactly as `YYYY-MM-DDTHH:MM:SSZ` (whole seconds, a `Z`, a year from 2000 to 2099) |
| `ends_at` | yes | end time in the same form; after `starts_at`, and at most 7 days after it |
| `format` | yes | `icpc` (the only format for now) |
| `rated` | yes | `true` or `false`; whether the contest will count towards ratings once they exist |
| `problems` | yes | non-empty list of problems, in contest order |
| `problems[].label` | yes | one capital letter, `A` to `Z`, unique in the contest |
| `problems[].slug` | yes | a folder in `content/problems/`, listed once per contest |
| `problems[].points` | no | positive integer shown next to the problem; ICPC scoring ignores it |

Rules and behaviour:

- No unknown keys at the top level or in a problem. `contests/` holds only `<slug>.yaml` files (hidden files are ignored).
- **Contest problems must be new.** A problem in a contest that has not started is hidden everywhere: the catalogue, its detail page, run and submit, stars and notes, study plans, lesson practice lists, `related` links and the problem of the day. It becomes public when the contest starts and stays public for good, even if a later contest lists it. (The sample `warm-up-round-1` reuses practice problems only because it is already over.) So:
  - a problem slug may appear in at most one contest file;
  - while a contest is still to start, nothing may link to its problems: no study plan, lesson `problems` list or other problem's `related`, and no Markdown link `](/problems/<slug>` in a study plan description, lesson body or problem statement (both validators check this against the current time);
  - a seed refuses a contest still to start whose problems already have submissions or solves, rather than hide them from the people who practised them;
  - a seed refuses a contest that is not over if one of its function problems was already open before that seed: practice gives the tests and solution of an open problem to every browser. So seed new problems together with their contest, and extend a contest, if you must, before its end.
- **Unpublished problems need a private store first.** Everything in this repository is public, including `content/problems/`, so a contest with original problems that must stay secret until it starts cannot use this tree yet. It waits for the private content store in open question 3 of [the Tensor Competes plan](../docs/plan-tensor-competes.md).
- The problem of the day is picked from the visible problems, so the day's pick can change when a contest starts and its problems join the set.
- The scoreboard counts only submissions made through the contest page while it runs. Penalty time per solved problem is the whole minutes from the start to the first accepted submission plus 20 minutes for each earlier wrong attempt; compile errors are not wrong attempts, and attempts after the first accepted one are ignored.
- `validate.py` (through `tools/contest_content.py`) and the API's seed loader (`apps/api/src/content/contest-loader.ts`) apply the same rules with the same messages, and the API tests run both on the same broken files.
- A contest is matched to the database by `slug`. Editing a contest replaces its problem list on the next seed; removing the file archives it (registrations and attempts are kept) and restoring the file brings it back. A seed refuses to archive every live contest at once unless you pass `--allow-empty-contests`.

## The tools

### gen_expected.py

```bash
python content/tools/gen_expected.py [--only SLUG] [--root DIR]
```

For each problem it imports `solution.py`, calls the function on every case's `inputs` and writes the result into `expected`. It rewrites `tests.json` in canonical form (2-space indent, lists of plain values on one line, keys in the order `id, name, inputs, expected, is_public`). For a program problem it runs `solution.py` on each case's `stdin` and writes `expected_stdout` (keys in the order `id, name, stdin, expected_stdout, is_public`). It is idempotent: running it again on unchanged content leaves every file byte-identical and prints `unchanged`.

Rerun it whenever you change a solution or add a case.

### validate.py

```bash
python content/tools/validate.py [--only SLUG] [--root DIR]
```

For each problem it checks:

- the five files exist and follow the text format rules;
- `problem.yaml` has every required key, no unknown keys, valid enum and kebab-case values, `slug` equal to the folder name, `related` slugs that exist and `notation` slugs that name an entry in `notation/`, each listed once;
- `statement.md` has no `#` title and has its sections in order;
- the `starter.py` and `solution.py` signatures match `function.parameters`, in order;
- `tests.json` case keys, unique ids, input keys equal to the parameter names, at least 3 public and 5 hidden cases, an `expected` in every case, and no `NaN` or `Infinity`;
- `solution.py` reproduces `expected` on every case (shape and tolerance);
- `starter.py` returns `None` on the first case.

Then, unless `--only` picks a single problem, it checks every file in `study-plans/` against the [study plan format](#study-plan-format): the text format rules, required and unknown keys, value types, `slug` equal to the file name, and the section and problem rules. After that it checks every file of the [study section](#study-section) against its format and the cross-reference rules, and every file in `contests/` against the [contest format](#contest-format).

It prints `OK` or `FAIL` with every reason for each problem, study plan and study section file, then one summary line per kind (`10/10 problems OK`, `2/2 study plans OK`, `1/1 lab files OK`, `2/2 notation files OK`, `8/8 course files OK`, `1/1 roadmap files OK`, `1/1 contests OK`), and exits non-zero if anything fails.

`--root` points both tools at another content directory (one that contains `problems/` and, optionally, `study-plans/`, `contests/` and the study section directories), which is useful for testing the tools on a scratch copy without touching the real content.
