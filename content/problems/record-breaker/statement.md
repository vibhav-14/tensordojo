Isyana is given the number of visitors at her local theme park on $N$ consecutive days. The number of visitors on the $i$-th day is $V_i$. A day is *record breaking* if it satisfies both of the following conditions:

- Either it is the first day, or the number of visitors on the day is strictly larger than the number of visitors on each of the previous days.
- Either it is the last day, or the number of visitors on the day is strictly larger than the number of visitors on the following day.

Note that the very first day could be a record breaking day!

Please help Isyana find out the number of record breaking days.

## Input

The first line of the input gives the number of test cases, $T$. $T$ test cases follow. Each test case begins with a line containing the integer $N$. The second line contains $N$ integers. The $i$-th integer is $V_i$ and represents the number of visitors on the $i$-th day.

## Output

For each test case, output one line containing `Case #x: y`, where $x$ is the test case number (starting from $1$) and $y$ is the number of record breaking days.

## Examples

**Sample input**

```text
4
8
1 2 0 7 2 0 2 0
6
4 8 15 16 23 42
9
3 1 4 1 5 9 2 6 5
6
9 9 9 9 9 9
```

**Sample output**

```text
Case #1: 2
Case #2: 1
Case #3: 3
Case #4: 0
```

In Sample Case #1, the underlined numbers in the following represent the record breaking days: $1\,\mathbf{\underline{2}}\,0\,\mathbf{\underline{7}}\,2\,0\,2\,0$.

In Sample Case #2, only the last day is a record breaking day: $4\,8\,15\,16\,23\,\mathbf{\underline{42}}$.

In Sample Case #3, the first, the third, and the sixth days are record breaking days: $\mathbf{\underline{3}}\,1\,\mathbf{\underline{4}}\,1\,5\,\mathbf{\underline{9}}\,2\,6\,5$.

In Sample Case #4, there is no record breaking day: $9\,9\,9\,9\,9\,9$.

## Constraints

- $1 \le T \le 100$.
- $0 \le V_i \le 2 \times 10^5$, for all $i$.
- Test Set 1: $1 \le N \le 1000$.
- Test Set 2: $1 \le N \le 2 \times 10^5$, for at most 10 test cases. For the remaining cases, $1 \le N \le 1000$.
- TensorDojo allows 2 seconds and 256 MB of memory per test. A test holds at most 65,536 bytes of input, so the largest inputs from Google are not included.
- The judge compares the words and numbers in your output exactly and ignores extra whitespace.

## Source

Google · Kick Start 2022, Coding Practice with Kick Start Session #3 · [Record Breaker](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/kickstart/2022/coding_practice_with_kick_start_session_3/record_breaker) · [Apache License 2.0](https://github.com/google/coding-competitions-archive/blob/87385db7dbd81b281225412b8ad496334536d016/LICENSE)

The question, samples and most test cases are Google's own, from its public contest archive. TensorDojo turned the page into Markdown, left out Google's run limits, set its own, and put a selection of Google's test cases into smaller files. One large hidden test is new, because Google's large ones do not fit. The starters and the reference solution are new.
