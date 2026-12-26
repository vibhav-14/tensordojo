"""Check every problem, study plan and study section file against the TensorDojo content contract.

Usage:
  python content/tools/validate.py [--root DIR] [--only SLUG]

For each problem folder this checks the files, problem.yaml, statement.md,
the starter and solution signatures and tests.json, then runs solution.py on
every case (it must match `expected`) and starter.py on the first case (it
must not pass). A program problem (`kind: program`) runs solution.py as a
program on each case's stdin and compares its stdout with the problem's
checker; starter.cpp is checked as a file but not compiled. Then, unless --only
picks a single problem, it checks every study-plans/<slug>.yaml, the study
section (labs/, notation/, courses/ and roadmaps/; see study_content.py) and
every contests/<slug>.yaml (see contest_content.py). Exits non-zero if anything
fails.
"""

from __future__ import annotations

import argparse
import inspect
import math
import re
import sys
from pathlib import Path
from typing import Any

sys.dont_write_bytecode = True  # keep __pycache__ out of content/

from content_lib import (  # noqa: E402
    CONTENT_ROOT,
    DEFAULT_ATOL,
    DEFAULT_RTOL,
    KEBAB_RE,
    CHECKERS,
    PROBLEM_FILES,
    STARTER_FILES,
    Checker,
    ContentError,
    call_strict,
    check_keys,
    check_text_format,
    compare,
    find_non_finite,
    json_bytes,
    load_json_strict,
    load_module,
    non_empty_string,
    outputs_match,
    parse_yaml,
    problem_dirs,
    run_program,
    to_json,
)
from contest_content import CONTESTS_DIR, validate_contests  # noqa: E402
from study_content import STUDY_KINDS, Issues, markdown_field_problems, validate_notation, validate_study  # noqa: E402

DIFFICULTIES = ("easy", "medium", "hard")
KINDS = ("function", "program")
TOP_LEVEL_KEYS = {
    "slug": True,
    "title": True,
    "difficulty": True,
    "kind": False,
    "tags": True,
    "company": False,
    "function": True,
    "tolerance": False,
    "is_premium": True,
    "visualization": True,
    "related": True,
    "notation": False,
}
# A program problem has no `function`; `languages` and `checker` are checked by check_program_meta.
PROGRAM_ONLY_KEYS = ("languages", "limits", "checker")
# Letters, digits, spaces, & . and -, starting and ending with a letter or digit.
COMPANY_RE = re.compile(r"(?=.{1,40}\Z)[A-Za-z0-9]+([ &.-]+[A-Za-z0-9]+)*\Z")
PARAMETER_KEYS = ("name", "type", "description", "example")
CASE_KEYS = ("id", "name", "inputs", "expected", "is_public")
PROGRAM_CASE_KEYS = ("id", "name", "stdin", "expected_stdout", "is_public")
LANGUAGES = tuple(STARTER_FILES)
# Per-case limits of a program problem: (default, minimum, maximum).
TIME_LIMIT_MS = (2_000, 500, 10_000)
MEMORY_LIMIT_MB = (256, 64, 512)
MAX_STREAM_BYTES = 64 * 1024
# What one judge call (the public cases, or the hidden ones) may hold; the judge caps a program
# run's cases at 20 s in total, its request body at 2 MB and its report at 1 MB.
CALL_TIME_MS = 20_000
CALL_STREAM_BYTES = 1024 * 1024
CALL_EXPECTED_BYTES = 512 * 1024
STATEMENT_SECTIONS = ("## Input", "## Output", "## Examples", "## Constraints")
STUDY_PLANS_DIR = "study-plans"
STUDY_PLAN_SUFFIX = ".yaml"
PLAN_KEYS = {
    "slug": True,
    "title": True,
    "description": True,
    "is_premium": False,
    "position": True,
    "sections": True,
}
SECTION_KEYS = {"title": True, "description": False, "problems": True}
MIN_PUBLIC_CASES = 3
MIN_HIDDEN_CASES = 5


