To match riders with drivers, a city is divided into cells. With square cells, a diagonal neighbour is further away than one beside you. With hexagons, all six neighbours are equally far, so counting cells is a fair measure of distance. Uber built its open-source H3 grid on this idea. Inside the library, a cell's place on a flat grid is written as three whole numbers.

Find each rider's cell, and how many cells away it is from the driver.

## Formula

Three axes $i$, $j$ and $k$ leave the origin 120° apart. The centre of cell $(i, j, k)$ is

$$x = (i - k) - \frac{j - k}{2}, \qquad y = \frac{\sqrt{3}}{2}(j - k)$$

so the centres of neighbouring cells are exactly 1 apart. A point belongs to the cell with the **closest centre**.

One step along each of the three axes leads back to the start, so $(i, j, k)$ and $(i+1, j+1, k+1)$ are the same cell. The **normalised** name subtracts the smallest of the three numbers from all of them. No number is then negative, and at least one is 0.

The number of steps between two cells is the largest number in the normalised difference of their names.

## Input

- `riders`: the $[x, y]$ position of each rider.
- `driver`: the $[x, y]$ position of the driver.

## Output

A dictionary with two lists in the order of `riders`:

- `cells`: the normalised $[i, j, k]$ of each rider's cell.
- `steps`: the number of steps from the driver's cell to the rider's cell. It is 0 when they share a cell.

## Examples

```text
riders = [[1.1, 0.1], [-0.4, 0.9]]
driver = [0.0, 0.0]
Output: {"cells": [[1, 0, 0], [0, 1, 0]], "steps": [1, 1]}
```

The first rider is next to the centre $(1, 0)$, one step along $i$. The second is next to $(-0.5, 0.866)$, one step along $j$.

```text
riders = [[0.45, 0.9], [-0.6, -0.8]]
driver = [1.0, 0.0]
Output: {"cells": [[1, 1, 0], [0, 0, 1]], "steps": [1, 2]}
```

The driver is in cell $(1, 0, 0)$. The first rider's cell differs from it by $(0, 1, 0)$, which is one step. The second rider is next to the centre $(-0.5, -0.866)$ of cell $(0, 0, 1)$. The difference $(-1, 0, 1)$ is normalised to $(0, 1, 2)$, so it is 2 steps away.

## Constraints

- There are 0 to 2,000 riders. Coordinates are from -1,000 to 1,000.
- No point is closer than $10^{-6}$ to the border between two cells.
- The answer must match exactly.

## Source

Uber · [`coordijk.h` in H3](https://github.com/uber/h3/blob/41ee4ef6497b65bc670002cfd3b2fafdf3427a16/src/h3lib/include/coordijk.h) · [Apache License 2.0](https://github.com/uber/h3/blob/41ee4ef6497b65bc670002cfd3b2fafdf3427a16/LICENSE)

Copyright 2016-2018, 2020-2022, 2026 Uber Technologies, Inc. TensorDojo uses H3's flat hexagon coordinates without its map of the Earth or the single index number that names each real H3 cell, joins the cell lookup and the distance into one function and rounds in a different way that gives the same cells. The statement, examples and tests are new.
