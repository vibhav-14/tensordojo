An experiment measured the calories eaten by 50 subjects per day, seven days a week, for four weeks. The basic statistics of the whole dataset look fine, and so do those of each week. But perhaps different experimenters were hired for different days of the week? Maybe the Monday experimenter encoded values differently than the Tuesday experimenter?

Use statistics to find the day that is encoded differently.

## Formula

For each day $d$ of the week, compare the mean $m_d$ of all its values, from every week, with the mean $o_d$ of all values from the other days. The suspicious day is the one with the largest difference

$$|m_d - o_d|$$

## Input

- `values`: the measurements. They start with all subjects of day 0 of week 0, then all subjects of day 1 of week 0, and so on. After the last day of a week, day 0 of the next week follows.
- `subjects_per_day`: how many values each day has.
- `days_per_week`: how many days a week has.

## Output

A dictionary with

- `day`: the index of the suspicious day, from 0.
- `mean`: the mean of the values of that day.
- `other_mean`: the mean of the values of all other days.

## Examples

```text
values = [98, 104, 5, 7, 101, 99, 103, 95, 6, 6, 100, 102]
subjects_per_day = 2
days_per_week = 3
Output: {"day": 1, "mean": 6.0, "other_mean": 100.25}
```

There are three days per week, two subjects and two weeks. Day 1 has the values 5, 7, 6 and 6, while the other days are near 100.

```text
values = [120, 2, 1, 30, 40, 35, 95, 85, 90, 38, 36, 40]
subjects_per_day = 3
days_per_week = 4
Output: {"day": 2, "mean": 90.0, "other_mean": 38.0}
```

There is one week. Day 2 stands out with a mean of 90, although the largest single value belongs to day 0.

## Constraints

- 1 to 200 weeks of 2 to 31 days, and at most 5,000 values in total. The weeks are complete.
- Values are at most $10^6$ in size.
- In every test, one day has a clearly larger difference than all others.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google Machine Learning Education · [Numerical data: Find the bad part of the dataset](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/ml/cc/exercises/numerical_data_bad_values.ipynb) · [Apache License 2.0](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/LICENSE)

Copyright 2023 Google LLC. The experiment and the question are Google's, and so is the method: its solution compares the mean of Thursday with the mean of the other six days. TensorDojo asks for the day too, and for any size of dataset. One hidden test is Google's own dataset of 1,400 values. The examples and the other tests are new.