def validate_problem(problem: Path, all_slugs: set[str], notation_slugs: set[str]) -> list[str]:
    c = Checker()
    missing = [name for name in PROBLEM_FILES if not (problem / name).is_file()]
    if not c.check(not missing, f"missing files: {', '.join(missing)}"):
        return c.errors

    for name in PROBLEM_FILES:
        check_text_format(c, problem / name)

    try:
        meta = parse_yaml((problem / "problem.yaml").read_text(encoding="utf-8"))
    except ContentError as exc:
        return c.errors + [f"problem.yaml: {exc}"]
    if not c.check(isinstance(meta, dict), "problem.yaml: top level must be a mapping"):
        return c.errors
    kind = meta.get("kind", "function")
    if not c.check(kind in KINDS, 'problem.yaml: kind must be "function" or "program"'):
        return c.errors
    if kind == "program":
        return validate_program(c, problem, meta, all_slugs, notation_slugs)

    has_starter = check_starter_files(c, problem, ["python"], missing_message="missing files: starter.py")
    params = check_meta(c, meta, problem.name, all_slugs, notation_slugs)
    check_statement(c, (problem / "statement.md").read_text(encoding="utf-8"), "company" in meta)

    try:
        cases = load_json_strict((problem / "tests.json").read_text(encoding="utf-8"))
    except (ContentError, ValueError) as exc:
        return c.errors + [f"tests.json: {exc}"]
    cases_ok = check_cases(c, cases, params)

    func_name = meta.get("function", {}).get("name") if isinstance(meta.get("function"), dict) else None
    if not isinstance(func_name, str) or params is None:
        return c.errors
    module_prefix = f"tensordojo_validate_{problem.name.replace('-', '_')}"
    solution = load_function(c, problem / "solution.py", f"{module_prefix}_solution", func_name, params)
    starter = load_function(c, problem / "starter.py", f"{module_prefix}_starter", func_name, params) \
        if has_starter else None
    if not cases_ok:
        return c.errors

    rtol, atol = tolerance_of(meta)
    if solution is not None:
        for case in cases:
            run_solution_case(c, solution, case, rtol, atol)
    if starter is not None:
        try:
            result = call_strict(starter, cases[0]["inputs"])
            c.check(result is None, f"starter.py returned a value on {cases[0]['id']}; it must not pass")
        except Exception as exc:  # a starter that raises also does not pass
            c.check(False, f"starter.py raised {type(exc).__name__} on {cases[0]['id']}; it must return None")
    return c.errors


def check_starter_files(c: Checker, problem: Path, languages: list[str], missing_message: str | None = None) -> bool:
    """A starter for each listed language and none for the others; True if every listed one exists.

    The messages match the API loader's (apps/api/src/content/loader.ts).
    """
    complete = True
    for language, name in STARTER_FILES.items():
        exists = (problem / name).is_file()
        if language in languages and not exists:
            complete = False
            c.check(False, missing_message or f"{name}: required because languages lists {language}")
        elif language not in languages and exists:
            c.check(False, f"{name}: not allowed unless languages lists {language}")
        elif exists:
            check_text_format(c, problem / name)
    return complete


def check_meta(c: Checker, meta: dict, folder: str, all_slugs: set[str], notation_slugs: set[str],
               kind: str = "function") -> list[str] | None:
    """Check problem.yaml. Returns the declared parameter names, or None if unusable (always None
    for a program problem, which has no function)."""
    spec = dict(TOP_LEVEL_KEYS)
    if kind == "program":
        del spec["function"]
        c.check("function" not in meta, "problem.yaml: function is not allowed when kind is program")
    else:
        for key in PROGRAM_ONLY_KEYS:
            c.check(key not in meta, f"problem.yaml: {key} is only allowed when kind is program")
    for key, required in spec.items():
        if required:
            c.check(key in meta, f"problem.yaml: missing key {key!r}")
    unknown = sorted(set(meta) - set(spec) - {"function", *PROGRAM_ONLY_KEYS})
    c.check(not unknown, f"problem.yaml: unknown key(s) {unknown}")

    slug = meta.get("slug")
    c.check(slug == folder, f"problem.yaml: slug {slug!r} must equal folder name {folder!r}")
    c.check(isinstance(slug, str) and bool(KEBAB_RE.match(slug)), "problem.yaml: slug must be kebab-case")
    c.check(isinstance(meta.get("title"), str) and bool(meta.get("title")), "problem.yaml: title must be a non-empty string")
    c.check(meta.get("difficulty") in DIFFICULTIES, f"problem.yaml: difficulty must be one of {DIFFICULTIES}")
    tags = meta.get("tags")
    c.check(
        isinstance(tags, list) and bool(tags) and all(isinstance(t, str) and KEBAB_RE.match(t) for t in tags),
        "problem.yaml: tags must be a non-empty list of kebab-case strings",
    )
    if "company" in meta:
        company = meta["company"]
        c.check(isinstance(company, str) and bool(COMPANY_RE.match(company)),
                "problem.yaml: company: must be at most 40 letters, digits, spaces, & . or -, "
                "starting and ending with a letter or digit")
    c.check(isinstance(meta.get("is_premium"), bool), "problem.yaml: is_premium must be true or false")
    vis = meta.get("visualization")
    c.check(vis is None or (isinstance(vis, str) and bool(KEBAB_RE.match(vis))), "problem.yaml: visualization must be null or kebab-case")
    related = meta.get("related")
    if c.check(isinstance(related, list), "problem.yaml: related must be a list (may be empty)"):
        for ref in related:
            c.check(ref in all_slugs and ref != folder, f"problem.yaml: related slug {ref!r} is not another existing problem")
    if "notation" in meta:
        check_notation_refs(c, meta["notation"], notation_slugs)
    if "tolerance" in meta:
        check_tolerance(c, meta["tolerance"])
    if kind == "program":
        return None
    return check_function(c, meta.get("function"))


