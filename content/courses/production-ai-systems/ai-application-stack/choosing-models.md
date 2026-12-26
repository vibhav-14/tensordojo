---
slug: choosing-models
title: "Choosing models for a product"
summary: "Pick a model by hard constraints first, then by quality on your own test set, latency and cost, and plan to make the choice again."
estimated_minutes: 12
prerequisites: [anatomy-of-a-model-call]
---

Larkfield Tool Hire has two jobs for a model. One sorts each incoming customer message into one of six queues, such as billing or breakdown. The other answers policy questions from retrieved hire terms. A manager suggests using whatever tops the public leaderboards for both. This lesson shows a better way to decide, job by job.

## Start with what rules a model out

Some requirements are pass or fail, and it is cheapest to check them first:

- **Modality.** If customers send photos of damaged kit, the model must read images.
- **Context length.** The longest realistic request, plus its reply, must fit.
- **Deployment.** Data may have to stay in a region, or on your own machines.
- **Licence and data-use terms.** You must be allowed to use the model for your purpose.
- **Features.** Structured output or tool calling may be essential.

Only the models that pass go on to be compared on quality, latency and cost.

## Hosted or open-weight

A **hosted model** is run by a provider and reached through an API. You pay per token, get capacity and updates without running hardware, and accept that the provider sets the prices, limits and retirement dates.

An **open-weight model** publishes its parameters, so you can run it yourself or have another company run it. You control the version and where data goes. You also take on serving, scaling, upgrades and the cost of idle hardware. "Open weight" does not mean "no conditions": licences range from very permissive to ones that restrict commercial use, large companies or particular applications.

For both kinds, read the data terms. Find out whether your inputs are stored, for how long, who can see them and whether they may be used for training. The answers can differ between product tiers of the same provider.

Cost compares differently. Suppose a hosted model costs 0.0056 dollars per request, and renting a machine that can serve an open-weight alternative costs 2.50 dollars an hour, about 1825 dollars for a 730-hour month. The machine pays for itself in fees only above roughly 1825 / 0.0056, about 326,000 requests a month. That is before engineering time, spare capacity for peaks and a second machine for when one fails, and it assumes the smaller setup is good enough.

```check
question: "Larkfield makes 50,000 requests a month. With the figures above, what is the hosted bill, and how does it compare with the rented machine?"
choices:
  - "280 dollars, far below the 1825-dollar machine"
  - "2800 dollars, well above the machine"
  - "1825 dollars, the same, because hosted and rented pricing converge"
answer: 0
explanation: "50,000 × 0.0056 = 280 dollars. The machine costs the same 1825 dollars however few requests it serves, so at this volume it is far dearer."
```

## Size, capability and specialists

Model families usually come in several sizes. Larger models tend to handle harder reasoning and messier instructions, and tend to be slower and dearer per token. These are tendencies. A small model can beat a larger one on a narrow task, so test instead of assuming.

A **specialised** model is built or tuned for a narrower job: embedding text for search, transcribing speech, reading documents, or classifying. Sorting messages into six queues is a narrow job. A small classifier, or a small general model, may do it as well as a large one, much faster and more cheaply.

## Measure on your own task

Public leaderboards measure someone else's questions, and their test items may have leaked into training data. They help you shortlist. They do not tell you how a model handles your hire terms.

Build a small **task-specific evaluation**: a few hundred real or realistic inputs, each with what a correct result looks like, agreed with a domain expert. Include the awkward ones: two questions in one message, a misspelt tool name, a question the terms do not answer.

Invented results for Larkfield's question answering, on 200 cases. These are new figures, separate from the request traced in the last lesson.

| Model | Correct | 95th percentile latency (s) | Cost per 1,000 requests (USD) |
|---|---|---|---|
| Small | 172 (86%) | 0.9 | 0.40 |
| Medium | 186 (93%) | 1.6 | 2.00 |
| Large | 190 (95%) | 3.8 | 9.00 |

The **95th percentile latency** is the time within which 95 of every 100 requests finish. Larkfield requires at least 90 percent correct and a 95th percentile under 2 s. Small fails the first, Large fails the second, and Medium meets both at less than a quarter of Large's cost.

Be careful with small gaps. With 200 cases, an accuracy near 93 percent is uncertain by roughly 3.5 points either way, and the 2-point lead of Large over Medium is a net difference of only four cases. Read every case where the two disagree, which may be more than four: they may show a pattern, or an error in your labels. Medium's range also dips just below the 90 percent requirement, so add more cases before relying on it.

```check
question: "Larkfield raises its latency limit to 5 s and requires at least 90 percent correct. Cost matters. Which model do you pick from the table?"
choices:
  - "Small, because it is the cheapest"
  - "Medium, because it still meets both requirements at lower cost than Large"
  - "Large, because a looser latency limit means the highest score should win"
answer: 1
explanation: "Small is below 90 percent. Medium and Large both now pass, and Medium costs 2.00 against 9.00 per 1,000 requests. A looser limit lets Large qualify but does not by itself justify paying 4.5 times as much."
```

## Using more than one model

The two jobs need not share a model. You can also route within a job: send easy requests to a cheap model and hard ones to a stronger one. Suppose a cheap rule sends 70 percent of requests to Small and 30 percent to Medium. The average cost per 1,000 requests is 0.7 × 0.40 + 0.3 × 2.00 = 0.88 dollars, ignoring the cost of the rule. If you instead call Small first and then call Medium for the 30 percent of answers that fail a check, every request pays for Small, giving 0.40 + 0.3 × 2.00 = 1.00 dollar, and escalated requests also wait for both calls. Routing only helps if you can tell the hard requests from the easy ones reliably, so evaluate the router together with the models.

## Plan to decide again

A model choice has a short shelf life. New models appear, prices change, and a hosted version may be updated or withdrawn. To make re-deciding cheap:

- Put the model name in configuration, and keep provider-specific code behind one small interface.
- Pin a specific version where the provider allows it.
- Keep the evaluation set and the script that runs it in version control.
- Re-run it when a version changes, a price changes, or real users show a new kind of failure.

A new model that scores higher overall can still break cases that used to work. Compare the two case by case, and look at every case that went from right to wrong.

```check
question: "A new version scores 94 percent against the old version's 93 percent on your evaluation set. What should you do before switching?"
choices:
  - "Switch at once, since a higher score means it is better on every case"
  - "Ignore it, because public leaderboards should decide"
  - "Inspect the cases it now gets wrong that the old one got right, and check latency and cost"
answer: 2
explanation: "A net gain of one point can hide new failures on cases that matter, such as deposit refunds. Overall accuracy says nothing about latency or cost, and a leaderboard does not measure your cases."
```

## Summary

- Rule models out on hard requirements first: modality, context length, deployment, licence, data terms and features.
- Hosted models usually charge per token. Running an open-weight model yourself adds fixed cost and operating work.
- Choose with your own test set, comparing quality, latency and cost, and treat small gaps with caution.
- Routing between models helps only if hard requests can be told apart reliably.
- Pin versions and keep the evaluation script, so that the choice can be made again.
