---
slug: anatomy-of-a-model-call
title: "Following a single request through the stack"
summary: "Trace one model request from application code to the inference server and back, and account for every millisecond on the clock and every token on the bill."
estimated_minutes: 15
prerequisites: [ai-engineering-landscape]
problems: [request-cost]
---

A customer of Larkfield Tool Hire types "What happens if I bring the mixer back late?" and waits. Five and a half seconds later the last word of the answer appears. Where did the time go, and what will the company pay for it? This lesson follows that one request all the way. All timings and prices below are invented round figures chosen to make the arithmetic easy to follow.

## Building the request

The application does not send the question alone. It assembles a list of **messages**, each with a role, and a few **parameters**. The exact field names differ between providers, but the shape is common:

```text
model: "assistant-medium"
max_output_tokens: 400
temperature: 0.2
stream: true
messages:
  - role: system     Larkfield's rules for how to answer
  - role: user       an earlier question
  - role: assistant  the earlier reply
  - role: user       the retrieved late-return terms and the new question
```

- The **system** message carries standing instructions from the application.
- **User** messages carry what the person or the application is asking now.
- **Assistant** messages carry earlier replies. In the common stateless design the server keeps no memory of the chat, so the application resends the history each time. Some providers can store the conversation for you, but earlier turns are still processed and normally still billed as input.
- **max_output_tokens** caps the length of the reply, which also caps the worst-case output cost.
- **temperature** controls how much the sampling varies. Low values give steadier answers, though even zero does not guarantee identical output everywhere.
- **stream** asks for tokens as they are produced instead of one complete reply.

## Tokens, the unit of everything

A model does not read characters or words. A **tokeniser** splits text into **tokens**, which are often whole short words or pieces of longer ones, and each token becomes an integer. A rough planning figure for English is four characters per token, but the real count depends on the model's tokeniser, the language and the content. Code, tables and unusual names tend to need more tokens per character. Count with the tokeniser of the model you use.

Larkfield's request breaks down like this:

| Part | Tokens |
|---|---|
| System instructions | 600 |
| Conversation history | 500 |
| Retrieved late-return terms | 650 |
| The new question, with message framing | 50 |
| Total input | 1800 |

The reply turns out to be 250 tokens. The customer typed nine words, yet the company pays for 1800 tokens of input. Everything you add to the request is read, and billed, every time.

```check
question: "In a chat over a stateless API with no prompt caching, why does the fifth turn usually cost more input tokens than the first?"
choices:
  - "The server keeps the earlier turns in its own memory and charges a storage fee for each one"
  - "The application resends the earlier messages, so the request has grown"
  - "The tokeniser splits later messages into smaller pieces"
answer: 1
explanation: "A stateless server holds no chat for you: earlier questions and replies travel again with each new one and are counted as input. The turn number does not change how the tokeniser splits a given piece of text."
```

## The clock

Here is the whole trip, from the moment the server-side application receives the question. The browser-to-application hop is left out. These are new invented figures, separate from the breakdown in the last lesson.

| Stage | Time (ms) | Elapsed (ms) |
|---|---|---|
| Application builds the request (the terms are already in memory) | 5 | 5 |
| Request travels to the provider | 40 | 45 |
| Waits in the provider's queue | 120 | 165 |
| Server tokenises the input | 3 | 168 |
| Prefill, ending with the first token | 300 | 468 |
| First token travels back | 40 | 508 |
| Decode the other 249 tokens | 4980 | 5488 |
| Application checks and formats the final text | 12 | 5500 |

Two stages of inference behave quite differently.

**Prefill** is the pass in which the model processes the whole prompt. It can handle many tokens in parallel. At 6000 input tokens per second, 1800 tokens take 0.3 s. Prefill produces the first output token.

**Decode** then generates the remaining tokens one at a time, each depending on the ones before. At 20 ms per token, the 249 remaining tokens take 4980 ms. Decode usually dominates long answers, so a shorter answer is often the cheapest speed-up available.

**Queueing** is the wait before the server starts on your request. It is near zero when the server has spare capacity and can grow to seconds when it does not. It is the stage most likely to differ between your test and your busiest hour.