def check_notation_refs(c: Checker, refs: Any, known: set[str]) -> None:
    """The notation entries a statement uses; the same rules as a lesson's notation list."""
    if not c.check(isinstance(refs, list), "problem.yaml: notation: must be a list"):
        return
    seen: list[str] = []
    for j, ref in enumerate(refs):
        if not c.check(isinstance(ref, str) and ref in known, f'problem.yaml: notation.{j}: unknown notation slug "{ref}"'):
            continue
        if c.check(ref not in seen, f'problem.yaml: notation.{j}: "{ref}" is listed more than once'):
            seen.append(ref)


def check_tolerance(c: Checker, tol: Any) -> None:
    if not c.check(isinstance(tol, dict), "problem.yaml: tolerance must be a mapping"):
        return
    c.check(set(tol) <= {"rtol", "atol"}, "problem.yaml: tolerance accepts only rtol and atol")
    for key in ("rtol", "atol"):
        if key in tol:
            value = tol[key]
            c.check(
                isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) and value >= 0,
                f"problem.yaml: tolerance.{key} must be a finite non-negative number",
            )


def check_function(c: Checker, func: Any) -> list[str] | None:
    if not c.check(isinstance(func, dict), "problem.yaml: function must be a mapping"):
        return None
    name = func.get("name")
    c.check(isinstance(name, str) and name.isidentifier(), "problem.yaml: function.name must be a Python identifier")
    params = func.get("parameters")
    if not c.check(isinstance(params, list) and bool(params), "problem.yaml: function.parameters must be a non-empty list"):
        return None
    names = []
    for i, param in enumerate(params):
        if not c.check(isinstance(param, dict), f"problem.yaml: parameter {i} must be a mapping"):
            return None
        for key in PARAMETER_KEYS:
            c.check(isinstance(param.get(key), str) and bool(param.get(key)), f"problem.yaml: parameter {i} needs a non-empty string {key!r}")
        c.check(set(param) <= set(PARAMETER_KEYS), f"problem.yaml: parameter {i} has unknown keys")
        names.append(param.get("name"))
    c.check(len(set(names)) == len(names), "problem.yaml: parameter names must be unique")
    returns = func.get("returns")
    c.check(
        isinstance(returns, dict) and all(isinstance(returns.get(k), str) and returns.get(k) for k in ("type", "description")),
        "problem.yaml: function.returns needs string 'type' and 'description'",
    )
    if not all(isinstance(n, str) and n.isidentifier() for n in names):
        c.check(False, "problem.yaml: parameter names must be Python identifiers")
        return None
    return names


def check_statement(c: Checker, text: str, from_company: bool) -> None:
    lines = text.split("\n")
    c.check(not from_company or "## Source" in lines,
            "statement.md: a problem with a company needs a '## Source' section")
    c.check(not any(line.startswith("# ") for line in lines), "statement.md: no top-level '#' title (the app renders it)")
    positions = []
    for heading in STATEMENT_SECTIONS:
        matches = [i for i, line in enumerate(lines) if line.strip() == heading]
        if c.check(len(matches) == 1, f"statement.md: needs exactly one '{heading}' section"):
            positions.append(matches[0])
    c.check(positions == sorted(positions), f"statement.md: sections must appear in order {STATEMENT_SECTIONS}")
    formula = [i for i, line in enumerate(lines) if line.strip() == "## Formula"]
    if formula and positions:
        c.check(formula[0] < positions[0], "statement.md: '## Formula' must come before '## Input'")
    if positions:
        c.check(any(line.strip() for line in lines[: positions[0]] if not line.startswith("## ")), "statement.md: start with a short description")


