A tile cache is adding a server before a busy weekend. Each physical server appears at several positions on a small ring so it can own several separate ranges. Which tiles will the new server need to fetch?

## Input

- `nodes` — IDs of the servers initially in the ring.
- `copies` — Number of virtual positions per server.
- `keys` — Integer cache keys in lookup order.
- `new_node` — ID of the server joining the ring.

## Output

Return a dictionary. `before` and `after` list the owner IDs for each input key before and after the join. `moved` lists the keys whose owners change, in input order, including repeats.

## Rules

1. Use slots 0 through 100. Moving clockwise means increasing the slot, wrapping from 100 to 0. For each server ID `node`, place one token at `(17 * node + 31 * replica) % 101` for every integer `replica` from 0 through `copies - 1`.
2. Start each lookup at `(37 * key + 11) % 101`. Stop at the first occupied slot clockwise, including the starting slot itself. If several servers share that slot, the smallest server ID owns the key. On an empty ring the owner is `-1`.
3. Look up every key. Then add all tokens of `new_node` without changing any existing positions and repeat the lookups. A change from `-1` to a server counts as a move. Equal keys represent separate lookup records.

## Examples

```text
nodes = [1, 4]
copies = 2
keys = [22, 85, 42, 57]
new_node = 2
Output: {"before": [1, 1, 4, 1], "after": [1, 2, 2, 1], "moved": [85, 42]}
```

Servers 1 and 4 start at slots 17 and 68 and also hold slots 48 and 99. The keys start at 17, 25, 50 and 100. Server 2 inserts tokens at 34 and 65, taking the lookups from 25 and 50. The last lookup still wraps to slot 17.

```text
nodes = [4]
copies = 1
keys = [57, 30]
new_node = 1
Output: {"before": [4, 4], "after": [1, 1], "moved": [57, 30]}
```

Key 57 starts at 100, while key 30 starts at 10. With only slot 68 occupied, both reach server 4. Once slot 17 is occupied, both reach server 1 first.

## Constraints

- There are 0 to 200 distinct initial IDs. The joining ID is new. All IDs and keys are integers from 0 through 1,000,000.
- There are 1 to 16 copies per server and 0 to 2,000 keys.
- All outputs must match exactly.
