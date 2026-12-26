import subprocess
import sys
from pathlib import Path

import pytest

from judge.compare import values_match

RTOL = 1e-6
ATOL = 1e-8
NAN = {"$float": "nan"}
INF = {"$float": "inf"}


@pytest.mark.parametrize(
    ("actual", "expected"),
    [
        (0.5, 0.5),
        (0.5000000001, 0.5),  # within rtol
        (1, 1.0),  # int vs float compares numerically
        (2.0, 2),
        (0.0, -0.0),  # seed content stores -0.0 for exact zeros
        (0, -0.0),
        ([0.1, 0.2], [0.1, 0.2]),
        ((0.1, 0.2), [0.1, 0.2]),  # tuples from in-process callers act as lists
        ([[1, 2], [3, 4]], [[1.0, 2.0], [3.0, 4.0]]),
        ([[0.86, 0.01], 1.15], [[0.86, 0.01], 1.15]),  # ragged [vector, scalar]
        ([[1, 2], [3]], [[1, 2], [3]]),
        ([], []),
        ({"w": [1, 2], "b": 0.5}, {"b": 0.5, "w": [1.0, 2.0]}),
        (True, True),
        ("relu", "relu"),
        (None, None),
        ([None, 1], [None, 1.0]),
    ],
)
def test_matching_values(actual, expected):
    # Catches: a correct answer graded wrong because of representation (int vs
    # float, tuple vs list, -0.0, ragged nesting that crashes np.asarray).
    assert values_match(actual, expected, RTOL, ATOL)


@pytest.mark.parametrize(
    ("actual", "expected"),
    [
        (0.51, 0.5),  # outside tolerance
        ([0.1, 0.2], [0.1, 0.2, 0.3]),  # length differs
        ([[1, 2], [3, 4]], [1, 2, 3, 4]),  # same leaves, different shape
        ([1, 2, 3, 4], [[1, 2], [3, 4]]),
        ([[0.86, 0.01], 1.15], [[0.86, 0.01], 1.5]),  # ragged, scalar wrong
        ([[0.86, 0.01], 1.15], [0.86, 0.01, 1.15]),  # ragged vs flat
        ([[0.86, 0.01], [1.15]], [[0.86, 0.01], 1.15]),  # list where scalar expected
        (True, 1),  # bools are exact, not numbers
        (1, True),
        (False, 0.0),
        ("1", 1),
        ("ReLU", "relu"),
        (None, 0),
        (0, None),
        ([], None),
        ({"a": 1}, {"a": 1, "b": 2}),  # key sets must match
        ({"a": 1, "c": 2}, {"a": 1, "b": 2}),
        ({"a": 1}, [1]),
        (NAN, NAN),  # non-finite actual never matches, even NaN vs NaN
        (INF, INF),
        ([0.1, NAN], [0.1, NAN]),
        (float("nan"), float("nan")),
        ([float("inf")], [float("inf")]),
        (NAN, 0.0),
    ],
)
def test_mismatching_values(actual, expected):
    # Catches: a wrong answer accepted because comparison is too loose.
    assert not values_match(actual, expected, RTOL, ATOL)


def test_tolerance_comes_from_the_caller():
    # Catches: per-problem tolerance being ignored in favour of a hardcoded one.
    assert not values_match(1.001, 1.0, 1e-6, 1e-8)
    assert values_match(1.001, 1.0, 1e-2, 0.0)
    assert values_match(1e-9, 0.0, 0.0, 1e-8)


@pytest.mark.parametrize(
    ("actual", "expected", "match"),
    [
        (10**17 + 1, 10**17, False),  # exact for ints: float64/rtol would call these equal
        (10**400, 10**400, True),
        (10**400, 1, False),  # beyond float64: must not raise OverflowError
        (10**400, 1.0, False),
        ([10**400, 1.0], [1, 1.0], False),
        ([10**17 + 1, 0.5], [10**17, 0.5], False),
        ([3, 0.5], [3.0, 0.5], True),
    ],
)
def test_integers_compare_exactly_and_never_overflow(actual, expected, match):
    # Catches: a user returning 10**400 crashing the comparator (HTTP 500), or
    # large ints passing because float64 rounds them together.
    assert values_match(actual, expected, RTOL, ATOL) is match


# --- Program stdout checkers ---------------------------------------------------------------

from judge.compare import outputs_match  # noqa: E402

