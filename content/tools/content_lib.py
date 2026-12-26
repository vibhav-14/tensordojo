"""Shared helpers for the TensorDojo content tools (stdlib + numpy only).

Provides a strict parser for the small YAML subset used by problem.yaml,
strict JSON loading (no NaN/Infinity), the canonical tests.json formatter,
conversion of solution outputs to plain JSON, and output comparison.
"""

from __future__ import annotations

import importlib.util
import json
import math
import re
import subprocess
import sys
from pathlib import Path
from types import ModuleType
from typing import Any

import numpy as np

CONTENT_ROOT = Path(__file__).resolve().parent.parent
# Every problem has these; its starters depend on its kind and languages (see STARTER_FILES).
PROBLEM_FILES = ("problem.yaml", "statement.md", "solution.py", "tests.json")
STARTER_FILES = {"python": "starter.py", "cpp": "starter.cpp"}
# Longest a solution.py may run on one program case before the tools give up on it.
PROGRAM_TIMEOUT_S = 10
DEFAULT_RTOL = 1.0e-6
DEFAULT_ATOL = 1.0e-8


class ContentError(Exception):
    """A problem file is malformed or breaks the content contract."""


KEBAB_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")


class Checker:
    """Collects every error for one content item instead of stopping at the first."""

    def __init__(self) -> None:
        self.errors: list[str] = []

    def check(self, ok: bool, message: str) -> bool:
        if not ok:
            self.errors.append(message)
        return ok


def check_text_format(c: Checker, path: Path) -> None:
    raw = path.read_bytes()
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        c.check(False, f"{path.name}: not valid UTF-8")
        return
    c.check(not text.startswith("﻿"), f"{path.name}: remove the byte order mark")
    c.check("\r" not in text, f"{path.name}: use LF line endings")
    c.check(text.endswith("\n") and not text.endswith("\n\n"), f"{path.name}: must end with exactly one newline")
    bad = [i for i, line in enumerate(text.split("\n"), 1) if line != line.rstrip()]
    c.check(not bad, f"{path.name}: trailing whitespace on line(s) {bad[:5]}")


def non_empty_string(value: Any) -> bool:
    return isinstance(value, str) and bool(value)


def check_keys(c: Checker, mapping: dict, spec: dict[str, bool], at: str) -> None:
    """Required and unknown keys; `at` is the field path prefix such as "sections.0."."""
    for key, required in spec.items():
        if required:
            c.check(key in mapping, f"{at}{key}: is required")
    where = f"{at.rstrip('.')}: " if at else ""
    for key in mapping:
        c.check(key in spec, f'{where}unknown key "{key}"')


# ---------------------------------------------------------------------------
# YAML subset
# ---------------------------------------------------------------------------
# problem.yaml is real YAML, but the tools only need block mappings, block
# sequences, flow sequences of scalars and scalars. Parsing that subset here
# keeps the tools dependency-free; anything outside it is rejected loudly so
# authors never write YAML the app's full parser would read differently.

# The characters YAML treats as space; str.strip() alone would also drop a no-break space.
_SPACE = " \t\n"
_KEY_RE = re.compile(r"^([A-Za-z_][A-Za-z0-9_-]*):(?:[ \t]+(.*))?$")
_INT_RE = re.compile(r"^[-+]?[0-9]+$")
_FLOAT_RE = re.compile(r"^[-+]?([0-9]+\.[0-9]*|\.[0-9]+|[0-9]+)([eE][-+]?[0-9]+)?$")
# YAML 1.2 core schema numbers beyond plain decimals. The app's YAML parser reads these as
# numbers, so the tools must too: unquoted `title: 0x1F` is the number 31, not a string.
_HEX_RE = re.compile(r"^0x[0-9a-fA-F]+$")
_OCT_RE = re.compile(r"^0o[0-7]+$")
_INF_RE = re.compile(r"^[-+]?\.(inf|Inf|INF)$")
_NAN_RE = re.compile(r"^\.(nan|NaN|NAN)$")
_BLOCK_SCALAR_RE = re.compile(r"^[|>][-+0-9]*$")
_PLAIN_FORBIDDEN_START = set("&*!|>%@`{}],'\"")


