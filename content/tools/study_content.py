"""Validation of the study section: labs, notation, courses (modules and lessons) and roadmaps.

The rules mirror apps/api/src/content/study-loader.ts. Both are documented in
content/README.md and tested against the same broken files, so labels and messages must
stay identical in the two implementations.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Iterator

from content_lib import (
    KEBAB_RE,
    Checker,
    ContentError,
    check_keys,
    check_text_format,
    non_empty_string,
    parse_yaml,
)

LABS_DIR = "labs"
LABS_FILE = "labs.yaml"
NOTATION_DIR = "notation"
COURSES_DIR = "courses"
COURSE_FILE = "course.yaml"
MODULE_FILE = "module.yaml"
ROADMAPS_DIR = "roadmaps"
YAML_SUFFIX = ".yaml"
LESSON_SUFFIX = ".md"
FRONT_MATTER_FENCE = "---"

LAB_KEYS = {"key": True, "title": True, "summary": True, "category": True, "position": True}
NOTATION_KEYS = {
    "slug": True,
    "symbol_latex": True,
    "reading": True,
    "meaning": True,
    "example_latex": False,
    "position": True,
}
COURSE_KEYS = {"slug": True, "title": True, "summary": True, "section": True, "position": True, "modules": True}
MODULE_KEYS = {"slug": True, "title": True, "summary": True, "lessons": True}
LESSON_KEYS = {
    "slug": True,
    "title": True,
    "summary": True,
    "estimated_minutes": True,
    "prerequisites": False,
    "problems": False,
    "labs": False,
    "notation": False,
    "readings": False,
}
READING_KEYS = {
    "kind": True,
    "title": True,
    "authors": True,
    "year": True,
    "where": True,
    "url": False,
    "level": True,
    "why": True,
}
CHECK_KEYS = {"question": True, "choices": False, "answer": True, "accept": False, "explanation": True}
ROADMAP_KEYS = {"slug": True, "title": True, "summary": True, "section": True, "position": True, "steps": True}
STEP_KEYS = {"title": True, "description": True, "lessons": True}
COURSE_SECTIONS = ("learn", "build")
ROADMAP_SECTIONS = ("learn", "build", "both")
MIN_MINUTES, MAX_MINUTES = 1, 120
MIN_CHOICES, MAX_CHOICES = 2, 6
MAX_SHORT_ANSWER = 100
MAX_ACCEPTED = 10
MAX_POSITION = 1_000_000
READING_KINDS = ("book", "paper", "notes", "video")
READING_LEVELS = ("intro", "core", "advanced", "frontier")
MAX_READINGS = 8
MAX_READING_TEXT = 200
MIN_AUTHORS, MAX_AUTHORS = 1, 20
MAX_AUTHOR = 100
MIN_YEAR, MAX_YEAR = 1700, 2100
MAX_URL = 500

_SLUG = r"[a-z0-9]+(?:-[a-z0-9]+)*"
LESSON_REF_RE = re.compile(rf"^{_SLUG}(?:/{_SLUG})?$")
FULL_REF_RE = re.compile(rf"^{_SLUG}/{_SLUG}$")
LAB_LINE_RE = re.compile(rf"^key: *({_SLUG})$")
FENCE_RE = re.compile(r"^ {0,3}(`{3,}|~{3,})(.*)$")
# Raw HTML is any "<" followed by a tag name, "/", "!" or "?", outside code and maths, except
# the "<" that opens an angle-bracket link destination right after "](".
HTML_RE = re.compile(r"(?<!\]\()<[A-Za-z/!?]")
# Code spans and maths never cross a blank line, so a stray delimiter cannot blank later
# paragraphs. A code span closes on a backtick run of exactly its opening length.
_IN_PARAGRAPH = r"(?:(?!\n[ \t]*\n)[\s\S])"
CODE_SPAN_RE = re.compile(rf"(?<![`\\])(`+)(?!`){_IN_PARAGRAPH}*?(?<!`)\1(?!`)")
DISPLAY_MATH_RE = re.compile(rf"\$\${_IN_PARAGRAPH}*?\$\$")
# Inline maths is stricter than any renderer: the opening "$" is not followed by a space, the
# closing "$" is not preceded by a space or followed by a digit, so "$5 ... $6" is not maths.
INLINE_MATH_RE = re.compile(r"(?<![\\$])\$(?![\s$])(?:[^$\n]*?[^\s\\$])?\$(?![\d$])")
IMAGE_RE = re.compile(r"(?<!\\)!\[")
LINK_RE = re.compile(r"\]\(\s*(<[^>\n]*>|[^\s)]*)")
REFERENCE_RE = re.compile(r"^ {0,3}\[[^\]\n]+\]:[ \t]*(<[^>\n]*>|\S+)")
ALLOWED_SCHEME_RE = re.compile(r"^(?:https?|mailto):", re.IGNORECASE)
# An https URL of a dotted host, an optional port, and RFC 3986 characters only, so no
# whitespace, quotes, angle brackets or backslashes; ASCII classes read the same in Python and JS.
HTTPS_URL_RE = re.compile(
    r"^https://[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+(?::[0-9]{1,5})?(?:[/?#][A-Za-z0-9\-._~:/?#\[\]@!$&'()*+,;=%]*)?$"
)
# Every character that either Python's split() or JS's \s takes for whitespace, spelt out in both
# validators because the two sets differ (U+0085, U+001C to U+001F and U+FEFF).
WHITESPACE_RE = re.compile(r"[\t-\r\x1c-\x20\x85\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+")
# What reading text may not hold: control characters (jsonb cannot store U+0000), lone
# surrogates, any space but U+0020, and invisible or direction-changing characters.
BAD_TEXT_CHAR_RE = re.compile(
    r"[\x00-\x1f\x7f-\xa0\xad\u061c\u1680\u2000-\u200b\u200e\u200f\u2028-\u202f\u205f\u2060\u2066-\u2069\u3000\ufeff\ud800-\udfff]"
)
# Markup a reader would see as typed, since reading text is shown as plain text: an HTML tag or
# comment, a Markdown link, or maths ("P<NP?" and "$5 or $6" are none of these).
MARKUP_RE = re.compile(r"<(?:/?[A-Za-z]|!--)[^<>]*>|\]\(|\$\$|(?<![\\$])\$(?![ $])(?:[^$]*[^ \\$])?\$(?![0-9$])")

# The validate.py summary: label prefix -> what its files are called.
STUDY_KINDS = ((LABS_DIR, "lab files"), (NOTATION_DIR, "notation files"), (COURSES_DIR, "course files"), (ROADMAPS_DIR, "roadmap files"))


class Issues:
    """One Checker per content file label, in the order the files were visited."""

    def __init__(self) -> None:
        self.by_label: dict[str, Checker] = {}

    def at(self, label: str) -> Checker:
        return self.by_label.setdefault(label, Checker())


@dataclass
class LessonFile:
    course: str
    module: str
    slug: str
    path: Path
    label: str

    @property
    def key(self) -> str:
        return f"{self.course}/{self.slug}"


@dataclass
class Scan:
    lessons: list[LessonFile] = field(default_factory=list)


def is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def is_position(value: Any) -> bool:
    return is_int(value) and 0 <= value <= MAX_POSITION


def normalize_answer(text: str) -> str:
    """How a free-response answer is compared: trimmed, inner whitespace collapsed, lower-cased."""
    return " ".join(filter(None, WHITESPACE_RE.split(text))).lower()


def link_destination_ok(destination: str) -> bool:
    """http(s) and mailto URLs, #anchors and relative paths. A relative path may not hide a
    scheme behind an entity or a backslash escape before its first "/", "?" or "#"."""
    if destination.startswith("<") and destination.endswith(">"):
        destination = destination[1:-1]
    if destination.startswith("#") or ALLOWED_SCHEME_RE.match(destination):
        return True
    if destination.startswith("//"):
        return False
    head = re.split(r"[/?#]", destination, maxsplit=1)[0]
    return not any(ch in head for ch in ":&\\")


def visible(directory: Path) -> list[Path]:
    """Non-hidden entries of a directory, sorted; none when it does not exist."""
    if not directory.is_dir():
        return []
    return sorted(p for p in directory.iterdir() if not p.name.startswith("."))


def parse_file(c: Checker, path: Path) -> tuple[bool, Any]:
    try:
        return True, parse_yaml(path.read_text(encoding="utf-8"))
    except ContentError as exc:
        c.check(False, f"{path.name}: {exc}")
        return False, None


def parse_list_file(c: Checker, path: Path, what: str) -> list | None:
    """A YAML file whose top level is a non-empty list of mappings, or None if unusable."""
    check_text_format(c, path)
    ok, data = parse_file(c, path)
    if not ok or not c.check(isinstance(data, list), f"top level must be a list of {what}"):
        return None
    c.check(bool(data), "needs at least one entry")
    return data


def parse_mapping_file(c: Checker, path: Path) -> dict | None:
    check_text_format(c, path)
    ok, data = parse_file(c, path)
    if not ok or not c.check(isinstance(data, dict), "top level must be a mapping"):
        return None
    return data


def check_slug(c: Checker, data: dict, expected: str, what: str) -> None:
    slug = data.get("slug")
    c.check(isinstance(slug, str) and bool(KEBAB_RE.match(slug)), "slug: must be kebab-case")
    if isinstance(slug, str):
        c.check(slug == expected, f'slug "{slug}" must equal the {what} "{expected}"')


def check_text_fields(c: Checker, data: dict, keys: tuple[str, ...], at: str = "") -> None:
    for key in keys:
        c.check(non_empty_string(data.get(key)), f"{at}{key}: must be a non-empty string")


def check_markdown_fields(c: Checker, data: dict, keys: tuple[str, ...], at: str = "") -> None:
    """The lesson body's Markdown rules, for text fields the web app renders as Markdown."""
    for key in keys:
        value = data.get(key)
        if isinstance(value, str):
            check_markdown_text(c, value, f"{at}{key}")


