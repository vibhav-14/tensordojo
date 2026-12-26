Cities along a straight road are numbered from 1 in order. Each of $N$ GBuses serves every city in an interval $[A_i, B_i]$, including both endpoints. For each of $P$ city numbers, count how many GBuses serve that city. Count each bus separately, even when two routes coincide.

## Input

Read $T$, the number of test cases, from the first line. A blank line separates consecutive test cases. Each case contains the following lines in order.

1. One integer $N$, the number of buses.
2. The $2N$ integers $A_1, B_1, A_2, B_2, \ldots, A_N, B_N$ separated by spaces.
3. One integer $P$, the number of queries.
4. Then $P$ lines with one city number $C_i$ per line.

## Output

Print one line per case in the form `Case #x: y`, where `x` is the case number starting at 1 and `y` is the list of $P$ space-separated counts in query order. Include an answer for every occurrence of a repeated city.

## Examples

**Official sample input**

```
2
4
15 25 30 35 45 50 10 20
2
15
25

10
10 15 5 12 40 55 1 10 25 35 45 50 20 28 27 35 15 40 4 5
3
5
10
27
```

**Official sample output**

```
Case #1: 2 1
Case #2: 3 3 4
```

In the first case, buses 1 and 4 serve city 15. Only bus 1 serves city 25, its last stop.

**Additional input**

```
1
2
3 7 7 12
3
7
1
12
```

**Output**

```
Case #1: 2 0 1
```

City 7 is the last stop of the first bus and the first stop of the second. Neither bus reaches city 1.

## Constraints

- $1 \le T \le 10$.
- Test set 1 has $1 \le N, P \le 50$ and city numbers from 1 to 500.
- Test set 2 has $1 \le N, P \le 500$ and city numbers from 1 to 5000.
- Each route has $A_i \le B_i$.
- TensorDojo allows 2 seconds, 256 MB of memory and 65,536 bytes of input per run. The judge compares tokens exactly and ignores extra whitespace.

## Source

Google Kick Start 2022, Coding Practice with Kick Start Session #3 · [GBus count](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/kickstart/2022/coding_practice_with_kick_start_session_3/gbus_count) · [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)

**Changes from Google's publication.** TensorDojo reworded the statement, retained the official sample and added a second example, starters, a reference solution and tests. The execution limits and token checker are specific to TensorDojo.
