Ron read a book about boring numbers. According to the book, a positive number is called boring if all of the digits at even positions in the number are even and all of the digits at odd positions are odd. The digits are enumerated from left to right starting from 1. For example, the number 1478 is boring as the odd positions include the digits {1, 7} which are odd and even positions include the digits {4, 8} which are even.

Given two numbers $L$ and $R$, Ron wants to count how many numbers in the range [$L$, $R$] ($L$ and $R$ inclusive) are boring. Ron is unable to solve the problem, hence he needs your help.

## Input

The first line of the input gives the number of test cases, $T$. $T$ test cases follow. Each test case consists of a single line with two numbers $L$ and $R$.

## Output

For each test case, output one line containing `Case #x: y`, where `x` is the test case number (starting from 1) and `y` is the count of boring numbers.

## Examples

**Sample input**

```text
3
5 15
120 125
779 783
```

**Sample output**

```text
Case #1: 6
Case #2: 3
Case #3: 2
```

In Sample Case #1, the numbers in the range are {5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15} out of which {5, 7, 9, 10, 12, 14} are boring, hence the answer is 6.

In Sample Case #2, the numbers in the range are {120, 121, 122, 123, 124, 125} out of which {121, 123, 125} are boring, hence the answer is 3.

In Sample Case #3, the numbers in the range are {779, 780, 781, 782, 783} out of which {781, 783} are boring, hence the answer is 2.

## Constraints

- $1 \le T \le 100$.
- Test Set 1: $1 \le L \le R \le 10^3$.
- Test Set 2: $1 \le L \le R \le 10^{18}$.
- TensorDojo allows 2 seconds and 256 MB of memory per test.
- The judge compares the words and numbers in your output exactly and ignores extra whitespace.

## Source

Google · Kick Start 2020, Round H · [Boring Numbers](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/kickstart/2020/round_h/boring_numbers) · [Apache License 2.0](https://github.com/google/coding-competitions-archive/blob/87385db7dbd81b281225412b8ad496334536d016/LICENSE)

The question, samples and test cases are Google's own, from its public contest archive. TensorDojo turned the page into Markdown, left out Google's run limits, set its own, and put a selection of Google's test cases into smaller files. The starters and the reference solution are new.
