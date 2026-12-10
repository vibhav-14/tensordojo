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

from content_lib import Checker, check_keys
from study_content import (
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


def check_problems(c: Checker, problems: Any, problem_slugs: set[str]) -> None:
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
                c.check(slug not in slugs, f'{at}.slug: problem "{slug}" appears more than once in the contest')
                slugs.add(slug)
        if "points" in entry:
            c.check(is_int(entry["points"]) and entry["points"] >= 1, f"{at}.points: must be a positive integer")


def validate_contests(root: Path, problem_slugs: set[str]) -> dict[str, list[str]]:
    """Every contest file's errors by label (empty for a valid file), sorted by file name."""
    out = Issues()
    for entry in visible(root / CONTESTS_DIR):
        c = out.at(f"{CONTESTS_DIR}/{entry.name}")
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
        check_problems(c, meta.get("problems"), problem_slugs)
    return {label: checker.errors for label, checker in out.by_label.items()}
