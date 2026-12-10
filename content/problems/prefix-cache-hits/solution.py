from collections import OrderedDict


def prefix_cache_hits(
    arrival_ms: list[int], prompts: list[list[int]], block_size: int, max_blocks: int
) -> list[int]:
    if max_blocks == 0:
        return [0] * len(prompts)

    prefix_ids: dict[tuple[int, tuple[int, ...]], int] = {}
    cache: OrderedDict[int, None] = OrderedDict()
    hits = [0] * len(prompts)

    for index in sorted(range(len(prompts)), key=arrival_ms.__getitem__):
        prompt = prompts[index]
        parent = 0
        prefixes = []
        for start in range(0, len(prompt) - block_size + 1, block_size):
            block = tuple(prompt[start : start + block_size])
            parent = prefix_ids.setdefault((parent, block), len(prefix_ids) + 1)
            prefixes.append(parent)

        for prefix_id in prefixes:
            if prefix_id not in cache:
                break
            hits[index] += block_size

        for prefix_id in prefixes:
            cache[prefix_id] = None
            cache.move_to_end(prefix_id)
            if len(cache) > max_blocks:
                cache.popitem(last=False)

    return hits
