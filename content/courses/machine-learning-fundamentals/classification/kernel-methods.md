---
slug: kernel-methods
title: "Kernels and the kernel trick"
summary: "Build nonlinear models from inner products, check a proposed kernel and choose a useful similarity scale."
estimated_minutes: 25
prerequisites: [support-vector-machines, mathematics-for-machine-learning/quadratic-forms]
problems: [rbf-kernel-matrix]
notation: [ml-kernel, ml-gram-matrix, ml-rbf-kernel, positive-semidefinite, norm-l2]
---

A conveyor sensor reports how far a belt has shifted from its centre. Large deviations in either direction require inspection. A single threshold on the signed reading cannot isolate the two tails from the safe middle. A threshold on the **square** of the reading can do it immediately. This is a small example of changing the space in which a classifier draws its boundary.

Consider signed readings $-3,-1,1,3$, with the outer pair flagged and the inner pair safe. Define the feature map $\phi(x)=(x,x^2)$. A linear score with weights $(0,1)$ and intercept $-4$ in this new space gives scores $5,-3,-3,5$. Seen back in the original coordinate, its two boundaries are the roots of $x^2-4=0$. A linear fit in a transformed space can represent a nonlinear rule in the space where observations arrive.

## Replace the inner products

A **kernel** returns the inner product of two transformed inputs. For a feature map $\phi$ and input vectors $\mathbf x$ and $\mathbf z$, write

$$
k(\mathbf x,\mathbf z)=\langle\phi(\mathbf x),\phi(\mathbf z)\rangle.
$$

For the belt map the kernel is $k(x,z)=xz+x^2z^2$. The readings $-3$ and $3$ have a negative product on the original axis. The new kernel gives $-9+81=72$. That large positive similarity comes from their shared squared displacement. For $-1$ and $1$ the two contributions cancel exactly.

Recall the SVM dual from the previous lesson. Its training objective uses observations only through their inner products. Replace each of those inner products by a kernel value. The resulting classifier has score

$$
f(\mathbf x)=b+\sum_i\alpha_i y_i k(\mathbf x_i,\mathbf x),
$$

where $\alpha_i$ is the learned multiplier for training label $y_i$ and $b$ is the intercept. A query needs only the terms with positive multipliers. The **kernel trick** is this substitution in an algorithm expressed through inner products. It can spare us from explicitly forming a large feature vector for every observation.

```check
question: 'For the map $\phi(x)=(x,x^2)$, what is the inner product between the images of $-2$ and $3$?'
choices: ['$-6$', '$30$', '$36$']
answer: 1
explanation: 'The transformed points are $(-2,4)$ and $(3,9)$. The two contributions are $-6$ and $36$, and both enter the sum.'
```

## Decide whether a similarity is valid

Given $n$ inputs, assemble the **Gram matrix** $\mathbf K$ with entries $K_{ij}=k(\mathbf x_i,\mathbf x_j)$. For a real inner product, exchanging the arguments preserves the value. Also, for every coefficient vector $\mathbf a$,

$$
\mathbf a^\top\mathbf K\mathbf a
=\left\|\sum_i a_i\phi(\mathbf x_i)\right\|_2^2\ge 0.
$$

Thus the matrix must be symmetric and positive semidefinite, written $\mathbf K\succeq 0$. Requiring this for every finite input collection is the kernel validity criterion, often called the Mercer condition in machine learning. The classical Mercer expansion theorem adds regularity assumptions. The finite matrix criterion is the part needed for the models here.

Imagine a proposed similarity that gives each of two inputs a self-similarity of one and gives the pair a similarity of two. The coefficients $(1,-1)$ yield $1-2-2+1=-2$. No squared length can have that value. One such failure disproves a proposed kernel. Passing a numerical check on one dataset only establishes what happened on that set, up to numerical precision. To justify a kernel generally, construct a feature map or use operations known to preserve validity.

A **linear kernel** uses the original inner product. A **polynomial kernel** such as $(1+xz)^2$ expands into $1+2xz+x^2z^2$. A corresponding feature map is $(1,\sqrt 2 x,x^2)$. The square root matters because the middle coordinates multiply together. Nonnegative weighted sums of valid kernels also work. Concatenate their feature maps after scaling each map by the square root of its weight to see why.