def check_markdown_text(c: Checker, text: str, where: str) -> None:
    for problem in markdown_field_problems(text):
        c.check(False, f"{where}: {problem}")


def markdown_field_problems(text: str) -> list[str]:
    """The body's Markdown problems in one text field, each once and without line numbers."""
    return list(dict.fromkeys(problem for _, problem in markdown_problems(text, "use Markdown")))


def check_position(c: Checker, data: dict, at: str = "") -> None:
    c.check(is_position(data.get("position")), f"{at}position: must be an integer from 0 to {MAX_POSITION}")


# ---------------------------------------------------------------------------
# Labs and notation
# ---------------------------------------------------------------------------


def validate_labs(root: Path, out: Issues) -> set[str]:
    """Checks labs/labs.yaml; returns every lab key it names."""
    base = root / LABS_DIR
    for entry in visible(base):
        if entry.name != LABS_FILE or not entry.is_file():
            out.at(f"{LABS_DIR}/{entry.name}").check(False, f"unexpected entry; list every lab in {LABS_DIR}/{LABS_FILE}")
    path = base / LABS_FILE
    if not path.is_file():
        return set()
    c = out.at(f"{LABS_DIR}/{LABS_FILE}")
    entries = parse_list_file(c, path, "labs") or []
    keys: list[str] = []
    for i, entry in enumerate(entries):
        if not c.check(isinstance(entry, dict), f"{i}: must be a mapping"):
            continue
        check_keys(c, entry, LAB_KEYS, f"{i}.")
        key = entry.get("key")
        if c.check(isinstance(key, str) and bool(KEBAB_RE.match(key)), f"{i}.key: must be kebab-case"):
            c.check(key not in keys, f'{i}.key: duplicate lab key "{key}"')
        if isinstance(key, str):
            keys.append(key)
        check_text_fields(c, entry, ("title", "summary"), f"{i}.")
        check_markdown_fields(c, entry, ("summary",), f"{i}.")
        category = entry.get("category")
        c.check(isinstance(category, str) and bool(KEBAB_RE.match(category)), f"{i}.category: must be kebab-case")
        check_position(c, entry, f"{i}.")
    return set(keys)


