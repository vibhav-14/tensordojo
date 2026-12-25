Several relay stations forward counts of sensor events to a storage service. Two sensors with different IDs can send their work to the same partition. Measure how much busier the busiest partition is than a typical partition under an even split.

## Input

- `partitions` — Number of partitions, numbered from zero.
- `frequencies` — Each row gives a sensor ID followed by its event count for the interval.

## Output

Return a dictionary with `loads`, a list of event counts in partition ID order, and `skew`, the busiest load divided by the mean load across all partitions.

## Rules

1. Start every partition at zero. The destination for each row is the nonnegative remainder `key % partitions`. Negative IDs follow Python modulo, so `-1` goes to the last partition.
2. Add the full count from every row to that partition. Two relays may report separate batches for the same key. Include both.
3. Divide total events by `partitions` to find the mean, including unused partitions. Divide the largest load by that mean, keeping full precision. When the total is zero, report skew `0.0`.

## Examples

```text
partitions = 4
frequencies = [[5, 7], [1, 2], [8, 3]]
Output: {"loads": [3, 9, 0, 0], "skew": 3.0}
```

Keys 5 and 1 both reach partition 1, giving it 9 events. Partition 0 receives 3 events. Spread evenly, 12 events would give each partition 3, so the busiest has three times the mean.

```text
partitions = 3
frequencies = [[-1, 2], [0, 4], [-1, 2], [4, 4]]
Output: {"loads": [4, 4, 4], "skew": 1.0}
```

Both batches for key -1 reach partition 2. Together they bring its load to 4, the same as the other two loads. Perfect balance gives a ratio of 1.

## Constraints

- There are 1 to 1,000 partitions and 0 to 5,000 rows.
- Keys are integers from -1,000,000,000 to 1,000,000,000. Counts are integers from 0 to 1,000,000.
- The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
