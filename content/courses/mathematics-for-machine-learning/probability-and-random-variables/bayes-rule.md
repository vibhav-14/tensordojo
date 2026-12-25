---
slug: bayes-rule
title: "Total probability and Bayes' rule"
summary: "Use the law of total probability and Bayes' rule to update beliefs with evidence, respect base rates, work with natural frequencies and odds, and see the same rule at work in classifiers and Bayesian inference."
estimated_minutes: 18
prerequisites: [conditional-probability]
labs: [bayes-updater]
notation: [bayes-rule, posterior-proportional, conditional-probability]
---

Modelling usually runs in one direction and questions in the other. We know how a fraud detector behaves *given* that a transaction is fraudulent, but we want to know whether a flagged transaction *is* fraudulent. Bayes' rule is the bridge, and it explains why a good detector can still be wrong most of the time it raises an alarm.

## The law of total probability

A **partition** of $\Omega$ is a collection of events $H_1, \dots, H_k$ that are pairwise disjoint and together cover $\Omega$. Any event $E$ splits along a partition, and the multiplication rule gives each piece:

$$P(E) = \sum_{i=1}^{k} P(E \cap H_i) = \sum_{i=1}^{k} P(E \mid H_i)\,P(H_i)$$

This is the **law of total probability**: the overall chance of $E$ is the average of its chance under each scenario, weighted by how likely each scenario is. It is how a marginal is built from conditionals. In the spam example of the last lesson, $P(\text{free}) = 0.4 \cdot 0.5 + 0.6 \cdot 0.05$ used exactly this with the partition {spam, ham}.

## Bayes' rule

Write the multiplication rule both ways, $P(H \mid E)P(E) = P(E \mid H)P(H)$, and divide by $P(E)$:

$$P(H \mid E) = \frac{P(E \mid H)\,P(H)}{P(E)}$$

The four parts have names:

- $P(H)$, the **prior**: belief in the hypothesis before seeing the evidence;
- $P(E \mid H)$, the **likelihood**: how probable the evidence is if the hypothesis is true;
- $P(E)$, the **evidence** (or marginal likelihood), computed by total probability;
- $P(H \mid E)$, the **posterior**: belief after seeing the evidence.

## Base rates: a fraud detector

A payments team runs a fraud detector. Out of all transactions, $0.5\%$ are fraudulent: the prior is $P(\text{fraud}) = 0.005$. The detector flags $90\%$ of fraudulent transactions, so $P(\text{flag} \mid \text{fraud}) = 0.9$, and wrongly flags $4\%$ of legitimate ones, so $P(\text{flag} \mid \text{legit}) = 0.04$. A transaction is flagged. How likely is it to be fraud?

By total probability, $P(\text{flag}) = 0.9 \cdot 0.005 + 0.04 \cdot 0.995 = 0.0045 + 0.0398 = 0.0443$. Then

$$P(\text{fraud} \mid \text{flag}) = \frac{0.9 \cdot 0.005}{0.0443} \approx 0.102$$

Only about $10\%$ of flagged transactions are fraudulent, even though the detector catches $90\%$ of fraud. People tend to ignore the prior and answer something near $90\%$: this is **base-rate neglect**.

**Natural frequencies** make the same calculation hard to get wrong. Imagine $100\,000$ transactions:

- $500$ are fraudulent, of which $0.9 \cdot 500 = 450$ are flagged;
- $99\,500$ are legitimate, of which $0.04 \cdot 99\,500 = 3980$ are flagged.

Among the $450 + 3980 = 4430$ flagged transactions, $450$ are fraud: $450/4430 \approx 0.102$. Rare events produce many more false alarms than true alarms unless the false positive rate is much smaller than the base rate.

```check
question: 'A different detector has the same $90\%$ detection rate and the same $4\%$ false positive rate, but now fraud makes up $20\%$ of the transactions it screens. What is $P(\text{fraud} \mid \text{flag})$, to two decimal places?'
answer: "0.85"
accept: [".85", "85%", "0.849", "0.8491", "45/53"]
explanation: 'Per $1000$ transactions: $200$ fraudulent, $180$ flagged; $800$ legitimate, $32$ flagged. So $180/(180 + 32) = 180/212 \approx 0.849$. The same detector is far more trustworthy when the base rate is higher.'
```

## Odds form and sequential updating

Dividing Bayes' rule for $H$ by the same rule for its complement cancels $P(E)$ and leaves the **odds form**:

$$\underbrace{\frac{P(H \mid E)}{P(H^c \mid E)}}_{\text{posterior odds}} = \underbrace{\frac{P(H)}{P(H^c)}}_{\text{prior odds}} \times \underbrace{\frac{P(E \mid H)}{P(E \mid H^c)}}_{\text{likelihood ratio}}$$

Evidence multiplies the odds by the likelihood ratio. For the fraud detector: prior odds $0.005/0.995 \approx 0.00503$, likelihood ratio $0.9/0.04 = 22.5$, so posterior odds $\approx 0.113$. Converting odds $o$ back to a probability uses $p = o/(1+o)$, which gives $0.113/1.113 \approx 0.102$ again.

