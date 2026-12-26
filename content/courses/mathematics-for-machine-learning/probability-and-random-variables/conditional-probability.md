---
slug: conditional-probability
title: "Conditional probability and independence"
summary: "Compute probabilities given partial information, chain them with the multiplication rule, test events for independence and conditional independence, and spot the common errors that come from conditioning on the wrong thing."
estimated_minutes: 20
prerequisites: [probability-foundations]
labs: [bayes-updater]
notation: [conditional-probability, independent-events, conditionally-independent]
---

Probabilities change when we learn something. The chance that an email is spam is one number; the chance that it is spam *given that it contains the word "winner"* is another. Conditional probability is the rule for updating, and independence is the special case where nothing needs updating. Almost every model in ML is a statement about conditional probabilities, so this lesson is worth reading slowly.

## Conditioning as restriction

Take a content-moderation system. Over $1000$ posts, a classifier flags some ($F$) and human reviewers later decide which posts truly violate the rules ($V$). The counts:

| | flagged ($F$) | not flagged ($F^c$) | total |
|---|---|---|---|
| violating ($V$) | 90 | 30 | 120 |
| not violating ($V^c$) | 60 | 820 | 880 |
| total | 150 | 850 | 1000 |

Picking a post uniformly, $P(V) = 120/1000 = 0.12$. Now suppose we are told the post was flagged. Only the $150$ flagged posts are still possible, and $90$ of them violate the rules:

$$P(V \mid F) = \frac{90}{150} = 0.6$$

This is the **conditional probability** of $V$ given $F$. In general, for an event $B$ with $P(B) > 0$,

$$P(A \mid B) = \frac{P(A \cap B)}{P(B)}$$

Here $P(V \cap F) = 90/1000$ and $P(F) = 150/1000$, and the common factor $1000$ cancels. The recipe is: keep only the outcomes in $B$, then rescale so they add to $1$. Conditioning on $B$ turns $B$ into the new certain event, and $P(\cdot \mid B)$ obeys all the rules of probability, including $P(A^c \mid B) = 1 - P(A \mid B)$.

Note the direction. The reverse conditional is a different number: $P(F \mid V) = 90/120 = 0.75$ is the recall of the classifier, the fraction of violations it catches, while $P(V \mid F) = 0.6$ is its precision. The two share a numerator and differ in the denominator.

```check
question: 'Using the table above, what is $P(F \mid V^c)$, the probability that a post is flagged given that it does not violate the rules?'
answer: "60/880"
accept: ["0.068", "0.0682", "3/44", "6.8%", "0.07"]
explanation: 'Restrict to the $880$ non-violating posts; $60$ of them are flagged. So $P(F \mid V^c) = 60/880 = 3/44 \approx 0.068$, the false positive rate.'
```

## The multiplication rule

Rearranging the definition gives the **multiplication rule**:

$$P(A \cap B) = P(B)\,P(A \mid B) = P(A)\,P(B \mid A)$$

It builds the probability of a joint event in stages, and it extends to any number of events as the **chain rule**:

$$P(A_1 \cap A_2 \cap A_3) = P(A_1)\,P(A_2 \mid A_1)\,P(A_3 \mid A_1 \cap A_2)$$

**Example.** A validation pool holds $10$ examples, $4$ of them "hard". We draw $3$ examples one at a time without replacement. What is the probability that all three are hard? The first is hard with probability $4/10$. Given that, $3$ hard examples remain among $9$, and then $2$ among $8$:

$$P = \frac{4}{10}\cdot\frac{3}{9}\cdot\frac{2}{8} = \frac{24}{720} = \frac{1}{30}$$

The same answer comes from counting: $\binom{4}{3}/\binom{10}{3} = 4/120 = 1/30$.

A **probability tree** organises such calculations. Each branch carries the conditional probability of the step it represents, and the probability of a path is the product along it:

```
start
 +-- hard (0.4)
 |    +-- hard (3/9)       path: 0.4 * 3/9
 |    +-- not hard (6/9)
 +-- not hard (0.6)
      +-- ...
```

Probabilities on the branches leaving any node add to $1$, and the leaves together carry total probability $1$.

The lab multiplies along the two paths of such a tree for a fraud detector. Read "fraud" as "violating" and set it close to the moderation table: **Base rate of fraud** to $12\%$, **Fraud that is flagged** to $75\%$ and **Legitimate that is flagged** to $7\%$. Add the evidence **Flagged** and read the table of the last update. Each product is one path, such as $0.12 \cdot 0.75 = 0.09$, and dividing it by the total over both paths gives $P(V \mid F) \approx 0.59$, near the $0.6$ found by counting.

```lab
key: bayes-updater
```

## Independence

Events $A$ and $B$ are **independent**, written $A \perp B$, when

$$P(A \cap B) = P(A)\,P(B)$$

