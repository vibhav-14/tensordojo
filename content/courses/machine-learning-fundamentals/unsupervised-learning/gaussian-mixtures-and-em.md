---
slug: gaussian-mixtures-and-em
title: "Gaussian mixtures and expectation-maximisation"
summary: "Compute soft assignments, refit Gaussian components and explain why exact EM increases or preserves likelihood."
estimated_minutes: 30
prerequisites: [k-means, mathematics-for-machine-learning/multivariate-gaussian, mathematics-for-machine-learning/maximum-likelihood]
problems: [gmm-responsibilities]
labs: [gaussian-ellipse]
notation: [ml-mixture-weight, multivariate-normal, covariance-matrix, ml-gaussian-mixture, ml-responsibility, kl-divergence]
---

Two printers feed one packing line. Each printer cuts labels with a different mean width, and one has a worn roller that makes its widths more variable. A batch of loose labels arrives without printer IDs. The supervisor wants an estimated defect rate for each printer. Sending every ambiguous label to its nearest mean could put most of the worn roller's extreme cuts into the wrong group. Can we use the information in a width without pretending to know its origin?

## Write down a story for one observation

Imagine generating a label in two stages. First draw a printer index $Z$ from $K$ possibilities. Component $k$ has **mixing weight** $\pi_k=P(Z=k)$, with nonnegative weights summing to one. Then draw the feature vector $\mathbf{x}$ from that component's multivariate normal density with mean $\boldsymbol{\mu}_k$ and positive-definite covariance $\boldsymbol{\Sigma}_k$. For one measured width, the covariance reduces to a positive variance.

We see the width, while the printer index remains hidden. Such an unobserved quantity is called a **latent variable**. Sum over the possibilities to get the **Gaussian mixture** density

$$
p(\mathbf{x})=\sum_{k=1}^K\pi_k\mathcal{N}(\mathbf{x}\mid\boldsymbol{\mu}_k,\boldsymbol{\Sigma}_k).
$$

The vertical bar identifies the parameters of the Gaussian density. Each bell contributes area equal to its mixing weight. The height near the centre also depends on its spread. A narrow component can have a high peak even if it generates a small proportion of labels.

## Infer the missing assignments

Let $\mathbf{x}^{(i)}$ denote row $i$. Write $f_k$ for component $k$'s density. By Bayes' rule, the probability of that component given the row, called its **responsibility**, is

$$
\gamma_{ik}=\frac{\pi_k f_k(\mathbf{x}^{(i)})}{\sum_j\pi_j f_j(\mathbf{x}^{(i)})}.
$$

The denominator adds up contributions for a single row. Different observations can favour the same printer. Normalising down a column would instead force one printer to divide one unit of probability among all the rows.

Suppose the initial printer weights are $0.6$ and $0.4$. Both widths are centred at 42 millimetres, with standard deviations 1 and 2 millimetres respectively. At exactly 42 the exponential part of either Gaussian equals one. Remove their common factor $1/\sqrt{2\pi}$ and the weighted densities are $0.6/1=0.6$ and $0.4/2=0.2$. The first responsibility is $0.6/0.8=0.75$. Before measuring this label we gave that printer a chance of only $0.6$.

For a width of 44 the two contributions after removing the same factor are $0.6e^{-2}$ and $0.2e^{-1/2}$. These give about $0.401$ for the first printer. Larger deviations become more plausible under the wider distribution even when its mixing weight is smaller.

```check
question: 'If both printers had identical width distributions, what first-printer responsibility would a width of 44 give under the original weights?'
choices:
  - '0.5'
  - '0.6'
  - '0.75'
answer: 1
explanation: 'The identical densities cancel, leaving the prior weight of 0.6. Equal densities do not imply equal mixing weights. The value 0.75 used different spreads at the shared centre.'
```

For very unusual observations both densities can round to zero. Compute log weights plus log densities, subtract the maximum within that row and exponentiate. This rescales every contribution by the same factor. At least one scaled value is one. Divide by the row sum as before. The exercise uses this calculation with positive weights.

## Fit the parameters by alternating two steps

The weights, means and covariances were guesses. To learn them from measurements, **expectation-maximisation** (EM) starts with distinct plausible components. Its **E-step** computes responsibilities for all rows using the current guesses. Its **M-step** holds those probabilities fixed and chooses parameters that maximise the expected complete-data log likelihood. Complete data would include the printer IDs.

To see the connection, if we knew a label came from printer $k$ its log contribution would be $\log\pi_k+\log f_k(\mathbf{x}^{(i)})$. Take its expectation over possible IDs using the old responsibilities. Adding those weighted contributions over rows gives an ordinary weighted Gaussian fitting problem for each component, plus a constrained choice of weights. Define the effective count $N_k=\sum_i\gamma_{ik}$ and the total number of observations $n$. The new estimates for positive effective counts are

$$
\pi_k'=\frac{N_k}{n},\qquad
\boldsymbol{\mu}_k'=\frac{\sum_i\gamma_{ik}\mathbf{x}^{(i)}}{N_k}.
$$

Let $\mathbf{d}_{ik}=\mathbf{x}^{(i)}-\boldsymbol{\mu}_k'$ be the displacement from the **new** mean. The updated covariance is

$$
\boldsymbol{\Sigma}_k'=\frac{1}{N_k}\sum_i\gamma_{ik}\mathbf{d}_{ik}\mathbf{d}_{ik}^{\top}.
$$

