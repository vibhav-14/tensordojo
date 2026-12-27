Tatiana likes to keep things tidy. Her toys are sorted from smallest to largest, her pencils are sorted from shortest to longest and her computers from oldest to newest. One day, when practicing her counting skills, she noticed that some integers, when written in base 10 with no leading zeroes, have their digits sorted in non-decreasing order. Some examples of this are 8, 123, 555, and 224488. She decided to call these numbers *tidy*. Numbers that do not have this property, like 20, 321, 495 and 999990, are not tidy.

She just finished counting *all* positive integers in ascending order from 1 to $N$. What was the last tidy number she counted?

## Input

The first line of the input gives the number of test cases, $T$. $T$ lines follow. Each line describes a test case with a single integer $N$, the last number counted by Tatiana.

## Output

For each test case, output one line containing `Case #x: y`, where `x` is the test case number (starting from 1) and `y` is the last tidy number counted by Tatiana.

## Examples

**Sample input**

```text
4
132
1000
7
111111111111111110
```

**Sample output**

```text
Case #1: 129
Case #2: 999
Case #3: 7
Case #4: 99999999999999999
```

Note that the last sample case would not appear in the Small dataset.

## Constraints

- $1 \le T \le 100$.
- Test Set 1 (Small dataset): $1 \le N \le 1000$.
- Test Set 2 (Large dataset): $1 \le N \le 10^{18}$.
- TensorDojo allows 2 seconds and 256 MB of memory per test. A test holds at most 65,536 bytes of input.
- The judge compares the words and numbers in your output exactly and ignores extra whitespace.

## Source

Google · Code Jam 2017, Qualification Round · [Tidy Numbers](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/codejam/2017/qualification_round/tidy_numbers) · [Apache License 2.0](https://github.com/google/coding-competitions-archive/blob/87385db7dbd81b281225412b8ad496334536d016/LICENSE)

The question, samples and test cases are Google's own, from its public contest archive. TensorDojo converted the page to Markdown, replaced the contest's run limits with its own and grouped archived cases into smaller tests. The starters and the reference solution are new.
