---
slug: nonlinear-dimensionality-reduction
title: "Visualising high-dimensional data"
summary: "Contrast random projections with neighbourhood maps and check what survives a projection to two dimensions."
estimated_minutes: 25
prerequisites: [other-clustering, mathematics-for-machine-learning/principal-component-analysis, mathematics-for-machine-learning/kl-divergence]
problems: []
labs: [pca-projector]
notation: [ml-neighbour-probability, ml-embedding-affinity, kl-divergence, expectation, norm-l2]
---

A museum records hundreds of light intensities for each fabric sample, one per wavelength. A curator wants a map of similar dyes. A two-dimensional plot suggests three islands with a dramatic empty channel between two of them. Is that evidence for three dye recipes? To answer, first find out what the map was asked to preserve.

## Decide which information can be lost

A spectrum has as many coordinates as the instrument has channels. Some coordinates may move together because the same physical process affects a band of wavelengths. Imagine changing only dye concentration and time in sunlight. The resulting spectra might trace a curved sheet through the space of all possible measurements. The **manifold hypothesis** suggests that observations can be concentrated near such a lower-dimensional structure. Measurement noise can blur the sheet. A small number of controls need not produce a flat surface.

Principal component analysis (PCA) centres each feature by subtracting its mean across observations and finds perpendicular linear directions of greatest variance. Plotting two principal coordinates can give a useful first view. If a sheet folds back near itself, projection can superimpose parts of the sheet that are far apart along its surface. Also check whether brightness dominates the variance. The curator may care about spectral shape more than absolute intensity. Normalising each spectrum then changes the question, and can discard a useful clue about concentration. Document that choice before comparing plots.

## Keep many distances with a random projection

When the goal is fast approximate distance computation, we may be able to spend far more than two output coordinates. Let an original vector have $d$ entries. Choose a matrix $R$ with $m$ rows and $d$ columns, each entry drawn independently as either $1/\sqrt{m}$ or $-1/\sqrt{m}$ with equal probability. Apply the **same** matrix to every observation. For a fixed difference vector $\mathbf{v}$,

$$
\mathbb{E}\|R\mathbf{v}\|^2=\|\mathbf{v}\|^2.
$$

Expand each output coordinate squared. Cross terms average to zero because the signs are independent with mean zero. Each squared input term receives weight $1/m$ per row. Adding all rows restores its original weight.

Try the following particular draw with two output coordinates,

$$
R=\frac1{\sqrt{2}}\begin{pmatrix}1&1&-1\\1&-1&1\end{pmatrix}.
$$

A difference $(3,2,0)$ maps to $(5,1)/\sqrt{2}$. Its squared length remains 13. A difference $(0,2,2)$ maps to zero even though its squared length was 8. Two distinct observations can become identical under one projection. The average across random matrices tells us little about the worst pair for this draw.

```check
question: 'What squared length does this matrix give the difference $(1,1,1)$?'
choices:
  - '3'
  - '1'
  - '2'
answer: 1
explanation: 'Both output coordinates equal one over the square root of two. Their squares sum to one. Three is the original squared length and two omits the scaling.'
```

The **Johnson–Lindenstrauss lemma** gives a stronger reason to try random projection. For a fixed finite collection of $n$ points and relative error $0<\delta<1$, suitable random projections with dimension on the order of $\log(n)/\delta^2$ can preserve all pairwise squared distances within factors $1-\delta$ and $1+\delta$ with high probability. Constants and the desired failure probability matter. This is a sufficient scale, which may even exceed the original dimension. It offers no automatic guarantee for a two-dimensional display. A useful experiment is to plot the distribution of distance ratios at several dimensions and separately check the pairs that matter for retrieval.

## Turn neighbours into probabilities

A neighbourhood map spends its small display budget differently. In **t-SNE**, fix a point $i$ and write $d_{ij}$ for the original distance to another point $j$. Give it a conditional neighbour probability

$$
p_{j\mid i}=\frac{\exp(-d_{ij}^2/(2\sigma_i^2))}
{\sum_{\ell\ne i}\exp(-d_{i\ell}^2/(2\sigma_i^2))},\quad j\ne i.
$$

