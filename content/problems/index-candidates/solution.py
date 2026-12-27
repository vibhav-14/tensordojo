def index_candidates(
    primary_key: str,
    indexes: list[list[str]],
    select: list[str],
    filters: dict[str, str],
    order_by: list[str],
) -> list[int]:
    """Return the access paths that no other path beats."""
    needed = {*select, *filters, *order_by}
    # path number -> (filtered columns, delivers the order, reads one structure)
    paths = {0: ({primary_key} & filters.keys(), order_by == [primary_key], True)}
    for number, columns in enumerate(indexes, start=1):
        fixed = 0
        while fixed < len(columns) and filters.get(columns[fixed]) == "=":
            fixed += 1
        used = {column for column in columns[: fixed + 1] if column in filters}
        ordered = bool(order_by) and any(
            columns[skip : skip + len(order_by)] == order_by for skip in range(fixed + 1)
        )
        covering = needed <= {*columns, primary_key}
        paths[number] = (used, ordered, covering)

    def beats(a: tuple, b: tuple) -> bool:
        # For sets, >= means "contains".
        return a != b and all(x >= y for x, y in zip(a, b))

    return [
        number
        for number, path in paths.items()
        if not any(beats(other, path) for other in paths.values())
    ]
