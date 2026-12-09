---
slug: what-is-machine-learning
title: "What it means for a program to learn"
summary: "Define a learning task, identify the feedback available, and choose an appropriate baseline."
estimated_minutes: 15
prerequisites: [mathematics-for-machine-learning/functions-and-mappings]
notation: [ml-input-and-target-spaces, function-signature, ml-supervised-dataset, sample-superscript]
---

A community print shop wants to tell customers when their posters will be ready. A rule could promise tomorrow for every order. A learning system could use completed jobs to estimate how turnaround changes with the number of copies, the paper type and the work already in the queue. The interesting question is whether those estimates improve on the fixed promise for jobs the shop has yet to see.

## Describe the task, experience and measure

The **task** is the action the system takes. Here it predicts turnaround in hours when an order arrives. The **experience** is what can change the system's behaviour, such as past orders paired with their recorded turnaround times. The **performance measure** says how to judge that change. An average absolute error in hours is one option. If a late order costs the shop more than an early one, the shop could measure missed promises or charge a larger penalty for underestimates.

Suppose three later jobs actually took 16, 25 and 32 hours. The shop's 24-hour baseline has absolute errors of 8, 1 and 8 hours, for an average of about 5.67 hours. A fitted predictor that promises 18, 21 and 30 hours has errors of 2, 4 and 2, averaging about 2.67 hours. This is evidence on those three jobs. To decide whether the improvement holds, the shop would need more jobs that reflect how it actually operates, including peak weeks and unusual print runs.

Fix the moment when a prediction is made. The queue length at order time can be used. The queue length three hours later would give the model information it cannot access for a real quote. Use the completion timestamp to calculate the historical target after the job finishes. Exclude it from the features because it is unavailable when the quote is made. Training with it would leak information about the outcome.

## Write the prediction as a mapping

Let $\mathcal{X}$ be the input space, the set of possible order descriptions. Let $\mathcal{Y}$ be the target space, here the non-negative turnaround times. A prediction function $f:\mathcal{X}\to\mathcal{Y}$ maps an input to a predicted time. Call the input fields **features** and the recorded outcome the **target**.

For $n$ historical orders, write the labelled dataset as

$$
\mathcal{D}=\bigl((\mathbf{x}^{(i)},y^{(i)})\bigr)_{i=1}^n.
$$

The vector $\mathbf{x}^{(i)}$ contains the features of row $i$, and $y^{(i)}$ is its target. The parenthesised superscript identifies a row. The dataset is a sequence, so even two rows with identical inputs and targets still count separately. Two orders with the same features could also take different amounts of time because a detail such as equipment downtime was omitted.

Predicting hours is **regression** because the quantity is numerical and differences have meaning. Predicting whether each order will finish before its due time is **classification** because the answer is a category. Coding the categories as $0$ and $1$ still describes a classification problem. A classifier can also return an estimated probability before a separate decision rule converts it to a label.

## Identify where feedback comes from

| Setup | Experience and feedback | Example at the shop |
| --- | --- | --- |
| Supervised learning | Inputs paired with recorded targets | Predict turnaround from completed orders with known durations. |
| Unsupervised learning | Inputs with no prescribed targets | Group orders with similar size, paper and finishing requirements. |
| Self-supervised learning | Targets constructed from the observations | Hide a field from each order and learn to predict that field using the visible fields. |
| Reinforcement learning | Actions, changing situations and rewards | Choose which waiting job to run next and learn from on-time completions over the shift. |

In unsupervised learning the groups need interpretation. An algorithm can group orders by paper type even if the shop expected groups based on turnaround. Self-supervision supplies a prediction objective from the data itself. A representation learned by filling in missing fields might later help on the supervised turnaround task, which still needs separate evaluation.

In the scheduling example, moving a long job to the front changes the queue faced at the next decision. A policy chooses an action from the current situation and is evaluated on its rewards over time. Historical examples of which job a worker picked could instead train a supervised imitation model. That would measure agreement with the worker's choices. The scheduling objective measures the consequences of the choices.

```check
question: "The shop hides the paper field on old orders and predicts the hidden value from the remaining fields. Which setup describes how the targets are obtained?"
choices:
  - "Clustering with no target per order"
  - "Self-supervised prediction"
  - "Reinforcement learning with delayed reward"
answer: 1
explanation: "The targets are taken from each order by masking a known field. Clustering has no such target, and the model takes no action that changes a future situation."
```

## Decide how to represent the predictor

A **parametric** model has a fixed collection of adjustable values after you choose its form. A linear rule with an intercept and one weight for each of three inputs has four adjustable values whether it sees thirty or three thousand orders. Fitting changes those values. It can still fit poorly if the turnaround response has a sharp jump at the printer's capacity.

A **non-parametric** approach can retain more structure as it sees more data. A nearest-neighbour predictor can store the historical orders and average the outcomes of the most similar ones. It has design choices, including what counts as similar and how many neighbours to consult, and its stored representation can grow with experience. For a new order on an unfamiliar paper type, check what its closest examples have in common before trusting the estimate.

## Start with a baseline

If the question is whether an order satisfies the shop's contractual maximum of 500 copies, comparison with the written limit is exact, cheap and easy to audit. Learning is more promising when the shop lacks a complete rule and can collect examples of the result it cares about. Even then, a simple baseline reveals how much a fitted model adds. The median turnaround of completed jobs is a baseline the shop could fit using historical data alone and evaluate on the same future jobs as any more elaborate method.

```check
question: "Which evaluation would give the shop relevant evidence that a fitted quoting model generalises?"
choices:
  - "Compare its forecasts and the baseline on later jobs, using only features available when each quote is made."
  - "Compare them on the same jobs used to fit the new model."
  - "Compare them using the actual time work began, which is recorded after the quote."
answer: 0
explanation: "Later jobs and quote-time features reproduce the intended use. Training jobs favour a model that remembers them. The actual start time supplies future information."
```

Before fitting anything, try describing a task in one sentence with the action, the feedback and the measurement. For the print shop, one such sentence is to predict hours at order time from completed jobs and measure absolute error on later orders. Changing any of those pieces changes what a successful model would do.
