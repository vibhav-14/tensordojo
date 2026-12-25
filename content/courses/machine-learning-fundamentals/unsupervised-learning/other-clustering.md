---
slug: other-clustering
title: "Hierarchical and density-based clustering"
summary: "Build a merge tree, identify density-connected groups and compare partitions with or without reference labels."
estimated_minutes: 20
prerequisites: [k-means]
problems: []
notation: [ml-linkage, ml-density-radius, ml-min-points, ml-silhouette]
---

A ranger records frog calls at listening posts along a canal. She wants to know which nearby posts might describe one continuous habitat. One colleague wants every post in a group to lie within a short walk of every other. Another wants a chain of occupied posts, allowing a long group along a bend. Both use the same distances. They disagree about what keeps a group together.

## Build a tree from the bottom up

**Agglomerative clustering** starts with one cluster for each observation. At each step merge the two clusters with the smallest dissimilarity. Write $d(C_a,C_b)$ for this dissimilarity between clusters $C_a$ and $C_b$. The definition, called a **linkage**, determines what the ranger's requirements mean. Start with all distances between one member of the first cluster and one member of the second.

- **Single linkage** takes the smallest of these distances. A single close pair can connect two large groups.
- **Complete linkage** takes the largest. A distant pair can postpone a merge even when the nearest members almost touch.
- **Average linkage** takes their arithmetic mean. Each pair across the two groups contributes once.

Record each merge and its height, the linkage value at which it occurred. The result is a **dendrogram**, a tree whose leaves represent the original posts. Trace two leaves upwards to their first common branch. Its height tells you when they first belonged to the same cluster. The horizontal space between nearby leaves has no fixed interpretation. Flipping the two branches below a merge leaves the clustering intact.

## Predict the effect of changing linkage

Take posts at canal distances $0,1,4,6$ kilometres. Use absolute differences along the canal as distances. Every linkage first joins 0 and 1 at height 1. The posts at 4 and 6 are two kilometres apart, closer than any remaining cross-group pair, so they join at height 2. For the last merge, draw a small table.

| From | To 4 | To 6 |
| --- | --- | --- |
| 0 | 4 | 6 |
| 1 | 3 | 5 |

The single-link height is 3, the complete-link height is 6 and the average-link height is $(4+6+3+5)/4=4.5$. Cut each tree just above height 4. Keep every join at or below the cut. Single linkage produces one group, while the other methods still give two. A tree lets the ranger explore many cut heights after one run. Changing linkage requires rebuilding it.

```check
question: 'At a cut height of 5, which tree still separates the two pairs?'
choices:
  - 'Single linkage'
  - 'Average linkage'
  - 'Complete linkage'
answer: 2
explanation: 'Only the complete-link merge at 6 lies above the cut. Single linkage already joined at 3 and average linkage at 4.5.'
```

Suppose we now insert a post at the midpoint of every large gap. Single linkage can connect the entire canal through a sequence of short jumps. This **chaining** property helps when there is a genuine corridor. It hurts when the intermediate posts are stray observations in otherwise empty land. Complete linkage resists chaining but can split one long habitat. Neither can undo a mistaken early merge. Equal distances can admit several choices, so record a tie policy when comparing trees across surveys.

## Ask how many points support a connection

A density-based method can require more than one short jump. In **DBSCAN**, choose a radius $\varepsilon$ and a minimum count $\mathrm{MinPts}$. The closed neighbourhood of a post includes the post itself and every post at distance at most the radius. A **core point** has at least the required count.

Connect pairs of core points within the radius. Each connected component of this core graph seeds a cluster. A non-core point within the radius of a core point is a **border point**. Attach it to one adjacent component. A non-core point with no core neighbour is **noise**. Border points cannot extend the chain. If a border point touches two components, processing order can determine which one receives it. This ambiguity leaves the core components unchanged.

Try a different transect with positions $0,1,2,3,7,8,9,14$. Set the radius to one kilometre and the minimum count to three. The posts at 1 and 2 see three posts each, including themselves. They are adjacent core points, and 0 and 3 attach at the ends. Position 8 is another core with neighbours 7 and 9. The isolated post at 14 is noise. If we counted only other posts, no location would qualify as a core under this count.

```check
question: 'Keeping the same positions and radius, what happens if the minimum count rises to four?'
choices:
  - 'The two groups survive but lose their border posts.'
  - 'All posts become noise.'
  - 'One cluster survives around position 2.'
answer: 1
explanation: 'The largest neighbourhood contains three posts. Without a core there is no cluster to retain an edge or a centre.'
```

In two dimensions the same expansion can trace a curved bank around an island. A single radius can still struggle when one habitat is sampled every few metres and another only every kilometre. One useful diagnostic is the distance to the neighbour that brings the count up to the chosen minimum. Sort those distances and inspect where they grow quickly. Check several nearby radii and map the noise posts back to the survey route. An apparent empty gap may just mark a broken recorder.

Watch what happens if two recorders occupy the same site. Under the usual row-based count each is a separate observation and each sees the other at distance zero. Installing several devices beside a single pond can therefore create an apparent core. If the intended unit is an occupied site, combine readings by site before constructing neighbourhoods. For a study of how frequently frogs call, repeated events might be exactly what the researcher wants to count.

## Evaluate what the groups preserve

Without reference labels we can examine the **silhouette** $s_i$. For a point in a non-singleton group, compare the mean distance $a$ to its other group members with the smallest mean distance $b$ to a competing group. Use $s_i=(b-a)/\max(a,b)$ when the denominator is positive. In the original two-pair partition the post at 1 has $a=1$ and $b=4$, giving $0.75$. This measures compactness relative to separation. Two winding habitats may score poorly even if the clustering matches the ranger's purpose. If excluding noise from this calculation, report the fraction excluded. Discarding all the difficult observations can make a score look excellent.

When an independent field survey supplies labels, compare **pairs** rather than group names. The adjusted Rand index (ARI) checks which pairs are grouped together and corrects for expected overlap under random assignments with fixed group sizes. For $M$ possible pairs, let $A$ count pairs together in the survey, $B$ pairs together in the clustering and $H$ pairs together in both. The chance overlap is $E=AB/M$. For a nonzero denominator,

$$
\mathrm{ARI}=\frac{H-E}{(A+B)/2-E}.
$$

Take four posts named A, B, C and D. The survey groups AB and CD. A model groups AC and BD. Of six possible pairs each partition puts two together, with no shared pair. The expected overlap is $4/6$, so the adjusted score is $-0.5$. A negative value means less agreement than this chance baseline.

```check
question: 'If we exchange the two model cluster names without moving any post, what happens to that score?'
choices:
  - 'It stays at −0.5.'
  - 'It becomes 0.'
  - 'It becomes 1.'
answer: 0
explanation: 'Renaming preserves the same pairs. Chance adjustment cannot erase their disagreement, and perfect agreement would require matching the surveyed pairs.'
```

A field decision still needs an explicit interpretation of noise. Treating every noise point as a member of one extra group counts all noise pairs together. Excluding them changes the population being evaluated. Choose and report the convention before comparing methods.