def parse_yaml(text: str) -> Any:
    lines = []
    for lineno, raw in enumerate(text.split("\n"), 1):
        body = raw.lstrip(" ")
        if body.startswith("\t"):
            raise ContentError(f"line {lineno}: tabs are not allowed for indentation")
        if not body.strip(_SPACE) or body.startswith("#"):
            continue
        if body.strip(_SPACE) in ("---", "..."):
            raise ContentError(f"line {lineno}: document markers are not supported")
        lines.append([len(raw) - len(body), body.rstrip(_SPACE), lineno])
    if not lines:
        raise ContentError("file is empty")
    value, pos = _parse_block(lines, 0, lines[0][0])
    if pos != len(lines):
        raise ContentError(f"line {lines[pos][2]}: unexpected indentation")
    return value


def _parse_block(lines: list, pos: int, indent: int) -> tuple[Any, int]:
    if _is_seq_item(lines[pos][1]):
        return _parse_sequence(lines, pos, indent)
    return _parse_mapping(lines, pos, indent)


def _is_seq_item(content: str) -> bool:
    return content == "-" or content.startswith("- ")


def _parse_sequence(lines: list, pos: int, indent: int) -> tuple[list, int]:
    items = []
    while pos < len(lines) and lines[pos][0] == indent and _is_seq_item(lines[pos][1]):
        content, lineno = lines[pos][1], lines[pos][2]
        rest = content[1:].lstrip(" ")
        if not rest:
            if pos + 1 < len(lines) and lines[pos + 1][0] > indent:
                value, pos = _parse_block(lines, pos + 1, lines[pos + 1][0])
            else:
                value, pos = None, pos + 1
        elif _KEY_RE.match(rest):
            # "- key: value" opens a mapping whose keys align with "key".
            lines[pos] = [indent + len(content) - len(rest), rest, lineno]
            value, pos = _parse_mapping(lines, pos, lines[pos][0])
        else:
            rest, pos = _join_flow(rest, lines, pos, indent)
            value = _parse_scalar(rest, lineno)
        items.append(value)
    return items, pos


def _parse_mapping(lines: list, pos: int, indent: int) -> tuple[dict, int]:
    mapping: dict = {}
    while pos < len(lines) and lines[pos][0] >= indent:
        line_indent, content, lineno = lines[pos]
        if line_indent > indent:
            raise ContentError(f"line {lineno}: unexpected indentation")
        match = _KEY_RE.match(content)
        if not match:
            raise ContentError(f"line {lineno}: expected 'key: value' on one line, with an unquoted key, got {content!r}")
        key, rest = match.group(1), (match.group(2) or "").strip(_SPACE)
        if key in mapping:
            raise ContentError(f"line {lineno}: duplicate key {key!r}")
        if rest and not rest.startswith("#"):
            rest, pos = _join_flow(rest, lines, pos, indent)
            mapping[key] = _parse_scalar(rest, lineno)
            continue
        nxt = pos + 1
        if nxt < len(lines) and (
            lines[nxt][0] > indent or (lines[nxt][0] == indent and _is_seq_item(lines[nxt][1]))
        ):
            mapping[key], pos = _parse_block(lines, nxt, lines[nxt][0])
        else:
            mapping[key], pos = None, nxt
    return mapping, pos


def _parse_scalar(text: str, lineno: int) -> Any:
    text = text.strip(_SPACE)
    if text.startswith('"'):
        end = _closing_double_quote(text, lineno)
        _expect_comment_only(text[end + 1 :], lineno)
        try:
            return json.loads(text[: end + 1])
        except ValueError:  # a YAML-only escape such as \x41, or a raw control character
            raise ContentError(
                f'line {lineno}: invalid double-quoted string (only JSON escapes such as \\n, \\" and \\uXXXX are supported)'
            ) from None
    if text.startswith("'"):
        end = _closing_single_quote(text, lineno)
        _expect_comment_only(text[end + 1 :], lineno)
        return text[1:end].replace("''", "'")
    if text.startswith("["):
        split = _split_flow(text, lineno)
        if split is None:
            raise ContentError(f"line {lineno}: flow sequence is never closed")
        items, end = split
        _expect_comment_only(text[end:], lineno)
        return [_parse_scalar(item, lineno) for item in items]
    if text.startswith("{"):
        if _strip_comment(text) == "{}":
            return {}
        raise ContentError(f"line {lineno}: flow mappings are not supported, use block style")
    if text[:1] and text[0] in "&*!":
        raise ContentError(f"line {lineno}: anchors, aliases and tags (&, * and !) are not supported; quote the value")
    plain = _strip_comment(text)
    if not plain:
        raise ContentError(f"line {lineno}: quote this value: {text!r}")
    if plain in ("null", "~", "Null", "NULL"):
        return None
    if plain in ("true", "True", "TRUE"):
        return True
    if plain in ("false", "False", "FALSE"):
        return False
    if _INT_RE.match(plain):
        return int(plain)
    if _FLOAT_RE.match(plain):
        return float(plain)
    if _HEX_RE.match(plain):
        return int(plain[2:], 16)
    if _OCT_RE.match(plain):
        return int(plain[2:], 8)
    if _INF_RE.match(plain):
        return float("-inf") if plain.startswith("-") else float("inf")
    if _NAN_RE.match(plain):
        return float("nan")
    if _BLOCK_SCALAR_RE.match(plain):
        raise ContentError(f"line {lineno}: block scalars (| and >) are not supported; use a double-quoted string")
    if plain[0] in _PLAIN_FORBIDDEN_START or re.match(r"[-?](\s|$)", plain) or ": " in plain or plain.endswith(":"):
        raise ContentError(f"line {lineno}: quote this value: {plain!r}")
    return plain