def validate_notation(root: Path, out: Issues) -> set[str]:
    """Checks every notation/<category>.yaml; returns every notation slug they name."""
    slugs: list[str] = []
    for entry in visible(root / NOTATION_DIR):
        c = out.at(f"{NOTATION_DIR}/{entry.name}")
        stem_ok = entry.suffix == YAML_SUFFIX and bool(KEBAB_RE.match(entry.stem))
        if not c.check(entry.is_file() and stem_ok, "not a <category>.yaml file"):
            continue
        for i, item in enumerate(parse_list_file(c, entry, "notation entries") or []):
            if not c.check(isinstance(item, dict), f"{i}: must be a mapping"):
                continue
            check_keys(c, item, NOTATION_KEYS, f"{i}.")
            slug = item.get("slug")
            if c.check(isinstance(slug, str) and bool(KEBAB_RE.match(slug)), f"{i}.slug: must be kebab-case"):
                c.check(slug not in slugs, f'{i}.slug: duplicate notation slug "{slug}"')
            if isinstance(slug, str):
                slugs.append(slug)
            check_text_fields(c, item, ("symbol_latex", "reading", "meaning"), f"{i}.")
            check_markdown_fields(c, item, ("meaning",), f"{i}.")
            if "example_latex" in item:
                c.check(non_empty_string(item["example_latex"]), f"{i}.example_latex: must be a non-empty string")
            check_position(c, item, f"{i}.")
    return set(slugs)


# ---------------------------------------------------------------------------
# Courses: structure first, so lessons can reference any lesson file that exists
# ---------------------------------------------------------------------------


