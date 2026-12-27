def region_rebalance(
    stores: list[dict], regions: list[dict], max_down_time: int
) -> list[int]:
    """Choose one region replica to move, as [region, from store, to store]."""
    usable = [s for s in stores if s["up"] and s["down_time"] <= max_down_time]
    for source in sorted(usable, key=lambda s: (-s["size"], s["id"])):
        here = source["id"]
        choices = []
        for region in regions:
            if here in region["pending"]:
                choices.append((0, region["id"], region))
            elif here in region["followers"]:
                choices.append((1, region["id"], region))
            elif here == region["leader"]:
                choices.append((2, region["id"], region))
        if choices:
            break
    else:
        return []

    region = min(choices, key=lambda choice: choice[:2])[2]
    taken = {region["leader"], *region["followers"]}
    targets = [s for s in usable if s["id"] not in taken]
    if not targets:
        return []
    target = min(targets, key=lambda s: (s["size"], s["id"]))
    if source["size"] - target["size"] <= 2 * region["size"]:
        return []
    return [region["id"], here, target["id"]]
