"""Validation of contests: one contests/<slug>.yaml per contest.

The rules mirror apps/api/src/content/contest-loader.ts. Both are documented in
content/README.md and tested against the same broken files, so labels and messages must
stay identical in the two implementations.
"""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from content_lib import Checker, ContentError, check_keys, parse_yaml
from study_content import (
    COURSES_DIR,
    FRONT_MATTER_FENCE,
    LESSON_SUFFIX,
    YAML_SUFFIX,
    Issues,
    check_markdown_fields,
    check_slug,
    check_text_fields,
    is_int,
    parse_mapping_file,
    visible,
)

CONTESTS_DIR = "contests"
CONTEST_KEYS = {
    "slug": True,
    "title": True,
    "summary": True,
    "starts_at": True,
    "ends_at": True,
    "format": True,
    "rated": True,
    "problems": True,
}
CONTEST_PROBLEM_KEYS = {"label": True, "slug": True, "points": False}
CONTEST_FORMATS = ("icpc",)
MAX_CONTEST_DAYS = 7
# Whole seconds in UTC, written with a Z, in this century: the one spelling both validators
# read identically, so a contest starts at the same instant whatever parses it.
UTC_TIME_RE = re.compile(r"^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$")
UTC_TIME_FORMAT = "%Y-%m-%dT%H:%M:%SZ"
UTC_TIME_EXAMPLE = "2027-01-31T18:00:00Z"
LABEL_RE = re.compile(r"^[A-Z]$")
# A Markdown link to a problem page, as lesson bodies, statements and plan descriptions write it.
PROBLEM_LINK_RE = re.compile(r"\]\(/problems/([a-z0-9]+(?:-[a-z0-9]+)*)")


def parse_utc_time(value: Any) -> datetime | None:
    """The instant `value` names, or None unless it is a real time in the UTC_TIME_RE form."""
    if not isinstance(value, str) or not UTC_TIME_RE.match(value):
        return None
    try:
        return datetime.strptime(value, UTC_TIME_FORMAT).replace(tzinfo=timezone.utc)
    except ValueError:  # a date or time that does not exist, such as February 30
        return None


def check_window(c: Checker, meta: dict) -> None:
    times = {}
    for key in ("starts_at", "ends_at"):
        times[key] = parse_utc_time(meta.get(key))
        c.check(times[key] is not None, f'{key}: must be a UTC time such as "{UTC_TIME_EXAMPLE}"')
    start, end = times["starts_at"], times["ends_at"]
    if start is None or end is None:
        return
    if c.check(end > start, "ends_at: must be after starts_at"):
        c.check(end - start <= timedelta(days=MAX_CONTEST_DAYS), f"ends_at: a contest may last at most {MAX_CONTEST_DAYS} days")


def read_yaml(path: Path) -> Any:
    """The YAML in `path`, or None when it cannot be read; its own checks report why."""
    try:
        return parse_yaml(path.read_text(encoding="utf-8"))
    except (ContentError, OSError, UnicodeDecodeError):
        return None


def read_lesson(path: Path) -> tuple[Any, str]:
    """A lesson's front matter (None when unreadable; its own checks report why) and body."""
    try:
        lines = path.read_text(encoding="utf-8").split("\n")
    except (OSError, UnicodeDecodeError):
        return None, ""
    end = next((i for i in range(1, len(lines)) if lines[i] == FRONT_MATTER_FENCE), None)
    if not lines or lines[0] != FRONT_MATTER_FENCE or end is None:
        return None, ""
    body = "\n".join(lines[end + 1 :])
    try:
        return parse_yaml("\n".join(lines[1:end])), body
    except ContentError:
        return None, body


def linked_problems(text: Any) -> list[str]:
    """Problem slugs a Markdown text links to with ](/problems/<slug>."""
    return PROBLEM_LINK_RE.findall(text) if isinstance(text, str) else []


def string_list(value: Any) -> list[str]:
    return [item for item in value if isinstance(item, str)] if isinstance(value, list) else []