def check_cases(c: Checker, cases: Any, params: list[str] | None) -> bool:
    if not c.check(isinstance(cases, list) and bool(cases), "tests.json: must be a non-empty array"):
        return False
    errors_before = len(c.errors)
    ids = []
    for i, case in enumerate(cases):
        if not c.check(isinstance(case, dict), f"tests.json: case {i} must be an object"):
            continue
        label = case.get("id", f"#{i}")
        c.check(set(case) == set(CASE_KEYS), f"tests.json: {label} must have exactly the keys {CASE_KEYS}")
        ids.append(case.get("id"))
        c.check(isinstance(case.get("id"), str) and bool(case.get("id")), f"tests.json: case {i} needs a string id")
        c.check(isinstance(case.get("name"), str) and bool(case.get("name")), f"tests.json: {label} needs a name")
        c.check(isinstance(case.get("is_public"), bool), f"tests.json: {label} is_public must be true or false")
        c.check(case.get("expected") is not None, f"tests.json: {label} has no expected value (run gen_expected.py)")
        inputs = case.get("inputs")
        if c.check(isinstance(inputs, dict), f"tests.json: {label} inputs must be an object") and params is not None:
            c.check(set(inputs) == set(params), f"tests.json: {label} input keys {sorted(inputs)} must equal parameters {sorted(params)}")
        bad = find_non_finite(case)
        c.check(bad is None, f"tests.json: {label} contains NaN/Infinity at {bad}")
    dupes = sorted({i for i in ids if ids.count(i) > 1 and isinstance(i, str)})
    c.check(not dupes, f"tests.json: duplicate ids {dupes}")
    public = sum(1 for case in cases if isinstance(case, dict) and case.get("is_public") is True)
    hidden = sum(1 for case in cases if isinstance(case, dict) and case.get("is_public") is False)
    c.check(public >= MIN_PUBLIC_CASES, f"tests.json: needs at least {MIN_PUBLIC_CASES} public cases, has {public}")
    c.check(hidden >= MIN_HIDDEN_CASES, f"tests.json: needs at least {MIN_HIDDEN_CASES} hidden cases, has {hidden}")
    return len(c.errors) == errors_before


def load_function(c: Checker, path: Path, module_name: str, func_name: str, params: list[str]) -> Any:
    try:
        module = load_module(path, module_name)
    except Exception as exc:  # syntax or import errors in authored code
        c.check(False, f"{path.name}: import failed: {type(exc).__name__}: {exc}")
        return None
    func = getattr(module, func_name, None)
    if not c.check(callable(func), f"{path.name}: does not define {func_name}()"):
        return None
    signature = list(inspect.signature(func).parameters)
    if not c.check(signature == params, f"{path.name}: signature {signature} must match problem.yaml parameters {params}"):
        return None
    return func


def tolerance_of(meta: dict) -> tuple[float, float]:
    tol = meta.get("tolerance") or {}
    return float(tol.get("rtol", DEFAULT_RTOL)), float(tol.get("atol", DEFAULT_ATOL))


def run_solution_case(c: Checker, solution: Any, case: dict, rtol: float, atol: float) -> None:
    try:
        actual = to_json(call_strict(solution, case["inputs"]))
    except Exception as exc:  # report the failing case with its cause
        c.check(False, f"solution.py failed on {case['id']}: {type(exc).__name__}: {exc}")
        return
    reason = compare(actual, case["expected"], rtol, atol)
    c.check(reason is None, f"solution.py does not match expected on {case['id']}: {reason}")


