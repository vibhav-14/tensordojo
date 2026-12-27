Ada gives John a positive integer $N$. She challenges him to construct a new number (without leading zeros), that is a multiple of $9$, by inserting *exactly* one digit (`0` $\dots$ `9`) anywhere in the given number $N$. It is guaranteed that $N$ does not have any leading zeros.

As John prefers smaller numbers, he wants to construct the *smallest* such number possible. Can you help John?

## Input

The first line of the input gives the number of test cases, $T$. $T$ test cases follow.

Each test case has a single line containing a positive integer $N$: the number Ada gives John.

## Output

For each test case, output one line containing `Case #x: y`, where $x$ is the test case number (starting from 1) and $y$ is the new number constructed by John. As mentioned earlier, $y$ cannot have leading zeros.

## Examples

**Sample input**

```text
3
5
33
12121
```

**Sample output**

```text
Case #1: 45
Case #2: 333
Case #3: 121212
```

In Sample Case #1, there are only two numbers that can be constructed satisfying the divisibility constraint: $45$ and $54$. John chooses the smaller number.

In Sample Case #2, $333$ is the only number possible.

In Sample Case #3, there are four possible options - $212121$, $122121$, $121221$ and $121212$ - out of which the smallest number is $121212$.

## Constraints

- $1 \le T \le 100$.
- Test Set 1: $1 \le N \le 10^5$.
- Test Set 2: For at most 10 cases: $1 \le N \le 10^{123456}$. For the remaining cases: $1 \le N \le 10^5$.
- TensorDojo allows 2 seconds and 256 MB of memory per test. A test holds at most 65,536 bytes of input, so the largest inputs from Google are not included.
- The judge compares the words and numbers in your output exactly and ignores extra whitespace.

## Source

Google · Kick Start 2022, Round A · [Challenge Nine](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/kickstart/2022/round_a/challenge_nine) · [Apache License 2.0](https://github.com/google/coding-competitions-archive/blob/87385db7dbd81b281225412b8ad496334536d016/LICENSE)

The question, samples and most test cases are Google's own, from its public contest archive. TensorDojo turned the page into Markdown, left out Google's run limits, set its own, and put a selection of Google's test cases into smaller files. Two large hidden tests are new, because Google's large ones do not fit. The starters and the reference solution are new.