def _closing_double_quote(text: str, lineno: int) -> int:
    i = 1
    while i < len(text):
        if text[i] == "\\":
            i += 2
            continue
        if text[i] == '"':
            return i
        i += 1
    raise ContentError(f"line {lineno}: unterminated double-quoted string")


def _closing_single_quote(text: str, lineno: int) -> int:
    i = 1
    while i < len(text):
        if text[i] == "'":
            if i + 1 < len(text) and text[i + 1] == "'":
                i += 2
                continue
            return i
        i += 1
    raise ContentError(f"line {lineno}: unterminated single-quoted string")


def _expect_comment_only(rest: str, lineno: int) -> None:
    comment = rest.strip(_SPACE)
    if comment and not (comment.startswith("#") and rest[0] in _SPACE):
        raise ContentError(f"line {lineno}: unexpected text after the value: {comment!r}")


def _strip_comment(text: str) -> str:
    """An unquoted value without its trailing comment. A quote inside it is an ordinary character."""
    return re.split(r"(?:^|[ \t\n])#", text, maxsplit=1)[0].rstrip(_SPACE)


def _split_flow(text: str, lineno: int) -> tuple[list[str], int] | None:
    """The items of the flow sequence that opens `text` and the index after its "]", or None
    when it does not close. A quote opens a string only at the start of an item ("it's" is
    plain), and one trailing comma is allowed, as in YAML."""
    items: list[str] = []
    current, quote, i = "", None, 1
    while i < len(text):
        ch = text[i]
        i += 1
        if quote:
            current += ch
            if (ch == "\\" and quote == '"' and i < len(text)) or text[i - 1 : i + 1] == "''" == quote * 2:
                current += text[i]
                i += 1
            elif ch == quote:
                quote = None
        elif ch in "\"'" and not current.strip(_SPACE):
            quote = ch
            current += ch
        elif ch == "#" and text[i - 2] in " \t\n":
            while i < len(text) and text[i] != "\n":
                i += 1
        elif ch in "[{}":
            raise ContentError(f"line {lineno}: nested flow collections are not supported")
        elif ch in ",]":
            items.append(current.strip(_SPACE))
            if "\n" in items[-1]:
                raise ContentError(f"line {lineno}: a string must stay on one line; use a double-quoted string")
            current = ""
            if ch == "]":
                if not items[-1]:
                    items.pop()
                if any(not item for item in items):
                    raise ContentError(f"line {lineno}: empty item in flow sequence")
                return items, i
        else:
            current += ch
    return None


def _join_flow(text: str, lines: list, pos: int, indent: int) -> tuple[str, int]:
    """`text`, the value on line `pos`, with the lines it runs on to when it is a flow sequence
    left open there; all but a closing "]" must be indented more than `indent`. Also the
    position after it."""
    lineno = lines[pos][2]
    pos += 1
    while text.startswith("[") and _split_flow(text, lineno) is None:
        if pos == len(lines) or lines[pos][0] < indent + (not lines[pos][1].startswith("]")):
            raise ContentError(f"line {lineno}: flow sequence is never closed")
        text += "\n" + lines[pos][1]
        pos += 1
    return text, pos


# ---------------------------------------------------------------------------
# JSON
# ---------------------------------------------------------------------------


def _reject_constant(name: str) -> Any:
    raise ContentError(f"{name} is not allowed in tests.json")