def validate_program(c: Checker, problem: Path, meta: dict, all_slugs: set[str], notation_slugs: set[str]) -> list[str]:
    """Check a program problem: stdin/stdout cases, languages, limits and a checker."""
    check_meta(c, meta, problem.name, all_slugs, notation_slugs, kind="program")
    languages = check_program_meta(c, meta)
    # Starters are checked against valid languages only, as the API loader does.
    has_python_starter = bool(languages) and check_starter_files(c, problem, languages) and "python" in languages
    check_statement(c, (problem / "statement.md").read_text(encoding="utf-8"), "company" in meta)
    try:
        cases = load_json_strict((problem / "tests.json").read_text(encoding="utf-8"))
    except (ContentError, ValueError) as exc:
        return c.errors + [f"tests.json: {exc}"]
    if not check_program_cases(c, cases) or c.errors:
        return c.errors
    check_call_budgets(c, cases, meta.get("limits", {}).get("time_ms", TIME_LIMIT_MS[0]))
    if c.errors:
        return c.errors

    checker = meta["checker"]
    rtol, atol = tolerance_of(meta)
    for case in cases:
        try:
            actual = run_program(problem / "solution.py", case["stdin"])
        except ContentError as exc:
            c.check(False, f"solution.py failed on {case['id']}: {exc}")
            continue
        c.check(outputs_match(actual, case["expected_stdout"], checker, rtol, atol),
                f"solution.py does not match expected_stdout on {case['id']}")
    if has_python_starter:
        first = cases[0]
        try:
            passes = outputs_match(run_program(problem / "starter.py", first["stdin"]), first["expected_stdout"],
                                   checker, rtol, atol)
        except ContentError:
            passes = False  # a starter that fails also does not pass
        c.check(not passes, f"starter.py passes {first['id']}; it must not pass")
    return c.errors


def check_program_meta(c: Checker, meta: dict) -> list[str]:
    """languages, limits, checker and tolerance of a program problem. Returns the valid languages.

    Messages match the API loader's (apps/api/src/content/loader.ts) word for word.
    """
    languages = meta.get("languages")
    valid = isinstance(languages, list) and bool(languages) and all(lang in LANGUAGES for lang in languages)
    c.check(valid, f"problem.yaml: languages must be a non-empty list of {', '.join(LANGUAGES)}")
    reported: list[str] = []
    for i, lang in enumerate(languages if valid else []):
        if lang in languages[:i] and lang not in reported:
            reported.append(lang)
            c.check(False, f'problem.yaml: languages lists "{lang}" more than once')
    if "limits" in meta:
        check_limits(c, meta["limits"])
    checker = meta.get("checker")
    c.check(checker in CHECKERS, f"problem.yaml: checker must be one of {', '.join(CHECKERS)}")
    if "tolerance" in meta:
        c.check(checker == "float", "problem.yaml: tolerance is only allowed with checker float")
    return languages if valid else []


def check_limits(c: Checker, limits: Any) -> None:
    if not c.check(isinstance(limits, dict), "problem.yaml: limits must be a mapping"):
        return
    c.check(set(limits) <= {"time_ms", "memory_mb"}, "problem.yaml: limits accepts only time_ms and memory_mb")
    for key, (_, low, high) in (("time_ms", TIME_LIMIT_MS), ("memory_mb", MEMORY_LIMIT_MB)):
        if key in limits:
            value = limits[key]
            c.check(type(value) is int and low <= value <= high,
                    f"problem.yaml: limits.{key} must be an integer from {low} to {high}")


def check_call_budgets(c: Checker, cases: list[dict], time_ms: int) -> None:
    """Each judge call (public cases, then hidden ones) fits the judge's time and size caps."""
    for group, is_public in (("public", True), ("hidden", False)):
        chosen = [case for case in cases if case["is_public"] is is_public]
        total_ms = len(chosen) * time_ms
        c.check(total_ms <= CALL_TIME_MS,
                f"tests.json: {len(chosen)} {group} cases * limits.time_ms {time_ms} = {total_ms} ms, "
                f"more than the {CALL_TIME_MS} ms one judge call may take")
        expected = sum(json_bytes(case["expected_stdout"]) for case in chosen)
        streams = expected + sum(json_bytes(case["stdin"]) for case in chosen)
        c.check(streams <= CALL_STREAM_BYTES,
                f"tests.json: the {group} cases hold {streams} bytes of stdin and expected_stdout as JSON, "
                f"more than {CALL_STREAM_BYTES} for one judge call")
        c.check(expected <= CALL_EXPECTED_BYTES,
                f"tests.json: the {group} cases expect {expected} bytes of output as JSON, "
                f"more than {CALL_EXPECTED_BYTES} for one judge call")