def scan_courses(root: Path, out: Issues) -> Scan:
    scan = Scan()
    for entry in visible(root / COURSES_DIR):
        label = f"{COURSES_DIR}/{entry.name}"
        if not entry.is_dir():
            out.at(label).check(False, "not a course directory")
            continue
        if not (entry / COURSE_FILE).is_file():
            out.at(label).check(False, f"missing {COURSE_FILE}")
            continue
        c = out.at(f"{label}/{COURSE_FILE}")
        meta = parse_mapping_file(c, entry / COURSE_FILE)
        if meta is None:
            continue
        check_keys(c, meta, COURSE_KEYS, "")
        check_slug(c, meta, entry.name, "folder name")
        check_text_fields(c, meta, ("title", "summary"))
        check_markdown_fields(c, meta, ("summary",))
        c.check(meta.get("section") in COURSE_SECTIONS, f"section: must be one of {', '.join(COURSE_SECTIONS)}")
        check_position(c, meta)
        modules = listed_slugs(
            c, meta, "modules", "module", lambda m: None if (entry / m).is_dir() else f'missing module directory "{m}"'
        )
        for child in visible(entry):
            if child.name == COURSE_FILE:
                continue
            if child.is_dir():
                c.check(child.name in modules, f'orphan module directory "{child.name}" is not listed in modules')
            else:
                c.check(False, f'unexpected file "{child.name}"')
        course_lessons: dict[str, str] = {}
        for module in modules:
            if (entry / module).is_dir():
                scan_module(out, entry, module, course_lessons, scan)
    return scan


def listed_slugs(c: Checker, meta: dict, key: str, what: str, missing: Callable[[str], str | None]) -> list[str]:
    """The valid, distinct slugs of a course's modules or a module's lessons, in order.
    `missing` returns why a listed slug has no folder or file, or None when it has one."""
    value = meta.get(key)
    if not c.check(isinstance(value, list), f"{key}: must be a list of {what} slugs"):
        return []
    c.check(bool(value), f"{key}: needs at least one {what}")
    listed: list[str] = []
    for j, slug in enumerate(value):
        at = f"{key}.{j}"
        if not c.check(isinstance(slug, str) and bool(KEBAB_RE.match(slug)), f"{at}: must be kebab-case"):
            continue
        if not c.check(slug not in listed, f'{at}: {what} "{slug}" is listed more than once'):
            continue
        listed.append(slug)
        reason = missing(slug)
        c.check(reason is None, f"{at}: {reason}")
    return listed


def scan_module(out: Issues, course_dir: Path, module: str, course_lessons: dict[str, str], scan: Scan) -> None:
    module_dir = course_dir / module
    label = f"{COURSES_DIR}/{course_dir.name}/{module}"
    if not (module_dir / MODULE_FILE).is_file():
        out.at(label).check(False, f"missing {MODULE_FILE}")
        return
    c = out.at(f"{label}/{MODULE_FILE}")
    meta = parse_mapping_file(c, module_dir / MODULE_FILE)
    if meta is None:
        return
    check_keys(c, meta, MODULE_KEYS, "")
    check_slug(c, meta, module, "folder name")
    check_text_fields(c, meta, ("title", "summary"))
    check_markdown_fields(c, meta, ("summary",))
    lessons = listed_slugs(
        c,
        meta,
        "lessons",
        "lesson",
        lambda s: None if (module_dir / f"{s}{LESSON_SUFFIX}").is_file() else f'missing lesson file "{s}{LESSON_SUFFIX}"',
    )
    for j, slug in enumerate(meta["lessons"] if isinstance(meta.get("lessons"), list) else []):
        if isinstance(slug, str) and slug in lessons and slug in course_lessons:
            c.check(
                False,
                f'lessons.{j}: lesson "{slug}" is already in module "{course_lessons[slug]}"; lesson slugs are unique per course',
            )
    for child in visible(module_dir):
        if child.name == MODULE_FILE:
            continue
        if child.is_file() and child.suffix == LESSON_SUFFIX:
            c.check(child.stem in lessons, f'orphan lesson file "{child.name}" is not listed in lessons')
        else:
            c.check(False, f'unexpected entry "{child.name}"')
    for slug in lessons:
        path = module_dir / f"{slug}{LESSON_SUFFIX}"
        if slug in course_lessons or not path.is_file():
            continue
        course_lessons[slug] = module
        scan.lessons.append(LessonFile(course_dir.name, module, slug, path, f"{label}/{path.name}"))


# ---------------------------------------------------------------------------
# Lessons
# ---------------------------------------------------------------------------


