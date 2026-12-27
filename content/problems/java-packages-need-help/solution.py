import math
from collections import Counter


def with_parents(line: str) -> list[str]:
    """List every prefix of the dotted name in an import or package line."""
    parts = line.split(maxsplit=1)[1].split(";")[0].strip().split(".")
    return [".".join(parts[:count]) for count in range(1, len(parts) + 1)]


def java_packages_need_help(files: list[str], top_n: int) -> dict[str, float]:
    """Score the popular packages that have many FIXME and TODO lines."""
    uses, needs = Counter(), Counter()
    for source in files:
        package, notes = [], 0
        for line in source.split("\n"):
            if line.startswith("import "):
                uses.update(with_parents(line))
            if line.startswith("package "):
                package = with_parents(line)
            notes += "FIXME" in line or "TODO" in line
        for name in package:
            needs[name] += notes

    popular = sorted(uses, key=lambda name: (-uses[name], name))[:top_n]
    return {
        name: math.log(uses[name]) * math.log(needs[name])
        for name in popular
        if uses[name] > 1 and needs[name] > 1
    }
