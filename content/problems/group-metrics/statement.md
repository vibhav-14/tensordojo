A defect classifier runs at several sorting sites. A high overall score can hide a site where many defects slip through. Implement `group_metrics` to compare the sites separately.

## Formula

1. Group inspections by site ID, even if a site appears in disjoint parts of the input. Include only sites present in the batch.
2. A site’s accuracy is the fraction of its predictions that match the actual labels.
3. For actual defects, count flagged items as $\mathrm{TP}$ and missed items as $\mathrm{FN}$. The true-positive rate is recall, $R=\mathrm{TP}/(\mathrm{TP}+\mathrm{FN})$. If a site has no actual defects, report `-1.0` for its recall.
4. For each metric, the largest absolute difference between two sites equals the highest eligible value minus the lowest. Include every site for accuracy. Exclude sites with undefined recall only from the recall gap. A gap with fewer than two eligible sites is `0.0`.
5. An empty batch has no rows and both gaps are zero.

## Input

- `groups` — Site ID of each inspection.
- `actual` — Whether each item was defective, with 1 for yes and 0 for no.
- `predicted` — Whether the classifier flagged each item, with 1 for yes and 0 for no.

## Output

Return a dictionary with `rows`, `accuracy_gap` and `recall_gap`. Each row is `[site_id, accuracy, recall]`. Sort rows by increasing numeric site ID. The gaps are floating-point values.

## Examples

### Example 1

**Input**

```json
{"groups": [8, 3, 8, 8, 3], "actual": [1, 0, 0, 1, 1], "predicted": [1, 0, 0, 0, 1]}
```

**Output**

```json
{"rows": [[3, 1.0, 1.0], [8, 0.6666666666666666, 0.5]], "accuracy_gap": 0.33333333333333337, "recall_gap": 0.5}
```

Site 3 classifies both items correctly and catches its one defect. Site 8 misses one defect out of two and gets its clean item right. Their accuracy gap is one third and their recall gap is one half.

### Example 2

**Input**

```json
{"groups": [2, 2, 9], "actual": [0, 0, 1], "predicted": [1, 0, 1]}
```

**Output**

```json
{"rows": [[2, 0.5, -1.0], [9, 1.0, 1.0]], "accuracy_gap": 0.5, "recall_gap": 0.0}
```

Site 2 has only clean items and makes one mistake. Its accuracy counts toward the gap. Site 9 is the only site with defined recall, so the recall gap is zero.

## Constraints

- The three lists have the same length from 0 to 10,000.
- Site IDs are integers in `[0, 1000000]`. The other two lists contain only the integers 0 and 1.
- Keep results unrounded. The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