@dataclass
class Known:
    lessons: set[str]
    problems: set[str]
    labs: set[str]
    notation: set[str]


def validate_lesson(c: Checker, lesson: LessonFile, known: Known) -> tuple[list[str], list[tuple[str, dict]]] | None:
    """Checks one lesson file; returns its resolved prerequisite keys and its well-formed
    readings (see check_readings), or None if unreadable."""
    check_text_format(c, lesson.path)
    lines = lesson.path.read_text(encoding="utf-8").split("\n")
    if not c.check(lines[0] == FRONT_MATTER_FENCE, 'must start with a "---" front matter line'):
        return None
    end = next((i for i in range(1, len(lines)) if lines[i] == FRONT_MATTER_FENCE), None)
    if not c.check(end is not None, 'front matter is never closed with a "---" line'):
        return None
    try:
        # The leading newline keeps the parser's line numbers equal to the file's.
        meta = parse_yaml("\n" + "\n".join(lines[1:end]))
    except ContentError as exc:
        c.check(False, f"{lesson.path.name}: {exc}")
        return None
    if not c.check(isinstance(meta, dict), "front matter must be a mapping"):
        return None

    check_keys(c, meta, LESSON_KEYS, "")
    check_slug(c, meta, lesson.slug, "file name")
    check_text_fields(c, meta, ("title", "summary"))
    check_markdown_fields(c, meta, ("summary",))
    minutes = meta.get("estimated_minutes")
    c.check(
        is_int(minutes) and MIN_MINUTES <= minutes <= MAX_MINUTES,
        f"estimated_minutes: must be an integer from {MIN_MINUTES} to {MAX_MINUTES}",
    )
    prerequisites = check_prerequisites(c, meta.get("prerequisites", []), lesson, known.lessons)
    check_refs(c, meta, "problems", known.problems, "unknown problem slug")
    labs = check_refs(c, meta, "labs", known.labs, "unknown lab key")
    check_refs(c, meta, "notation", known.notation, "unknown notation slug")
    readings = check_readings(c, meta.get("readings", []))
    check_body(c, lines[end + 1 :], end + 2, labs)
    return prerequisites, readings


def check_prerequisites(c: Checker, value: Any, lesson: LessonFile, known: set[str]) -> list[str]:
    if not c.check(isinstance(value, list), "prerequisites: must be a list"):
        return []
    resolved: list[str] = []
    for j, ref in enumerate(value):
        at = f"prerequisites.{j}"
        if not c.check(isinstance(ref, str) and bool(LESSON_REF_RE.match(ref)), f'{at}: must be "course/lesson" or a lesson slug of this course'):
            continue
        key = ref if "/" in ref else f"{lesson.course}/{ref}"
        if not c.check(key in known, f'{at}: unknown lesson "{key}"'):
            continue
        if not c.check(key != lesson.key, f"{at}: a lesson cannot be its own prerequisite"):
            continue
        if not c.check(key not in resolved, f'{at}: lesson "{key}" is listed more than once'):
            continue
        resolved.append(key)
    return resolved


def check_refs(c: Checker, meta: dict, key: str, known: set[str], unknown: str) -> list[str]:
    value = meta.get(key, [])
    if not c.check(isinstance(value, list), f"{key}: must be a list"):
        return []
    seen: list[str] = []
    for j, ref in enumerate(value):
        if not c.check(isinstance(ref, str) and ref in known, f'{key}.{j}: {unknown} "{ref}"'):
            continue
        if not c.check(ref not in seen, f'{key}.{j}: "{ref}" is listed more than once'):
            continue
        seen.append(ref)
    return seen


