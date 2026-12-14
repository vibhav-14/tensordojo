---
slug: support-vector-machines
title: "Support vector machines"
summary: "Find the widest separating strip, price margin violations and identify the rows that determine a support vector machine."
estimated_minutes: 30
prerequisites: [logistic-regression, mathematics-for-machine-learning/kkt-and-duality]
problems: [hinge-loss]
notation: [norm-l2, ml-margin-width, ml-svm-slack, ml-svm-cost, ml-hinge-loss, dot-product]
---

A sorting machine measures the stiffness of each recycled sheet before sending it to one of two presses. In a calibration run, sheets for the first press have readings of 1 and 3. Those for the second have readings of 7 and 10. Every threshold strictly between 3 and 7 sorts all four correctly. Which one leaves the machine most room for measurement error?

Try a threshold of 3.1. A small upward error on the second sheet can send it to the wrong press. A threshold of 5 puts the closest sheet on either side two units from the decision. This preference for a wide clearance is the starting point of a **support vector machine** (SVM).

## Measure the gap in feature space

Write $\mathbf x_i$ for the measurements of row $i$, and encode the two presses by labels $y_i=-1$ and $y_i=+1$. The score is $f(\mathbf x)=\mathbf w^\top\mathbf x+b$, with weight vector $\mathbf w$ and intercept $b$. A positive score favours the second press. The decision boundary consists of points with score zero. For a nonzero weight vector the unit normal to this boundary is $\mathbf w/\|\mathbf w\|_2$.

The **functional margin** $m_i=y_i f(\mathbf x_i)$ is positive on a correctly classified row away from the boundary. A large functional margin can be misleading. Doubling both the weights and the intercept doubles every score without moving the boundary. To measure actual distance, move one unit along the unit normal. The score increases by $\|\mathbf w\|_2$, so the signed clearance towards the correct side is $m_i/\|\mathbf w\|_2$. This geometric margin is invariant to a common positive rescaling.

Assume the classes can be strictly separated and both are present. Rescale a separating score so that the smallest functional margin is one. Two parallel planes at scores $-1$ and $+1$ then bound an empty strip, allowing training points on its edges. Their separation is $2/\|\mathbf w\|_2$. Maximising that width amounts to minimising the squared length of the weights. The hard-margin **primal** problem is

$$
\min_{\mathbf w,b}\frac12\|\mathbf w\|_2^2
\quad\text{subject to}\quad
y_i(\mathbf w^\top\mathbf x_i+b)\ge 1
\quad\text{for every }i.
$$

For the four sheets, the two closest opposing readings give the equations $3w+b=-1$ and $7w+b=1$. Subtraction gives $4w=2$, hence $w=0.5$ and $b=-2.5$. The scores in input order are $(-2,-1,1,2.5)$. The strip is four units wide. The outer readings could move farther away with no change in the solution because the inner pair already limits the width.

```check
question: 'For the score $0.5x-2.5$, what is the geometric distance from the sheet at $x=7$ to the boundary?'
choices: ['One unit', 'Two units', 'Four units']
answer: 1
explanation: 'The score is one. Dividing by the weight magnitude $0.5$ gives two units. Four is the distance across the entire strip.'
```

## Put a price on violations

Suppose the operator now finds a positive sheet at reading 2. The negative sheet at 3 and positive sheets at 2 and 7 make perfect separation by one threshold impossible. Introduce a nonnegative **slack** $\xi_i$ for each row and a positive penalty coefficient $C$. The soft-margin problem becomes

$$
\min_{\mathbf w,b,\boldsymbol\xi}
\frac12\|\mathbf w\|_2^2+C\sum_i\xi_i
\quad\text{subject to}\quad
m_i\ge 1-\xi_i,\qquad \xi_i\ge 0.
$$

For fixed weights and intercept, choose the smallest feasible slack because each unit costs money in the objective. That value is the **hinge loss** $\max(0,1-m_i)$. A correctly classified example inside the strip pays a positive cost. An example on the decision boundary pays one. A misclassified example pays more than one. The penalty continues to grow linearly as the score moves farther to the wrong side.

