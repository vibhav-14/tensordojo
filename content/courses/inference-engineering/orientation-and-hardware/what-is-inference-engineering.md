---
slug: what-is-inference-engineering
title: "The job of an inference engineer"
summary: "Define inference engineering by its four constraints, and see how the skills build from running a model to building an engine."
estimated_minutes: 10
---

A team has a language model that answers support questions well. In a demo, one person types and the answer appears in two seconds. Then the product launches. Two hundred people type at once, answers crawl, some requests fail with out-of-memory errors, and the monthly hardware bill is larger than the team's salaries. The model has not changed. Everything that went wrong is in how it is run.

**Inference engineering** is the discipline of serving trained models under constraints on latency, throughput, cost and quality. This lesson sets out what those words mean, how inference differs from training, and what you will be able to do at each level of skill.

## Training and inference are different jobs

**Training** adjusts a model's parameters. It runs a forward pass, computes a loss, runs a backward pass and updates weights, over and over, for days or weeks. Someone starts it, watches it and can restart it from a checkpoint. What matters is how fast the whole run finishes.

**Inference** uses the finished parameters to produce outputs. It runs only forward passes, but it runs them on demand, for as long as the product exists, while people wait. Work arrives at unpredictable times, and every request has a different length.

| | Training | Inference |
| --- | --- | --- |
| Passes | forward and backward | forward only |
| Timing | a scheduled run | continuous, on demand |
| Main goal | finish the run sooner | answer each request well and cheaply |
| Failure | restart from a checkpoint | a user sees an error |
| Sizing | planned in advance | follows traffic |

For language models there is one more difference that shapes the whole course. A model produces text one token at a time, and each new token needs another pass through the network. A long answer is hundreds of passes, each depending on the one before.

## The cost does not stop after training

Training cost is paid once. Inference cost is paid on every request. Consider an invented example. Training a model costs 1,500,000 dollars. Serving it keeps 40 GPUs busy, and each GPU rents for 2 dollars an hour. The fleet costs 80 dollars an hour, or 700,800 dollars in a year of 8,760 hours. After three years the serving bill is 2,102,400 dollars, more than the training run.

Change the numbers and the conclusion changes too: a model that is retrained monthly and used by ten people is dominated by training. The point is to work it out. For any popular model, small improvements in serving efficiency are worth real money, because they repeat on every request.

## Four constraints that pull against each other

- **Latency** is how long one user waits. For streamed text it has two parts people notice: the wait for the first token, and the gap between later tokens.
- **Throughput** is how much work the system completes per second, often counted in output tokens per second across all users.
- **Cost** is what you pay per unit of work, for example per million tokens.
- **Quality** is how good the outputs are. A faster model that answers wrongly has saved nothing.

The central tension shows up as soon as a GPU serves several requests together, which is called **batching**. Here are invented measurements for one GPU.

| Requests in the batch | Time per step | Speed seen by each user | Total tokens per second |
| --- | --- | --- | --- |
| 1 | 20 ms | 50 tokens/s | 50 |
| 16 | 25 ms | 40 tokens/s | 640 |
| 64 | 40 ms | 25 tokens/s | 1,600 |

In the basic loop, each step produces one token per request. Going from 1 to 64 requests makes every user's stream half as fast and the GPU 32 times as productive. If the GPU costs 2 dollars an hour, producing 50 tokens a second works out to about 11.11 dollars per million tokens, and 1,600 a second to about 0.35 dollars. Neither row is "correct". A voice assistant may need the first; an overnight job that summarises documents wants the last.

Quality enters when you make the model itself cheaper, for instance by storing its weights with fewer bits. That can raise speed and lower cost, and it can also change the answers. You have to measure both.

A useful habit is to state the problem as a constraint plus an objective: "serve at least 30 requests a second, with 95 percent of first tokens within 500 ms, at the lowest cost, without losing accuracy on our evaluation set". Now a change either helps or it does not.

```check
question: "Using the table above, a product needs each user to see at least 35 tokens per second. Which batch size gives the most total throughput while meeting that need?"
choices:
  - "1"
  - "16"
  - "64"
answer: 1
explanation: "At 16 each user gets 40 tokens per second, which meets the need, and the total is 640. Batch size 1 also meets the need but gives only 50 tokens per second in total. Batch size 64 has the highest total, but each user gets only 25 tokens per second, which breaks the requirement."
```

## Skill levels

The work ranges widely. It helps to see it as a ladder, where each rung assumes the ones below.

1. **Run a model.** Load open weights, generate text, stream it and watch GPU memory.
2. **Serve a model.** Put it behind an HTTP API, containerise it, handle several clients and report errors sensibly.
3. **Measure it.** Define latency and throughput metrics, build a load test and profile where time goes.
4. **Optimise it.** Choose precision, batching, caching and parallelism settings for a given workload, and show the gain with measurements.
5. **Build engine parts.** Write kernels (the low-level functions that run on the GPU), schedulers and memory managers, and know why existing engines are designed as they are.

Job titles do not map neatly onto these rungs. A backend or platform engineer often works on levels 2 to 4. A performance engineer lives in levels 4 and 5. An ML engineer may care most about levels 1 to 3 and about quality. You do not have to reach level 5 to be useful, but knowing what it involves helps you ask better questions.

The habit that separates the levels is measuring before changing. "We enabled a faster option" is a guess until you have a before and after on the same workload.

```check
question: "A team has a working HTTP endpoint and wants to lower its bill. What should it do first?"
choices:
  - "Rewrite the attention kernel for more speed."
  - "Define the latency target and measure the current service under realistic load."
  - "Switch to a smaller model and ship it."
answer: 1
explanation: "Without a target and a baseline, no change can be judged. Rewriting a kernel is expensive and may speed up a part that is not the bottleneck. Swapping the model may cut cost, but it changes quality, and without measurements the team cannot tell whether the trade was acceptable."
```

## A map of this course

The course starts narrow, with one model on one GPU, and widens.

- **Modules 1 to 4** cover the hardware, running and serving a first model, what generation computes, and how to measure and profile it.
- **Modules 5 to 7** make a single request cheaper: number formats and quantisation, compilation, kernels and speculative decoding.
- **Modules 8 and 9** serve many requests at once and spread work across several GPUs.
- **Modules 10 to 12** look at serving runtimes and production concerns, then finish with a capstone in which you build a small serving engine.

Each step depends on the arithmetic from this module. Before you optimise anything, you should be able to say roughly how fast it could possibly be.

```check
question: "A service handles one steady stream of work: nightly summaries of 100,000 documents, with results needed by morning. Which constraint should dominate its design?"
choices:
  - "Time to first token, because users hate waiting."
  - "Cost per token at a throughput that finishes the job before the deadline."
  - "The gap between tokens, so that streams look smooth."
answer: 1
explanation: "Nobody watches these outputs appear, so the job needs to finish on time as cheaply as possible. Time to first token and the gap between tokens matter when a person is reading a live stream, which is not the case here."
```

## Summary

- Inference engineering serves trained models under limits on latency, throughput, cost and quality.
- Training is a scheduled run; inference happens on demand and its cost repeats with every request.
- Batching raises total throughput and can slow each user's stream, so state the target before choosing.
- The skills build from running a model to serving, measuring, optimising and writing engine parts.
- Measure a baseline before changing anything.

Next: the layers a request passes through between the API and the GPU.
