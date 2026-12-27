A table may have many indexes, and a database has to decide which one to use for a query. Calculating the cost of each takes time, and the estimates can be wrong. So the optimizer of TiDB first removes the choices that cannot win. This is called **skyline pruning**: a choice is dropped if another one is at least as good in every way and better in at least one.

Given a table and a query, find the access paths that remain.

## Input

- `primary_key`: the primary key, which is a single column. The rows of the table are stored in its order.
- `indexes`: the columns of each index, in order.
- `select`: the columns that the query returns. It can be empty, as in `SELECT count(1)`.
- `filters`: the condition on each filtered column. `"="` stands for a comparison with one value, such as `f = 3`, and `">"` for a range, such as `f > 3`. All conditions must hold.
- `order_by`: the columns by which the result is sorted, all ascending. Empty if the order does not matter.

## Output

The numbers of the remaining access paths in ascending order. Path 0 reads the table itself, and path $k$ uses the $k$-th index, counted from 1.

## Rules

Describe each path in three ways:

| | The table (path 0) | An index |
| --- | --- | --- |
| **Access columns:** the filtered columns that narrow down the part to read | The primary key, if it is filtered | See below |
| **Ordered:** the rows come out sorted as required | `order_by` is exactly the primary key | See below |
| **Single scan:** no second lookup in the table | Always | Every column in `select`, `filters` and `order_by` is in the index or is the primary key |

Every entry of an index also stores the primary key of its row, because that is how the database finds the row in the table. So reading the primary key needs no second lookup. It counts for the single scan only, not for the access columns or the order of an index.

- **Access columns of an index.** Go through its columns from the left. As long as a column is filtered with `"="`, add it and go on. At the first column that is not, stop. If that column is filtered with `">"`, add it too.
- **Order of an index.** Leading columns that are filtered with `"="` have a single value, so they do not affect the order. The index is ordered if you can skip some of those leading columns, or none, and the next columns are exactly those of `order_by`, in the same order. More columns may follow.
- If `order_by` is empty, no path counts as ordered.

Compare two paths:

- The access columns of one are at least as good if they **contain** those of the other. If neither contains the other, the two paths cannot be compared, and neither removes the other.
- Being ordered is better than not being ordered, and a single scan is better than none.

Remove every path for which some other path is at least as good in all three and better in at least one. Two paths that are equal in all three both remain.

## Examples

```text
primary_key = "a"
indexes = [["f"], ["f", "g"], ["g"]]
select = ["f"]
filters = {"f": ">"}
order_by = []
Output: [1, 2]
```

The indexes on `f` and on `f`, `g` can both narrow down `f`, and contain all that the query needs. They beat the table. The index on `g` has no access columns and needs a second lookup, so it is worse than all others.

```text
primary_key = "a"
indexes = [["f", "g"], ["f"]]
select = ["a", "f", "g", "h"]
filters = {"f": "=", "g": ">"}
order_by = []
Output: [0, 1]
```

Now the result needs all columns, so both indexes need a second lookup. The first one can use both filters, which beats the second one. The table needs a single scan, so it remains.

## Constraints

- 0 to 100 indexes with 1 to 16 columns each. The columns of an index are different, and so are those in `order_by`.
- The primary key is never listed in `indexes`.
- The answer must match exactly.

## Source

PingCAP · [Project 4, part 2: "Skyline pruning", from the TinySQL course](https://github.com/talent-plan/tinysql/blob/4ec59ec661086305be82f885768490706a4c4723/courses/proj4-part2-README-en.md) · [Apache License 2.0](https://github.com/talent-plan/tinysql/blob/4ec59ec661086305be82f885768490706a4c4723/LICENSE)

The comparison follows the comments in the course's [`find_best_task.go`](https://github.com/talent-plan/tinysql/blob/4ec59ec661086305be82f885768490706a4c4723/planner/core/find_best_task.go#L199-L283) (Copyright 2017 PingCAP, Inc.), where you write it in Go inside a working database. TensorDojo describes how the three properties follow from the query, which the course's code calculates for you, supports single-column primary keys and two kinds of filter, and uses whole columns where one of the course's indexes has a prefix. The queries in the first nine hidden tests are the course's own. The statement, examples and other tests are new.
