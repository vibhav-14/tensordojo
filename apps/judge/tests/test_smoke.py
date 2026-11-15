import judge


def test_package_imports() -> None:
    # Catches: the judge package not being importable from the test runner.
    assert judge.__version__