def program_case_label(case: dict, i: int) -> str:
    case_id = case.get("id")
    return case_id if isinstance(case_id, str) and case_id else f"#{i}"


def check_program_cases(c: Checker, cases: Any) -> bool:
    """stdin/expected_stdout cases. Messages match the API loader's word for word."""
    if not c.check(isinstance(cases, list) and bool(cases), "tests.json: must be a non-empty array"):
        return False
    errors_before = len(c.errors)
    seen: set[str] = set()
    for i, case in enumerate(cases):
        if not c.check(isinstance(case, dict), f"tests.json: case {i} must be an object"):
            continue
        label = program_case_label(case, i)
        c.check(set(case) == set(PROGRAM_CASE_KEYS),
                f"tests.json: {label} must have exactly the keys {', '.join(PROGRAM_CASE_KEYS)}")
        case_id = case.get("id")
        if c.check(non_empty_string(case_id), f"tests.json: case {i} needs a string id"):
            c.check(case_id not in seen, f'tests.json: duplicate case id "{case_id}"')
            seen.add(case_id)
        c.check(non_empty_string(case.get("name")), f"tests.json: {label} needs a name")
        for key in ("stdin", "expected_stdout"):
            value = case.get(key)
            if key == "expected_stdout" and value is None:
                c.check(False, f"tests.json: {label} expected_stdout is null (run gen_expected.py)")
            elif c.check(isinstance(value, str), f"tests.json: {label} {key} must be a string"):
                c.check(len(value.encode("utf-8")) <= MAX_STREAM_BYTES,
                        f"tests.json: {label} {key} must be at most {MAX_STREAM_BYTES} bytes")
        c.check(isinstance(case.get("is_public"), bool), f"tests.json: {label} is_public must be true or false")
    public = sum(1 for case in cases if isinstance(case, dict) and case.get("is_public") is True)
    hidden = sum(1 for case in cases if isinstance(case, dict) and case.get("is_public") is False)
    c.check(public >= MIN_PUBLIC_CASES, f"tests.json: needs at least {MIN_PUBLIC_CASES} public cases, has {public}")
    c.check(hidden >= MIN_HIDDEN_CASES, f"tests.json: needs at least {MIN_HIDDEN_CASES} hidden cases, has {hidden}")
    return len(c.errors) == errors_before


def study_plan_files(root: Path) -> list[Path]:
    """Every non-hidden entry of study-plans/, sorted; none when the directory is absent."""
    plans = root / STUDY_PLANS_DIR
    if not plans.is_dir():
        return []
    return sorted(p for p in plans.iterdir() if not p.name.startswith("."))


def check_plan_markdown(c: Checker, value: Any, where: str) -> None:
    """Plan descriptions are rendered as Markdown, so they follow the lesson body's rules."""
    if isinstance(value, str):
        for problem in markdown_field_problems(value):
            c.check(False, f"{where}: {problem}")


def validate_study_plan(path: Path, all_slugs: set[str]) -> list[str]:
    """Check one study-plans/<slug>.yaml. Field paths match the API loader's messages."""
    c = Checker()
    if not c.check(path.is_file() and path.suffix == STUDY_PLAN_SUFFIX, "not a <slug>.yaml file"):
        return c.errors
    check_text_format(c, path)
    try:
        plan = parse_yaml(path.read_text(encoding="utf-8"))
    except ContentError as exc:
        return c.errors + [f"{path.name}: {exc}"]
    if not c.check(isinstance(plan, dict), "top level must be a mapping"):
        return c.errors

    check_keys(c, plan, PLAN_KEYS, "")
    slug = plan.get("slug")
    c.check(isinstance(slug, str) and bool(KEBAB_RE.match(slug)), "slug: must be kebab-case")
    c.check(slug == path.stem, f'slug "{slug}" must equal the file name "{path.stem}"')
    c.check(non_empty_string(plan.get("title")), "title: must be a non-empty string")
    c.check(non_empty_string(plan.get("description")), "description: must be a non-empty string")
    check_plan_markdown(c, plan.get("description"), "description")
    if "is_premium" in plan:
        c.check(isinstance(plan["is_premium"], bool), "is_premium: must be true or false")
    position = plan.get("position")
    c.check(
        isinstance(position, int) and not isinstance(position, bool) and position >= 0,
        "position: must be a non-negative integer",
    )

    sections = plan.get("sections")
    if not c.check(isinstance(sections, list), "sections: must be a list"):
        return c.errors
    c.check(bool(sections), "sections: needs at least one section")
    seen: set[str] = set()
    for i, section in enumerate(sections):
        at = f"sections.{i}"
        if not c.check(isinstance(section, dict), f"{at}: must be a mapping"):
            continue
        check_keys(c, section, SECTION_KEYS, f"{at}.")
        c.check(non_empty_string(section.get("title")), f"{at}.title: must be a non-empty string")
        if "description" in section:
            c.check(non_empty_string(section["description"]), f"{at}.description: must be a non-empty string")
            check_plan_markdown(c, section["description"], f"{at}.description")
        problems = section.get("problems")
        if not c.check(isinstance(problems, list), f"{at}.problems: must be a list of problem slugs"):
            continue
        c.check(bool(problems), f"{at}.problems: needs at least one problem")
        for j, ref in enumerate(problems):
            if not c.check(isinstance(ref, str) and ref in all_slugs, f'{at}.problems.{j}: unknown problem slug "{ref}"'):
                continue
            c.check(ref not in seen, f'{at}.problems.{j}: problem "{ref}" appears more than once in the plan')
            seen.add(ref)
    return c.errors


