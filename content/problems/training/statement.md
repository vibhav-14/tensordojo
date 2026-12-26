You coach a school football team. Choose exactly $P$ of the $N$ students so that everyone on the team has the same skill rating. In one hour of individual coaching, you can raise one student's rating by one point. You can coach the same student repeatedly. Ratings can only increase.

Find the minimum total number of coaching hours needed to form such a team.

## Formula

If the selected students have ratings $s_1,\ldots,s_P$ and the final rating is $h$, then $h$ must be at least as high as every selected rating. The total time in hours is

$$
\sum_{i=1}^{P} (h-s_i).
$$

## Input

The first line contains the number of cases $T$. Each case occupies two lines.

- The first gives $N$ and $P$, the number of students and the required team size.
- The second gives $N$ space-separated integers. The value $S_i$ is student $i$'s initial rating.

## Output

Print one line per case in the form `Case #x: y`, where `x` counts cases from 1 and `y` is the minimum number of hours.

## Examples

**Google's sample input**

```text
3
4 3
3 1 9 100
6 2
5 5 1 2 3 4
5 5
7 7 1 7 7
```

**Sample output**

```text
Case #1: 14
Case #2: 0
Case #3: 6
```

In the first case, train the students rated 3 and 1 up to 9. They need 6 and 8 hours respectively. Including the student rated 100 would cost more, since both teammates would have to reach 100.

In the second case, the two students rated 5 can play immediately. In the third, all five students must play, so the student rated 1 needs six hours to reach 7.

## Constraints

- $1 \le T \le 100$ and $1 \le S_i \le 10{,}000$.
- $2 \le P \le N \le 10{,}000$ here. Google allowed up to 1,000 students in the first test set and 100,000 in the second. The local cap keeps a single case within the input budget.
- TensorDojo allows 2 seconds, 256 MB of memory and 65,536 bytes of input per run. The judge compares output exactly after normalising line endings and trailing whitespace.

## Source

Google Kick Start 2019, Round A · [Training](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/kickstart/2019/round_a/training) · [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)

**Changes from Google's publication.** TensorDojo rewrote the statement and explanations, kept the original sample, added practice tests and applied the local judge limits above.
