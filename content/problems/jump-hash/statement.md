Data is split over a number of servers, or buckets. With `key % buckets`, adding one bucket moves almost every key. Consistent hashing moves only the keys the new bucket needs. The usual way keeps a ring of server positions in memory. Jump consistent hash, which comes from Google and is part of its Guava library, needs no such table: it works out each answer with a few multiplications.

It pictures the buckets being added one at a time. When bucket $n$ is added (counting from 0), a key moves there with chance $1/(n + 1)$. Instead of checking every step, the algorithm jumps straight to the next bucket the key would move to.

Return the bucket of each key.

## Formula

Each key has its own chain of random-looking numbers. It starts with $s$ equal to the key, and each step is

$$s \leftarrow (2862933555777941757 \cdot s + 1) \bmod 2^{64}$$

Turn the new $s$ into a fraction $r$, with $0 < r \le 1$:

$$r = \frac{\lfloor s / 2^{33} \rfloor + 1}{2^{31}}$$

From bucket $b$, the next jump lands on bucket

$$\left\lfloor \frac{b + 1}{r} \right\rfloor$$

## Input

- `keys`: the keys to place.
- `buckets`: the number of buckets.

## Output

A list with the bucket of each key, in input order.

## Rules

For each key, start in bucket 0 and repeat:

1. Take one step of the chain and compute $r$ and the next jump.
2. If the jump lands on a bucket below `buckets`, move there and continue.
3. Otherwise stop. The key stays in the bucket it is in.

## Examples

```text
keys = [1, 2, 3, 4, 5, 6]
buckets = 3
Output: [0, 0, 2, 1, 1, 2]
```

Key 3 starts in bucket 0. Its first step gives $r \approx 0.4656$ and jumps to $\lfloor 1 / 0.4656 \rfloor = 2$. The second gives $r \approx 0.9127$ and $\lfloor 3 / 0.9127 \rfloor = 3$. That is not below 3, so the key stays in bucket 2.

```text
keys = [1, 2, 3, 4, 5, 6]
buckets = 4
Output: [0, 3, 3, 1, 1, 2]
```

These are the same keys with one more bucket. Keys 2 and 3 move to the new bucket 3 and the rest stay. A key never moves between two old buckets.

## Constraints

- Up to 1,000 keys, each from 0 to $2^{53} - 1$. Keys may repeat.
- `buckets` is from 1 to 100,000. With one bucket, every answer is 0.
- $s$ must wrap at $2^{64}$ exactly. Python's own integers do this with `% 2**64`; ordinary floats lose digits.
- The answer must match exactly.

## Source

Google · [`Hashing.consistentHash` in Guava](https://github.com/google/guava/blob/8828ed0cfa6f7c2b396982d87648854f5e8fc7a1/guava/src/com/google/common/hash/Hashing.java#L660) · [Apache License 2.0](https://github.com/google/guava/blob/8828ed0cfa6f7c2b396982d87648854f5e8fc7a1/LICENSE)

Copyright (C) 2011 The Guava Authors. TensorDojo places a list of keys in one call and divides whole numbers instead of floats, which also avoids an integer overflow that affects about one step in two billion. The statement, examples and tests are new. The method is described in [A Fast, Minimal Memory, Consistent Hash Algorithm](https://arxiv.org/abs/1406.2294) by John Lamping and Eric Veach.