def check_readings(c: Checker, value: Any) -> list[tuple[str, dict]]:
    """The lesson's further readings: at most MAX_READINGS, each a distinct, well-formed work.
    Returns the ones without errors, each with where it is listed, such as "readings.0"."""
    if not c.check(isinstance(value, list), "readings: must be a list"):
        return []
    sound: list[tuple[str, dict]] = []
    c.check(len(value) <= MAX_READINGS, f"readings: a lesson may list at most {MAX_READINGS} readings")
    seen: dict[str, int] = {}
    for i, item in enumerate(value):
        at = f"readings.{i}"
        errors_before = len(c.errors)
        if not c.check(isinstance(item, dict), f"{at}: must be a mapping"):
            continue
        check_keys(c, item, READING_KEYS, f"{at}.")
        kind = item.get("kind")
        c.check(kind in READING_KINDS, f"{at}.kind: must be one of {', '.join(READING_KINDS)}")
        for key in ("title", "where", "why"):
            check_reading_text(c, item.get(key), f"{at}.{key}", MAX_READING_TEXT)
        authors = item.get("authors")
        valid = isinstance(authors, list) and MIN_AUTHORS <= len(authors) <= MAX_AUTHORS
        if c.check(
            valid,
            f"{at}.authors: must be a list of {MIN_AUTHORS} to {MAX_AUTHORS} names, "
            f"each a non-empty string of at most {MAX_AUTHOR} characters",
        ):
            for j, author in enumerate(authors):
                check_reading_text(c, author, f"{at}.authors.{j}", MAX_AUTHOR)
        year = item.get("year")
        c.check(is_int(year) and MIN_YEAR <= year <= MAX_YEAR, f"{at}.year: must be an integer from {MIN_YEAR} to {MAX_YEAR}")
        if "url" in item:
            url = item["url"]
            c.check(
                isinstance(url, str) and len(url) <= MAX_URL and bool(HTTPS_URL_RE.fullmatch(url)),
                f"{at}.url: must be an https URL of at most {MAX_URL} characters",
            )
        elif kind in READING_KINDS:
            c.check(kind == "book", f"{at}.url: is required unless kind is book")
        c.check(item.get("level") in READING_LEVELS, f"{at}.level: must be one of {', '.join(READING_LEVELS)}")
        identity = reading_identity(item)
        if identity is None:
            continue
        if not c.check(identity not in seen, f"{at}: cites the same work as readings.{seen.get(identity)}"):
            continue
        seen[identity] = i
        if len(c.errors) == errors_before:
            sound.append((at, item))
    return sound


def check_reading_text(c: Checker, value: Any, where: str, limit: int) -> None:
    """A reading field, shown as plain text: bounded, one line, and free of markup."""
    if not c.check(
        non_empty_string(value) and value.strip(" ") != "" and len(value) <= limit,
        f"{where}: must be a non-empty string of at most {limit} characters",
    ):
        return
    c.check(
        not BAD_TEXT_CHAR_RE.search(value),
        f"{where}: must not contain control or invisible characters, or any space but a plain one",
    )
    c.check(
        not MARKUP_RE.search(value),
        f"{where}: is shown as plain text, so HTML, Markdown links and $maths$ are not allowed",
    )


def check_same_works(out: Issues, lessons: dict[str, list[tuple[str, dict]]]) -> None:
    """Lessons must agree on a work, since the Library shows it once: the same identity means
    the same kind, title, authors and year, and the same title, authors and year mean the same
    URL. `lessons` holds each lesson's sound readings by its label."""
    first: dict[Any, tuple[str, str, dict]] = {}
    for label, cited in lessons.items():
        for at, item in cited:
            rules = (
                (reading_identity(item), ("kind", "title", "authors", "year")),
                ((title_key(item["title"]), tuple(item["authors"]), item["year"]), ("url",)),
            )
            for key, fields in rules:
                if key not in first:
                    first[key] = (label, at, item)
                    continue
                other_label, other_at, other = first[key]
                differing = [f for f in fields if item.get(f) != other.get(f)]
                out.at(label).check(
                    not differing,
                    f"{at}: is the same work as {other_at} in {other_label}, "
                    f"but with a different {', '.join(differing)}",
                )


def title_key(title: str) -> str:
    """ASCII lower-casing only: full case mapping depends on the runtime's Unicode version."""
    spaced = " ".join(filter(None, WHITESPACE_RE.split(title)))
    return re.sub("[A-Z]", lambda m: m.group().lower(), spaced)


def reading_identity(item: dict) -> str | None:
    """What makes two readings the same work: the URL, else the normalised title and the year."""
    url = item.get("url")
    if isinstance(url, str):
        return f"url {url}"
    title, year = item.get("title"), item.get("year")
    if isinstance(title, str) and is_int(year):
        return f"title {title_key(title)} {year}"
    return None


def check_body(c: Checker, body: list[str], first: int, labs: list[str]) -> None:
    """Checks the Markdown after the front matter; `first` is the file line of body[0]."""
    c.check(any(line.strip() for line in body), "body: is empty")
    prose = list(body)
    i = 0
    while i < len(body):
        match = FENCE_RE.match(body[i])
        if not match:
            i += 1
            continue
        marker, info = match.group(1), match.group(2).strip()
        if marker[0] == "`" and "`" in info:
            # Not a fence (CommonMark): "```x```" is an inline code span on one line.
            i += 1
            continue
        closing = re.compile(rf"^ {{0,3}}(?:{re.escape(marker[0])}){{{len(marker)},}}[ \t]*$")
        close = next((j for j in range(i + 1, len(body)) if closing.match(body[j])), None)
        lineno = first + i
        if not c.check(close is not None, f"line {lineno}: code fence is never closed"):
            prose = prose[:i]
            break
        kind = info.split()[0] if info else ""
        if kind == "lab":
            check_lab_block(c, body[i + 1 : close], lineno, labs)
        elif kind == "check":
            check_check_block(c, body[i + 1 : close], lineno)
        for j in range(i, close + 1):
            prose[j] = ""
        i = close + 1
    check_prose(c, prose, first)


