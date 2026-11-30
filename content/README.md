# TensorDojo problem content

This directory holds the practice problems served by TensorDojo. Each problem asks the user to implement one small NumPy or ML function in the browser editor. A server-side judge calls the user's function with the JSON inputs stored here and compares the return value with the stored expected value. Study plans group existing problems into guided sequences.

Everything in this directory is plain files: you can add or fix a problem or a study plan without touching application code.

```
content/
  README.md               this guide
  problems/<slug>/        one folder per problem (format below)
  study-plans/<slug>.yaml one file per study plan (format below)
  tools/
    gen_expected.py       fills in expected values by running solution.py
    validate.py           checks every problem and study plan against the format
    content_lib.py        helpers shared by the two tools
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

Every problem lives in `content/problems/<slug>/` and has exactly these five files:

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
| `function.name` | yes | the Python function name the user implements |
| `function.parameters` | yes | list of `{name, type, description, example}`, in signature order |
| `function.returns` | yes | `{type, description}` |
| `tolerance` | no | `{rtol, atol}` for numeric comparison; defaults `rtol: 1.0e-6`, `atol: 1.0e-8` |
| `is_premium` | yes | `true` or `false` |
| `visualization` | yes | `null`, or a kebab-case key of a front-end visualization |
| `related` | yes | list of other problem slugs (may be empty) |

`type` and `example` are human-readable strings (for example `"list[list[float]]"` and `"[[1, 2], [3, 4]]"`), not machine types.

Common tags: `activation-functions`, `linear-algebra`, `loss-functions`, `optimization`, `probability`, `metrics`, `neural-networks`, `data-processing`. Reuse an existing tag before inventing a new one.

The file is ordinary YAML, but the tools read a deliberately small subset of it so they need no third-party packages: block mappings, block lists (`- name: x`), one-line lists of scalars (`[a, b]`), and scalars. Put any string containing `:`, `#`, brackets or quotes in double quotes. The validator rejects anything outside the subset with a line number.

Rules of the subset (they apply to `problem.yaml` and study plans alike):

- No block scalars (`|`, `>`), anchors (`&`), aliases (`*`), tags (`!`), flow mappings (`{a: 1}`), nested or multi-line flow lists, multi-line quoted strings, or `---` document markers.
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

All content must be original. Standard concepts (sigmoid, softmax, cross-entropy) are fine; do not copy problem statements, examples or tests from other sites.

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

## The tools

### gen_expected.py

```bash
python content/tools/gen_expected.py [--only SLUG] [--root DIR]
```

For each problem it imports `solution.py`, calls the function on every case's `inputs` and writes the result into `expected`. It rewrites `tests.json` in canonical form (2-space indent, lists of plain values on one line, keys in the order `id, name, inputs, expected, is_public`). It is idempotent: running it again on unchanged content leaves every file byte-identical and prints `unchanged`.

Rerun it whenever you change a solution or add a case.

### validate.py

```bash
python content/tools/validate.py [--only SLUG] [--root DIR]
```

For each problem it checks:

- the five files exist and follow the text format rules;
- `problem.yaml` has every required key, no unknown keys, valid enum and kebab-case values, `slug` equal to the folder name and `related` slugs that exist;
- `statement.md` has no `#` title and has its sections in order;
- the `starter.py` and `solution.py` signatures match `function.parameters`, in order;
- `tests.json` case keys, unique ids, input keys equal to the parameter names, at least 3 public and 5 hidden cases, an `expected` in every case, and no `NaN` or `Infinity`;
- `solution.py` reproduces `expected` on every case (shape and tolerance);
- `starter.py` returns `None` on the first case.

Then, unless `--only` picks a single problem, it checks every file in `study-plans/` against the [study plan format](#study-plan-format): the text format rules, required and unknown keys, value types, `slug` equal to the file name, and the section and problem rules.

It prints `OK` or `FAIL` with every reason for each problem and study plan and exits non-zero if anything fails.

`--root` points both tools at another content directory (one that contains `problems/` and, optionally, `study-plans/`), which is useful for testing the tools on a scratch copy without touching the real content.
