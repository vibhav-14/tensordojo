import math


def merging_digest(
    batches: list[list[float]],
    compression: float,
    quantiles: list[float],
) -> dict:
    """Summarise batches of values in a t-digest and estimate quantiles."""
    def index(q):
        return compression * (math.asin(2 * q - 1) / math.pi + 0.5)

    centroids = []
    total = 0
    for batch in batches:
        total += len(batch)
        done, start, merged = 0, 0.0, []
        arrivals = [[value, 1] for value in batch]
        for mean, weight in sorted(arrivals + centroids, key=lambda c: c[0]):
            if merged and index((done + weight) / total) - start <= 1:
                merged[-1][1] += weight
                merged[-1][0] += (mean - merged[-1][0]) * weight / merged[-1][1]
            else:
                start = index(done / total)
                merged.append([mean, weight])
            done += weight
        centroids = merged

    smallest = min(min(batch) for batch in batches if batch)
    largest = max(max(batch) for batch in batches if batch)
    middles = [(a[0] + b[0]) / 2 for a, b in zip(centroids, centroids[1:])]
    edges = [smallest, *middles, largest]
    answers = []
    for q in quantiles:
        rank, before = q * total, 0
        for i, (_, weight) in enumerate(centroids):
            if rank <= before + weight:
                part = (rank - before) / weight
                answers.append(edges[i] + part * (edges[i + 1] - edges[i]))
                break
            before += weight
    return {"centroids": centroids, "quantiles": answers}