The divisor is the effective count because this is a likelihood estimate. Replacing it with the count minus one changes the optimisation. Full covariances allow tilted ellipses, while a shared spherical covariance gives each component the same round shape.

Work backwards from an illustrative E-step on a separate three-label batch. Widths $40,42,44$ get first-printer probabilities $0.8,0.6,0.2$. They sum to 1.6. The first weight becomes $1.6/3$ and the mean becomes $(32+25.2+8.8)/1.6=41.25$. For the variance compute

$$
\frac{0.8(40-41.25)^2+0.6(42-41.25)^2+0.2(44-41.25)^2}{1.6}=1.9375.
$$

The width 44 contributes even though the other printer is more likely. Hard assignment would have discarded that evidence. With equal positive weights and shared spherical variance shrinking towards zero, a uniquely nearest mean takes almost all responsibility. This limiting behaviour explains the resemblance to k-means.

```check
question: 'What effective count does the second printer receive in the three-label batch?'
choices:
  - '1.4'
  - '1.6'
  - '1'
answer: 0
explanation: 'The complementary probabilities add to 0.2 plus 0.4 plus 0.8. The first printer gets 1.6. Counting only outright wins gives one.'
```

## Check a complete iteration

Return to the original printers with weights $0.6,0.4$, means $42,42$ and variances $1,4$. Use the same three widths $40,42,44$, but recompute the assignments from these parameters. Equal distances on either side of 42 give identical responsibilities. The first printer gets $0.4010,0.7500,0.4010$, so its effective count is about $1.5520$. The other printer gets the remaining $1.4480$.

Dividing by three gives weights $0.5173$ and $0.4827$. Both means stay at 42 by symmetry. Only the two outer labels contribute to the weighted squared deviations. For the first printer the new variance is approximately $2(0.4010)(2^2)/1.5520=2.067$. For the second it is $2(0.5990)(2^2)/1.4480=3.309$ to three decimal places.

Did the fit improve even though neither centre moved? Using the unrounded estimates, the new mixture densities at the three observations are about $0.11239,0.24940,0.11239$ per millimetre. Add their natural logarithms to get $-5.7603$, up from $-6.1739$ before the update. The model gives up some density at the middle label and gains enough at both outer labels to compensate.

Select **Mixture fitting** below. Before you press **EM step**, predict which printer will gain weight. Check the updated variances, then try **Two groups** and see whether the means still stay fixed.

```lab
key: gaussian-ellipse
```

## Why should the likelihood improve?

Bundle the model parameters into $\theta$. For each row choose any trial distribution $q_i$ over the hidden IDs. Define a quantity $F$ using the joint density of a row and its component,

$$
F(q,\theta)=\sum_{i,k}q_i(k)\log\frac{p_\theta(\mathbf{x}^{(i)},Z=k)}{q_i(k)}.
$$

Ignore zero trial masses in this sum. Factoring the joint density into the observed density and the conditional probability gives

$$
\sum_i\log p_\theta(\mathbf{x}^{(i)})-F(q,\theta)
=\sum_i D_{\mathrm{KL}}\left(q_i\,\|\,p_\theta(Z\mid\mathbf{x}^{(i)})\right).
$$

The right side is a sum of nonnegative discrepancies called KL divergences. Each vanishes when the two distributions agree. Thus $F$ is a lower bound on observed log likelihood. The E-step makes it tight by using the current posterior. The M-step increases or preserves this bound because the terms involving only the trial probabilities stay fixed. The new likelihood has to be at least as high as the new bound. This alternating improvement is coordinate ascent on the evidence lower bound, often abbreviated ELBO.

```check
question: 'The old log likelihood is −31. After an exact E-step the M-step raises the bound to −28. Which new log likelihood is possible?'
choices:
  - '−32'
  - '−29'
  - '−27'
answer: 2
explanation: 'The new likelihood in log units must reach at least −28. Both −32 and −29 fall below the bound. It can exceed the bound when the posterior changes.'
```

### Check a fit without knowing the hidden IDs

After one iteration, verify that each row of responsibilities sums to one, the component counts sum to the sample size and the new weights sum to one. There is another useful identity. Multiply each updated mean by its updated mixing weight and add the results. The effective counts cancel and each observation contributes exactly its original value divided by the sample size. Thus the fitted mixture mean matches the empirical mean immediately after an unconstrained M-step.

In the three-label example the second count is 1.4 and its weighted total is $8+16.8+35.2=60$. Combining with the first total of 66 gives $126/3=42$ millimetres. A program that divides both weighted sums by the full sample size will generally fail this check even when its responsibilities look plausible. A program that silently exchanges printer names can pass it, so also trace a single component from its old parameters through its probability column to its new estimates.

## Guard against misleading fits

Monotone improvement offers no guarantee of finding the best fit. A component can collapse onto a single label as its variance shrinks towards zero, sending the density there sky high. Very small effective counts also make covariance estimates unreliable. Inspect counts, enforce a minimum spread or regularise the covariance, and monitor held-out log likelihood across starts. An ad hoc repair can interrupt exact EM's monotonicity argument.

Even a good density estimate cannot identify the physical printers by itself. Swapping all component indices leaves the density unchanged. To estimate the actual printer-specific defect rates, use labelled calibration runs to connect components to machines and check whether that mapping remains stable.
