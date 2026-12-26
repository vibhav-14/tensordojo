You have been hired recently as the Chief Decision Maker (CDM) at a famous parcel delivery company, congratulations! Customers love speedy deliveries of their parcels and you have decided to decrease the time it takes to deliver parcels around the world to win customers. You have introduced this idea to the authorities and they have allocated you enough budget to build at most one new delivery office.

The world can be divided into an $R \times C$ grid of squares. Each square either contains a delivery office or is empty. You may pick a grid square that does not already contain a delivery office and build a new delivery office there.

The delivery time of a parcel to a square is $0$ if that square contains a delivery office. Otherwise, it is defined as the minimum Manhattan distance between that square and any other square containing a delivery office. The overall delivery time is the maximum of delivery times of all the squares. What is the minimum overall delivery time you can obtain by building at most one new delivery office?

Note: The Manhattan distance between two squares $(r_1,c_1)$ and $(r_2,c_2)$ is defined as $|r_1 - r_2| + |c_1 - c_2|$, where $|x|$ denotes the absolute value of $x$.

## Input

The first line of the input gives the number of test cases, $T$. $T$ test cases follow. The first line of each test case contains the number of rows $R$ and number of columns $C$ of the grid. Each of the next $R$ lines contains a string of $C$ characters, where each character is either $0$ or $1$. $0$ denotes the absence of a delivery office and $1$ denotes the presence of a delivery office in that square.

## Output

For each test case, output one line containing `Case #x: y`, where $x$ is the test case number (starting from 1) and $y$ is the minimum overall delivery time you can obtain after adding at most one additional delivery office.

## Examples

**Sample input**

```text
3
3 3
101
000
101
1 2
11
5 5
10001
00000
00000
00000
10001
```

**Sample output**

```text
Case #1: 1
Case #2: 0
Case #3: 2
```

In Sample Case #1, you get a minimum overall delivery time of $1$ by building a new delivery office in any one of the five squares without a delivery office.

In Sample Case #2, all the squares already have a delivery office and so the minimum overall delivery time is $0$. Note that, in this case, you do not need to build an additional delivery office.

In Sample Case #3, to get a minimum overall delivery time of $2$, you can build a new delivery office in any of these squares: $(2, 3), (3, 2), (3, 3), (3, 4)$ or $(4, 3)$. Any other possibility results in a higher overall delivery time than $2$.

## Constraints

- $1 \le T \le 100$.
- There is at least one delivery office in the initial grid.
- Test Set 1: $1 \le R \le 10$. $1 \le C \le 10$.
- Test Set 2: $1 \le R \le 250$. $1 \le C \le 250$.
- TensorDojo allows 2 seconds and 256 MB of memory per test. A test holds at most 65,536 bytes of input, so the largest inputs from Google are not included.
- The judge compares the words and numbers in your output exactly and ignores extra whitespace.

## Source

Google · Kick Start 2022, Coding Practice with Kick Start Session #2 · [Parcels](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/kickstart/2022/coding_practice_with_kick_start_session_2/parcels) · [Apache License 2.0](https://github.com/google/coding-competitions-archive/blob/87385db7dbd81b281225412b8ad496334536d016/LICENSE)

The question, samples and test cases are Google's own, from its public contest archive. TensorDojo turned the page into Markdown, left out Google's run limits, set its own, and put a selection of Google's test cases into smaller files. The starters and the reference solution are new.