def problem_referencers(root: Path) -> dict[str, list[str]]:
    """The files that link to each problem: study plans (their lists and descriptions), lessons
    (practice lists and bodies), other problems' `related` and problem statements."""
    refs: dict[str, list[str]] = {}

    def add(slugs: list[str], label: str) -> None:
        for slug in slugs:
            refs.setdefault(slug, []).append(label)

    for plan in visible(root / "study-plans"):
        data = read_yaml(plan) if plan.suffix == YAML_SUFFIX else None
        label = f"study-plans/{plan.name}"
        if isinstance(data, dict):
            add(linked_problems(data.get("description")), label)
        sections = data.get("sections") if isinstance(data, dict) else None
        for section in sections if isinstance(sections, list) else []:
            if isinstance(section, dict):
                add(string_list(section.get("problems")), label)
                add(linked_problems(section.get("description")), label)
    for course in visible(root / COURSES_DIR):
        for module in visible(course) if course.is_dir() else []:
            for lesson in visible(module) if module.is_dir() else []:
                if lesson.suffix != LESSON_SUFFIX:
                    continue
                meta, body = read_lesson(lesson)
                label = f"{COURSES_DIR}/{course.name}/{module.name}/{lesson.name}"
                if isinstance(meta, dict):
                    add(string_list(meta.get("problems")), label)
                add(linked_problems(body), label)
    for folder in visible(root / "problems"):
        meta = read_yaml(folder / "problem.yaml") if folder.is_dir() else None
        if isinstance(meta, dict):
            add(string_list(meta.get("related")), f"problems/{folder.name}/problem.yaml")
        statement = folder / "statement.md"
        if statement.is_file():
            try:
                add(linked_problems(statement.read_text(encoding="utf-8")), f"problems/{folder.name}/statement.md")
            except UnicodeDecodeError:
                pass
    return {slug: sorted(set(labels)) for slug, labels in refs.items()}


def check_unlinked(c: Checker, problems: Any, starts: datetime | None, now: datetime, refs: dict[str, list[str]]) -> None:
    """A contest still to start hides its problems, so nothing may link to them until then."""
    if starts is None or starts <= now or not isinstance(problems, list):
        return
    for i, entry in enumerate(problems):
        slug = entry.get("slug") if isinstance(entry, dict) else None
        for label in refs.get(slug, []) if isinstance(slug, str) else []:
            c.check(False, f'problems.{i}.slug: problem "{slug}" is in a contest that has not started, so {label} may not link to it')


def check_problems(c: Checker, problems: Any, problem_slugs: set[str], file: str, contest_of: dict[str, str]) -> None:
    if not c.check(isinstance(problems, list), "problems: must be a list"):
        return
    c.check(bool(problems), "problems: needs at least one problem")
    labels: set[str] = set()
    slugs: set[str] = set()
    for i, entry in enumerate(problems):
        at = f"problems.{i}"
        if not c.check(isinstance(entry, dict), f"{at}: must be a mapping"):
            continue
        check_keys(c, entry, CONTEST_PROBLEM_KEYS, f"{at}.")
        label = entry.get("label")
        if c.check(isinstance(label, str) and bool(LABEL_RE.match(label)), f"{at}.label: must be one capital letter, A to Z"):
            c.check(label not in labels, f'{at}.label: label "{label}" appears more than once')
            labels.add(label)
        slug = entry.get("slug")
        if c.check(isinstance(slug, str) and bool(slug), f"{at}.slug: must be a non-empty string"):
            if c.check(slug in problem_slugs, f'{at}.slug: unknown problem slug "{slug}"'):
                if c.check(slug not in slugs, f'{at}.slug: problem "{slug}" appears more than once in the contest'):
                    other = contest_of.setdefault(slug, file)
                    c.check(other == file, f'{at}.slug: problem "{slug}" is already in {other}')
                slugs.add(slug)
        if "points" in entry:
            c.check(is_int(entry["points"]) and entry["points"] >= 1, f"{at}.points: must be a positive integer")


def validate_contests(root: Path, problem_slugs: set[str], now: datetime | None = None) -> dict[str, list[str]]:
    """Every contest file's errors by label (empty for a valid file), sorted by file name."""
    out = Issues()
    now = now or datetime.now(timezone.utc)
    refs = problem_referencers(root)
    contest_of: dict[str, str] = {}
    for entry in visible(root / CONTESTS_DIR):
        label = f"{CONTESTS_DIR}/{entry.name}"
        c = out.at(label)
        if not c.check(entry.is_file() and entry.suffix == YAML_SUFFIX, "not a <slug>.yaml file"):
            continue
        meta = parse_mapping_file(c, entry)
        if meta is None:
            continue
        check_keys(c, meta, CONTEST_KEYS, "")
        check_slug(c, meta, entry.stem, "file name")
        check_text_fields(c, meta, ("title", "summary"))
        check_markdown_fields(c, meta, ("summary",))
        check_window(c, meta)
        c.check(meta.get("format") in CONTEST_FORMATS, f"format: must be one of {', '.join(CONTEST_FORMATS)}")
        c.check(isinstance(meta.get("rated"), bool), "rated: must be true or false")
        check_problems(c, meta.get("problems"), problem_slugs, label, contest_of)
        check_unlinked(c, meta.get("problems"), parse_utc_time(meta.get("starts_at")), now, refs)
    return {label: checker.errors for label, checker in out.by_label.items()}
