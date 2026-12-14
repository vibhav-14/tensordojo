---
slug: anomaly-detection
title: "Anomaly and novelty detection"
summary: "Score unusual observations, compare detection methods and set an alert threshold under a review budget."
estimated_minutes: 20
prerequisites: [gaussian-mixtures-and-em, roc-and-pr-curves]
problems: [zscore-outliers]
notation: [ml-anomaly-score, z-score-standardisation, covariance-matrix, mahalanobis-distance]
---

A greenhouse company receives one summary from each irrigation pump every night. Technicians can inspect only a few pumps the next morning. One report shows normal pressure and normal flow when each reading is checked on its own, yet the combination is unusual. How can we find cases like this without first collecting a catalogue of every possible failure?

## Specify what an alert means

An **outlier** lies far from some reference pattern. An **anomaly** is an observation we suspect comes from an unusual process. A sensor fault, a genuine leak and a rare but healthy cleaning cycle can all produce an outlying reading. Operationally they call for different responses. Before choosing a method, decide which events the technicians should investigate.

**Novelty detection** usually starts with a reference collection believed to represent normal operation. The job is to recognise departures in future measurements. In an unsupervised outlier search the collection we fit can already contain failures. A cluster of faulty pumps can even look normal to a method that treats a dense region as evidence of health. Review the origin of the reference set and reserve a later period for testing.

Let $s(\mathbf{x})$ be a score with larger values indicating more unusual observations. An alert policy might flag a pump when its score exceeds a threshold. Keep the ranking separate from the policy. A pump can retain exactly the same score when an extra technician makes room for more inspections.

## Start with an interpretable baseline

For a single measurement $x$ with reference mean $\bar{x}$ and positive sample standard deviation $s$, the **z-score** is $z=(x-\bar{x})/s$. Here $s$ without an argument denotes spread. A reading of 37 against a mean of 31 and a deviation of 2 gives $z=3$. Use the absolute value if departures in either direction matter. For several features, taking the maximum absolute score lets any one measurement trigger review.

This rule needs care. A maximum over many sensors has more chances to be large. A few gross faults can move the mean and inflate the standard deviation enough to hide themselves. For a quick example, take a batch of four pressures $12,12,12,60$. The mean is 24 and the sample deviation is 24. The largest reading gets a score of only 1.5. Compare with a trusted historical reference, or investigate a median and a robust estimate of spread. The exercise deliberately scores a batch against itself so you can see this effect.

```check
question: 'Which statement describes the batch rule with a strict absolute cutoff of 2?'
choices:
  - 'Only the pressure 60 triggers.'
  - 'All four trigger.'
  - 'None trigger.'
answer: 2
explanation: 'The three low readings score −0.5 each, and the high reading scores 1.5. Even the largest magnitude falls below two, so neither one nor all four can trigger.'
```

A constant reference feature has no estimated variation. The batch exercise assigns it zero score. In a future monitoring stream a departure from a previously fixed setting may itself deserve a separate rule.

## Look for unusual combinations

Suppose pressure and flow have already been centred and scaled against normal operation. Let $\boldsymbol{\mu}$ be their reference mean and $\boldsymbol{\Sigma}$ their covariance matrix. The **Mahalanobis distance** $D_M(\mathbf{x})$ measures distance in units set by that covariance. Its square is

$$
D_M(\mathbf{x})^2=(\mathbf{x}-\boldsymbol{\mu})^\top
\boldsymbol{\Sigma}^{-1}(\mathbf{x}-\boldsymbol{\mu}).
$$

Use mean zero and unit marginal variances with correlation $0.8$. The inverse covariance is

$$
\boldsymbol{\Sigma}^{-1}=\frac{1}{0.36}
\begin{pmatrix}1&-0.8\\-0.8&1\end{pmatrix}.
$$

