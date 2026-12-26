Your friend John just came back from vacation, and he would like to share with you a new property that he learned about strings.

John learned that a string $C$ of length $L$ consisting of uppercase English characters is strictly increasing if, for every pair of indices $i$ and $j$ such that $1 \le i \lt j \le L$ ($1$-based), the character at position $i$ is smaller than the character at position $j$.

For example, the strings `ABC` and `ADF` are strictly increasing, however the strings `ACC` and `FDA` are not.

Now that he taught you this new exciting property, John decided to challenge you: given a string $S$ of length $N$, you have to find out, for every position $1 \le i \le N$, what is the length of the longest strictly increasing [substring](https://en.wikipedia.org/wiki/Substring) that ends at position $i$.

## Input

The first line of the input gives the number of test cases, $T$. $T$ test cases follow.

Each test case consists of two lines.

The first line contains an integer $N$, representing the length of the string.

The second line contains a string $S$ of length $N$, consisting of uppercase English characters.

## Output

For each test case, output one line containing `Case #x: y_1 y_2 ... y_n`, where $x$ is the test case number (starting from 1) and $y_i$ is the length of the longest strictly increasing substring that ends at position $i$.

## Examples

**Sample input**

```text
2
4
ABBC
6
ABACDA
```

**Sample output**

```text
Case #1: 1 2 1 2
Case #2: 1 2 1 2 3 1
```

In Sample Case #1, the longest strictly increasing substring ending at position $1$ is `A`. The longest strictly increasing substrings ending at positions $2$, $3$ and $4$ are `AB`, `B` and `BC`, respectively.

In Sample Case #2, the longest strictly increasing substrings for each position are `A`, `AB`, `A`, `AC`, `ACD` and `A`.

## Constraints

- $1 \le T \le 100$.
- Test Set 1: $1 \le N \le 100$.
- Test Set 2: $1 \le N \le 2 \times 10^5$.
- TensorDojo allows 2 seconds and 256 MB of memory per test. A test holds at most 65,536 bytes of input, so the largest inputs from Google are not included.
- The judge compares the words and numbers in your output exactly and ignores extra whitespace.

## Source

Google · Kick Start 2021, Round B · [Increasing Substring](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/kickstart/2021/round_b/increasing_substring) · [Apache License 2.0](https://github.com/google/coding-competitions-archive/blob/87385db7dbd81b281225412b8ad496334536d016/LICENSE)

The question, samples and test cases are Google's own, from its public contest archive. TensorDojo turned the page into Markdown, left out Google's run limits, set its own, and put a selection of Google's test cases into smaller files. The starters and the reference solution are new.
