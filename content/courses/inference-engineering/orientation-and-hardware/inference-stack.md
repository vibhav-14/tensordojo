---
slug: inference-stack
title: "Layers between a request and the GPU"
summary: "Follow one request from the API to the hardware and back, and place each optimisation in its layer."
estimated_minutes: 10
prerequisites: [what-is-inference-engineering]
---

A user reports that your service is slow. Slow where? The request may have waited in a queue, spent its time processing a very long prompt, run on a model kernel that is poorly tuned, or sat on a GPU that was overheating. These are different problems with different fixes. To tell them apart you need a picture of the layers a request passes through.

## The path of one request

A request for a chat completion travels down a stack and its tokens travel back up.

| Layer | What it does |
| --- | --- |
| API and gateway | authenticates, validates, rate limits, routes |
| Scheduler | decides which requests run next and together |
| Engine | runs the generation loop and manages cached state |
| Model runtime | executes the model's layers on the device |
| Kernels and libraries | perform individual operations such as matrix multiply |
| Drivers and hardware | move data and do arithmetic |

Different products draw the lines differently. Some bundle the scheduler, engine and runtime into one process. The names matter less than knowing which job is being done.

## The way back

The return path matters too. Each new token leaves the model as a number, is turned back into text by the engine, and is sent to the client while the next step is already running. Partial characters have to be held back until they form valid text, and a client that has disconnected should have its request cancelled, so that the GPU stops working on an answer nobody will read. A slow or buffering component on this path, such as a proxy that collects the whole response before forwarding it, can make a fast engine feel slow.

## Gateways and routers

The **gateway** is the front door. It checks the caller's key, rejects malformed or oversized requests and enforces rate limits, so one client cannot swamp everyone else. A **router** picks which copy of the service, or **replica**, gets the request. A simple router takes turns. A smarter one looks at how busy each replica is, or sends requests that share a long common prompt to the same replica so that earlier work can be reused.

## Schedulers and batchers

A GPU is most productive when it works on several requests at once. The **scheduler** decides which waiting requests join the next step, which are paused when memory runs short and which finish. A **batcher** groups them. A naive batcher waits for a group, runs them all to completion and then takes the next group, so short answers wait for long ones. A better scheduler lets new requests join between steps.

## Engines and model executors

The **engine** drives the generation loop. It turns text into token ids, asks the model for the next-token scores, chooses a token, streams it back and repeats until a stop condition. It also manages the memory that holds each request's cached keys and values, so the model does not recompute attention over earlier tokens.

The **model executor**, or runtime, is the part that actually evaluates the network. It may run operations one at a time as the framework calls them, or compile the model into a faster form beforehand. It decides the number format of the weights and how the model is split if it spans several devices.

## Kernels, libraries, drivers and hardware

A **kernel** is a function that runs on the accelerator, such as a matrix multiply or a fused attention. Vendors and open projects provide libraries of tuned kernels. Most engineers choose between them; some write their own when the general ones do not fit.

Below that, the **driver** is the software that lets programs on the host use the device, allocate its memory and launch work. The **hardware** does the arithmetic and moves bytes between memory and compute units. The next two lessons look at those limits closely.

## Where each optimisation lives

Each technique in this course has a home, and it tells you who can apply it and what it can affect.

You are not expected to know these names yet. Each is explained in its own lesson.

| Layer | Example techniques in this course |
| --- | --- |
| Gateway and router | replica routing, rate limits, prefix-aware routing |
| Scheduler | continuous batching, chunked prefill, admission control |
| Engine | paged KV memory, prefix caching, speculative decoding |
| Model runtime | quantisation, compilation, parallelism across GPUs |
| Kernels | fused attention, custom kernels |
| Drivers and hardware | picking a GPU, topology of links between GPUs |

A change at one layer often alters the others. Quantising the weights, which means storing them in fewer bits (a runtime change), shrinks memory, which lets the scheduler run a larger batch, which raises throughput.

```check
question: "First tokens reach users late, then later tokens arrive at the engine's normal steady pace. The engine's timings show that prompt processing is quick. Which layer is the most sensible place to look first?"
choices:
  - "The scheduler, to see how long requests wait in the queue before they start."
  - "The output streaming code, because it is closest to the user."
  - "The kernel library, because a faster kernel always fixes latency."
answer: 0
explanation: "The engine is quick once it starts, so the delay comes before it, and queue time is visible at the scheduler. A component that buffers output can also delay the first token, but the text would then arrive in a burst rather than at a steady pace. A faster kernel cannot shorten a queue."
```

## A latency budget across layers

Add up the time by layer and the picture becomes concrete. Here is one invented request with a 100 token answer.

| Stage | Time |
| --- | --- |
| Gateway checks and routing | 5 ms |
| Waiting in the queue | 30 ms |
| Converting text to tokens | 2 ms |
| Processing the prompt and producing token 1 | 150 ms |
| Producing tokens 2 to 100, at 20 ms each | 1,980 ms |

The first token arrives after $5 + 30 + 2 + 150 = 187$ ms. The whole answer takes $187 + 99 \times 20 = 2167$ ms. Halving the gateway's 5 ms saves 2.5 ms in 2,167, which nobody will notice. Cutting each later token from 20 ms to 15 ms saves 495 ms.

```check
question: "In the example above, how long in milliseconds would the full answer take if the queue wait rose from 30 ms to 500 ms?"
answer: "2637"
accept: ["2637 ms", "2,637", "2,637 ms"]
explanation: "The extra wait is $500 - 30 = 470$ ms, and nothing else changes, so the total is $2167 + 470 = 2637$ ms. Under load, queueing can easily become the largest part of the time to first token."
```

## Observing across layers

No single layer can tell you why a request was slow. **Observability** means recording enough at each layer to reconstruct the story. Useful records include a request id carried through every layer, the queue length and wait time at the scheduler, the number of prompt and output tokens, the batch size at each step, the time of each model step and the device's memory use and temperature.

Each layer answers a different question. Gateway metrics say whether clients see errors. Scheduler metrics say whether requests wait. Engine and runtime timings say how long the model takes. Hardware counters say whether the device is busy and healthy. A gap between two layers' timings is itself a clue: if the gateway measures 900 ms and the engine measures 400 ms, the missing half second is somewhere in between, often in a queue.

```check
question: "Time per token is normal, but the server rejects some requests with out-of-memory errors at peak. Which pair of layers is most directly involved?"
choices:
  - "Gateway and tokeniser, because requests arrive there first."
  - "Scheduler and engine, which decide how many requests run and how their memory is held."
  - "Driver and hardware, because memory is a physical part."
answer: 1
explanation: "Memory runs out when too many requests, or too much cached state, are admitted at once, and that is the scheduler's and engine's decision. The gateway can help by limiting requests, but it does not allocate device memory. The hardware only sets the capacity; it does not choose what goes into it."
```

## Summary

- A request passes through the gateway, scheduler, engine, model runtime, kernels, drivers and hardware.
- The scheduler decides what runs together; the engine drives the generation loop and holds cached state.
- Each optimisation lives in a particular layer, and a change in one often affects others.
- A latency budget by stage shows which delays are worth reducing.
- Record timings at every layer, linked by a request id, so gaps between layers become visible.

Next: the arithmetic that bounds how fast a model can run.
