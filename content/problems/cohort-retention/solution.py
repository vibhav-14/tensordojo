import calendar


def months_between(start: str, end: str) -> int:
    """Count the whole months from start to end."""
    (y1, m1, d1), (y2, m2, d2) = (map(int, day.split("-")) for day in (start, end))
    anniversary = min(d1, calendar.monthrange(y2, m2)[1])
    return (y2 - y1) * 12 + m2 - m1 - (d2 < anniversary)


def cohort_retention(
    created: list[str], last_login: list[str], months: list[int]
) -> dict[str, dict]:
    """Return the size and the retention percentages of every monthly cohort."""
    cohorts = {}
    for start, end in zip(created, last_login):
        cohorts.setdefault(start[:7], []).append(months_between(start, end))
    return {
        month: {
            "signups": len(kept),
            "retention": [
                100 * sum(value >= limit for value in kept) / len(kept) for limit in months
            ],
        }
        for month, kept in cohorts.items()
    }