Under the old fit the new positive sheet has score $-1.5$ and costs $2.5$ units of slack. With $C=0.2$ the total objective is $0.125+0.2(2.5)=0.625$. A candidate fit $f(x)=0.4x-1.8$ gives margins $(1.4,0.6,1,2.2,-1)$ in the original order followed by the new sheet. The slacks sum to $2.4$ and the objective is $0.08+0.48=0.56$. This candidate improves the objective even though both fits misclassify the same sheet. Comparing two candidates does not establish global optimality.

```check
question: 'Which functional margin gives positive hinge loss while the example lies strictly on its correct side?'
choices: ['$-0.4$', '$1.2$', '$0.4$']
answer: 2
explanation: 'A margin of $0.4$ gives loss $0.6$ and the correct sign. A negative margin means a classification mistake. At $1.2$ the loss is zero.'
```

## Train using subgradients

Eliminating the slacks leaves a sum of hinge losses plus a squared-weight penalty. Larger $C$ makes a unit of slack more expensive relative to that penalty. The scale of the loss matters when transferring a parameter between implementations. Dividing the whole objective by $Cn$, where $n$ is the training size, gives the mean hinge loss plus $\|\mathbf w\|_2^2/(2Cn)$. An implementation using $\lambda\|\mathbf w\|_2^2/2$ with mean loss therefore has $\lambda=1/(Cn)$ under this convention.

Below margin one, a row contributes $-y_i\mathbf x_i$ to the weight derivative of its hinge loss and $-y_i$ to the intercept derivative. Above one it contributes zero. At the kink either limiting slope, or any convex combination of the two, is a valid subgradient. Choose zero at equality in the practice problem. Average the row contributions, including zeros in the denominator. When training the penalised mean objective, add $\lambda\mathbf w$ to the weight subgradient before taking the descent step. The intercept carries no penalty here.

For the candidate fit, only the sheet at 3 and the new one at 2 contribute under the zero-at-equality convention. Their slope contributions are $3$ and $-2$. Their intercept contributions cancel. The mean loss therefore has slope subgradient $1/5$ and intercept subgradient zero. This calculation gives a way to check exactly which rows your implementation selected.

At the kink, check an implementation with one-sided differences. For a positive row, a small decrease from score one raises the loss by the size of the decrease. An equally small increase leaves the loss fixed. A centred difference averages those two slopes and returns $-0.5$. Your choice of zero still belongs to the interval of valid subgradients. Run ordinary gradient checks on rows strictly away from the kink to avoid treating that difference as a bug.

## Read the dual solution

The constrained formulation offers a second view of sparsity. Associate a multiplier $\alpha_i$ with each margin constraint. Stationarity of the Lagrangian with respect to the weights and intercept gives $\mathbf w=\sum_i\alpha_i y_i\mathbf x_i$ and $\sum_i\alpha_i y_i=0$. Eliminating the primal variables yields the dual objective

$$
\max_{\boldsymbol\alpha}
\sum_i\alpha_i-\frac12\sum_{i,j}\alpha_i\alpha_j y_i y_j
(\mathbf x_i\cdot\mathbf x_j),
\qquad 0\le\alpha_i\le C,\quad \sum_i\alpha_i y_i=0.
$$

The upper bound comes from the slack penalty. Hard margins have no such cap. In the original hard-margin example the two inner sheets can each carry multiplier $1/8$. Their signed contributions sum to $(-3+7)/8=0.5$, and the two outer multipliers are zero. The inner sheets are the **support vectors** in this solution.

Complementary slackness explains the pattern. In the soft-margin problem a row with margin strictly above one has zero multiplier. A multiplier strictly between zero and $C$ places a row exactly on its margin plane. A row inside the margin has multiplier $C$, and a capped multiplier can also occur exactly on the plane. Only rows with positive multipliers contribute to the prediction sum. That sum needs the inner products of training rows with a query, which opens the door to kernels.

```check
question: 'At a soft-margin optimum with $C=3$, a row has multiplier $1.4$. What must its functional margin be?'
choices: ['Exactly one', 'Strictly above one', 'Strictly below one']
answer: 0
explanation: 'The multiplier is positive and below the cap. Its margin constraint is tight and the slack is zero. A margin above one would force zero multiplier, and a margin below one would require the cap.'
```

Finally, standardise measurements using the training split when their units would otherwise distort distances. Changing a feature from metres to millimetres changes the cost of its coefficient and can rotate the fitted boundary. Compare values of $C$ on validation data with the same preprocessing protocol. A margin score has a useful ordering, but reporting a probability requires a separate calibration procedure.
