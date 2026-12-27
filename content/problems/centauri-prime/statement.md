Alice and Bob are playing the game called Centauri Prime. Centauri Prime represents a planet which is split into several independent kingdoms. Before they start playing the game, they have to choose rulers for each kingdom. Alice and Bob mutually decided to distribute kingdoms based on the letter the kingdom's name ended with. Alice loves vowels and decided to rule kingdoms whose names ended in a vowel. Bob loves consonants and decided to rule kingdoms whose names ended in a consonant. Both of them do not like the letter '`y`'(case insensitive) and thus, all kingdoms whose names ended in the letter '`y`' are left without a ruler. Can you write a program that will determine the rulers of several kingdoms, given the kingdoms' names?

## Input

The first line of the input gives the number of test cases, $T$. $T$ lines follow, each one containing the name of one kingdom. Kingdom names will consist of only lower case English letters, starting with a capital letter. There will be no other characters on any line, and no empty lines.
List of vowels for this problem is `['A', 'E', 'I', 'O', 'U', 'a', 'e', 'i', 'o', 'u']`.

## Output

For each test case, output one line containing `Case #x: K is ruled by Y.`, where $x$ is the case number (starting from 1), $K$ is the kingdom name, and $Y$ is either `Alice`, `Bob` or `nobody`.

Be careful with capitalization and the terminating period. Your output must be in exactly this format. See the examples below.

## Examples

**Sample input**

```text
3
Mollaristan
Auritania
Zizily
```

**Sample output**

```text
Case #1: Mollaristan is ruled by Bob.
Case #2: Auritania is ruled by Alice.
Case #3: Zizily is ruled by nobody.
```

In Sample Case #1, the name of the kingdom ends with '`n`' which is a consonant and thus, it is ruled by Bob.

In Sample Case #2, the name of the kingdom ends with an '`a`' which is a vowel and thus, it is ruled by Alice.

In Sample Case #3, the name of the kingdom ends with '`y`' which is not liked by both of them and thus, it is ruled by nobody.

## Constraints

- $1 \le T \le 300$.
- Test Set 1: Each kingdom name will have between $3$ and $20$ letters.
- Test Set 2: Each kingdom name will have at most $100$ letters.
- TensorDojo allows 2 seconds and 256 MB of memory per test.
- The judge compares the words and numbers in your output exactly and ignores extra whitespace.

## Source

Google · Kick Start 2022, Coding Practice with Kick Start Session #1 · [Centauri Prime](https://github.com/google/coding-competitions-archive/tree/87385db7dbd81b281225412b8ad496334536d016/kickstart/2022/coding_practice_with_kick_start_session_1/centauri_prime) · [Apache License 2.0](https://github.com/google/coding-competitions-archive/blob/87385db7dbd81b281225412b8ad496334536d016/LICENSE)

The question, samples and test cases are Google's own, from its public contest archive. TensorDojo turned the page into Markdown, left out Google's run limits, set its own, and put a selection of Google's test cases into smaller files. The starters and the reference solution are new.
