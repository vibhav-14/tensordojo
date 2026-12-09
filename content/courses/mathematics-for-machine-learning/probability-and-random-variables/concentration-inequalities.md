---
slug: concentration-inequalities
title: "Concentration inequalities"
summary: "Bound tail probabilities with the Markov, Chebyshev and Hoeffding inequalities, use them to size evaluation sets, and see how a union bound carries a guarantee over many models at once."
estimated_minutes: 17
prerequisites: [limit-theorems]
notation: [markov-inequality, hoeffding-inequality]
---

The central limit theorem is approximate and asymptotic. Sometimes we need a statement that is *guaranteed* for a finite sample: "with probability at least $95\%$, this measured accuracy is within $2$ points of the truth". **Concentration inequalities** give such bounds. They are usually looser than the CLT, but they hold for every $n$ and need only mild assumptions about the data.

## Markov's inequality

If $X \ge 0$ and $a > 0$, then

$$P(X \ge a) \le \frac{\mathbb{E}[X]}{a}$$

The proof is one line: $X \ge a\,\mathbb{1}[X \ge a]$ for non-negative $X$, so taking expectations gives $\mathbb{E}[X] \ge a\,P(X \ge a)$. The bound needs only the mean. If a service has an average response time of $40$ ms, then at most $40/200 = 20\%$ of requests take $200$ ms or longer, whatever the distribution looks like. The price of such generality is looseness: the true fraction is usually far smaller.

```check
question: 'The average number of tokens in a prompt is $300$. Which is the best bound that Markov''s inequality gives for the fraction of prompts with at least $1500$ tokens?'
answer: "0.2"
accept: [".2", "20%", "1/5"]
explanation: 'The prompt length is non-negative, so $P(X \ge 1500) \le 300/1500 = 0.2$. At most one prompt in five can be that long.'
```

## Chebyshev's inequality

Apply Markov's inequality to the non-negative variable $(X - \mu)^2$ with threshold $k^2\sigma^2$:

$$P\big(|X - \mu| \ge k\sigma\big) \le \frac{1}{k^2}$$

It bounds the probability of straying $k$ standard deviations from the mean for *any* distribution with finite variance. If requests have mean $40$ ms and standard deviation $10$ ms, then at least $8/9 \approx 89\%$ of requests are within $3\sigma$, that is within $[10, 70]$ ms; the bound $1/9$ applies to the rest. For a normal distribution the true fraction beyond $3\sigma$ is $0.27\%$, so Chebyshev is conservative, but it holds when nothing else is known.

Applied to a sample mean, whose variance is $\sigma^2/n$, it gives $P(|\bar{X}_n - \mu| \ge t) \le \sigma^2/(nt^2)$, a complete proof of the weak law of large numbers when the variance is finite. The bound decays only like $1/n$, though; much faster decay is available when the variables are bounded.

## Hoeffding's inequality

Let $X_1, \dots, X_n$ be independent with each $X_i \in [0, 1]$ and $\mathbb{E}[X_i] = \mu_i$, and let $\mu$ be the average of the $\mu_i$. Then

$$P\big(|\bar{X}_n - \mu| \ge t\big) \le 2e^{-2nt^2}$$

The probability of a deviation falls **exponentially** in $nt^2$. (For variables bounded in $[a, b]$ the exponent becomes $-2nt^2/(b-a)^2$.) Accuracy measurements are the typical use: each $X_i$ is the indicator that example $i$ is classified correctly, which lies in $[0, 1]$ whatever the model.

### How big a test set?

We want the measured accuracy to be within $t$ of the truth with probability at least $1 - \delta$. Set the bound $2e^{-2nt^2} \le \delta$ and solve for $n$:

$$n \ge \frac{\ln(2/\delta)}{2t^2}$$

For $t = 0.02$ and $\delta = 0.05$: $n \ge \ln(40)/(2 \cdot 0.0004) = 3.689/0.0008 \approx 4611$ examples. The requirement scales as $1/t^2$ (halving the tolerance quadruples the data) but only as $\ln(1/\delta)$ in the confidence (demanding $99.9\%$ instead of $95\%$ costs about twice as much, not a thousand times as much).

