In the city where you live, Kickstartland, there is one particularly long street with $N$ houses on it. This street has length $N$, and the $N$ houses are evenly placed along it, that is, the first house is at position $1$, the second house is at position $2$, and so on. The distance between any pair of houses $i$ and $j$ is $|i-j|$, where $|x|$ denotes the absolute value of $x$.

Some of these houses have trash bins in front of them. That means that the owners of such houses do not have to walk when they want to take their trash out. However, for the owners of houses that do not have trash bins in front of them, they have to walk towards some house that has a trash bin in front of it, either to the left or to the right of their own house.

To save time, every house owner always takes their trash out to the trash bin that is closest to their houses. If there are two trash bins that are both the closest to a house, then the house owner can walk to any of them.

Given the number of houses $N$, and the description of which of these houses have trash bins in front of them, find out what is the sum of the distances that each house owner has to walk to take their trashes out. You can assume that at least one house has a trash bin in front of it.

## Input

The first line of the input gives the number of test cases, $T$. $T$ test cases follow. Each test case consists of two lines.

The first line of each test case contains an integer $N$, denoting the number of houses on the street.

The second line of each test case contains a string $S$ of length $N$, representing which houses have trash bins in front of them. If the $i$-th character in string $S$ is equal to $1$, then it means that the $i$-th house has a trash bin in front of it. Otherwise, if it is equal to $0$, then it means that the $i$-th house does not have a trash bin in front of it.

## Output

For each test case, output one line containing `Case #x: y`, where $x$ is the test case number (starting from 1) and $y$ is the sum of the distances that each house owner has to walk to take their trashes out.

## Examples

**Sample input**

```text
2
3
111
6
100100
```

**Sample output**

```text
Case #1: 0
Case #2: 5
```

For the first test case, every house has a trash bin in front of it, and therefore none of the house owners will have to walk to take their trashes out.

For the second test case, the first and the fourth house owners have trash bins in front of their houses, and therefore will not have to walk. The second house owner will walk towards the first house, and the distance will be equal to $1$. The third, fifth, and sixth house owners will walk towards the fourth house, and the distances will be equal to $1$, $1$, and $2$, respectively.

## Constraints

- $1 \le T \le 100$.
- The length of $S$ is equal to $N$.
- Each character of $S$ is either $0$ or $1$.
- There is at least one character $1$ in $S$.
- Test Set 1: $1 \le N \le 100$.
- Test Set 2: $1 \le N \le 5 \times 10^5$.
- TensorDojo allows 2 seconds and 256 MB of memory per test. A test holds at most 65,536 bytes of input, so the largest inputs from Google are not included.
- The judge compares the words and numbers in your output exactly and ignores extra whitespace.

## Source

Google · Kick Start 2021, Round F · [Trash Bins](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/kickstart/2021/round_f/trash_bins) · [Apache License 2.0](https://github.com/google/coding-competitions-archive/blob/87385db7dbd81b281225412b8ad496334536d016/LICENSE)

The question, samples and test cases are Google's own, from its public contest archive. TensorDojo turned the page into Markdown, left out Google's run limits, set its own, and put a selection of Google's test cases into smaller files. The starters and the reference solution are new.