Here $\sigma_i$ controls the width around point $i$. Self-probability is zero. Consider three neighbours with unnormalised weights $4,2,2$ after a common rescaling. Their probabilities are $1/2,1/4,1/4$. Entropy in bits is the sum of each probability times its negative base-two logarithm. These contribute $0.5,0.5,0.5$ bits. Raising two to the resulting entropy gives the **perplexity** $2^{1.5}\approx2.83$, an effective neighbour count.

The method searches for a width at each point to approach a target perplexity. In a dense region the required width may be tiny. A sparse region can need a broad window. This local adjustment helps explain why two groups with very different physical density can fill similar areas on screen.

```check
question: 'With four equally likely neighbours and all other probabilities zero, what is the perplexity?'
choices:
  - '2'
  - '16'
  - '4'
answer: 2
explanation: 'Two is the entropy in bits. Perplexity counts effective neighbours, so raise two to that entropy to get four. Sixteen uses the neighbour count itself as the exponent.'
```

Symmetrise the conditional probabilities by defining $p_{ij}=(p_{j\mid i}+p_{i\mid j})/(2n)$ for distinct rows. In the map let $\mathbf{y}_i$ be the plotted position. The corresponding pair probability $q_{ij}$ is proportional to $(1+\|\mathbf{y}_i-\mathbf{y}_j\|^2)^{-1}$, normalised across all ordered distinct pairs. This heavy-tailed kernel gives moderately separated points more room than a narrow Gaussian kernel. The algorithm adjusts plotted positions to reduce

$$
D_{\mathrm{KL}}(P\|Q)=\sum_{i\ne j}p_{ij}\log\frac{p_{ij}}{q_{ij}}.
$$

Large original affinities carry substantial weight. A pair with tiny original affinity contributes little directly. The normalisation still couples all points. The width of the empty channel is therefore a poor ruler for the original distance between dye families.

### Audit a surprising neighbour

Suppose two swatches that look very different to a conservator land side by side. Start with the original measurement vectors and list their nearest neighbours in both directions. A match in only one direction can happen because the swatches inhabit regions of different density. Compare the distances to the local widths and inspect the contribution from each conditional probability. Symmetrising can preserve an important link for one swatch even when its partner has many closer alternatives.

Next look at the spectra themselves. A strip of missing channels filled with the same constant can manufacture a whole group of neighbours. Repeat the distance calculation with the affected channels removed and record how much the neighbour lists change. This check targets the input to the embedding algorithm. Repeating the layout with a different random seed would still feed it the same questionable distances.

## Compare with a graph view

**UMAP** starts with a graph of nearby observations. Local distances and a scale around each point determine graded edge memberships. It combines the directed neighbourhoods and seeks a low-dimensional graph with similar memberships using a fuzzy cross-entropy objective. Strong edges pull endpoints together while repulsion discourages unrelated points from collapsing. Implementations sample negative pairs to make this practical. The neighbour count changes the scale of the graph. The minimum-distance setting influences how tightly points can pack in the layout. A compact island can be partly a consequence of this setting.

Treat either map as a generator of questions. Repeat the fit with several seeds and neighbourhood scales. For a specific sample, retrieve its ten nearest spectra in the original representation. If six of these appear among its ten nearest map neighbours, neighbourhood recall at ten is $0.6$. Repeat across regions and inspect failures, including points near boundaries. Then colour by acquisition date or instrument. A pattern that follows a lamp replacement deserves investigation before any claim about dye chemistry.

```check
question: 'Two islands move farther apart after changing only a layout setting. Which observation would directly test whether the original measurements also separate?'
choices:
  - 'Compare within-island and across-island distances in the original spectra.'
  - 'Measure the new gap in pixels.'
  - 'Count the colours used in the plot.'
answer: 0
explanation: 'Original distances test the proposed separation. Pixel gaps change with layout, and the choice of colours provides no distance information.'
```

If the proposed recipe groups came from exploring these very data, confirm them on independent samples or with chemical measurements. A reproducible picture can still reflect a reproducible instrument effect.

```lab
key: pca-projector
```
