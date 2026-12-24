def schema_check(
    rows: list[list],
    schema: list[list],
) -> list[int]:
    """Return the zero-based indices of rows that fail the schema."""
    def valid(value, rule):
        kind = rule[0]
        if kind == "string":
            return isinstance(value, str)
        if kind == "boolean":
            return isinstance(value, bool)
        if type(value) not in (int, float):
            return False
        if kind == "integer" and value % 1 != 0:
            return False
        return rule[1] <= value <= rule[2]

    return [
        i
        for i, row in enumerate(rows)
        if len(row) != len(schema)
        or any(not valid(value, rule) for value, rule in zip(row, schema))
    ]
