"""Fill in `expected` for every test case by running each problem's solution.py.

For a program problem (`kind: program`) it fills in `expected_stdout` instead, by running
solution.py as a program on each case's `stdin` the way the judge runs Python.

Usage:
  python content/tools/gen_expected.py [--root DIR] [--only SLUG]

Rewrites tests.json in canonical form (2-space indent, trailing newline).
Running it again on unchanged content leaves every file byte-identical.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.dont_write_bytecode = True  # keep __pycache__ out of content/

from content_lib import (  # noqa: E402
    CONTENT_ROOT,
    ContentError,
    call_strict,
    dumps_tests,
    load_json_strict,
    load_module,
    parse_yaml,
    problem_dirs,
    run_program,
    to_json,
)

CASE_KEY_ORDER = ("id", "name", "inputs", "expected", "is_public")
PROGRAM_CASE_KEY_ORDER = ("id", "name", "stdin", "expected_stdout", "is_public")


def regenerate(problem: Path) -> bool:
    """Recompute expected values for one problem. Returns True if the file changed."""
    tests_path = problem / "tests.json"
    original = tests_path.read_text(encoding="utf-8")
    cases = load_json_strict(original)
    if not isinstance(cases, list):
        raise ContentError("tests.json must be a JSON array")

    meta = parse_yaml((problem / "problem.yaml").read_text(encoding="utf-8"))
    if isinstance(meta, dict) and meta.get("kind") == "program":
        updated = [_program_case(problem, case) for case in cases]
        return _write_if_changed(tests_path, original, updated)

    solution = load_module(problem / "solution.py", f"tensordojo_gen_{problem.name.replace('-', '_')}")
    func_name = _function_name(meta)
    func = getattr(solution, func_name, None)
    if not callable(func):
        raise ContentError(f"solution.py does not define {func_name}()")

    updated = []
    for case in cases:
        try:
            case["expected"] = to_json(call_strict(func, case["inputs"]))
        except Exception as exc:  # report which case broke, with the cause
            raise ContentError(f"case {case.get('id')!r}: {type(exc).__name__}: {exc}") from exc
        updated.append(_ordered(case, CASE_KEY_ORDER))

    return _write_if_changed(tests_path, original, updated)


def _program_case(problem: Path, case: dict) -> dict:
    try:
        case["expected_stdout"] = run_program(problem / "solution.py", case["stdin"])
    except Exception as exc:  # report which case broke, with the cause
        raise ContentError(f"case {case.get('id')!r}: {exc}") from exc
    return _ordered(case, PROGRAM_CASE_KEY_ORDER)


def _ordered(case: dict, order: tuple[str, ...]) -> dict:
    ordered = {key: case[key] for key in order if key in case}
    ordered.update({k: v for k, v in case.items() if k not in ordered})
    return ordered


def _write_if_changed(tests_path: Path, original: str, cases: list) -> bool:
    text = dumps_tests(cases)
    if text == original:
        return False
    with open(tests_path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)
    return True


def _function_name(meta: object) -> str:
    try:
        return meta["function"]["name"]
    except (TypeError, KeyError) as exc:
        raise ContentError("problem.yaml is missing function.name") from exc


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path, default=CONTENT_ROOT, help="content root (contains problems/)")
    parser.add_argument("--only", help="regenerate a single problem by slug")
    args = parser.parse_args()

    try:
        problems = problem_dirs(args.root, args.only)
    except ContentError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1

    failures = 0
    for problem in problems:
        try:
            changed = regenerate(problem)
            print(f"{problem.name}: {'updated' if changed else 'unchanged'}")
        except Exception as exc:  # one broken problem must not hide the others
            failures += 1
            print(f"{problem.name}: FAILED: {exc}", file=sys.stderr)
    print(f"{len(problems) - failures}/{len(problems)} problems generated")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
