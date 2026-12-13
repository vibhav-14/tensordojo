A log file often repeats the same line many times. Your program reads a list of lines and prints how many different lines it contains.

Two lines are the same only if they are equal character for character: case and inner spaces count.

## Input

- The first line holds one integer $n$, the number of lines that follow.
- Each of the next $n$ lines is a non-empty string of printable ASCII characters. A line never starts or ends with a space, but may contain spaces inside.

## Output

Print one integer: the number of distinct lines among the $n$ lines.

## Examples

**Example 1**

```
Input:
4
apple
banana
apple
cherry

Output:
3
```

`apple` appears twice, so there are three different lines.

**Example 2**

```
Input:
3
Hello world
hello world
Hello  world

Output:
3
```

The lines differ in case or in the number of spaces, so all three are distinct.

## Constraints

- $1 \le n \le 1000$, and each line has at most 100 characters.
- Read whole lines: splitting on whitespace would merge `Hello world` with `Hello  world`.
- Output is compared exactly, ignoring only trailing whitespace and the final newline.
- Time limit 2 seconds and memory limit 256 MB per test.
