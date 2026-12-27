Do players stay? An overall average hides the answer, because it mixes people who joined last week with people who joined a year ago. Product teams therefore group players into **cohorts** by the month they signed up, and ask how many of each cohort were still around 1, 3, 6, 9 and 12 months later.

Determine these retention rates, grouped by signup month.

## Formula

For a cohort of $n$ players, the retention after $k$ months is

$$100 \cdot \frac{\text{number of players retained for at least } k \text{ months}}{n}$$

A player is retained for as many months as there are **whole** months between signing up and the last login.

## Input

- `created`: the day each player signed up, as `YYYY-MM-DD`.
- `last_login`: the day each player last logged in, in the same order and format. It is never before the day of signing up.
- `months`: the values of $k$.

## Output

A dictionary with one entry for every month in which someone signed up. The key is the month as `YYYY-MM`. The value is a dictionary with

- `signups`: the number of players in the cohort.
- `retention`: one percentage for every entry of `months`, in the same order.

## Rules

- The $k$-th month is complete on the same day of the month as the signup, $k$ months later. A player who signed up on 15 January has been retained for 1 month on 15 February, but not on 14 February.
- If that month is too short to have the day, it is complete on its last day. After signing up on 31 January 2025, the first month is complete on 28 February.

## Examples

```text
created = ["2025-01-15", "2025-01-31", "2025-03-10"]
last_login = ["2025-04-20", "2025-02-28", "2025-04-09"]
months = [1, 3, 6]
Output: {"2025-01": {"signups": 2, "retention": [100.0, 50.0, 0.0]}, "2025-03": {"signups": 1, "retention": [0.0, 0.0, 0.0]}}
```

Both players of January are retained for 1 month, the second because 28 February is the last day of the month. The first stayed for 3 months, but not for 6. The player of March logged in 30 days later, one day short of a month.

```text
created = ["2024-02-29", "2024-02-29"]
last_login = ["2025-02-27", "2025-02-28"]
months = [11, 12, 13]
Output: {"2024-02": {"signups": 2, "retention": [100.0, 50.0, 0.0]}}
```

The player signed up on a leap day. On 27 February 2025, only 11 months are complete. There is no 29 February in 2025, so the 12th month is complete on the 28th, when the other player comes back.

## Constraints

- 1 to 5,000 players and 1 to 24 entries in `months`, each between 0 and 120.
- Dates are valid and lie between 1970 and 2100.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Confluent · [`retention_by_month.sql`, from the course "From Batch to Streaming: Modern Data Engineering Pipelines"](https://github.com/confluentinc/learn-data-engineering-exercises/blob/f3eaf6bfe6be64d985f7bc3be3ad03a154a3e001/sql/retention_by_month.sql) · [Apache License 2.0](https://github.com/confluentinc/learn-data-engineering-exercises/blob/f3eaf6bfe6be64d985f7bc3be3ad03a154a3e001/LICENSE)

The repository has no copyright line. The cohorts, the percentages and the five periods are Confluent's, whose exercise is written in Flink SQL. TensorDojo makes the periods an input, uses days without a time, and defines what happens at the end of a short month. The task follows the comments in Confluent's query. The rest of the statement, the examples and the tests are new.
