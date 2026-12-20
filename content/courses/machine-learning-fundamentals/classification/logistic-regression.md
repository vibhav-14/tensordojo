---
slug: logistic-regression
title: "Logistic regression"
summary: "Fit binary probabilities, derive the cross-entropy gradient and interpret the decision boundary."
estimated_minutes: 25
prerequisites: [regression-metrics, mathematics-for-machine-learning/gradients-of-ml-functions, mathematics-for-machine-learning/maximum-likelihood]
problems: [sigmoid, binary-cross-entropy]
labs: [decision-boundary]
notation: [ml-log-odds, sigmoid-function, binary-cross-entropy-loss, logit-gradient, norm-l2]
---

A ceramics studio wants to flag tiles likely to crack during firing. It measures two features before firing: moisture and thickness. On previous tiles it also knows the outcome, coded as one for a crack and zero otherwise. A model could issue a warning for every tile, but that would waste inspection time. A probability lets the studio rank tiles and choose a threshold that matches its capacity.

## Pass a linear score through a sigmoid

Let $\mathbf{x}$ contain a tile's measured features. The weights $\mathbf{w}$ and intercept $b$ give the score $z=\mathbf{w}^{\top}\mathbf{x}+b$. Write $p$ for the model's probability of a crack. Its **odds** are $p/(1-p)$, the probability of a crack divided by the probability of no crack. If $p=2/3$, the odds are two to one.

Logistic regression sets the log-odds $\log(p/(1-p))$ equal to the score $z$. Exponentiating gives $p/(1-p)=e^z$. Solving for $p$ gives the sigmoid:

$$
\hat p=\sigma(z)=\frac{1}{1+e^{-z}}.
$$

The score can be any real number and the probability lies between zero and one for any finite score. When $z=0$ the probability is one half. When $z$ increases by one, the odds multiply by $e$. A change in probability itself depends on the starting score because the sigmoid flattens near both ends.

For a tile with two standardised measurements $(2,1)$, try weights $(\log 2,-\log 2)$ and intercept zero. Its score is $\log 2$ and its probability is $2/3$. Raising the first feature by one with the second fixed doubles the odds to four to one, giving probability $4/5$. A negative coefficient on thickness means that an increase in thickness lowers the predicted odds with moisture fixed. That describes the fitted model and makes no causal claim about what would happen if the studio altered its process.

Standardised features are measured relative to a training mean and scale. In this example, a one-unit increase is therefore a one-scale change in the original measurement. The intercept is the log-odds at the training means when all features are centred. Features and their scales must be defined using training data so the fitted model can be evaluated fairly on held-out tiles.

```check
question: 'A tile starts at crack probability $1/3$. A feature change adds $\log 2$ to its score. What is the new probability?'
choices: ['$1/2$', '$2/3$', '$1/6$']
answer: 0
explanation: 'The starting odds are $1/2$. They double to one, giving probability $1/2$. Doubling the probability itself would give $2/3$, and lowering it to $1/6$ moves opposite to the change in score.'
```

## Fit the probabilities by likelihood

For one observed label $y$ and prediction $\hat p$, the Bernoulli likelihood is $\hat p^y(1-\hat p)^{1-y}$. If $y=1$ this is $\hat p$. If $y=0$ it is $1-\hat p$. Under the likelihood model the training outcomes are independent given their inputs and the parameters. Multiply the row likelihoods to obtain the training likelihood. Taking logs turns the product into a sum, and changing the sign converts maximisation to minimisation.

For $n$ training rows, let $y_i$ be the observed label and $\hat p_i$ the probability for row $i$. The mean negative log-likelihood is the **binary cross-entropy**:

$$
\mathcal{L}_{\mathrm{BCE}}=-\frac{1}{n}\sum_{i=1}^n
\left[y_i\log\hat p_i+(1-y_i)\log(1-\hat p_i)\right].
$$

Loss grows as the model becomes confidently wrong. A positive example predicted at $0.8$ contributes about $0.223$. One predicted at $0.2$ contributes about $1.609$. Classifying the latter as zero tells you which side of the threshold it falls on. Its loss also tells you how much probability the model assigned to the outcome that actually occurred.

### Check the model against a constant baseline

Suppose five of twenty validation tiles crack. A classifier that always predicts no crack gets fifteen labels right. Any model using inspection time should improve on a relevant baseline for the studio's decision. For the probability task, fit a constant model on the training tiles. With twelve cracks among forty training examples, its fitted probability is $12/40=0.3$. The intercept setting is $\log(3/7)$, the log-odds of that proportion. The constant loss on the validation batch is $-[5\log(0.3)+15\log(0.7)]/20\approx0.5685$.