For comparison, the CLT with the worst-case variance $\sigma^2 = 0.25$ (accuracy $0.5$) gives $n \ge (1.96 \cdot 0.5/0.02)^2 = 2401$. Hoeffding asks for about twice as much, the price of a guarantee that holds for every $n$, every accuracy and every bounded outcome. It is also loose when the variance is small: with accuracy $0.8$, $n = 1000$ and $t = 0.03$, the bound is $2e^{-1.8} \approx 0.33$, while the exact binomial probability of such a deviation is about $0.020$. Chebyshev's $1/n$ bound, using the true variance $0.16$, gives $0.178$ there, better than Hoeffding at this size; at $n = 5000$ Hoeffding's $2.5 \times 10^{-4}$ overtakes Chebyshev's $0.036$ by a wide margin because it decays exponentially.

```check
question: 'Using $n \ge \ln(2/\delta)/(2t^2)$, how many test examples guarantee, with probability at least $0.95$, that the measured accuracy is within $t = 0.05$ of the true accuracy? Round up.'
answer: "738"
accept: ["738 examples"]
explanation: '$\ln(2/0.05) = \ln 40 \approx 3.689$ and $2t^2 = 2 \cdot 0.0025 = 0.005$. So $n \ge 3.689/0.005 \approx 737.8$, which rounds up to $738$.'
```

## The union bound and many models

Often we compare many candidates and want a guarantee that holds for all of them at once. For any events $A_1, \dots, A_K$,

$$P\Big(\bigcup_{k=1}^K A_k\Big) \le \sum_{k=1}^K P(A_k)$$

(inclusion-exclusion with every overlap thrown away: an upper bound, with equality only when the overlaps have probability zero). If each of $K$ models has a measured accuracy that misses its true accuracy by $t$ with probability at most $2e^{-2nt^2}$, then the probability that *any* of them misses is at most $2Ke^{-2nt^2}$. Requiring this to be at most $\delta$:

$$n \ge \frac{\ln(2K/\delta)}{2t^2}$$

With $K = 100$ candidate models, $t = 0.02$ and $\delta = 0.05$ the requirement is $\ln(4000)/0.0008 \approx 10\,368$ examples, about $2.2$ times what one model needs. The cost of comparing $100$ models is only logarithmic in $K$.

## Generalisation bounds, in outline

The same argument bounds the gap between training and true error. Let $\hat{R}(h)$ be the average loss of a hypothesis $h$ on $n$ i.i.d. training examples and $R(h)$ its true expected loss, both in $[0, 1]$, and let the model be chosen from a *finite* set of $K$ hypotheses fixed before seeing the data. Then, with probability at least $1 - \delta$, for all hypotheses at once,

$$|R(h) - \hat{R}(h)| \le \sqrt{\frac{\ln(2K/\delta)}{2n}}$$

For $K = 100$, $n = 5000$ and $\delta = 0.05$ the gap is at most $0.029$. The message is qualitative as much as numerical: the more candidates a procedure chooses among, the larger the gap that can arise by luck, and more data shrinks it like $1/\sqrt{n}$. Real models have enormous, continuous hypothesis sets, so the union bound over $K$ is replaced by measures of capacity, and the resulting bounds are often very loose in practice. They are still the source of the idea that the test set must not be reused repeatedly for selection.

```check
question: 'You evaluate $K = 50$ models on the same test set of $n$ examples and report the best. Why is the measured accuracy of the best model optimistic, and what does the union bound say?'
choices:
  - 'Choosing the maximum selects the model whose error happened to be favourable; the union bound limits the probability that any of the $K$ deviates by at least $t$ to $2Ke^{-2nt^2}$.'
  - 'It is not optimistic, because each model alone satisfies Hoeffding''s bound.'
  - 'It is optimistic only if the models were trained on the test set.'
  - 'The union bound shows that the best model is always within $t$ of its true accuracy.'
answer: 0
explanation: 'Each individual guarantee holds for a model chosen *before* looking at the test data. Picking the best of $K$ after the fact exploits the luck in the measurement. The union bound handles this honestly: the probability that any of the $K$ deviates by $t$ is at most $2Ke^{-2nt^2}$, so the guaranteed accuracy gap widens with $\ln K$.'
```
