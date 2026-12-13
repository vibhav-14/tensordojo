A warm-up for problems that read standard input and write standard output. Your program receives a list of integer pairs and prints the sum of each pair, one per line.

This is a whole program, not a function: read everything from stdin and print the answers to stdout.

## Input

- The first line holds one integer $n$, the number of pairs.
- Each of the next $n$ lines holds two integers $a$ and $b$ separated by a single space.

## Output

Print $n$ lines. Line $i$ holds $a_i + b_i$.

## Examples

**Example 1**

```
Input:
3
1 2
10 -4
0 0

Output:
3
6
0
```

**Example 2**

```
Input:
1
1000000000000000000 1000000000000000000

Output:
2000000000000000000
```

The sum does not fit in a 32-bit integer. In C++ use `long long`.

## Constraints

- $1 \le n \le 1000$.
- $-10^{18} \le a, b \le 10^{18}$, so every sum fits in a signed 64-bit integer.
- Output is compared token by token: extra spaces and blank lines do not matter, but every number must be printed exactly.
- Time limit 2 seconds and memory limit 256 MB per test.
