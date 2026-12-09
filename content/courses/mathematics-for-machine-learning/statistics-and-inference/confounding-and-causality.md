---
slug: confounding-and-causality
title: "Correlation, confounding and experiments"
summary: "Recognise confounding, selection bias and Simpson's paradox, draw simple causal diagrams, and explain why randomised experiments support causal claims that observational data alone cannot."
estimated_minutes: 22
prerequisites: [comparing-models, conditional-expectation]
notation: [do-operator, causal-arrow, sample-mean]
---

Every method so far describes what is in a dataset: averages, intervals, differences. Whether a difference means that changing one thing will change another is a separate question, and statistics alone cannot answer it from observational data. This lesson names the usual traps and the one tool that avoids them.

## Correlation without causation

Two variables are **correlated** when knowing one helps predict the other. That can happen because $X$ causes $Y$, because $Y$ causes $X$, or because a third variable $Z$ drives both. Such a $Z$ is a **confounder**.

Recall that the **covariance** $\operatorname{Cov}(X, Y)$ is the average product of the deviations of the two variables from their means, and the **correlation** is the covariance divided by the product of the standard deviations, a number between $-1$ and $1$. A **conditional expectation** $\mathbb{E}[Y \mid X = x]$ is the average of $Y$ among cases where $X$ equals $x$.

Here is a simulated case, with the causal story built in. Let $Z$ be a standard normal variable (a bell-curve variable with mean $0$ and variance $1$), let $X = Z + \varepsilon_1$ and $Y = 2Z + \varepsilon_2$, where $\varepsilon_1, \varepsilon_2$ are independent standard normal noise terms. So $Z$ causes both, and $X$ has **no effect** on $Y$ whatsoever. In $100{,}000$ simulated rows, the correlation between $X$ and $Y$ is $0.63$ and the regression slope of $Y$ on $X$ is $1.00$ (the theory is $\frac{\operatorname{Cov}(X, Y)}{\operatorname{Var}(X)} = \frac{2}{2} = 1$). A model fitted to this data predicts $\mathbb{E}[Y \mid X = 3] \approx 3$ and would be accurate for predicting $Y$ from $X$ in new data from the same process. Yet it would be badly wrong about what happens if you change $X$.

If $Z$ is measured and added to the regression, the coefficient on $X$ falls to about $0$ (in the simulation, $0.0004$) and the coefficient on $Z$ is $2.00$: adjusting for the confounder removes the spurious effect. But adjustment only works for confounders you have measured and modelled correctly.

## Causal diagrams

A **causal diagram** draws a variable as a node and "directly influences" as an arrow. Three small shapes cover most cases.

- **Fork** (common cause): $X \leftarrow Z \to Y$. $X$ and $Y$ are associated through $Z$ without either influencing the other. Adjusting for $Z$ blocks the false association.
- **Chain** (mediator): $X \to M \to Y$. $X$ affects $Y$ through $M$. Adjusting for $M$ would hide a real effect.
- **Collider**: $X \to Y \leftarrow Z$. Here $X$ and $Z$ are independent causes of $Y$. Conditioning on $Y$ (or selecting data by $Y$) creates an association between $X$ and $Z$ that was not there. If admission to a programme depends on either talent or luck, then among the admitted, people with little talent were probably lucky.

```check
question: 'In the diagram $X \leftarrow Z \to Y$, what is $Z$?'
choices:
  - 'A collider'
  - 'A confounder: a common cause of $X$ and $Y$'
  - 'A mediator on the path from $X$ to $Y$'
  - 'The outcome'
answer: 1
explanation: 'Arrows leave $Z$ for both $X$ and $Y$, so $Z$ is their common cause, a confounder. A collider has two arrows pointing into it, and a mediator sits between $X$ and $Y$ on a chain $X \to M \to Y$.'
```

## Selection bias

**Selection bias** appears when the rows you can see were chosen in a way related to the outcome. A lender's training data contain repayment outcomes only for applicants it approved, so a model fitted to them says nothing reliable about applicants who would have been rejected. A survey answered only by the unhappy overstates unhappiness. Evaluating a spam filter only on mail that reached a human reviewer misses everything the filter already blocked. The remedy is to understand how rows enter the dataset, and where possible to collect some data without the filter.

## Simpson's paradox

A trend in the whole population can reverse inside every subgroup. Here are two models scored for correctness on test examples, split into an easy slice and a hard slice.

| | A: correct / total | B: correct / total |
|---|---|---|
| easy test slice | $46 / 50 = 92.0\%$ | $252 / 280 = 90.0\%$ |
| hard test slice | $165 / 300 = 55.0\%$ | $30 / 60 = 50.0\%$ |
| **whole test set** | $211 / 350 = 60.3\%$ | $282 / 340 = 82.9\%$ |

