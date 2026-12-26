"""Service-side comparison of a case's actual value against its expected value.

Runs outside the sandbox. Values are plain JSON as produced by the harness;
tuples are accepted as lists so in-process callers can pass Python values.
"""

from __future__ import annotations

import math
import re
from typing import Any

import numpy as np

NONFINITE_KEY = "$float"


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _is_nonfinite_marker(value: Any) -> bool:
    return isinstance(value, dict) and len(value) == 1 and NONFINITE_KEY in value


def _numbers_close(actual: list[Any], expected: list[Any], rtol: float, atol: float) -> bool:
    """Elementwise match of two equal-length lists of numbers.

    Pairs of ints compare exactly (float64 would round large ones together);
    any other pair goes through np.allclose. An int too large for float64
    cannot match a float.
    """
    approximate = []
    for a, e in zip(actual, expected):
        if type(a) is int and type(e) is int:
            if a != e:
                return False
        else:
            approximate.append((a, e))
    if not approximate:
        return True
    try:
        a = np.asarray([pair[0] for pair in approximate], dtype=np.float64)
        e = np.asarray([pair[1] for pair in approximate], dtype=np.float64)
    except OverflowError:
        return False
    # A non-finite actual never matches, even against a non-finite expected.
    return bool(np.all(np.isfinite(a)) and np.allclose(a, e, rtol=rtol, atol=atol, equal_nan=False))


def values_match(actual: Any, expected: Any, rtol: float, atol: float) -> bool:
    """True when `actual` matches `expected` under the judge's comparison rules.

    Same nesting required; numbers compare with np.allclose (ints and floats
    mix, -0.0 equals 0); bools and strings are exact; dicts need the same key
    set; None matches only None; a non-finite actual never matches. Ragged
    nesting such as [[0.8, 0.1], 1.2] is compared item by item, and allclose
    is applied only to flat runs of numbers.
    """
    if _is_nonfinite_marker(actual):
        return False
    if expected is None or actual is None:
        return expected is None and actual is None
    if isinstance(expected, bool) or isinstance(actual, bool):
        return type(expected) is bool and type(actual) is bool and expected == actual
    if isinstance(expected, str) or isinstance(actual, str):
        return isinstance(expected, str) and isinstance(actual, str) and expected == actual
    if _is_number(expected) or _is_number(actual):
        if not (_is_number(expected) and _is_number(actual)):
            return False
        if isinstance(actual, float) and not math.isfinite(actual):
            return False
        return _numbers_close([actual], [expected], rtol, atol)
    if isinstance(expected, (list, tuple)) or isinstance(actual, (list, tuple)):
        if not (isinstance(expected, (list, tuple)) and isinstance(actual, (list, tuple))):
            return False
        if len(expected) != len(actual):
            return False
        if all(_is_number(x) for x in expected) and all(_is_number(x) for x in actual):
            return len(expected) == 0 or _numbers_close(list(actual), list(expected), rtol, atol)
        return all(values_match(a, e, rtol, atol) for a, e in zip(actual, expected))
    if isinstance(expected, dict) and isinstance(actual, dict):
        if expected.keys() != actual.keys():
            return False
        return all(values_match(actual[k], expected[k], rtol, atol) for k in expected)
    return False


# --- Program problems: the user's stdout text against the expected stdout text. ---
# content/tools/content_lib.py carries a copy of these rules for the content tools;
# tests/test_compare.py runs both copies on the same table.

CHECKERS = ("exact", "tokens", "float")
# A plain decimal or scientific literal. Anything else ("nan", "inf", "0x1F", "1_000") is a word
# and compares exactly, so a non-finite answer can never be close to anything.
# Neither pattern may try a long run of digits in more than one way: matching blocks the whole
# service, and a program can print a token of 320 KB.
_NUMBER_RE = re.compile(r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?", re.ASCII)
_INTEGER_RE = re.compile(r"([+-]?)(\d+)", re.ASCII)
# Only ASCII whitespace separates tokens and trails lines, as in the content tools and C++.
_WHITESPACE_RE = re.compile(r"[ \t\n\r\f\v]+")
_TRAILING = " \t\r\f\v"


def _normalise_lines(text: str) -> str:
    """Line endings become \\n, trailing whitespace goes from every line and the end."""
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
    if not (_NUMBER_RE.fullmatch(actual) and _NUMBER_RE.fullmatch(expected)):
        return False
    a_int, e_int = _INTEGER_RE.fullmatch(actual), _INTEGER_RE.fullmatch(expected)
    if a_int and e_int:
        # Exact, and as text: int() refuses more than 4300 digits, and floats round.
        return _canonical_integer(a_int) == _canonical_integer(e_int)
    a, e = float(actual), float(expected)
    return math.isfinite(a) and math.isfinite(e) and abs(a - e) <= atol + rtol * abs(e)


def outputs_match(actual: str, expected: str, checker: str, rtol: float, atol: float) -> bool:
    """True when a program's stdout `actual` is accepted against `expected` by `checker`.

    exact: equal after normalising line endings and trailing whitespace;
    tokens: equal whitespace-separated tokens;
    float: as tokens, but two numeric tokens match within |a - e| <= atol + rtol * |e|
    (two integer tokens still compare exactly).
    """
    if checker == "exact":
        return _normalise_lines(actual) == _normalise_lines(expected)
    got, want = _tokens(actual), _tokens(expected)
    if checker == "tokens":
        return got == want
    if checker == "float":
        return len(got) == len(want) and all(_tokens_close(a, e, rtol, atol) for a, e in zip(got, want))
    raise ValueError(f"unknown checker {checker!r}")
