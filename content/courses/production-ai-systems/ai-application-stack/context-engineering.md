---
slug: context-engineering
title: "Curating the context window"
summary: "Decide what goes into the context window and in what order: budgets per component, pruning history, selecting retrieved text and formatting tool results."
estimated_minutes: 12
prerequisites: [prompt-design-for-applications]
problems: [fit-context]
---

Larkfield's assistant now has a lot it could send with each question: instructions, tool descriptions, the chat so far, hire terms, depot hours, the customer's booking and notes from past visits. An early version sent all of it. The bill grew, replies slowed, and the model once quoted the terms for a mini excavator when the customer had hired a floor sander. Choosing what the model sees is called **context engineering**.

## A scarce resource

The **context window** is the largest number of tokens a model can take into account in one call, usually counting both the input and the reply. Some models also set a separate, smaller limit on the reply. Even when the window is large, filling it has costs:

- **Money.** Input tokens are billed. At an invented 2 dollars per million, 14,000 input tokens cost 0.028 dollars a call, against 0.002 dollars for 1,000.
- **Time.** Prefill grows with the prompt. At 6000 tokens per second, 12,000 extra tokens add 2 s before the first word.
- **Quality.** Irrelevant or contradictory text competes with what matters and can mislead the model.

The aim is the smallest set of tokens that lets the model answer correctly.

## Budget each component

Give every part of the request an allowance and enforce it in code. An invented budget for a 16,000-token window:

| Component | Budget (tokens) |
|---|---|
| Reserved for the reply | 1000 |
| System instructions | 700 |
| Tool descriptions | 500 |
| Conversation history | 3000 |
| Retrieved text | 6000 |
| Tool results | 2000 |
| Customer memory | 300 |
| Current question | 500 |
| **Allocated** | 14000 |

The remaining 2000 tokens are a margin for framing overhead and estimates that run short. Each component needs a rule for what happens at its limit: drop, shorten, summarise or refuse. Never leave it to the server to reject an oversized request, or to silently cut off the part you needed.

```check
question: "Using the table, the customer pastes a 1800-token email as the question. Nothing else changes. What is the best response of the application?"
choices:
  - "Send everything: the 14,000 tokens plus the extra 1,300 still leave room in the window, so budgets do not matter"
  - "Apply the question's overflow rule, such as trimming or summarising the email, or deliberately move allowance from another part"
  - "Cut the reserved reply space to zero so the email fits"
answer: 1
explanation: "A budget exists to force a decision in code. Ignoring it works here by luck and fails when another part also runs long, and removing the reply reservation leaves no room to answer."
```

## Order and position

Order matters for two reasons. First, providers and inference servers can often reuse work for an identical **prefix**, so put stable content, such as instructions and tool descriptions, first and changing content, such as the question, last. Second, models do not use every position equally well. In many tests, material buried in the middle of a long input is used less reliably than material near the start or end, though the effect differs between models and versions. A common layout is instructions and tool descriptions, then history, then the passages retrieved for this question, then the question itself. Documents that stay the same for the whole chat can go before the history.

Test this on your own model: put the one needed fact at the start, middle and end of a realistic long context, and compare accuracy.

## Conversation history

History grows without limit unless you manage it. Suppose each turn (a question and reply) averages 250 tokens. After 12 turns the history is 3000 tokens. Keeping the last 4 turns verbatim, 1000 tokens, plus a 200-token summary of the earlier 8, brings it to 1200 tokens, a saving of 60 percent.

A summary loses detail and costs a model call to produce, so make it selective. Hold hard facts, such as booking number, hired item and dates, in structured form and insert them directly. Summarise the discussion. If the customer changed their mind, keep the latest decision, not both.

Memory that outlasts one chat, such as notes from past visits, follows the same rule. Store it outside the model, and insert only the few facts that matter for this question, with their dates, so that stale ones can be spotted. A note that a customer collected from the north depot last spring is no evidence of where today's hire is.

## Selecting retrieved text

Search often returns more text than fits. A simple policy visits passages from the highest relevance score down and takes each one that still fits, skipping those that do not. With a budget of 1500 tokens:

| Passage | Score | Tokens | Taken? |
|---|---|---|---|
| 0 | 0.91 | 900 | Yes, 600 left |
| 1 | 0.84 | 700 | No, too large |
| 2 | 0.80 | 300 | Yes, 300 left |
| 3 | 0.62 | 250 | Yes, 50 left |

The result uses 1450 tokens. This greedy policy is easy to explain, but it does not always maximise the total score. Also remove near-duplicates, and drop passages below a minimum score: an empty space is better than a floor sander question answered with excavator terms. Label each passage with its source and date, so the model and a reviewer can tell them apart. The practice problem implements this greedy selection.

```check
question: "Passages have scores 0.9, 0.8, 0.7 and lengths 800, 600, 500 tokens. The budget is 1300 and you use the greedy policy above. Which are chosen?"
choices:
  - "The first and third passages, 1300 tokens"
  - "The first and second passages, 1400 tokens"
  - "The second and third passages, 1100 tokens"
answer: 0
explanation: "Take the first (500 tokens left), skip the second because 600 exceeds 500, then take the third, which fits exactly. Taking the first two would exceed the budget, and greedy never drops the top passage to make room for others."
```

## Formatting tool results

A tool often returns far more than the model needs. A booking lookup might return a long record with internal ids, audit fields and nested structures, perhaps 2400 tokens. A compact version with just the item, start and due dates, deposit and status might take 180. That saves 2220 tokens per call and removes distractions. Shape results in code, keep units and names explicit ("due: Sunday 6 April, 10:00" beats a raw timestamp), and say clearly when a lookup failed or found nothing, so the model does not invent an answer. Treat text returned by tools as untrusted data, like customer input.

## Long-context degradation

As the input grows, accuracy on tasks that need one detail can fall, especially when there is much similar material nearby. This is often called **long-context degradation**. A large window tells you what can be sent, not what will be used well. Measure accuracy as you add material: if 8 passages score no better than 3 on your evaluation set, send 3.

```check
question: "Your assistant answers 92 percent correctly on a set of 1,000 questions with 3 retrieved passages and 87 percent with 20, using a model whose window easily holds 20. What should you conclude?"
choices:
  - "The model is broken, because a window that holds 20 passages must use them perfectly"
  - "Send 20, since more evidence is always safer"
  - "Prefer 3 passages for this task, and investigate which failures the extra ones cause"
answer: 2
explanation: "Capacity is not the same as reliable use. The measurement shows the extra text costs accuracy as well as money and time, so keep the smaller set and study the errors before changing the rule."
```

## Putting the module together

You now have the path from a customer's question to a billed reply: the layers of the stack, the call and its costs, the model, the prompt and the context that feeds it. Later modules take each layer and engineer it properly.

## Summary

- Context costs money and time, and irrelevant text can lower quality.
- Give each component a token budget and an overflow rule, enforced in code.
- Put stable content first and per-question content late, and test position effects on your own model.
- Summarise old history, keep hard facts in structured form and select retrieved passages that fit.
- Shorten tool results, treat them as untrusted, and measure whether extra context helps.
