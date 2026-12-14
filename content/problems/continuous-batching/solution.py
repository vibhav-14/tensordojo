from heapq import heappop, heappush


def continuous_batching(
    requests: list[list[int]], max_batch: int, max_tokens_in_flight: int
) -> list[list[int]]:
    order = sorted(range(len(requests)), key=lambda index: requests[index][0])
    result: list[list[int]] = [[] for _ in requests]
    releases: list[tuple[int, int]] = []
    reserved = 0
    step = requests[order[0]][0] if order else 0

    for index in order:
        arrival, prompt, output = requests[index]
        step = max(step, arrival)
        reservation = prompt + output
        while True:
            while releases and releases[0][0] <= step:
                _, freed = heappop(releases)
                reserved -= freed
            if len(releases) < max_batch and reserved + reservation <= max_tokens_in_flight:
                break
            step = releases[0][0]

        finish = step + output - 1
        result[index] = [step, finish]
        reserved += reservation
        heappush(releases, (finish + 1, reservation))

    return result
