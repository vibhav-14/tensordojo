---
slug: recommender-basics
title: "Collaborative filtering and matrix factorisation"
summary: "Predict missing ratings from shared preferences, fit latent factors and evaluate the order of a recommendation list."
estimated_minutes: 25
prerequisites: [nearest-neighbours, regularised-regression, mathematics-for-machine-learning/low-rank-approximation]
problems: [cosine-similarity-matrix, ndcg-at-k]
notation: [matrix-entry, cosine-angle, inner-product-transpose, norm-l2, ml-rating-factorisation, approximately-equal, ml-latent-score, transpose, l2-penalty, sum-over-set, element-of, learning-rate, ml-precision-at-k, ml-recall-at-k, ml-dcg-at-k, ml-ndcg-at-k, log-base, summation]
---

A public library offers recorded walking tours. After completing a tour, a listener can rate it from one to five. The library has room for three suggestions on a small screen at the entrance. One listener, Ada, gave four stars to the foundry tour and two to the gardens. Would she enjoy the canal walk?

The library has no descriptions of these recordings. It does have other listeners who finished some of the same tours. **Collaborative filtering** uses patterns in these shared interactions to predict a person's preferences. Its first design decision concerns the meaning of an empty cell.

## Read the evidence in a matrix

Write $\mathbf{R}$ for a matrix with one user per row and one item per column. Entry $r_{ui}$ holds the observed rating from user $u$ for item $i$ when available. A question mark below means that no rating was recorded.

```text
         Foundry    Gardens    Canal
Ada          4          2         ?
Bo           5          2         5
Cy           1          4         1
```

Ada might never have heard of the canal walk. She could also have enjoyed it without leaving a rating. Replacing the question mark with zero would give it a score below the worst possible review. Even a carefully recorded table can be biased because people choose what to try and whether to respond.

A **user-based** method asks who resembles Ada. Compare two listeners on the tours both rated. For nonzero vectors $\mathbf{x}$ and $\mathbf{y}$ of those ratings, the cosine of the angle $\theta$ between them is

$$
\cos\theta=\frac{\mathbf{x}^{\top}\mathbf{y}}{\|\mathbf{x}\|_2\|\mathbf{y}\|_2}.
$$

Ada and Bo give a dot product of $4\cdot5+2\cdot2=24$. The squared lengths are 20 and 29, so the cosine is $24/\sqrt{580}$, about $0.997$. Ada and Cy give $12/\sqrt{340}$, about $0.651$. The closest listener is Bo. A single-neighbour rule transfers his canal rating of five to Ada.

An **item-based** method instead compares columns. On the two listeners who rated the canal and the foundry, each column reads $5,1$. Their cosine is one. The gardens column reads $2,4$ on those same listeners and has a lower cosine. Transferring Ada's rating of the closest tour gives four. The two methods disagree because they borrow different observations. A larger neighbourhood could average several ratings with weights proportional to positive similarity.

```check
question: 'Two listeners have rated only one tour in common. Their ratings on it are two and five. What is their cosine over that overlap?'
choices:
  - '0.4'
  - '1'
  - 'It is undefined because they disagree.'
answer: 1
explanation: 'The dot product and product of lengths both equal ten. Dividing the ratings gives 0.4 but does not compute cosine. Both vectors have positive length, so the result is defined.'
```

This explains why an exact match can be unreliable. Require enough overlap, or shrink estimates from small overlaps towards a baseline. Some listeners are generous across the board. Subtracting each listener's training mean before comparing ratings can reveal whether both liked a tour relative to their usual scores. A constant row then has zero length and needs a fallback.

## Share information across many pairs

Introduce $d$ hidden coordinates for each user and each item. Collect users in a matrix $\mathbf U$ with $d$ columns and items in a matrix $\mathbf V$ with the same width. Write their individual rows as column vectors $\mathbf{u}_u$ and $\mathbf{v}_i$ when taking a dot product. A **latent-factor model** proposes

$$
\mathbf{R}\approx\mathbf{U}\mathbf{V}^{\top},
\qquad \hat{r}_{ui}=\mathbf{u}_u^{\top}\mathbf{v}_i.
$$

With two coordinates, a user vector $(1.5,0.5)$ and item vector $(2,1)$ predict $3.5$. The product can score pairs with no direct rating. Its rank is at most $d$. Increasing $d$ lets the model express more preferences but gives it room to memorise a listener's few reviews. Coordinates need not correspond to named interests. Rotating every user and item vector by the same orthogonal transformation preserves every dot product.

Let $\Omega$ contain the observed training pairs. Penalise large vectors with strength $\lambda>0$ and minimise

