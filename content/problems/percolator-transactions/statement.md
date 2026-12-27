What happens if two clients try to write the same key at the same time? Google's Percolator answers this on top of a plain key-value store, and TiKV follows its design. Transactions promise **snapshot isolation**: a client reads from the database as if it were frozen in time at the start of the transaction, and either all of a transaction is written or none of it is.

A transaction gets a start timestamp, reads what it needs and collects its writes in memory. Then it writes in two phases:

1. **Prewrite** locks every key and stores the new values, which nobody can read yet.
2. **Commit** gets a commit timestamp, makes the values visible from that time on, and removes the locks.

If a prewrite fails, the client calls **rollback** and can start again with a new timestamp.

Implement the server. It keeps three things for each key: a lock, the values by start timestamp, and a history of **records** by timestamp. A record says either that the transaction with some start timestamp was committed, or that it was rolled back.

## Input

- `commands`: dictionaries in the order they arrive. The database is empty at the beginning.

| `op` | Other entries |
| --- | --- |
| `"get"` | `key` and `ts`, the start timestamp of the reader |
| `"prewrite"` | `start_ts` and `writes`, a list of `[key, value]`; a value of `None` deletes the key |
| `"commit"` | `start_ts`, `commit_ts` and `keys` |
| `"rollback"` | `start_ts` and `keys` |

A transaction is identified by its start timestamp.

## Output

A list with one result per command: an integer for a `get` that finds a value, and otherwise one of the strings below.

## Rules

- **get.** If the key is locked by a transaction that started at or before `ts`, the result is `"locked"`, because that transaction might commit a value the reader should see. Otherwise, find the most recent **commit** record with a timestamp of at most `ts`, and return the value which that transaction stored. The result is `"missing"` if there is no such record or the transaction deleted the key.
- **prewrite.** Go through the keys in the given order and stop at the first problem. If the key has any record, a commit or a rollback, with a timestamp at or after `start_ts`, the result is `"conflict"`. Otherwise, if any transaction has locked the key, the result is `"locked"`. If there is no problem with any key, lock all of them, store the values and return `"ok"`.
- **commit.** Every key must either be locked by this transaction or already have its commit record. If so, add a commit record at `commit_ts` to each key that is still locked, remove those locks and return `"ok"`. If not, the result is `"failed"`.
- **rollback.** If any of the keys has a commit record of this transaction, the result is `"failed"`. Otherwise, remove this transaction's lock and value from each key that has them, add a rollback record at `start_ts` to **every** key, and return `"ok"`. A lock of another transaction stays.

A command with the result `"conflict"`, `"locked"` or `"failed"` changes nothing, for any of its keys.

The rollback record matters. A network can deliver a prewrite after the rollback of its transaction. The record makes it fail, so it cannot leave locks behind that nobody will remove.

## Examples

```text
commands = [
  {"op": "prewrite", "start_ts": 10, "writes": [["a", 7]]},
  {"op": "get", "key": "a", "ts": 12},
  {"op": "get", "key": "a", "ts": 5},
  {"op": "commit", "start_ts": 10, "commit_ts": 15, "keys": ["a"]},
  {"op": "get", "key": "a", "ts": 14},
  {"op": "get", "key": "a", "ts": 15},
]
Output: ["ok", "locked", "missing", "ok", "missing", 7]
```

The transaction that starts at 10 writes `a`. A reader at 12 must wait for the lock. A reader at 5 is older than the transaction, so the lock does not concern it. After the commit at 15, readers from 15 on see the value.

```text
commands = [
  {"op": "prewrite", "start_ts": 1, "writes": [["a", 5]]},
  {"op": "prewrite", "start_ts": 2, "writes": [["a", 6]]},
  {"op": "rollback", "start_ts": 2, "keys": ["a"]},
  {"op": "commit", "start_ts": 1, "commit_ts": 3, "keys": ["a"]},
  {"op": "prewrite", "start_ts": 4, "writes": [["a", 6]]},
  {"op": "commit", "start_ts": 4, "commit_ts": 5, "keys": ["a"]},
  {"op": "get", "key": "a", "ts": 6},
]
Output: ["ok", "locked", "ok", "ok", "ok", "ok", 6]
```

Transactions 1 and 2 both want `a`. The second finds the lock and is rolled back. Its prewrite would now fail even after transaction 1 commits at 3, because `a` has two records from 2 on: its own rollback at 2, and the commit at 3. A new attempt with the start timestamp 4 works.

## Constraints

- 1 to 2,000 commands. Keys are short strings, and values and timestamps are integers from 0 to $10^9$.
- The keys within one command are different. There is at least one.
- Every start and commit timestamp belongs to one transaction only, and `commit_ts` is greater than `start_ts`. If a commit is repeated, it has the same `commit_ts`. A `get` can use any timestamp.
- A transaction sends at most one prewrite, but it can commit or roll back its keys in several commands.
- The answer must match exactly.

## Source

PingCAP · [Project 4: Transactions, from the TinyKV course](https://github.com/talent-plan/tinykv/blob/cf7ed8da34fea520c7e2f909e23bd5c27414961a/doc/project4-Transaction.md) · [Apache License 2.0](https://github.com/talent-plan/tinykv/blob/cf7ed8da34fea520c7e2f909e23bd5c27414961a/LICENSE)

Copyright 2022 PingCAP, Inc. The introduction, the protocol and the hints about each request are adapted from the course, where you build this in Go as part of a real server. TensorDojo leaves out primary keys, timeouts and scans, sends the commands one at a time, and fixes the order of the checks. A commit without a prewrite fails here, as the course's text says, although one of the course's tests accepts it. Two of the tests use data from the course's tests, and the examples and other tests are new.
