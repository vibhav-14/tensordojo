You want to contribute to open source, and you have the Java files of thousands of projects. Find the packages that are

- **popular**: many files import them, and
- **in need of help**: their own source has many lines with `FIXME` or `TODO`.

A data pipeline makes two passes over the files, one for each count. The popular packages are the main input of the last step, and the other count is a side input that it looks up.

## Formula

A popular package that is used $u$ times and has $h$ lines that ask for help gets the score

$$\ln(h) \cdot \ln(u)$$

The logarithms are there because a few packages have counts that are far larger than all others.

## Input

- `files`: the full text of each Java file, with lines separated by `\n`.
- `top_n`: how many packages count as popular.

## Output

A dictionary from package name to score. It has only the packages whose score is above 0, and it can be empty.

## Rules

- **Names.** A dotted name counts for itself and for every package above it. `com.example.app` counts for `com`, `com.example` and `com.example.app`.
- **Use.** Every line that starts with `import `, as in `import com.example.app.Button;`, is one use of that name and of every package above it.
- **Popular.** Sort all used names by their number of uses, from high to low. The first `top_n` are popular. Names with the same number of uses are sorted alphabetically, in the order in which Python sorts strings.
- **Help.** Count the lines of a file that contain `FIXME` or `TODO` in capitals. A line that contains both, or one of them twice, counts once. The whole count goes to the package on the file's `package` line and to every package above it. A file without a `package` line adds to nobody's count.
- A popular package with no lines that ask for help has no score.

## Examples

```text
files = [
  "package com.ui;\n\n// TODO: test on phones\npublic class Button {\n  // FIXME: colours\n}",
  "package app;\nimport com.ui.Button;",
  "package app;\nimport com.ui.Button;",
]
top_n = 1000
Output: {"com": 0.4804530139182014, "com.ui": 0.4804530139182014}
```

The last two files import `com.ui.Button`, so `com`, `com.ui` and `com.ui.Button` have 2 uses each. The first file has 2 lines that ask for help, and they count for `com.ui` and `com`. Both score $\ln(2) \cdot \ln(2)$. Nothing is known about `com.ui.Button`, which is a class and not a package.

```text
files = [
  "package org.db;\n// TODO: close\n// TODO: retry\nclass Pool {}",
  "import org.db.Pool;\nimport org.db.Table;\nimport org.web.Page;",
]
top_n = 1
Output: {"org": 0.761500010418809}
```

There are 3 uses of `org` and 2 of `org.db`, but only the most used name counts as popular.

## Constraints

- 1 to 2,000 files and at most 500,000 characters in total.
- $1 \le$ `top_n` $\le 1000$.
- Names consist of letters, digits, `_` and dots. There are no static imports and no imports that end in `*`. An `import` or `package` line has one space after its first word and a `;` directly after the name.
- Every file has at most one line that starts with `package `.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google Cloud · [`JavaProjectsThatNeedHelp.py`, from the data analysis course labs](https://github.com/GoogleCloudPlatform/training-data-analyst/blob/55c49a83ce3e769f8dd952b578e6c8c9ea304b23/courses/data_analysis/lab2/python/JavaProjectsThatNeedHelp.py) · [Apache License 2.0](https://github.com/GoogleCloudPlatform/training-data-analyst/blob/55c49a83ce3e769f8dd952b578e6c8c9ea304b23/LICENSE)

Copyright Google Inc. 2018. The lab's pipeline runs on Apache Beam and reads its files from BigQuery. TensorDojo passes the files as text, makes the number of popular packages an input, only accepts `import` and `package` as whole words (the lab also matches a line such as `important = 1;`), and settles ties between them alphabetically. The statement, examples and tests are new.
