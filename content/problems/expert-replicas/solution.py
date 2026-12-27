def expert_replicas(loads: list[int], copies_total: int, gpus: int) -> dict:
    """Copy the busiest experts and spread all copies evenly over the GPUs."""
    copies = [1] * len(loads)
    slots = list(range(len(loads)))
    for _ in range(copies_total - len(loads)):
        busiest = max(range(len(loads)), key=lambda e: loads[e] / copies[e])
        copies[busiest] += 1
        slots.append(busiest)
    share = [load / count for load, count in zip(loads, copies)]
    placed = [[] for _ in range(gpus)]
    totals = [0.0] * gpus
    for expert in sorted(slots, key=share.__getitem__, reverse=True):
        free = [g for g in range(gpus) if len(placed[g]) < copies_total // gpus]
        gpu = min(free, key=totals.__getitem__)
        placed[gpu].append(expert)
        totals[gpu] += share[expert]
    return {"experts": placed, "loads": totals}
