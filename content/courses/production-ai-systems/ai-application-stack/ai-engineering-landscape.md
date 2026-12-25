---
slug: ai-engineering-landscape
title: "Building on foundation models"
summary: "What AI engineering is, the layers between a user and a model, how the work differs from training-centric machine learning, and where the value and the risk sit."
estimated_minutes: 10
---

Larkfield Tool Hire rents out drills, mixers, fence-post borers and similar kit from six depots. Its staff answer the same questions all day. Can I bring this back on Sunday? What fuel does the generator take? Is the deposit refunded if the carton is missing? The company wants an assistant on its website that can answer them.

Nobody at Larkfield is going to train a language model to do this. They will take a model that already exists, wrap software around it, and ship the whole thing. That is the work this course calls **AI engineering**: building products on top of pretrained models.

## The model as a component

A **foundation model** is a large model trained once on broad data and then reused for many tasks it was not specifically built for. To the people building the assistant it behaves like an unusual software component:

- It accepts free-form input and produces free-form output, so the same component can classify, summarise, extract or converse.
- Its output is not guaranteed. The same input can give different wording on different runs, and a fluent answer can be wrong.
- It knows nothing about Larkfield's deposit rules unless you put them in front of it.
- Its knowledge stops at the point its training data ends, and it will not tell you reliably where that is.
- Someone else may control it. A hosted model can be updated or retired on a schedule you do not set.

Most of the engineering in an AI product exists to deal with that list. You supply missing facts, constrain the output, check it, measure it and plan for it to change.

## The stack around one question

Follow one customer question, "Can I return the post-hole borer on Sunday?", from the top of the system to the bottom.

| Layer | Job | In Larkfield's assistant |
|---|---|---|
| Interface | Collect the input, show the answer, let the user act on it | A chat box on the booking page that shows which policy the answer came from |
| Orchestration | Run the steps of a request in order, hold conversation state, handle failures | Code that identifies the customer's booking, gathers facts and builds the model request |
| Retrieval | Find the relevant private or fresh information | A search over hire terms and depot opening hours |
| Tools | Let the system read from or act on other software | A booking lookup, and perhaps a change of return date |
| Inference | Run the model efficiently and serve the request | A hosted API, or Larkfield's own inference server |
| Model | Turn the input tokens into output tokens | The foundation model itself |
| Evaluation | Measure whether the whole thing works | A set of real questions with reviewed answers, run before every change |

Evaluation is listed last but sits across every layer. A wrong Sunday answer could come from stale opening hours in retrieval, from orchestration picking the wrong depot, from a prompt that never mentioned bank holidays, or from the model ignoring a correct passage. You can only tell these apart if you record what each layer passed to the next.

Not every product needs every layer. A tool that rewrites product descriptions may be an interface, a prompt and a model call. Add a layer when a failure you have seen calls for it.

```check
question: "The assistant tells a customer a depot is open on Sunday. The search returned last year's opening hours, and the model repeated them faithfully. Which layer do you fix first?"
choices:
  - "Retrieval, including how its source documents are kept up to date"
  - "The model, by choosing a larger one"
  - "The interface, by changing how the answer is displayed"
answer: 0
explanation: "The model was handed outdated facts and reported them. A larger model given the same page would have no better source, and redrawing the chat box would leave the hours wrong."
```

## How this differs from training-centric work

Traditional machine learning engineering usually starts from a labelled data set and ends with a model that your team trained. AI engineering usually starts from a model that already works passably and ends with a system that makes it useful and dependable.

| Question | Training-centric project | Building on a foundation model |
|---|---|---|
| First step | Collect and label data | Write a prompt and try real inputs |
| Main lever | Data, features, training run | Context, prompt, tools, model choice |
| Time to a demo | Often weeks | Often an afternoon |
| Hard part | Getting enough good data | Knowing whether the output is good |
| Cost that grows with use | Usually small per prediction | A bill or a hardware load for every request |

The quick demo is a trap. Ten questions that look right tell you very little about the thousandth. The early speed moves the effort from building a first version to proving it works and keeping it working. Training does not disappear: teams sometimes fine-tune a model, or train a small one for a narrow step. It is just no longer where every project begins.

## Where the value and the risk sit

Value usually sits in what surrounds the model: access to Larkfield's booking records, hire terms that are correct and current, and an interface that lets a customer act on the answer. A competitor can rent the same model, but it cannot rent your data or your workflow.

Cost and delay are often concentrated in the model call. Here is an invented but plausible breakdown of one answer:

```text
step                        time (ms)    cost (USD)
orchestration                      20        0.0000
booking lookup and search          80        0.0001
network to and from model         100        0.0000
model: queue and generation      1800        0.0055
total                            2000        0.0056
```

The model accounts for 1800 of 2000 ms, which is 90 percent of the time, and about 98 percent of the cost. Your own measurements will differ, so measure before deciding what to optimise.

Risk is spread differently. The serious failures are a confident wrong statement about money or safety, such as inventing a deposit refund or a fuel type, and an action taken wrongly, such as cancelling the wrong booking. The first grows with how much users trust the answer. The second grows with what you let the tools do. A read-only assistant that quotes its source is a much smaller bet than one that can change bookings unsupervised.

```check
question: "Using the breakdown above, you make the search step twice as fast. Roughly how much does the total answer time fall?"
choices:
  - "By about half, from 2000 ms to 1000 ms"
  - "By 40 ms, about 2 percent"
  - "By about 90 percent"
answer: 1
explanation: "The lookup and search take 80 ms, so halving them saves 40 ms out of 2000. The other 1960 ms, mostly the model, are untouched."
```

## Who does what

Small teams merge these roles, but the responsibilities still need owners.

- A **product owner** decides which questions the assistant should handle and what happens when it cannot.
- A **domain expert**, here an experienced depot manager, judges whether answers are right.
- An **AI engineer** builds the orchestration, prompts, retrieval and evaluations.
- A **data engineer** keeps documents and records flowing and current.
- A **machine learning engineer** trains or tunes models where a general one falls short.
- A **platform engineer** runs deployment, monitoring and cost controls.

The role that is easiest to leave empty is the judge. If nobody owns the definition of a good answer, the team argues from anecdotes.

```check
question: "Which statement best describes AI engineering as used in this course?"
choices:
  - "Training new foundation models from scratch on very large data sets"
  - "Writing prompts, with no other software involved"
  - "Building dependable products on top of pretrained models and the software around them"
answer: 2
explanation: "The model is usually taken as given and the work is the system around it. Training foundation models is a different job, and prompts are only one part of that system."
```

## What comes next

The next lesson takes a single request and accounts for every millisecond and every token billed. The rest of the module covers choosing a model, writing prompts that survive maintenance and deciding what goes into the context window.

## Summary

- AI engineering builds products on pretrained models, so much of the work is in the system around the model.
- The stack runs from interface through orchestration, retrieval, tools and inference to the model, with evaluation across every layer.
- A demo comes quickly. Proving that the answers are good, and keeping them good, takes the effort.
- Value usually sits in your data and workflow, cost and delay often in the model call, and risk grows with users' trust and with what tools may do.
- Someone has to own the definition of a good answer.
