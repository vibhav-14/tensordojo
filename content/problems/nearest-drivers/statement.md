A dispatch service keeps available drivers in a grid so a pickup search can visit nearby cells first. Given one rider and a snapshot of driver locations, return the closest available drivers. This exercise uses a flat map in metres, where straight-line distance is the ranking metric.

## Formula

1. Discard unavailable drivers. Index each remaining driver by the cell `(x // cell_size, y // cell_size)`, using floor division. Index the rider the same way. Floor division puts coordinate `-1` in cell `-1` when the cell size is `10`.
2. Let `cx, cy` be the rider's cell indices and `ix, iy` a driver cell's indices. A cell's ring number is $\max(\lvert ix-cx\rvert,\lvert iy-cy\rvert)$. Ring 0 is the rider's cell, and ring 1 surrounds it with up to eight neighbouring cells. Visit occupied rings in increasing number. You can skip empty rings without iterating through their cells.
3. Compare drivers in the visited rings by their squared distances `(x - rider_x)**2 + (y - rider_y)**2`, using the smaller id when squared distances match. A rider near a cell boundary can have a closer driver in the next ring, so reaching `k` candidates alone does not end the search.
4. After completing ring `r`, the visited square has metre bounds `left = (cx-r)*cell_size`, `right = (cx+r+1)*cell_size`, `bottom = (cy-r)*cell_size` and `top = (cy+r+1)*cell_size`. The $\min$ of the rider's distances to the four sides is a lower bound on the distance to any unvisited driver. You may stop if you have `k` candidates and the square of that bound is **strictly greater** than the worst retained squared distance. Equality can still hide a smaller id. Searching all occupied rings is also correct.

## Input

- `drivers` is an array of records with keys `id` (a unique integer), `x` and `y` (integer metres), and `available` (a boolean).
- `rider_x` and `rider_y` are the rider's integer coordinates in metres.
- `cell_size` is the side length of one square cell in metres.
- `k` is the maximum number of ids to return.

## Output

Return a list of at most `k` driver ids. Sort by increasing squared distance and then increasing id. If fewer than `k` drivers are available, return all available ids in that order.

## Examples

Input:

~~~python
drivers = [
    {"id": 4, "x": 1, "y": 3, "available": True},
    {"id": 8, "x": 10, "y": 4, "available": True},
    {"id": 13, "x": 9, "y": 4, "available": False},
    {"id": 5, "x": 4, "y": 4, "available": True},
]
rider_x = 9
rider_y = 4
cell_size = 10
k = 2
~~~

Output: `[8, 5]`

Driver 8 is in the next cell but just one metre away. Driver 13 is unavailable and cannot be picked.

Input:

~~~python
drivers = [
    {"id": 81, "x": 0, "y": 2, "available": True},
    {"id": 7, "x": 2, "y": 0, "available": True},
    {"id": 32, "x": 0, "y": 0, "available": True},
]
rider_x = 0
rider_y = 0
cell_size = 3
k = 2
~~~

Output: `[32, 7]`

Driver 32 is at the rider's position. Drivers 7 and 81 tie on distance, and 7 wins the last slot.

## Constraints

- There are 0 to 2,000 driver records. Driver ids are distinct integers between 0 and 1,000,000,000.
- Each position coordinate is an integer between -1,000,000 and 1,000,000 metres. Drivers can share a position.
- `cell_size` is an integer between 1 and 10,000 metres. `k` is an integer between 0 and 2,000 and may exceed the driver count.
- If `k` is zero or no drivers are available, return an empty list.
- Compare distances with integer arithmetic. The selected ids and their order must match exactly.