This makes **sequential updating** easy: today's posterior is tomorrow's prior. Suppose a second, separate rule that checks for a device mismatch fires on $70\%$ of fraudulent and $5\%$ of legitimate transactions, and that, given the status, its output is independent of the first flag. If it also fires, its likelihood ratio is $0.7/0.05 = 14$ and

$$\text{odds} = 0.113 \times 14 \approx 1.58, \qquad P(\text{fraud}) = \frac{1.58}{2.58} \approx 0.61$$

Two weak-ish signals together make fraud likely. The order in which independent pieces of evidence arrive does not change the final posterior.

```check
question: 'A hypothesis has prior odds of $1:4$ (that is, $1/4$). Evidence arrives with likelihood ratio $8$. What are the posterior odds?'
answer: "2"
accept: ["2:1", "2.0", "2 to 1"]
explanation: 'Posterior odds $=$ prior odds $\times$ likelihood ratio $= \frac14 \cdot 8 = 2$, that is $2:1$ in favour, or a probability of $2/3$.'
```

## Bayes' rule over many hypotheses

With several hypotheses $H_1, \dots, H_k$ forming a partition,

$$P(H_i \mid E) = \frac{P(E \mid H_i)\,P(H_i)}{\sum_j P(E \mid H_j)\,P(H_j)}$$

The denominator is the same for every $i$, so the posterior is the product likelihood $\times$ prior, **normalised** to add to $1$. That is why it is often written with a proportionality sign.

**Example: an ad's click rate.** An ad's true click probability $\theta$ is one of three values, with prior beliefs $P(\theta = 0.05) = 0.5$, $P(\theta = 0.10) = 0.3$ and $P(\theta = 0.20) = 0.2$. We show it $20$ times and see $3$ clicks (in some particular order). Under click rate $\theta$ and independent impressions, that sequence has likelihood $\theta^3(1-\theta)^{17}$:

| $\theta$ | prior | likelihood | prior $\times$ likelihood | posterior |
|---|---|---|---|---|
| 0.05 | 0.5 | $5.23\times10^{-5}$ | $2.61\times10^{-5}$ | 0.233 |
| 0.10 | 0.3 | $1.67\times10^{-4}$ | $5.00\times10^{-5}$ | 0.446 |
| 0.20 | 0.2 | $1.80\times10^{-4}$ | $3.60\times10^{-5}$ | 0.321 |

The observed rate of $3/20 = 0.15$ sits between the last two candidates, and the posterior moves weight toward them while keeping some on $0.05$. The data did not make us certain, and more impressions would sharpen the posterior further.

The lab holds both examples of this lesson. Under **Fraud detector**, add **Flagged** and then **Device mismatch**, and watch the belief in fraud go from $0.5\%$ to $10.2\%$ to $61.3\%$. Add them in the other order and you end in the same place. Raise the base rate and see how much the same flag is worth. Under **Ad click rate**, load the $3$ clicks in $20$ views, then change the prior weights to see how far the prior still matters.

```lab
key: bayes-updater
```

## Where this shows up in ML

- **Generative classifiers.** For a label $y$ and features $\mathbf{x}$, $P(y \mid \mathbf{x}) \propto P(\mathbf{x} \mid y)\,P(y)$. Naive Bayes models $P(\mathbf{x} \mid y)$ with conditional independence and then applies exactly this formula.
- **Bayesian inference.** For model parameters $\theta$ and data $\mathcal{D}$:

$$p(\theta \mid \mathcal{D}) \propto p(\mathcal{D} \mid \theta)\,p(\theta)$$

  Prior beliefs about $\theta$, combined with the likelihood of the data, give a posterior over parameters. Maximising the likelihood ignores the prior; maximising the posterior (called MAP estimation) includes it, and a regulariser can be read as a prior.
- **Calibration and base rates.** The precision of any detector depends on the class balance of the data it meets, not only on its error rates. A model validated on a balanced test set can behave very differently in production, where positives are rare.

```check
question: 'A classifier has $95\%$ recall and a $2\%$ false positive rate. Positives are $1\%$ of the traffic it sees. Which statement about $P(\text{positive} \mid \text{flagged})$ is correct?'
choices:
  - 'It is about $95\%$, because that is the recall.'
  - 'It is about $98\%$, because the false positive rate is only $2\%$.'
  - 'It is about $32\%$: per $10\,000$ items, $95$ true positives are flagged along with about $198$ false positives.'
  - 'It cannot be computed without knowing the number of features.'
answer: 2
explanation: 'Per $10\,000$ items, $100$ are positive and $95$ of those are flagged; $9900$ are negative and $0.02 \cdot 9900 = 198$ are flagged. So $95/(95 + 198) \approx 0.324$. Recall and false positive rate are conditional on the true class and are not the posterior given a flag.'
```
