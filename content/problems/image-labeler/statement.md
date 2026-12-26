Crowdsource is organizing a campaign for Image Labeler task with participants across $N$ regions. The number of participants from each of these regions are represented by $A_1, A_2, \dots, A_N$.

In the Image Labeler task, there are $M$ categories. Crowdsource assigns participants to these categories in such a way that all participants from a region are assigned to the same category, and each category has *at least* one region assigned to it. The success metric of the campaign is measured by the sum of [medians](https://en.wikipedia.org/wiki/Median) of the number of participants in each category. (Let us remind you here that the median of a list of integers is the "middle" number when those numbers are sorted from smallest to largest. When the number of integers in a list is even, we have two "middle" numbers, therefore the median is defined as the arithmetic mean (average) of the two middle values.)

For example, imagine that we have $N=3$ regions with $A_1=5$, $A_2=8$, and $A_3=9$ participants respectively and we want to assign them to $M=2$ categories. If we assign regions $2$ and $3$ to category $1$ and region $1$ to category $2$, then the success metric would be median of $\{A_2=8, A_3=9\}\ +$ median of $\{A_1=5\} = \frac{8 + 9}{2} + 5 = 8.5 + 5 = 13.5$. We can also assign regions $1$ and $2$ to category $1$ and region $3$ to category $2$. Then the success metric would be equal to the sum of the median of $\{A_1=5, A_2=8\}$ and the median of $\{A_3=9\}$, which is $\frac{5+8}{2} + 9 = 6.5 + 9 = 15.5$.

Your task is to find the maximum possible value of the success metric that can be obtained by assigning participants in regions to the categories.

## Input

The first line of the input gives the number of test cases, $T$. $T$ test cases follow.
The first line of each test case contains two integers $N$ and $M$: the number of regions, and the number of categories respectively.
The next line contains $N$ integers $A_1, A_2, \dots, A_N$.

## Output

For each test case, output one line containing `Case #x: y`, where $x$ is the test case number (starting from 1) and $y$ is the maximum possible value of the success metric.

`y` will be considered correct if it is within an absolute or relative error of $10^{-6}$ of the correct answer.

## Examples

**Sample input**

```text
1
3 2
11 24 10
```

**Sample output**

```text
Case #1: 34.5
```

In this test, we can assign participants in regions to categories in $6$ possible ways:

- Assign $\{11, 24\}$ to category $1$ and $\{10\}$ to category $2$, in which case the success metric is $\frac{11 + 24}{2} + 10 = 17.5 + 10 = 27.5$.
- Assign $\{24, 10\}$ to category $1$ and $\{11\}$ to category $2$, in which case the success metric is $\frac{24 + 10}{2} + 11 = 17 + 11 = 28$.
- Assign $\{11, 10\}$ to category $1$ and $\{24\}$ to category $2$, in which case the success metric is $\frac{11 + 10}{2} + 24 = 10.5 + 24 = 34.5$.
- $3$ other ways, where assignments to category $1$ and $2$ are swapped, which does not alter the value of success metric.

So, the maximum possible value of the success metric is $34.5$.

**Additional sample input**

```text
1
5 1
6 2 5 1 9
```

**Additional sample output**

```text
Case #1: 5.0
```

In this test, there is only one category, so participants in all regions will be assigned to it. The only possible value of the success metric is the median of $\{6, 2, 5, 1, 9\}$ which is $5$.

## Constraints

- $1 \le T \le 100$.
- $1 \le N \le 10^4$.
- $1 \le M \le 10^4$.
- $1 \le M \le N$.
- $1 \le A_i \le 10^5$, for all $i$.
- Test Set 1: $0 \le N - M \le 1$.
- Test Set 2: No additional constraints.
- TensorDojo allows 2 seconds and 256 MB of memory per test. A test holds at most 65,536 bytes of input, so the largest inputs from Google are not included.
- The judge accepts numbers within an absolute or relative error of $10^{-6}$.

## Source

Google · Kick Start 2022, Round D · [Image Labeler](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/kickstart/2022/round_d/image_labeler) · [Apache License 2.0](https://github.com/google/coding-competitions-archive/blob/87385db7dbd81b281225412b8ad496334536d016/LICENSE)

The question, samples and test cases are Google's own, from its public contest archive. TensorDojo turned the page into Markdown, left out Google's run limits, set its own, and put a selection of Google's test cases into smaller files. The starters and the reference solution are new.