A beats B on the easy slice and on the hard slice, yet B looks better overall by more than twenty-two points. There is no arithmetic mistake. The two models were tried on different mixes: B was scored mostly on easy examples ($82\%$ of its sample) while A was scored mostly on hard ones ($86\%$). Difficulty is a confounder: it affects both which model was scored on the example and whether the answer was right.

When the groups are comparable in everything but the model, compare within groups, or compute each model's accuracy on a common mix. On an even mix of easy and hard, A scores $0.5 \times 0.92 + 0.5 \times 0.55 = 73.5\%$ and B scores $0.5 \times 0.90 + 0.5 \times 0.50 = 70.0\%$. Which comparison is right depends on the causal story, not on the data: the aggregate would be the right number only if the mix itself was part of what is being compared.

```check
question: 'In the table above, model B has the higher overall accuracy but is lower than model A on both the easy and the hard slice. What explains this?'
choices:
  - 'The accuracies were computed incorrectly'
  - 'B was scored on a much larger share of easy examples than A, so example difficulty confounds the overall comparison'
  - 'Model B is better on average, so it must be better on some segment'
  - 'Correlation is always reversed in subgroups'
answer: 1
explanation: 'The overall rate is a weighted average of the segment rates, and the weights differ: B''s sample is mostly easy examples, A''s mostly hard ones. A reversal of this kind needs unequal group mixes. It does not mean the arithmetic is wrong, and it does not happen in every dataset.'
```

## Interventions and randomisation

The simulated example showed the difference between two questions:

- **Observing:** what is $\mathbb{E}[Y \mid X = 3]$ among rows where $X$ happened to equal $3$? About $3$.
- **Intervening:** what is $\mathbb{E}[Y \mid \operatorname{do}(X = 3)]$, the average of $Y$ if we **set** $X$ to $3$ for everyone, severing the arrow from $Z$? $Y$ depends only on $Z$ and noise, so it stays at its overall average, $0$.

The notation $\operatorname{do}(X = x)$ marks the second question; in general the two quantities differ.

The cleanest way to answer an interventional question is to perform it. In a **randomised experiment**, a coin flip (not the unit's characteristics, not the experimenter's judgement) decides who gets the treatment. Then the treatment is independent of every other variable, measured or not, and each such variable has the same distribution in both groups apart from chance. The arrow from any confounder into the treatment is cut by design. A difference in outcomes between groups, beyond sampling noise, can then be attributed to the treatment. This holds for the population that was randomised and under conditions such as units not affecting each other's outcomes. It is why an A/B test carries causal weight that a comparison of already-existing groups does not.

```check
question: 'In the simulation where $Z$ drives both $X$ and $Y$ and $X$ has no effect on $Y$, what is $\mathbb{E}[Y \mid \operatorname{do}(X = 3)]$?'
answer: "0"
accept: ["0.0", "zero"]
explanation: 'Setting $X$ by intervention cuts it off from $Z$, and $Y = 2Z + \text{noise}$ does not depend on $X$. So $Y$ keeps its overall mean, $0$, even though $\mathbb{E}[Y \mid X = 3]$ is about $3$ in the observational data.'
```

Observational data can support causal conclusions too, but only with assumptions (that the confounders are measured and correctly adjusted for, that rows are not selected on the outcome), and these cannot be tested from the data alone.

## Why this matters for prediction under change

A model that learns $\mathbb{E}[Y \mid X]$ from observational data is a good *predictor* so long as the world keeps generating data the same way. It can fail when the world changes. If a hospital's sickest patients are sent to a particular ward, a model may learn that "being in that ward" predicts poor outcomes; moving healthy patients there would not make them sick, and moving sick ones out would not cure them. A classifier that uses the background of a photograph as a shortcut for the label fails when backgrounds change. Predictions that are used to **decide** (set a price, a dose, a policy), as opposed to forecasts, are interventions, and for those you need either an experiment or defensible causal assumptions.

```check
question: 'Why does a randomised experiment support a causal claim about the treatment?'
choices:
  - 'Because it uses a large sample'
  - 'Because random assignment makes the treatment independent of confounders, measured or not, so groups differ only by chance and by the treatment'
  - 'Because it always produces $p < 0.05$'
  - 'Because it controls for every variable by regression'
answer: 1
explanation: 'Randomisation breaks the link between treatment and any confounder by design. Sample size only reduces noise, a p-value is not guaranteed, and regression adjustment works only for the variables included, whereas randomisation covers variables you never measured.'
```

## Where this shows up

- **A/B tests and holdouts** are the standard way to measure what a model change really does in production.
- **Data audits:** asking how each row came to exist (who was logged, what was filtered) catches selection bias before modelling.
- **Spurious correlations and distribution shift:** models that exploit shortcuts perform well on held-out data from the same source and poorly elsewhere.
- **Recommenders and ads** are tested on whether showing something causes an action, not on whether people who see it tend to act.
