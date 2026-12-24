---
slug: k-means
title: "k-means clustering"
summary: "Run Lloyd’s algorithm, diagnose poor starting centres and decide how many prototypes to keep."
estimated_minutes: 20
prerequisites: [nearest-neighbours]
problems: [kmeans-step]
notation: [ml-centroid, ml-inertia, ml-silhouette, norm-l2]
---

A ceramics workshop records the drying time of every tray in hours. The kiln controller has room for only two preset times. Each tray can use whichever preset is closer. Which two numbers would give the smallest average squared timing error? We have no labels for fast or slow trays. The groups themselves depend on where we put the presets.

## Give each row a representative

Write $\mathbf{x}^{(i)}$ for observation $i$, with one coordinate for each measurement. Choose a number of groups $K$ and give group $k$ a centre called its **centroid**, $\boldsymbol{\mu}_k$. The squared Euclidean distance to a centroid adds up squared coordinate differences. Summing the lowest such cost for each observation gives the **inertia**

$$
J=\sum_i\min_{1\leq k\leq K}\|\mathbf{x}^{(i)}-\boldsymbol{\mu}_k\|^2.
$$

Dividing by the number of rows gives the average error. Both versions prefer the same centres on a fixed dataset. Each row counts once, including repeated measurements. If one batch contributes a hundred identical trays it can move the centres much more than a single unusual tray.

The minimum in the formula hides a decision. Suppose we wrote the chosen group number next to every row. Holding those numbers still would leave us with one small problem per group. Where should we put the centre to minimise the squared distances of its members? Conversely, holding the centres still makes each group number easy to choose. Lloyd's algorithm alternates these two operations.

## Work through two passes

Try drying times $2,3,4,8,11,14$ and initial centres $2,4$. Use the earlier centre on a tie. In the **assignment step** compare each tray against the same two presets. The first boundary lies halfway between them at 3. The first group gets $2,3$ and the second gets $4,8,11,14$. The starting cost is

$$
0+1+0+16+49+100=166.
$$

In the **update step** take the mean in each group. The new centres are $2.5$ and $9.25$. The boundary shifts to $5.875$. We can already see that the tray taking four hours will switch groups on the next assignment. Recording that switch now would mix results from different passes. An implementation that reports one complete iteration should say which assignments it returns.

```check
question: 'Which centres should the second assignment use for the eight-hour tray?'
choices:
  - '2 and 4'
  - '2.5 and 9.25'
  - '3 and 11'
answer: 1
explanation: 'Both new means are ready before the second assignment. The first pair is stale and the last pair only becomes available after the second update.'
```

The second assignment gives $2,3,4$ and $8,11,14$. Updating moves the centres to 3 and 11. Their boundary at 7 leaves the groups unchanged. The final cost is $1+0+1+9+0+9=20$. As a check, the three slower trays contribute eighteen of those twenty units. If the slower trays need tighter timing, this aggregate number may hide a practical problem.

## Explain why the cost falls

For a nonempty set of rows $C$, let $\bar{\mathbf{x}}$ be their mean and $\mathbf{u}$ a proposed centre. Split each difference into the deviation from the mean and the displacement of the mean from the proposed centre. On expanding the squares, the cross terms sum to zero because deviations from the mean sum to zero. This gives

$$
\sum_{i\in C}\|\mathbf{x}^{(i)}-\mathbf{u}\|^2
=\sum_{i\in C}\|\mathbf{x}^{(i)}-\bar{\mathbf{x}}\|^2
+|C|\|\mathbf{u}-\bar{\mathbf{x}}\|^2.
$$

Only the last term can change when the centre moves. The mean makes it zero. Each assignment also chooses the lowest available cost for every point. This is **block coordinate descent** on the cost with explicit assignments, optimising one block of choices at a time. An empty group contributes zero regardless of its centre. The accompanying problem keeps that centre fixed. Some implementations move it to a poorly represented observation before the next assignment.

The cost cannot fall below zero. With deterministic tie handling and fixed empty centres the finite choices of assignment settle, but a stable solution may be poor. Consider times $1,3,5,7,10$ and two centres. Groups $1,3$ and $5,7,10$ have means $2$ and $22/3$, boundary $14/3$, and total cost $44/3$. Groups $1,3,5$ and $7,10$ have means 3 and 8.5, boundary 5.75, and cost 12.5. Both partitions reproduce themselves on reassignment. Only the latter wins this comparison.

```check
question: 'What does a pass with unchanged assignments and unchanged centres establish?'
choices:
  - 'The current solution is stable under these updates.'
  - 'The global minimum has been proved.'
  - 'Every group has the same spread.'
answer: 0
explanation: 'The update rules reproduce the current state. Different stable partitions can have different costs, and the timing example has unequal group spreads.'
```

Try checking a proposed solution with a pencil before running the algorithm. Draw the two means on a number line and mark their midpoint. If a tray on the left belongs to the right group, compare its squared costs under both centres. A strict improvement proves that the assignment is stale. Then compute the mean of each assigned set. A mismatch there reveals a stale update. These two checks catch different implementation errors. They also work in several dimensions if you replace the midpoint with the perpendicular bisector of the line between the means.

A practical stopping rule compares the largest centre displacement with a tolerance measured in the scaled coordinates. Put an iteration limit on the fit as well. If the limit is reached, log that fact, since the returned assignments may still change on another pass.

## Choose a start and a group count

A bad start can spend several centres on one region. **k-means++** chooses the first row uniformly, then repeatedly samples another row with probability proportional to its squared distance from the closest centre already selected. Candidates at distances one and three have relative chances one to nine. Stop seeding distinct locations if every distance is zero. Run several starts with recorded seeds and keep the lowest final inertia for a fixed group count.

Adding centres can only improve or preserve the best attainable training cost. We could always copy an existing centre. Inspect an **elbow plot** for the point where another centre buys little improvement. If the curve bends gradually, compare the operational cost of a preset with the error it removes. A run with higher cost after adding a centre is a reason to revisit the initialisations.

A different diagnostic compares the groupings themselves. For a point $i$ in a group of at least two, let $a$ be its mean distance to the other members. Let $b$ be the smallest mean distance to an entire competing group. The **silhouette** $s_i=(b-a)/\max(a,b)$ approaches one for a well-separated point. Use zero for a singleton or a zero denominator, and compare partitions with at least two groups. In the final drying groups the three-hour tray has $a=1$ and $b=8$, giving $0.875$. Average over points and inspect low scores individually.

```check
question: 'Suppose a tray has mean distance 6 to its own peers and 4 to the closest competing group. What is its silhouette?'
choices:
  - 'One third'
  - 'Minus one half'
  - 'Minus one third'
answer: 2
explanation: 'Subtract six from four and divide by six. Reversing the subtraction flips the sign, while dividing by the smaller distance gives minus one half.'
```

## Check the geometry before deploying

Adding weight in grams beside time in hours can let weight dominate every distance. Pick scales according to what an error costs, fit any standardisation on the training set and transform future rows the same way. Nearest-centre regions have flat boundaries. Compact, roughly spherical groups suit this geometry. A long curved band may be chopped into several pieces even if it comes from one physical process.

Replacing each row with the index of its centroid is **vector quantisation**. The controller stores a small table of representative values and one index per tray. On a fresh batch, translate each index back to its representative, measure reconstruction error and check the worst misses. That last step tests the actual purpose of the grouping.
