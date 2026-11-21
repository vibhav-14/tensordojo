"""Service-side comparison of a case's actual value against its expected value.

Runs outside the sandbox. Values are plain JSON as produced by the harness;
tuples are accepted as lists so in-process callers can pass Python values.
"""

from __future__ import annotations

import math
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