# (checker, actual, expected, matches): each row is a real way an answer is printed.
CHECKER_CASES = [
    ("exact", "3\n", "3\n", True),
    ("exact", "3", "3\n", True),  # no final newline
    ("exact", "3  \r\n4\t\r\n\r\n", "3\n4\n", True),  # CRLF and trailing whitespace
    ("exact", "a\rb", "a\nb", True),  # old-Mac line endings
    ("exact", "3 4\n", "3  4\n", False),  # inner whitespace is part of the answer
    ("exact", "\n3\n", "3\n", False),  # a leading blank line is too
    ("exact", "4\n", "3\n", False),
    ("tokens", "3   4\n\n", "3 4\n", True),
    ("tokens", "3\n4", "3 4", True),
    ("tokens", "3 4 5", "3 4", False),
    ("tokens", "3.0", "3", False),  # tokens compare as text
    ("float", "0.3333334", "0.333333", True),  # within atol + rtol * |e|
    ("float", "0.34", "0.333333", False),
    ("float", "1e3 2", "1000.0 2", True),
    ("float", "3.0", "3", True),
    ("float", "12345678901234567891", "12345678901234567890", False),  # two ints compare exactly
    ("float", "nan", "nan", True),  # words compare as text...
    ("float", "nan", "0.5", False),  # ...and are never close to a number
    ("float", "inf", "1e400", False),
    ("float", "yes 0.5", "yes 0.5000001", True),
    ("float", "1 2", "1 2 3", False),
    ("float", "-0.0", "0", True),
    ("float", "7" * 5000, "7" * 5000, True),  # past int()'s 4300-digit limit (S1)
    ("float", "7" * 5000, "7" * 4999 + "8", False),
    ("float", "+0007", "7", True),  # integers compare by value, written any way
    ("float", "-0", "0", True),
    ("float", "-000", "+0", True),
    ("float", "-007", "7", False),
    ("float", "3.", ".3e1", True),  # both are numbers to C and Python
    ("float", "1" * 400 + ".5", "1" * 400 + ".5", True),  # equal text, though both overflow
    ("float", "1" * 400 + ".5", "1" * 400 + ".6", False),
    ("tokens", "3\u00a04", "3 4", False),  # only ASCII whitespace separates tokens (N3)
    ("exact", "3\u00a0\n", "3\n", False),  # and only ASCII whitespace trails a line
    ("float", "\uff13", "3", False),  # a fullwidth digit is not a number
]


@pytest.mark.parametrize(("checker", "actual", "expected", "matches"), CHECKER_CASES)
def test_program_checkers(checker, actual, expected, matches):
    # Catches: a correct program rejected over line endings or spacing, or a wrong one accepted.
    assert outputs_match(actual, expected, checker, 1e-6, 1e-6) is matches


COPIES = {"judge": "from judge.compare import outputs_match",
          "content tools": "import sys; sys.path.insert(0, '../../content/tools'); from content_lib import outputs_match"}
# 320 KB, the most a program may print, shaped so a pattern that can split it two ways is quadratic.
HOSTILE_TOKENS = {"digits then a letter": "'7' * 320_000 + 'x'", "zeros then a fraction": "'0' * 320_000 + '.5'",
                  "digits then two dots": "'7' * 320_000 + '..'", "digits with an exponent": "'7' * 320_000 + 'e5x'"}


@pytest.mark.parametrize("copy", COPIES)
def test_no_output_can_stall_the_float_checker(copy):
    # Catches: a pattern that backtracks over a long run of digits. Matching holds the GIL, so one
    # submission would block every other run, and /health, for minutes.
    lines = [f"assert not outputs_match({token}, '1', 'float', 1e-6, 1e-6)" for token in HOSTILE_TOKENS.values()]
    judge = Path(__file__).resolve().parents[1]
    subprocess.run([sys.executable, "-c", "\n".join([COPIES[copy], *lines])], cwd=judge, check=True, timeout=20)


def test_an_unknown_checker_is_refused():
    # Catches: a typo in a checker name silently falling back to some comparison.
    with pytest.raises(ValueError):
        outputs_match("1", "1", "regex", 1e-6, 1e-6)


def _content_lib():
    """content/tools/content_lib.py, the content tools' copy of the checkers."""
    import importlib.util
    from pathlib import Path

    path = Path(__file__).resolve().parents[3] / "content" / "tools" / "content_lib.py"
    spec = importlib.util.spec_from_file_location("tensordojo_content_lib", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.mark.parametrize(("checker", "actual", "expected", "matches"), CHECKER_CASES)
def test_the_content_tools_grade_output_like_the_judge(checker, actual, expected, matches):
    # Catches: the content tools' copy drifting, so validate.py accepts a reference solution
    # whose output the judge would reject (or the reverse).
    assert _content_lib().outputs_match(actual, expected, checker, 1e-6, 1e-6) is matches
