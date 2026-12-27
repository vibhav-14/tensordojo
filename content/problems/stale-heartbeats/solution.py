def stale_heartbeats(heartbeats: list[dict]) -> dict:
    """Keep the newest view of every key range."""
    known, accepted = {}, []
    for new in heartbeats:
        overlapping = [
            old
            for old in known.values()
            if old["start"] < new["end"] and new["start"] < old["end"]
        ]
        same = known.get(new["region"])
        fresh = all(
            new["version"] >= old["version"] and new["conf_ver"] >= old["conf_ver"]
            for old in ([same] if same else overlapping)
        )
        accepted.append(fresh)
        if fresh:
            for old in overlapping:
                del known[old["region"]]
            known[new["region"]] = new
    ordered = sorted(known.values(), key=lambda region: region["start"])
    return {
        "accepted": accepted,
        "regions": [[r["region"], r["start"], r["end"], r["leader"]] for r in ordered],
    }
