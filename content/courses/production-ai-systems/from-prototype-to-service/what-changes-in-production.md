---
slug: what-changes-in-production
title: "What changes when a model goes to production"
summary: "A notebook result and a production system pass different tests. Map the gap: the request path around the model, training-serving skew, latency and cost budgets, drift, designed failure and evaluation that continues after launch."
estimated_minutes: 20
---

A model that scores well in a notebook has passed one test: on a fixed data set, on one machine, run by the person who built it, it produces good numbers. A production system has to pass a different test every second: on inputs nobody has seen before, under load, for users who cannot see the code, while the world it models keeps changing. This lesson maps the gap between the two, so the rest of this section has a frame to hang on.

## The model becomes one component

In a notebook the model is the whole program. In production it is one step in a request path:

1. A client sends a request: a search query, an image, a chat message.
2. A service validates the request and gathers features: the user's history from a database, the text tokenised, the image resized.
3. The model runs.
4. Post-processing turns raw outputs into a decision: a threshold, a ranking, a filter, a formatted answer.
5. The response goes back, and a log records what happened.

Every step can fail, and many production incidents start outside the model. A feature lookup that silently returns a default value, a tokeniser upgraded on one side only, or a timeout that serves an empty fallback can wreck quality while the weights are untouched. The first habit of production work is to treat the whole path, not just the model, as the system you are responsible for.

## Training-serving skew

During training, features are usually computed by a batch job over historical tables. At serving time they are computed on the fly, often by different code. Any difference between the two is called **training-serving skew**, and it is one of the most common ways a good model turns bad after launch. Typical causes include a normalisation constant computed over the full data set offline but over a sliding window online, a field that quietly carries future information in the training tables but is unavailable live, and a category that maps to "unknown" in one pipeline and to a real index in the other.

The cure is structural rather than heroic: compute features with one shared implementation, log the exact features the model saw at serving time, and train the next model on those logs.

```check
question: 'Offline, a feature is scaled with the mean and standard deviation of the whole training set. Online, the service scales it with statistics from the last hour of traffic. What is this an example of?'
choices:
  - "Overfitting"
  - "Training-serving skew"
  - "Label leakage"
  - "Class imbalance"
answer: 1
explanation: "The model was trained on features computed one way and is served features computed another way. Its weights assume the offline scaling, so its inputs no longer mean what it learned."
```

## Latency, throughput and cost become requirements

Offline, a slow model is an inconvenience. Online, it is a product defect. Production systems state targets such as "95 percent of requests answered within 200 ms", a latency percentile often called p95, and "500 requests per second at peak", a throughput target. Every design choice is checked against them alongside quality. Averages hide the problem: a service whose mean latency looks fine can still time out for one user in twenty, which is why latency targets are written as percentiles.

Cost joins the list too. A model that needs a large accelerator for every request may be accurate and fast and still not be worth running. Batching requests, caching repeated answers, distilling into a smaller model and storing weights at lower precision are all ways of trading a little quality, or a little latency, for a large saving. Later lessons treat each of them; the point here is that quality is now one axis among several.

## The data keeps moving

A test set is frozen; the world is not. Users change their habits, new products appear, seasons turn, and a model launched in spring meets autumn traffic it never saw. Two kinds of change matter:

- **Data drift**: the distribution of inputs changes. More traffic arrives from phones, or a new language appears.
- **Concept drift**: the relationship between inputs and the right answer changes. The same words in a support ticket now point to a different fix, because the product changed.

Neither raises an error. Quality decays quietly unless you measure it. That is why production systems monitor input statistics, output distributions and, wherever labels eventually arrive, live accuracy, and why retraining is a scheduled process rather than a one-off event.

## Failure is designed, not discovered

A notebook can crash; a service has to degrade. Production design decides in advance what happens when each dependency is slow or down: serve a cached answer, fall back to a simpler model or a rule, or return an honest error. It decides how a bad model version is detected and rolled back, ideally before most users meet it, for example by sending a small share of traffic to the new version first and comparing it with the current one. And it decides who is alerted, with what evidence, when a metric crosses a line.

```check
question: "Your model service depends on a feature store that sometimes times out. Which response best keeps the product working?"
choices:
  - "Retry the feature store until it answers, however long that takes"
  - "Serve a prediction from a fallback model that needs no stored features, and record that the fallback was used"
  - "Return an empty response without logging anything"
  - "Crash the service so that someone notices the problem"
answer: 1
explanation: "Unbounded retries break the latency target and pile up load, an empty unlogged answer hides the failure, and crashing turns a partial outage into a full one. A recorded fallback keeps users served and leaves evidence for whoever fixes the dependency."
```

## Evaluation never stops

Offline metrics answer one question: is this model better on last month's data? Production needs a second one answered as well: does this model make the product better for real users? The two can disagree. A recommender with higher offline accuracy can still reduce engagement if it keeps suggesting items people have already bought. So production evaluation adds online experiments, which compare versions on live traffic, and guardrail metrics such as latency, error rate and complaint rate, which must not get worse whatever the headline metric does.

```check
question: "In one or two words, what is the name for a change in the relationship between inputs and the correct output, as opposed to a change in the inputs alone?"
answer: "concept drift"
explanation: "Data drift is a change in the input distribution. Concept drift is a change in what the right answer is for a given input, so a model can be wrong even on inputs that look exactly like its training data."
```

## What to take into the rest of this section

Going to production changes the unit of work from a model to a system. That system has a request path with many points of failure, features that must mean the same thing in training and serving, explicit latency and cost budgets, data that drifts, failure modes chosen in advance and evaluation that continues after launch. Each of the following lessons takes one of these and turns it into engineering practice.
