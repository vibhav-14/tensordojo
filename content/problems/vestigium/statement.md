Vestigium means "trace" in Latin. In this problem we work with Latin squares and matrix traces.

The *trace* of a square matrix is the sum of the values on the main diagonal (which runs from the upper left to the lower right).

An $N$-by-$N$ square matrix is a *Latin square* if each cell contains one of $N$ different values, and no value is repeated within a row or a column. In this problem, we will deal only with "natural Latin squares" in which the $N$ values are the integers between 1 and $N$.

Given a matrix that contains only integers between 1 and $N$, we want to compute its trace and check whether it is a natural Latin square. To give some additional information, instead of simply telling us whether the matrix is a natural Latin square or not, please compute the number of rows and the number of columns that contain repeated values.

## Input

The first line of the input gives the number of test cases, $T$. $T$ test cases follow. Each starts with a line containing a single integer $N$: the size of the matrix to explore. Then, $N$ lines follow. The i-th of these lines contains $N$ integers $M_{i,1}$, $M_{i,2}$ ..., $M_{i,N}$. $M_{i,j}$ is the integer in the i-th row and j-th column of the matrix.

## Output

For each test case, output one line containing `Case #x: k r c`, where `x` is the test case number (starting from 1), `k` is the trace of the matrix, `r` is the number of rows of the matrix that contain repeated elements, and `c` is the number of columns of the matrix that contain repeated elements.

## Examples

**Sample input**

```text
3
4
1 2 3 4
2 1 4 3
3 4 1 2
4 3 2 1
4
2 2 2 2
2 3 2 3
2 2 2 3
2 2 2 2
3
2 1 3
1 3 2
1 2 3
```

**Sample output**

```text
Case #1: 4 0 0
Case #2: 9 4 4
Case #3: 8 0 2
```

In Sample Case #1, the input is a natural Latin square, which means no row or column has repeated elements. All four values in the main diagonal are 1, and so the trace (their sum) is 4.

In Sample Case #2, all rows and columns have repeated elements. Notice that each row or column with repeated elements is counted only once regardless of the number of elements that are repeated or how often they are repeated within the row or column. In addition, notice that some integers in the range 1 through $N$ may be absent from the input.

In Sample Case #3, the leftmost and rightmost columns have repeated elements.

## Constraints

- $1 \le T \le 100$.
- $2 \le N \le 100$.
- $1 \le M_{i,j} \le N$, for all $i, j$.
- TensorDojo allows 2 seconds and 256 MB of memory per test. A test holds at most 65,536 bytes of input, so the largest inputs from Google are not included.
- The judge compares the words and numbers in your output exactly and ignores extra whitespace.

## Source

Google · Code Jam 2020, Qualification Round · [Vestigium](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/codejam/2020/qualification_round/vestigium) · [Apache License 2.0](https://github.com/google/coding-competitions-archive/blob/87385db7dbd81b281225412b8ad496334536d016/LICENSE)

The question, samples and most test cases are Google's own, from its public contest archive. TensorDojo converted the page to Markdown, replaced the contest's run limits with its own and grouped archived cases into smaller tests. One large hidden test is new because Google's large inputs do not fit. The starters and the reference solution are new.