def check_lab_block(c: Checker, block: list[str], lineno: int, labs: list[str]) -> None:
    content = [line.strip() for line in block if line.strip()]
    match = LAB_LINE_RE.match(content[0]) if len(content) == 1 else None
    if not c.check(match is not None, f'line {lineno}: lab block: must hold exactly one line "key: <lab-key>"'):
        return
    key = match.group(1)
    c.check(key in labs, f"line {lineno}: lab block: lab \"{key}\" is not listed in this lesson's labs")


def check_check_block(c: Checker, block: list[str], lineno: int) -> None:
    at = f"line {lineno}: check block"
    try:
        spec = parse_yaml("\n".join(block))
    except ContentError as exc:
        c.check(False, f"{at}: {exc}")
        return
    if not c.check(isinstance(spec, dict), f"{at}: must be a mapping with question, answer and explanation"):
        return
    for key, required in CHECK_KEYS.items():
        if required:
            c.check(key in spec, f"{at}: {key}: is required")
    for key in spec:
        c.check(key in CHECK_KEYS, f'{at}: unknown key "{key}"')
    check_text_fields(c, spec, ("question", "explanation"), f"{at}: ")
    check_markdown_fields(c, spec, ("question", "explanation"), f"{at}: ")
    choices = spec.get("choices")
    for j, choice in enumerate(choices if isinstance(choices, list) else []):
        if isinstance(choice, str):
            check_markdown_text(c, choice, f"{at}: choices.{j}")
    answer = spec.get("answer")
    if "choices" in spec:
        c.check("accept" not in spec, f"{at}: accept: only allowed when there are no choices")
        choices = spec["choices"]
        valid = isinstance(choices, list) and MIN_CHOICES <= len(choices) <= MAX_CHOICES and all(non_empty_string(x) for x in choices)
        if not c.check(valid, f"{at}: choices: must be a list of {MIN_CHOICES} to {MAX_CHOICES} non-empty strings"):
            return
        normalized = [normalize_answer(choice) for choice in choices]
        for j, choice in enumerate(normalized):
            c.check(choice not in normalized[:j], f"{at}: choices.{j}: repeats an earlier choice")
        c.check(
            is_int(answer) and 0 <= answer < len(choices),
            f"{at}: answer: must be the index of the right choice, from 0 to {len(choices) - 1}",
        )
        return
    if not c.check(
        is_short_answer(answer),
        f"{at}: answer: must be a non-empty string of at most {MAX_SHORT_ANSWER} characters when there are no choices",
    ):
        return
    if "accept" not in spec:
        return
    accept = spec["accept"]
    valid = isinstance(accept, list) and 1 <= len(accept) <= MAX_ACCEPTED and all(is_short_answer(x) for x in accept)
    if not c.check(valid, f"{at}: accept: must be a list of 1 to {MAX_ACCEPTED} non-empty strings of at most {MAX_SHORT_ANSWER} characters"):
        return
    seen = [normalize_answer(answer)]
    for j, extra in enumerate(accept):
        c.check(normalize_answer(extra) not in seen, f"{at}: accept.{j}: repeats the answer or an earlier accepted answer")
        seen.append(normalize_answer(extra))


def is_short_answer(value: Any) -> bool:
    return non_empty_string(value) and len(value) <= MAX_SHORT_ANSWER


def check_prose(c: Checker, prose: list[str], first: int) -> None:
    """Raw HTML, images and link destinations in the Markdown outside fenced blocks."""
    for k, problem in markdown_problems("\n".join(prose), "use Markdown and the lab and check blocks"):
        c.check(False, f"line {first + k}: {problem}")


def markdown_problems(text: str, html_advice: str) -> Iterator[tuple[int, str]]:
    """(line index, problem) for raw HTML, images and disallowed link destinations in Markdown."""
    # Code spans and maths may hold "<" legitimately; blank them, keeping line numbers.
    for pattern in (CODE_SPAN_RE, DISPLAY_MATH_RE, INLINE_MATH_RE):
        text = pattern.sub(lambda m: "\n" * m.group(0).count("\n"), text)
    for k, line in enumerate(text.split("\n")):
        if HTML_RE.search(line):
            yield k, f"raw HTML is not allowed; {html_advice}"
        if IMAGE_RE.search(line):
            yield k, "images are not allowed"
        reference = REFERENCE_RE.match(line)
        destinations = LINK_RE.findall(line) + ([reference.group(1)] if reference else [])
        for destination in destinations:
            if not link_destination_ok(destination):
                yield k, f'link destination "{destination}" is not allowed; use an http(s) or mailto URL, a relative path or a #anchor'


