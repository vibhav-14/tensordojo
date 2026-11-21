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