def load_json_strict(text: str) -> Any:
    """Parse JSON, rejecting NaN, Infinity and -Infinity."""
    return json.loads(text, parse_constant=_reject_constant)


def dumps_tests(cases: list) -> str:
    """Canonical tests.json text: 2-space indent, scalar-only lists inline."""
    return _dump(cases, 0) + "\n"


def _dump(obj: Any, level: int) -> str:
    pad = "  " * level
    if isinstance(obj, dict):
        if not obj:
            return "{}"
        body = ",\n".join(f"{pad}  {json.dumps(k)}: {_dump(v, level + 1)}" for k, v in obj.items())
        return "{\n" + body + "\n" + pad + "}"
    if isinstance(obj, list) and any(isinstance(v, (list, dict)) for v in obj):
        body = ",\n".join(f"{pad}  {_dump(v, level + 1)}" for v in obj)
        return "[\n" + body + "\n" + pad + "]"
    return json.dumps(obj, allow_nan=False)


def to_json(value: Any) -> Any:
    """Convert a solution's return value to plain JSON-compatible Python data."""
    if isinstance(value, np.ndarray):
        return to_json(value.tolist())
    if isinstance(value, np.generic):
        return to_json(value.item())
    if isinstance(value, (list, tuple)):
        return [to_json(v) for v in value]
    if isinstance(value, dict):
        return {str(k): to_json(v) for k, v in value.items()}
    if isinstance(value, float) and not math.isfinite(value):
        raise ContentError(f"output contains a non-finite number: {value}")
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    raise ContentError(f"output has an unsupported type: {type(value).__name__}")


def find_non_finite(value: Any, path: str = "$") -> str | None:
    """Return the JSON path of the first NaN/Infinity in value, if any."""
    if isinstance(value, float) and not math.isfinite(value):
        return path
    if isinstance(value, list):
        for i, v in enumerate(value):
            found = find_non_finite(v, f"{path}[{i}]")
            if found:
                return found
    if isinstance(value, dict):
        for k, v in value.items():
            found = find_non_finite(v, f"{path}.{k}")
            if found:
                return found
    return None


# ---------------------------------------------------------------------------
# Running solutions
# ---------------------------------------------------------------------------


