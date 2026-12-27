Jemma is competing in a robotics competition. The challenge for today is to build a robot that can navigate around a hole in the arena.

The arena is a grid of squares containing $W$ columns (numbered 1 to $W$ from left to right) and $H$ rows (numbered 1 to $H$ from top to bottom). The square in the x-th column and y-th row is denoted (x, y). The robot begins in the top left square (1,1) and must navigate to the bottom right square ($W$, $H$).

A rectangular subgrid of squares has been cut out of the grid. More specifically, all the squares that are in the rectangle with top-left square ($L$, $U$) and bottom-right square ($R$, $D$) have been removed.

Jemma did not have much time to program her robot, so it follows a very simple algorithm:

- If the robot is in the rightmost column, it will always move to the square directly below it. Otherwise,
- If the robot is in the bottommost row, it will always move to the square directly right of it. Otherwise,
- The robot will randomly choose to either move to the square directly to the right, or to the square directly below it with equal probability.

Jemma passes the challenge if her robot avoids falling into the hole and makes it to the square ($W$, $H$). What is the probability she passes the challenge?

## Input

The first line of the input gives the number of test cases, $T$. $T$ test cases follow. Each test case consists of a single line containing $W$, $H$, $L$, $U$, $R$ and $D$.

## Output

For each test case, output one line containing `Case #x: y`, where `x` is the test case number (starting from 1) and `y` is a real number between 0 and 1 inclusive, the probability that Jemma passes the challenge.

`y` will be considered correct if it is within an absolute or relative error of $10^{-5}$ of the correct answer.

## Examples

**Sample input**

```text
4
3 3 2 2 2 2
5 3 1 2 4 2
1 10 1 3 1 5
6 4 1 3 3 4
```

**Sample output**

```text
Case #1: 0.5
Case #2: 0.0625
Case #3: 0.0
Case #4: 0.3125
```

## Constraints

- $1 \le T \le 100$.
- $1 \le U \le D \le H$.
- $1 \le L \le R \le W$.
- Neither the top-left nor bottom-right squares will be missing.
- Test Set 1: $1 \le W \le 300$ and $1 \le H \le 300$.
- Test Set 2: $1 \le W \le 10^5$ and $1 \le H \le 10^5$.
- TensorDojo allows 3 seconds and 256 MB of memory per test.
- The judge accepts numbers within an absolute or relative error of $10^{-5}$.

## Source

Google · Kick Start 2020, Round B · [Wandering Robot](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/kickstart/2020/round_b/wandering_robot) · [Apache License 2.0](https://github.com/google/coding-competitions-archive/blob/87385db7dbd81b281225412b8ad496334536d016/LICENSE)

The question, samples and test cases are Google's own, from its public contest archive. TensorDojo turned the page into Markdown, left out Google's run limits, set its own, and put a selection of Google's test cases into smaller files. The starters and the reference solution are new.