The baseline has the same thresholded accuracy as predicting no crack on every tile at threshold one half, yet it gives a well-defined probability to every observed outcome. Compare the full model's held-out cross-entropy to that constant prediction. A worse result is a reason to inspect the features, the penalty or a change in the data. In the studio, a batch composition change could move the baseline crack rate. Fitting the intercept on the old batches and evaluating it on a later batch makes that shift visible. Estimating the baseline probability from the same batch used to report its loss would give it information unavailable when making the predictions.

Compute the loss from scores in an implementation. Exponentiating an extreme score directly can overflow, and computing $1-\hat p_i$ may round to zero before the log. If $t_i=(1-2y_i)z_i$, then the row loss is $\log(1+e^{t_i})$. A stable evaluation uses $\max(t_i,0)+\log(1+e^{-|t_i|})$. The second exponential has a nonpositive argument.

## Work one gradient step

Let $\mathbf X$ have one training example per row, let $\hat{\mathbf p}$ contain the probabilities and let $\mathbf y$ contain the labels. For each row, the sigmoid derivative has a factor $\hat p_i(1-\hat p_i)$. The derivative of cross-entropy with respect to $\hat p_i$ is $(\hat p_i-y_i)/[\hat p_i(1-\hat p_i)]$ before dividing by $n$. The product cancels, leaving a score derivative of $\hat p_i-y_i$ for the row loss. Multiply these row errors by feature values and average to obtain the weight gradient:

$$
\nabla_{\mathbf w}\mathcal{L}_{\mathrm{BCE}}=\frac{1}{n}\mathbf X^\top(\hat{\mathbf p}-\mathbf y),
\qquad
\frac{\partial\mathcal{L}_{\mathrm{BCE}}}{\partial b}=\frac{1}{n}\sum_i(\hat p_i-y_i).
$$

Take one feature with training values $(-2,0,1)$ and labels $(0,1,1)$. At weight and intercept zero, every probability is $0.5$ and the mean loss is $\log 2\approx 0.6931$. The row errors are $(0.5,-0.5,-0.5)$. Their feature-weighted average is $(-1+0-0.5)/3=-0.5$, and their plain average is $-1/6$. Gradient descent subtracts these gradients times the learning rate. With rate $0.6$ the weight becomes $0.3$ and the intercept becomes $0.1$.

The new scores are $(-0.5,0.1,0.4)$, with probabilities approximately $(0.3775,0.5250,0.5987)$. The mean loss falls to about $0.5438$. The row with feature zero influenced the intercept but contributed zero to this weight gradient.

```check
question: 'For a row with $y=0$, $\hat p=0.8$ and feature value $2$, what does the row add to the slope gradient before averaging?'
choices: ['$-1.6$', '$0.8$', '$1.6$']
answer: 2
explanation: 'Multiply the row error $0.8-0$ by the feature value $2$. The gradient contribution is $1.6$. Its negative, $-1.6$, points in the descent direction. The value $0.8$ is just the row error without the feature factor.'
```

## Set a boundary and control the weights

If the decision rule flags $\hat p\ge 0.5$, its boundary is $\mathbf w^\top\mathbf x+b=0$. In two dimensions this is a line for nonzero $\mathbf{w}$. At threshold $0.8$ the required score becomes $\log 4$. For fixed parameters, changing the probability threshold translates the boundary along its normal without changing its orientation. The studio can try several thresholds on validation data, looking at how many cracks the inspectors would find and how many tiles they would have to inspect.

A perfectly separating direction puts every positive score above zero and every negative score below zero. Multiplying the direction and intercept by a growing positive constant then pushes every example towards its observed outcome. The training loss tends to zero, while no finite coefficients attain zero. So an unpenalised fit on separable data can keep growing in magnitude after its training classifications have stopped changing.

Adding a penalty $\lambda\|\mathbf w\|_2^2/2$ with $\lambda>0$ discourages large slopes. The factor $1/2$ makes the penalty gradient $\lambda\mathbf w$. The intercept often remains unpenalised so the fitted baseline can reflect the class balance. Recheck validation loss as well as the chosen decision threshold. The penalty strength controls the fit, while the threshold controls the action taken from the resulting probabilities.

```check
question: 'You fix the fitted parameters and raise the flagging threshold from $0.5$ to $0.8$. Which score lies on the new boundary?'
choices: ['$0.8$', '$\log 4$', '$0$']
answer: 1
explanation: 'The boundary uses the log-odds of the threshold. Odds at $0.8$ are four to one. A score of $0.8$ gives a different probability, and score zero gives the original threshold of $0.5$.'
```

```lab
key: decision-boundary
```