```check
question: "With the figures above, roughly how long would the request take, in seconds, if the reply were 100 tokens long?"
choices:
  - "About 1.5 s, because the other 150 tokens of decode are no longer needed"
  - "About 2.2 s, because the whole request shrinks to 40 percent of 5.5 s"
  - "About 2.5 s"
answer: 2
explanation: "The 99 tokens after the first take 99 × 20 ms = 1980 ms instead of 4980 ms, saving 3000 ms. 5500 - 3000 = 2500 ms. Fixed stages such as queueing and prefill do not shrink with a shorter reply."
```

## Streaming

With streaming, the application receives each token as it is made and can show it at once. The customer sees text at 508 ms, the **time to first token**, and then a steady flow with about 20 ms between tokens, the **time per output token**. Without streaming the same customer stares at a spinner until the reply is complete. The total time barely changes; the experience does.

Streaming has costs. The application must handle a response that fails halfway, after the success status has already been sent. It also cannot check the whole answer before showing its start, so anything that must be verified first should not be streamed raw.

## Usage accounting

The provider reports how many tokens it counted. Suppose input costs 2 dollars per million tokens and output costs 8 dollars per million:

```text
input:   1800 × 2 / 1,000,000 = 0.0036 dollars
output:   250 × 8 / 1,000,000 = 0.0020 dollars
total:                          0.0056 dollars
```

Some models also generate **reasoning tokens** before the visible reply. These are usually billed as output and may count towards max_output_tokens even though the customer never sees them, so check the usage report rather than counting the visible text.

Some providers bill repeated prompt prefixes at a lower **cached** rate. If 600 of the input tokens hit a cache with a 75 percent discount, the input charge is (1200 + 600 × 0.25) × 2 / 1,000,000 = 0.0027 dollars, and the total is 0.0047. Over 100,000 requests a month that is 560 dollars without the cache and 470 with it. Whether and how caching works depends on the provider, so read the terms. Some also require a minimum prefix length or charge extra to write to the cache.

Log, for every call, the model version, input, output and cached token counts, latency stages, and the **finish reason**. A reply cut off at max_output_tokens is returned as a success, and only the finish reason tells you it was truncated.

## When the call fails

Model APIs are usually reached over HTTP and use familiar status codes. Exact codes and error bodies vary, so check your provider's documentation.

| Status | Typical meaning | Retry the same request? |
|---|---|---|
| 400 | Malformed request, sometimes a prompt over the context limit | No, fix it first |
| 401 or 403 | Bad or unauthorised credentials | No |
| 404 | Wrong model name or address | No |
| 429 | Rate or quota limit reached | Yes, after waiting, unless the quota is used up |
| 500 or 503 | Server error or overload | Yes, with backoff |
| Timeout or 504 | No answer in time | Carefully |

**Backoff** means waiting longer after each failure, with some randomness so that many clients do not retry at the same instant. If the response says how long to wait, honour it. Cap the number of attempts and give the user a clear fallback. A timeout deserves care: the server may have finished the work and billed it, and a retry pays again. If the call also triggered an action, such as changing a booking, retrying can repeat the action.

```check
question: "A call returns status 401. What should the application do?"
choices:
  - "Retry with exponential backoff until it succeeds"
  - "Stop and raise an alert about the credentials"
  - "Retry immediately with a shorter prompt"
answer: 1
explanation: "401 means the request was not authenticated. Waiting or shortening the prompt cannot change the credentials, so repeating the call only adds load and delay."
```

The practice problem turns the usage accounting above into a function, including cached input.

## Summary

- A request carries messages with roles and a few parameters. In a stateless design the history travels with every call.
- Models read and bill tokens, so count them with the tokeniser of the model you use.
- Time goes to the network, queueing, prefill and decode, and decode usually dominates a long reply.
- Streaming shows the first words sooner without much changing the total time.
- Log tokens, latency, model version and finish reason for every call.
- Retry only failures that waiting can fix, with backoff and a limit, and take care after a timeout.
