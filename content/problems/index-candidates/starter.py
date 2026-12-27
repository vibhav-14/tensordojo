import numpy as np


def index_candidates(
    primary_key: str,
    indexes: list[list[str]],
    select: list[str],
    filters: dict[str, str],
    order_by: list[str],
) -> list[int]:
    """Return the access paths that no other path beats."""
    # Write code here
    pass