def find_cycles(edges: dict[str, list[str]]) -> list[list[str]]:
    """Prerequisite cycles, each rotated to start at its smallest key, in discovery order."""
    state: dict[str, int] = {}
    stack: list[str] = []
    cycles: list[list[str]] = []

    def visit(node: str) -> None:
        state[node] = 1
        stack.append(node)
        for nxt in sorted(edges.get(node, [])):
            if state.get(nxt) == 1:
                cycle = stack[stack.index(nxt) :]
                k = cycle.index(min(cycle))
                cycle = cycle[k:] + cycle[:k]
                if cycle not in cycles:
                    cycles.append(cycle)
            elif nxt not in state:
                visit(nxt)
        stack.pop()
        state[node] = 2

    for node in sorted(edges):
        if node not in state:
            visit(node)
    return cycles


# ---------------------------------------------------------------------------
# Roadmaps
# ---------------------------------------------------------------------------


def validate_roadmaps(root: Path, out: Issues, lessons: set[str]) -> None:
    for entry in visible(root / ROADMAPS_DIR):
        c = out.at(f"{ROADMAPS_DIR}/{entry.name}")
        if not c.check(entry.is_file() and entry.suffix == YAML_SUFFIX, "not a <slug>.yaml file"):
            continue
        meta = parse_mapping_file(c, entry)
        if meta is None:
            continue
        check_keys(c, meta, ROADMAP_KEYS, "")
        check_slug(c, meta, entry.stem, "file name")
        check_text_fields(c, meta, ("title", "summary"))
        check_markdown_fields(c, meta, ("summary",))
        c.check(meta.get("section") in ROADMAP_SECTIONS, f"section: must be one of {', '.join(ROADMAP_SECTIONS)}")
        check_position(c, meta)
        steps = meta.get("steps")
        if not c.check(isinstance(steps, list), "steps: must be a list"):
            continue
        c.check(bool(steps), "steps: needs at least one step")
        seen: set[str] = set()
        for i, step in enumerate(steps):
            at = f"steps.{i}"
            if not c.check(isinstance(step, dict), f"{at}: must be a mapping"):
                continue
            check_keys(c, step, STEP_KEYS, f"{at}.")
            check_text_fields(c, step, ("title", "description"), f"{at}.")
            check_markdown_fields(c, step, ("description",), f"{at}.")
            refs = step.get("lessons")
            if not c.check(isinstance(refs, list), f'{at}.lessons: must be a list of "course/lesson" references'):
                continue
            c.check(bool(refs), f"{at}.lessons: needs at least one lesson")
            for j, ref in enumerate(refs):
                where = f"{at}.lessons.{j}"
                if not c.check(isinstance(ref, str) and bool(FULL_REF_RE.match(ref)), f'{where}: must be a "course/lesson" reference'):
                    continue
                if not c.check(ref in lessons, f'{where}: unknown lesson "{ref}"'):
                    continue
                c.check(ref not in seen, f'{where}: lesson "{ref}" appears more than once in the roadmap')
                seen.add(ref)


def validate_study(root: Path, problem_slugs: set[str]) -> dict[str, list[str]]:
    """Every study content file's errors by label (empty for a valid file), in visit order."""
    out = Issues()
    labs = validate_labs(root, out)
    notation = validate_notation(root, out)
    scan = scan_courses(root, out)
    known = Known({lesson.key for lesson in scan.lessons}, problem_slugs, labs, notation)
    edges: dict[str, list[str]] = {}
    labels: dict[str, str] = {}
    readings: dict[str, list[tuple[str, dict]]] = {}
    for lesson in scan.lessons:
        labels[lesson.key] = lesson.label
        result = validate_lesson(out.at(lesson.label), lesson, known)
        if result is not None:
            edges[lesson.key], readings[lesson.label] = result
    check_same_works(out, readings)
    for cycle in find_cycles(edges):
        out.at(labels[cycle[0]]).check(False, f"prerequisites form a cycle: {' -> '.join([*cycle, cycle[0]])}")
    validate_roadmaps(root, out, known.lessons)
    return {label: checker.errors for label, checker in out.by_label.items()}