```check
question: 'Which middle coordinate makes the map $(1,\,?,\,x^2)$ reproduce $(1+xz)^2$?'
choices: ['$2x$', '$x$', '$\sqrt{2}x$']
answer: 2
explanation: 'The coefficient is squared in the inner product. The three choices give coefficients four, one and two on $xz$ respectively.'
```

## Set the radius of influence

The Gaussian radial basis function, usually abbreviated RBF, uses a positive parameter $\gamma$ and the squared Euclidean distance:

$$
k(\mathbf x,\mathbf z)=\exp(-\gamma\|\mathbf x-\mathbf z\|_2^2).
$$

Two inputs at the same location have similarity one. For inputs two units apart, choosing $\gamma=(\log 2)/4$ gives similarity $1/2$. At four units the similarity is $1/16$ because doubling distance multiplies the exponent by four. This rapid fall makes the model sensitive to feature units. Fit any scale transformations using the training rows and reuse them at prediction time.

Increasing $\gamma$ shortens the range of influence. For distinct training points the Gram matrix approaches the identity as $\gamma$ grows. A flexible fit might then learn isolated regions around individual observations. With very small $\gamma$ the entries all approach one and distinct points can become difficult to distinguish. A common alternative parameter is the bandwidth $\sigma$, with $\gamma=1/(2\sigma^2)$. Widening the bandwidth moves in the opposite direction to increasing $\gamma$. Tune the scale together with the regularisation strength because a more local kernel changes the flexibility available to the learner.

```check
question: 'If an RBF similarity is $1/3$ at distance $d$, what is it at distance $2d$ with the same scale?'
choices: ['$1/81$', '$1/9$', '$1/6$']
answer: 0
explanation: 'The squared distance quadruples, so the similarity is raised to the fourth power. Squaring it would double the exponent, and halving it would assume a different dependence on distance.'
```

## Fit a small kernel ridge model

A kernel can also be used for regression. For squared loss summed over rows, a positive penalty $\lambda$ on the squared feature-space weight norm, and no separate intercept, the kernel ridge coefficients solve $(\mathbf K+\lambda\mathbf I)\boldsymbol\alpha=\mathbf y$. Here $\mathbf I$ is the identity matrix and $\mathbf y$ is the vector of numerical targets. The prediction is a weighted sum of kernel values against the training inputs. These coefficients need no class signs, and typically many are nonzero.

Take two training inputs two units apart at the scale chosen above. Their diagonal entries are one and their off-diagonal entries are one half. Choose $\lambda=0.5$ and targets $(5,3)$. The system has diagonal $1.5$ and off-diagonal $0.5$. Adding its equations gives $\alpha_1+\alpha_2=4$, and subtraction gives $\alpha_1-\alpha_2=2$. The coefficients are therefore $(3,1)$. At the first training input the prediction is $3+0.5=3.5$. The penalty allows the fitted value to fall short of its target.

A Gaussian process uses a valid kernel as the covariance function of uncertain function values. With a zero prior mean and independent Gaussian observation noise, the posterior mean has this same form when the noise variance plays the role of $\lambda$. The probabilistic model also supplies predictive uncertainty.

## Distinguish training and prediction matrices

A stored training Gram matrix is square. For predictions on three new readings using the two training inputs above, build a three-row, two-column matrix. Each row compares one new reading against both training readings in the order used to fit the coefficients. Multiplying this rectangular matrix by the two coefficients gives three predictions. Reordering only the columns silently attaches each learned coefficient to the wrong point. Try a query equal to the first training point to check the convention. Swapping those two columns would produce $0.5(3)+1=2.5$ in place of $3.5$.

## Budget for the matrix

Storing a dense training Gram matrix uses $O(n^2)$ numbers. For 25,000 observations, eight bytes per entry require five billion bytes before any workspace. A dense direct solve can take cubic time. For a large dataset, random Fourier features approximate a shift-invariant kernel such as the RBF by sampling frequencies and computing a finite set of sinusoidal features. A linear learner then works on those features. The approximation varies with the draw, so compare several feature counts and seeds against a smaller exact fit. Measure prediction time as well as validation quality when choosing between them.