def report(name: str, errors: list[str]) -> None:
    if errors:
        print(f"FAIL {name}")
        for error in errors:
            print(f"  - {error}")
    else:
        print(f"OK   {name}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path, default=CONTENT_ROOT, help="content root (contains problems/, study-plans/, contests/ and the study section)")
    parser.add_argument("--only", help="validate a single problem by slug (skips study plans, contests and the study section)")
    args = parser.parse_args()

    try:
        problems = problem_dirs(args.root, args.only)
        all_slugs = {p.name for p in problem_dirs(args.root, None)}
        # The notation files' own issues are reported with the study section below.
        notation_slugs = validate_notation(args.root, Issues())
    except ContentError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1

    failed = 0
    for problem in problems:
        try:
            errors = validate_problem(problem, all_slugs, notation_slugs)
        except Exception as exc:  # never let one problem crash the whole run
            errors = [f"validator crashed: {type(exc).__name__}: {exc}"]
        failed += bool(errors)
        report(problem.name, errors)

    plans = [] if args.only else study_plan_files(args.root)
    failed_plans = 0
    for plan in plans:
        try:
            errors = validate_study_plan(plan, all_slugs)
        except Exception as exc:  # never let one plan crash the whole run
            errors = [f"validator crashed: {type(exc).__name__}: {exc}"]
        failed_plans += bool(errors)
        report(f"{STUDY_PLANS_DIR}/{plan.name}", errors)

    study = {} if args.only else study_results(args.root, all_slugs)
    for label, errors in study.items():
        report(label, errors)
    failed_study = sum(1 for errors in study.values() if errors)

    contests = {} if args.only else contest_results(args.root, all_slugs)
    for label, errors in contests.items():
        report(label, errors)
    failed_contests = sum(1 for errors in contests.values() if errors)

    print(f"\n{len(problems) - failed}/{len(problems)} problems OK")
    if not args.only:
        print(f"{len(plans) - failed_plans}/{len(plans)} study plans OK")
        for prefix, what in STUDY_KINDS:
            files = [errors for label, errors in study.items() if label.split("/")[0] == prefix]
            print(f"{sum(1 for errors in files if not errors)}/{len(files)} {what} OK")
        print(f"{len(contests) - failed_contests}/{len(contests)} contests OK")
    return 1 if failed or failed_plans or failed_study or failed_contests else 0


def study_results(root: Path, problem_slugs: set[str]) -> dict[str, list[str]]:
    try:
        return validate_study(root, problem_slugs)
    except Exception as exc:  # report a crash as a failure instead of a traceback
        return {"study content": [f"validator crashed: {type(exc).__name__}: {exc}"]}


def contest_results(root: Path, problem_slugs: set[str]) -> dict[str, list[str]]:
    try:
        return validate_contests(root, problem_slugs)
    except Exception as exc:  # report a crash as a failure instead of a traceback
        return {CONTESTS_DIR: [f"validator crashed: {type(exc).__name__}: {exc}"]}


if __name__ == "__main__":
    sys.exit(main())
