from heapq import heappop, heappush


def block_table_alloc(
    requests: list[list[int]],
    num_blocks: int,
    block_size: int,
) -> dict[str, list[list[int]] | list[int]]:
    """Allocate KV blocks for each arrival and record rejected requests."""
    free = list(range(num_blocks))
    releases = []
    tables = [[] for _ in requests]
    rejected = []
    for index in sorted(range(len(requests)), key=lambda i: requests[i][0]):
        arrival, release, tokens = requests[index]
        while releases and releases[0][0] <= arrival:
            _, finished = heappop(releases)
            for block in tables[finished]:
                heappush(free, block)

        needed = (tokens + block_size - 1) // block_size
        if needed > len(free):
            rejected.append(index)
            continue
        tables[index] = [heappop(free) for _ in range(needed)]
        heappush(releases, (release, index))
    return {"tables": tables, "rejected": rejected}