def load_module(path: Path, name: str) -> ModuleType:
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise ContentError(f"cannot import {path.name}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def call_strict(func: Any, inputs: dict) -> Any:
    """Call func with keyword inputs; overflow, divide-by-zero and invalid
    operations raise instead of warning, so a reference must be stable."""
    with np.errstate(over="raise", divide="raise", invalid="raise", under="ignore"):
        return func(**json.loads(json.dumps(inputs)))


def compare(actual: Any, expected: Any, rtol: float, atol: float, path: str = "result") -> str | None:
    """Return None when actual matches expected, else a short reason."""
    if actual is None:
        return f"{path}: returned None"
    if isinstance(expected, dict) or isinstance(actual, dict):
        if not (isinstance(expected, dict) and isinstance(actual, dict)):
            return f"{path}: expected {type(expected).__name__}, got {type(actual).__name__}"
        if set(actual) != set(expected):
            return f"{path}: keys {sorted(actual)} != expected {sorted(expected)}"
        for key in expected:
            reason = compare(actual[key], expected[key], rtol, atol, f"{path}.{key}")
            if reason:
                return reason
        return None
    if isinstance(expected, str) or isinstance(actual, str):
        return None if actual == expected else f"{path}: {actual!r} != expected {expected!r}"
    try:
        exp_arr = np.asarray(expected, dtype=float)
        act_arr = np.asarray(actual, dtype=float)
    except (ValueError, TypeError):
        # Ragged structure such as [weights, bias]: compare item by item.
        if not (isinstance(expected, list) and isinstance(actual, list)):
            return f"{path}: structure differs from expected"
        if len(actual) != len(expected):
            return f"{path}: length {len(actual)} != expected {len(expected)}"
        for i, (a, e) in enumerate(zip(actual, expected)):
            reason = compare(a, e, rtol, atol, f"{path}[{i}]")
            if reason:
                return reason
        return None
    if act_arr.shape != exp_arr.shape:
        return f"{path}: shape {act_arr.shape} != expected {exp_arr.shape}"
    if not np.allclose(act_arr, exp_arr, rtol=rtol, atol=atol):
        diff = float(np.max(np.abs(act_arr - exp_arr))) if act_arr.size else 0.0
        return f"{path}: values differ (max abs diff {diff:.3g})"
    return None


def problem_dirs(root: Path, only: str | None) -> list[Path]:
    problems = root / "problems"
    if not problems.is_dir():
        raise ContentError(f"no problems directory under {root}")
    dirs = sorted(p for p in problems.iterdir() if p.is_dir())
    if only:
        dirs = [p for p in dirs if p.name == only]
        if not dirs:
            raise ContentError(f"no problem named {only!r}")
    return dirs


# ---------------------------------------------------------------------------
# Program problems: stdin in, stdout out
# ---------------------------------------------------------------------------
# A copy of apps/judge/judge/compare.py's outputs_match, so the tools grade a reference
# solution exactly as the judge grades a submission. The judge's tests run both copies on
# the same table; change them together.

CHECKERS = ("exact", "tokens", "float")
_NUMBER_TOKEN_RE = re.compile(r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?", re.ASCII)
_INTEGER_TOKEN_RE = re.compile(r"([+-]?)(\d+)", re.ASCII)
# Only ASCII whitespace separates tokens and trails lines, as in the content tools and C++.
_WHITESPACE_RE = re.compile(r"[ \t\n\r\f\v]+")
_TRAILING = " \t\r\f\v"


def _normalise_lines(text: str) -> str:
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    return "\n".join(line.rstrip(_TRAILING) for line in lines).rstrip("\n")


def _canonical_integer(match: re.Match[str]) -> str:
    """An integer token without leading zeros, and with no sign on zero."""
    sign, digits = match.groups()
    digits = digits.lstrip("0")
    return ("-" if sign == "-" else "") + digits if digits else "0"


def _tokens(text: str) -> list[str]:
    return [token for token in _WHITESPACE_RE.split(text) if token]


def _tokens_close(actual: str, expected: str, rtol: float, atol: float) -> bool:
    if actual == expected:
        return True
    if not (_NUMBER_TOKEN_RE.fullmatch(actual) and _NUMBER_TOKEN_RE.fullmatch(expected)):
        return False
    a_int, e_int = _INTEGER_TOKEN_RE.fullmatch(actual), _INTEGER_TOKEN_RE.fullmatch(expected)
    if a_int and e_int:
        # Exact, and as text: int() refuses more than 4300 digits, and floats round.
        return _canonical_integer(a_int) == _canonical_integer(e_int)
    a, e = float(actual), float(expected)
    return math.isfinite(a) and math.isfinite(e) and abs(a - e) <= atol + rtol * abs(e)


def outputs_match(actual: str, expected: str, checker: str, rtol: float, atol: float) -> bool:
    """True when a program's stdout `actual` is accepted against `expected` by `checker`."""
    if checker == "exact":
        return _normalise_lines(actual) == _normalise_lines(expected)
    got, want = _tokens(actual), _tokens(expected)
    if checker == "tokens":
        return got == want
    if checker == "float":
        return len(got) == len(want) and all(_tokens_close(a, e, rtol, atol) for a, e in zip(got, want))
    raise ValueError(f"unknown checker {checker!r}")


def run_program(path: Path, stdin: str) -> str:
    """Run a Python program the way the judge does (isolated, UTF-8) and return its stdout.

    Line endings are normalised to LF, so output generated on Windows matches Linux.
    Raises ContentError if it exits non-zero or runs past PROGRAM_TIMEOUT_S.
    """
    try:
        done = subprocess.run([sys.executable, "-I", "-B", "-X", "utf8", path.name], cwd=path.parent,
                              input=stdin.encode("utf-8"), capture_output=True, timeout=PROGRAM_TIMEOUT_S,
                              check=False)
    except subprocess.TimeoutExpired:
        raise ContentError(f"ran longer than {PROGRAM_TIMEOUT_S} s") from None
    if done.returncode != 0:
        tail = done.stderr.decode("utf-8", "replace").strip().splitlines()[-1:] or [""]
        raise ContentError(f"exited with code {done.returncode}: {tail[0]}")
    return done.stdout.decode("utf-8", "replace").replace("\r\n", "\n")


def json_bytes(text: str) -> int:
    """Bytes of `text` as a JSON string the way the judge's program harness reports it: UTF-8
    kept as is, "<" escaped as \\u003c (apps/judge/judge/program_harness.py: encode). The API
    loader counts the same way; the judge's tests check the two agree."""
    return len(json.dumps(text, ensure_ascii=False).replace("<", "\\u003c").encode("utf-8"))