Equivalently (when $P(B) > 0$), $P(A \mid B) = P(A)$: learning that $B$ occurred does not move the probability of $A$.

Independence is a numerical fact to be *checked*, not a feeling. In the moderation table, $P(V)\,P(F) = 0.12 \cdot 0.15 = 0.018$, but $P(V \cap F) = 0.09$. The events are far from independent, which is exactly what we want from a useful classifier: a flag carries information.

**A genuinely independent case.** Two replicas of a service fail on a given day with probability $0.1$ each, independently. Then both fail with probability $0.1 \cdot 0.1 = 0.01$, and at least one fails with probability $1 - 0.9^2 = 0.19$ (the complement rule: not both survive).

Two warnings:

- **Independent is not the same as disjoint.** If $A$ and $B$ are disjoint with positive probabilities, then $P(A \cap B) = 0 \ne P(A)P(B)$. Knowing that one happened tells you the other did not, which is as dependent as it gets.
- **Pairwise is not mutual.** Several events are *mutually* independent only if the product rule holds for every sub-collection. When ML papers say "i.i.d. examples" (independent and identically distributed), they mean the strong, mutual kind.

```check
question: 'Events $A$ and $B$ have $P(A) = 0.5$, $P(B) = 0.4$ and $P(A \cap B) = 0.2$. Which statement is true?'
choices:
  - '$A$ and $B$ are independent, since $0.5 \cdot 0.4 = 0.2$.'
  - '$A$ and $B$ are disjoint, since $P(A \cap B)$ is small.'
  - '$A$ and $B$ are dependent, since $P(A \cap B) \ne P(A) + P(B)$.'
  - '$A$ and $B$ are independent, since $P(A \cap B) \ne 0$.'
answer: 0
explanation: 'The product rule holds: $0.5 \cdot 0.4 = 0.2 = P(A \cap B)$, so they are independent. They are not disjoint because the intersection has positive probability. The comparison with $P(A) + P(B)$ is irrelevant to independence, and a non-zero intersection does not prove independence either.'
```

## Conditional independence

Often two variables are dependent overall but become independent once a third is known. Events $A$ and $B$ are **conditionally independent given $C$**, written $A \perp B \mid C$, when

$$P(A \cap B \mid C) = P(A \mid C)\,P(B \mid C)$$

**Spam example.** Let $S$ be "the email is spam", with $P(S) = 0.4$. Within spam, the word "free" appears with probability $0.5$ and "winner" with probability $0.3$, independently of each other. Within ham (not spam), the probabilities are $0.05$ and $0.02$, again independent. Given the class, the two words are conditionally independent. Overall:

- $P(\text{free}) = 0.4 \cdot 0.5 + 0.6 \cdot 0.05 = 0.23$
- $P(\text{winner}) = 0.4 \cdot 0.3 + 0.6 \cdot 0.02 = 0.132$
- $P(\text{free and winner}) = 0.4 \cdot 0.15 + 0.6 \cdot 0.001 = 0.0606$

The product $0.23 \cdot 0.132 = 0.03036$ is about half of $0.0606$. The words are *not* independent overall: seeing "free" raises the chance of spam, which raises the chance of "winner". The dependence flows entirely through the class. This is the assumption behind **naive Bayes** classifiers, which treat all features as conditionally independent given the label. It is rarely exactly true, but it keeps the number of model parameters small.

Conditional independence is neither weaker nor stronger than independence: it can hold when independence fails (as above) and fail when independence holds.

## Reasoning errors to avoid

- **Transposing the conditional** (the "prosecutor's fallacy"). $P(A \mid B)$ and $P(B \mid A)$ are different. Suppose most crashed training runs used mixed precision ($P(\text{mixed} \mid \text{crash})$ is high). That does not mean mixed precision usually crashes ($P(\text{crash} \mid \text{mixed})$ may be tiny), because most runs use it. The next lesson gives the formula that converts one into the other.
- **Ignoring the base rate.** A small $P(V)$ makes $P(V \mid F)$ much lower than the classifier's recall suggests.
- **Assuming independence because there is no obvious link.** Features collected by the same process, or in the same time window, are often dependent. Check with data.
- **Conditioning on an event of probability zero** is undefined by the formula; continuous variables handle it with densities, later in this module.

```check
question: 'In the spam example, which assumption lets naive Bayes multiply $P(\text{free} \mid S)\,P(\text{winner} \mid S)$ to get $P(\text{free and winner} \mid S)$?'
choices:
  - 'The two words are independent overall, ignoring the class.'
  - 'The two words are conditionally independent given the class.'
  - 'The two words are disjoint events.'
  - 'The class is independent of both words.'
answer: 1
explanation: 'The product formula is the definition of conditional independence given $S$. In the example the words are not independent overall (the probability of both is $0.0606$, not $0.03036$), they can both appear in one email so they are not disjoint, and the class is clearly informative about both words.'
```