The vector $(1,1)$ gives squared distance $(2-1.6)/0.36\approx1.11$. For $(1,-1)$ it becomes $(2+1.6)/0.36=10$. The two points tie under absolute marginal scores and ordinary Euclidean distance. The second moves across the narrow direction of the cloud. That combination deserves a closer look. In code, solve a linear system with the covariance rather than explicitly forming its inverse. Redundant sensors can make the system singular. Remove redundant dimensions or regularise the covariance.

```check
question: 'A threshold applies to distance itself and flags values above 3. Which observation triggers?'
choices:
  - 'Only the opposite-sign pair'
  - 'Both pairs'
  - 'Neither pair'
answer: 0
explanation: 'The opposite-sign distance is the square root of ten, slightly above three. The matching-sign distance is only about 1.05, so the rule catches exactly one.'
```

For a fixed Gaussian model, negative log density equals half the squared Mahalanobis distance plus a constant. Both give the same ranking. Multiple normal operating modes might need a mixture density instead. A point midway between two dense modes can lie near the global mean while having low mixture density. Alternatively use the distance to the fifth closest reference point. This estimates local isolation but can also penalise a healthy mode that occurs infrequently.

## Isolate or reconstruct

An **isolation forest** builds many random partition trees on subsamples. At a node choose a varying feature and draw a cut between its minimum and maximum. Recurse on the two sides. An extreme point often separates from the rest in few cuts, while many cuts are needed to isolate a member of a dense group. Average path lengths across trees, allowing for unfinished paths at a depth limit. Shorter average paths correspond to stronger anomaly evidence. This avoids specifying a particular bell shape. Inspect whether irrelevant features dominate the random splits.

A **reconstruction** detector instead learns to reproduce normal observations using a restricted representation. Fit a low-rank PCA model or an autoencoder on a reference period. For a row $\mathbf{x}$ and its reconstruction $\hat{\mathbf{x}}$, use $\|\mathbf{x}-\hat{\mathbf{x}}\|^2$. Projecting $(2,4)$ onto the line with equal coordinates gives $(3,3)$ and error 2. A remote point $(20,20)$ on that line has zero error. A detector that sees only residuals can miss extreme movement along a learned direction. Check location within the representation as well.

A useful stress test is to inject two small changes into copies of normal validation rows. First increase both readings together, following their usual positive relationship. Then hold one reading fixed and reverse the sign of the other about its mean. Compare the rankings from the marginal rule, the covariance score and the reconstruction model. The first change tests whether a detector notices unusually large values along a familiar direction. The second asks whether the detector has learned the relationship itself. These synthetic probes help explain disagreements between scores. They cannot estimate how often failures occur in deployment or replace a test on confirmed leaks.

## Set the threshold in units of work

On a labelled validation month of 10,000 pump reports, suppose 20 contain leaks. A threshold that catches 16 leaks and flags 100 healthy reports has recall $16/20=0.8$ and precision $16/116\approx0.138$. That means 116 inspections if each alert gets one visit. A false positive rate of only $100/9980\approx1\%$ still consumes most of the capacity.

```check
question: 'A stricter threshold catches 12 leaks and produces 28 false alarms. What fraction of the inspections find a leak?'
choices:
  - '60%'
  - '30%'
  - '70%'
answer: 1
explanation: 'Twelve of forty inspections find leaks. Sixty percent is recall among twenty real leaks, and seventy percent is the fraction of inspections that find no leak.'
```

Choose a cutoff on held-out data using the precision-recall curve, cost of missed leaks and actual daily capacity. Test that policy once on a later period. Use occasional audits of unflagged pumps to estimate misses. Reviewing only alerts cannot tell you recall.

The same logic applies to **out-of-distribution** inputs for a neural classifier. A model trained on one pump family may confidently classify a new design because softmax divides probability among only the familiar labels. Evaluate rejection scores on realistic shifts and rare familiar examples. Track false rejections as well as accepted unfamiliar inputs, and provide a human review path when the model abstains.
