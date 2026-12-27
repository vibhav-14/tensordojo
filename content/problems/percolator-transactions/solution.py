def percolator_transactions(commands: list[dict]) -> list:
    """Run get, prewrite, commit and rollback commands on an empty store."""
    locks = {}  # key -> start time of the transaction that holds it
    values = {}  # (key, start time) -> value, or None for a deletion
    records = {}  # key -> {time: (kind, start time)}

    def outcome(key: str, start: int) -> str | None:
        """Say how the transaction ended on this key, if it did."""
        for kind, owner in records.get(key, {}).values():
            if owner == start:
                return kind
        return None

    def get(command: dict) -> int | str:
        key, now = command["key"], command["ts"]
        if key in locks and locks[key] <= now:
            return "locked"
        for time, (kind, start) in sorted(records.get(key, {}).items(), reverse=True):
            if time <= now and kind == "commit":
                value = values[key, start]
                return "missing" if value is None else value
        return "missing"

    def prewrite(command: dict) -> str:
        start = command["start_ts"]
        for key, _ in command["writes"]:
            if max(records.get(key, {}), default=-1) >= start:
                return "conflict"
            if key in locks:
                return "locked"
        for key, value in command["writes"]:
            locks[key] = start
            values[key, start] = value
        return "ok"

    def commit(command: dict) -> str:
        start, keys = command["start_ts"], command["keys"]
        held = [key for key in keys if locks.get(key) == start]
        if any(key not in held and outcome(key, start) != "commit" for key in keys):
            return "failed"
        for key in held:
            records.setdefault(key, {})[command["commit_ts"]] = ("commit", start)
            del locks[key]
        return "ok"

    def rollback(command: dict) -> str:
        start, keys = command["start_ts"], command["keys"]
        if any(outcome(key, start) == "commit" for key in keys):
            return "failed"
        for key in keys:
            if locks.get(key) == start:
                del locks[key]
                del values[key, start]
            records.setdefault(key, {})[start] = ("rollback", start)
        return "ok"

    run = {"get": get, "prewrite": prewrite, "commit": commit, "rollback": rollback}
    return [run[command["op"]](command) for command in commands]