$$
\frac12\sum_{(u,i)\in\Omega}(r_{ui}-\hat r_{ui})^2+
\frac{\lambda}{2}\left(\sum_u\|\mathbf u_u\|_2^2+\sum_i\|\mathbf v_i\|_2^2\right).
$$

The first sum visits only ratings we actually saw. Applying a truncated singular value decomposition to a zero-filled matrix would also charge for predictions on every missing pair. Another useful extension adds a global mean and separate user and item offsets, letting the vectors concentrate on interactions.

## Fit one side at a time

In **alternating least squares** (ALS), hold the item vectors fixed. Each user's problem is now ridge regression with the rated items as design rows. Update every user, then reverse roles and update every item. Each exact block update can only maintain or reduce the objective. Jointly choosing both sets of vectors is nonconvex, so different starts can give different solutions.

For one coordinate, suppose the foundry and gardens factors are two and one. With $\lambda=1$, Ada's unknown scalar $a$ minimises

$$
\frac12\left[(4-2a)^2+(2-a)^2+a^2\right].
$$

Setting the derivative $6a-10$ to zero gives $a=5/3$. A canal factor of three would predict five. An unconstrained factor model can score above five too. Decide whether the interface needs a bounded rating or only a ranking.

```check
question: 'Keep the item factors fixed. What would the same ALS step give Ada with penalty strength five?'
choices:
  - '2'
  - '5/3'
  - '1'
answer: 2
explanation: 'The numerator stays ten. The denominator is two squared plus one squared plus five, giving ten. Two drops the penalty and 5/3 keeps the old penalty.'
```

**Stochastic gradient descent** (SGD) can update just the two vectors touched by a sampled rating. To see the arithmetic, take a separate example with one user, one item, rating four, scalar factors one and $1.5$, and $\lambda=1$. The prediction falls short by $2.5$. The user gradient is $-2.5\cdot1.5+1=-2.75$ and the item gradient is $-2.5\cdot1+1.5=-1$. Subtracting both gradients times learning rate $\eta=0.1$ gives $1.275$ and $1.6$. Compute both gradients from the old values.

With multiple ratings, charging a full penalty on every visit penalises frequent users more. To recover the displayed objective over a pass, divide each user's penalty among their observed ratings and do the same for each item. Shuffling training pairs for optimisation is separate from deciding which dates belong in training.

## Learn from listening without stars

For **implicit feedback**, a completed tour provides evidence of interest. One approach gives completed pairs target one, all other pairs target zero, and assigns less confidence to those zeros. Repeated plays can increase confidence without raising the target. A different approach samples unplayed alternatives and trains the model to rank a completed tour above them. Previously promoted items receive more opportunities for plays. Log which alternatives the listener actually saw.

With no interactions, a new tour has no evidence for its factors. This **cold start** problem also affects new users. Use tour descriptions for new items, ask a new listener to choose topics or offer a varied list of popular tours. Evaluate these groups separately so a strong result on regular visitors cannot hide a poor first visit.

## Score the screen the listener sees

Freeze the model at a historical date. Restrict candidates to tours available then, exclude previously completed tours for a discovery task and judge relevance from later activity over a fixed window. Suppose the grades in predicted order are $1,0,2,3,1$, with larger grades better. Treat any positive grade as relevant. At cutoff $k=3$, $\operatorname{Precision}@k$ is two relevant items among three displayed, or $2/3$. $\operatorname{Recall}@k$ is two recovered out of four relevant candidates, or $1/2$.

Both measures ignore the order within the screen. For grade $g_j$ at rank $j$ starting at one, define **discounted cumulative gain** by

$$
\operatorname{DCG}@k=\sum_{j=1}^{k}\frac{2^{g_j}-1}{\log_2(j+1)}.
$$

The displayed grades give $1+0+3/2=2.5$. Sort all five grades before taking the ideal top three. Grades $3,2,1$ give $7+3/\log_2(3)+1/2$, about $9.393$. Divide actual gain by ideal gain to get **normalised discounted cumulative gain**, $\operatorname{NDCG}@k$, about $0.266$. Use zero for zero ideal gain in the exercise.

```check
question: 'Move the grade-two item from third to first by swapping it with the grade-one item. What changes at cutoff three?'
choices:
  - 'NDCG increases while precision and recall stay fixed.'
  - 'All three measures increase.'
  - 'None changes because the displayed set is unchanged.'
answer: 0
explanation: 'Gain rises from 2.5 to 3.5 with the same ideal denominator. The two relevant items still occupy two of three slots and cover two of four relevant candidates, so both count-based measures stay fixed.'
```

Average per listener if each person should count equally. Report how many listeners had no relevant candidate, and how you scored them. Before trusting a higher score, check whether the same people and tours were eligible for both models. A model can appear to improve simply because the hardest listeners disappeared from the comparison.
