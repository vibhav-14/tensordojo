Dr. Patel has $N$ stacks of plates. Each stack contains $K$ plates. Each plate has a positive *beauty value*, describing how beautiful it looks.

Dr. Patel would like to take exactly $P$ plates to use for dinner tonight. If he would like to take a plate in a stack, he must also take all of the plates above it in that stack as well.

Help Dr. Patel pick the $P$ plates that would maximize the total sum of beauty values.

## Input

The first line of the input gives the number of test cases, $T$. $T$ test cases follow. Each test case begins with a line containing the three integers $N$, $K$ and $P$. Then, $N$ lines follow. The i-th line contains $K$ integers, describing the beauty values of each stack of plates from top to bottom.

## Output

For each test case, output one line containing `Case #x: y`, where `x` is the test case number (starting from 1) and `y` is the maximum total sum of beauty values that Dr. Patel could pick.

## Examples

**Sample input**

```text
2
2 4 5
10 10 100 30
80 50 10 50
3 2 3
80 80
15 50
20 10
```

**Sample output**

```text
Case #1: 250
Case #2: 180
```

In Sample Case #1, Dr. Patel needs to pick $P$ = 5 plates:

- He can pick the top 3 plates from the first stack (10 + 10 + 100 = 120).
- He can pick the top 2 plates from the second stack (80 + 50 = 130) .

In total, the sum of beauty values is 250.

In Sample Case #2, Dr. Patel needs to pick $P$ = 3 plates:

- He can pick the top 2 plates from the first stack (80 + 80 = 160).
- He can pick no plates from the second stack.
- He can pick the top plate from the third stack (20).

In total, the sum of beauty values is 180.

## Constraints

- $1 \le T \le 100$.
- $1 \le K \le 30$.
- $1 \le P \le N \times K$.
- The beauty values are between 1 and 100, inclusive.
- Test Set 1: $1 \le N \le 3$.
- Test Set 2: $1 \le N \le 50$.
- TensorDojo allows 2 seconds and 256 MB of memory per test.
- The judge compares the words and numbers in your output exactly and ignores extra whitespace.

## Source

Google · Kick Start 2020, Round A · [Plates](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/kickstart/2020/round_a/plates) · [Apache License 2.0](https://github.com/google/coding-competitions-archive/blob/87385db7dbd81b281225412b8ad496334536d016/LICENSE)

The question, samples and test cases are Google's own, from its public contest archive. TensorDojo turned the page into Markdown, left out Google's run limits, set its own, and put a selection of Google's test cases into smaller files. The starters and the reference solution are new.
