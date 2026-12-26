---
slug: serving-over-http
title: "A first HTTP model server"
summary: "Put a model behind an HTTP API that streams, limits its queue and reports its health, then load-test it and see why one request at a time wastes the GPU."
estimated_minutes: 25
prerequisites: [observing-gpu-resources]
---

A model in a script serves one person: you. To serve anyone else you need a process that stays up, accepts requests over the network and sends back text as it is produced. This lesson builds the smallest server that deserves the name, and then measures it with several clients at once. It will disappoint you, and that is the point.

Everything here runs without a GPU, because the model is a stand-in that produces one word every 20 ms. A real one takes the place of one function. It would also apply its chat template and report why it stopped.

## The shape of a request

Many servers offer a *chat-completions* style of API, so clients written for one can often talk to another. A request names a model and carries the conversation:

```json
{
  "model": "demo",
  "messages": [{"role": "user", "content": "What is a GPU?"}],
  "max_tokens": 64,
  "stream": true
}
```

Without streaming, the answer is one JSON object with the text and the reason it ended. Many servers add the token counts. With streaming, it is a series of small pieces.

The server applies the chat template, not the client. Clients send messages, and only the server needs to know the model's markers.

Check every field before it reaches the GPU. The most important ones are the lengths. Without a limit on `max_tokens` one request can hold the model for minutes, and without a limit on the messages it can fill the memory.

## Streaming with server-sent events

**Server-sent events** are a simple way to send many small messages in one HTTP response. The response has the content type `text/event-stream`. In this API each message is one line that starts with `data: `, followed by a blank line:

```
data: {"choices": [{"index": 0, "delta": {"role": "assistant", "content": "A "}, "finish_reason": null}]}

data: {"choices": [{"index": 0, "delta": {"content": "GPU"}, "finish_reason": null}]}

data: {"choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}]}

data: [DONE]
```

Each `delta` holds only the new text. The last event is a marker that this style of API uses to say that nothing more will come.

Two things break streaming in practice. A proxy between you and the client may collect the whole response before passing it on, so that the user sees nothing and then everything. And an error halfway through can no longer change the status code, since `200` was sent with the first byte. It has to be reported as an event.

## The server

This version uses FastAPI, a Python web framework, and uvicorn, the program that runs it. Install both with `pip install fastapi uvicorn`.

FastAPI runs our code in an **event loop**: one thread that switches between many requests. It can switch only where the code says `await`, which means "this will take a while, do something else". A **semaphore** with the value 1 is a lock that `await`s its turn: only one request holds it, and the others queue.

The answer comes from `pieces`, an **async generator**. Like any generator it pauses at each `yield`. `anext` asks it for one value, and `async for` for all the rest. Closing it stops it where it paused and runs its `finally` block, and `aclosing` makes sure that this happens.

Save this as `server.py`:

```python
import asyncio
import json
import logging
import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import aclosing
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field


class Message(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(max_length=20_000)


class ChatRequest(BaseModel):
    model: Literal["demo"]
    messages: list[Message] = Field(min_length=1, max_length=50)
    max_tokens: int = Field(default=64, ge=1, le=512)
    stream: bool = False


def generate(messages, max_tokens):
    """Stands in for a model: one word every 20 ms."""
    for i in range(max_tokens):
        time.sleep(0.02)
        yield f"word{i} "


app = FastAPI()
turn = asyncio.Semaphore(1)  # one request on the model at a time
model_thread = ThreadPoolExecutor(max_workers=1)  # the only thread that runs the model
MAX_WAITING = 8
waiting = 0


async def pieces(request):
    """Waits for a turn, then gives the answer piece by piece."""
    global waiting
    if waiting >= MAX_WAITING:
        raise HTTPException(503, "too many requests waiting", {"Retry-After": "5"})
    waiting += 1
    try:
        await turn.acquire()
    finally:
        waiting -= 1
    try:
        loop = asyncio.get_running_loop()
        words = generate(request.messages, request.max_tokens)
        while (word := await loop.run_in_executor(model_thread, next, words, None)) is not None:
            yield word
    finally:
        turn.release()


def event(delta, finish_reason=None):
    choice = {"index": 0, "delta": delta, "finish_reason": finish_reason}
    return f"data: {json.dumps({'choices': [choice]})}\n\n"


async def events(first, answer):
    async with aclosing(answer):  # ends the answer, and so its turn, if we stop early
        try:
            yield event({"role": "assistant", "content": first})
            async for piece in answer:
                yield event({"content": piece})
            yield event({}, "length")
        except Exception:
            logging.exception("generation failed")
            yield f"data: {json.dumps({'error': {'message': 'generation failed'}})}\n\n"
    yield "data: [DONE]\n\n"


@app.post("/v1/chat/completions")
async def chat(request: ChatRequest):
    answer = pieces(request)
    first = await anext(answer, "")  # a refusal or an early error can still set the status code
    if request.stream:
        return StreamingResponse(events(first, answer), media_type="text/event-stream")
    text = first + "".join([piece async for piece in answer])
    message = {"role": "assistant", "content": text}
    return {"choices": [{"index": 0, "message": message, "finish_reason": "length"}]}


@app.get("/health")
async def health():
    return {"status": "ok"}
```

Start it with `uvicorn server:app --port 8000`, and ask for a short answer:

```bash
curl -N localhost:8000/v1/chat/completions -H "Content-Type: application/json" -d '{"model": "demo", "messages": [{"role": "user", "content": "Hi"}], "max_tokens": 5, "stream": true}'
```

The `-N` option stops `curl` from holding the output back. The stand-in always runs to its limit, so the reason it reports is `length`. A real model reports `stop` when it ends by itself.

Three decisions in this code matter.

**The model runs in a thread of its own.** If `generate` ran directly in the event loop, each 20 ms step would freeze everything else, health checks included. `run_in_executor` moves the wait to another thread. That pool has exactly one thread, for a reason: a step that has begun cannot be interrupted, so when a client leaves, its last step still finishes. With one thread, the next request's first step has to wait for it, and two never share the GPU by accident.

**The queue has a limit.** One request runs and at most eight wait. The next one gets status 503 and a hint about when to try again. An unlimited queue feels friendlier, and it is worse: during a surge every user waits longer and longer, and the server keeps working on answers that people have given up on.

**A streaming client that leaves gives up its turn.** The framework notices the closed connection and stops `events`, which closes the answer, and its `finally` hands the turn to the next request. Forget this and one closed browser tab blocks the server for good. The server is not perfect here. A request without streaming runs to its end even if nobody is left to read it, and a client that leaves while waiting keeps its place in the queue until its turn comes.

```check
question: "You call the model's blocking `generate` directly inside an `async` handler, without a thread. What do other clients notice while one answer is being generated?"
choices:
  - "Nothing, because async handlers run in parallel."
  - "Even the health check does not answer until the event loop gets control back."
  - "They receive status 503 at once."
answer: 1
explanation: "Async code shares one thread and switches only at an `await`. Blocking work never gives control back, so everything waits, including the check that decides whether your server is alive. Sending 503 also needs the loop."
```

## Health checks

A platform that runs your server asks two different questions.

- **Is it alive?** If not, restart it. The answer should be quick and should not depend on the queue. A busy server is not a dead one.
- **Is it ready?** If not, send no traffic yet. A server that is still loading 16 GB of weights is alive and not ready.

Mixing them up is a common outage. If the liveness check runs a real generation, a busy server fails it, gets restarted, spends a minute loading weights, and pushes its load onto the others, which then fail as well. Our `/health` answers only the first question. A server that loads real weights needs a second address that reports ready once they are loaded.

## A container for it

The container from the last module holds the server and its libraries. Pin versions, and keep the weights out of the image:

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server.py .
USER nobody
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
```

Here `requirements.txt` names the versions this lesson was tested with:

```
fastapi==0.168.3
uvicorn==0.58.0
```

For a real service, name the base image by its digest too, as in the last module. Then build it and run it:

```bash
docker build -t demo-server .
docker run --rm -p 127.0.0.1:8000:8000 -v /data/models:/models:ro demo-server
```

Weights change on a different schedule from code, and an image with 16 GB inside is slow to build and to pull. Mount them from a disk instead, as `-v` does here. The `:ro` makes them read-only, and every replica on the machine shares one copy. The stand-in does not need them; a real model would load from `/models`.

Inside a container the server must listen on `0.0.0.0` to be reachable, which means every network interface. That makes the next question urgent: who else can reach it? This server has no authentication. Keep it on a private network, or behind a gateway that checks keys and limits how much each user may send.

## Measuring it

A load test starts several clients at once and records what each of them sees. Run this in a second terminal:

```python
import json
import time
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen

URL = "http://127.0.0.1:8000/v1/chat/completions"
CLIENTS = 4


def one_request(_):
    body = {"model": "demo", "messages": [{"role": "user", "content": "Hi"}], "stream": True}
    start = time.perf_counter()
    first = None
    request = Request(URL, json.dumps(body).encode(), {"Content-Type": "application/json"})
    with urlopen(request) as response:
        for line in response:
            if first is None and line.startswith(b"data: "):
                first = time.perf_counter() - start
    return first, time.perf_counter() - start


start = time.perf_counter()
with ThreadPoolExecutor(CLIENTS) as pool:
    results = sorted(pool.map(one_request, range(CLIENTS)))
elapsed = time.perf_counter() - start

for first, total in results:
    print(f"first token {first:5.2f} s   complete {total:5.2f} s")
print(f"{CLIENTS / elapsed:.2f} requests a second")
```

Each answer has 64 words of 20 ms, so it takes about 1.28 s alone. In the ideal case, four clients at once see this:

| Client | First token | Complete |
| --- | --- | --- |
| 1 | 0.02 s | 1.28 s |
| 2 | 1.30 s | 2.56 s |
| 3 | 2.58 s | 3.84 s |
| 4 | 3.86 s | 5.12 s |

Your numbers will be somewhat higher, since sleeping and networking take a little longer than asked. The pattern stays the same. The fourth user waits almost 4 seconds for the first word. Throughput is $4 / 5.12$, about 0.78 requests a second, exactly what one client alone would get. More clients add waiting, not work.

```check
question: "The same server, with answers of 1.28 s, gets 8 requests at the same moment. In the ideal case, after how many seconds is the last one complete? Give two decimal places."
answer: "10.24"
accept: ["10.24 s", "10.24s", "10.24 seconds"]
explanation: "They run one after another, so the last ends after $8 \\times 1.28 = 10.24$ s. One runs and seven wait, so the queue limit of eight is not reached."
```

## Why this wastes the GPU

Now imagine a real model on the example accelerator, with 16 GB of weights and 4,000 tokens of context for each user, which take about 0.52 GB of KV cache. Reading them at 1,000 GB/s, a decode step for one user takes at least 16.52 ms, or about 60 tokens a second.

A step for eight users reads the same weights once, plus eight caches: $16 + 8 \times 0.524 = 20.19$ GB. That takes at least 20.19 ms and gives eight tokens, about 396 a second. The step is 22 percent slower, and the output is more than six times higher. The server above never collects this gain, because it lets only one request in.

Collecting several requests and running them together is *batching*. The simple way is to wait until a few have arrived, run them side by side and return when all are finished. Short answers then wait for long ones, and newcomers wait for the whole batch. The better way lets requests join and leave between any two steps, and it is the subject of a later module. Your load test will be ready for it.

```check
question: "On the example accelerator, why does serving eight users in one step take only about 22 percent longer than serving one?"
choices:
  - "The weights are read once for all eight, and only the smaller KV caches are read separately."
  - "Eight users share a single KV cache."
  - "The GPU raises its clock speed for larger batches."
answer: 0
explanation: "Reading the 16 GB of weights takes most of the step, and a batch does it once. Every user still needs a KV cache of their own, which adds about 0.52 GB each. Clock speed has nothing to do with it; a busier chip is more likely to lower its clock."
```

## Summary

- Validate requests, cap the output length, and apply the chat template on the server.
- Stream with server-sent events, and report errors that happen midway as events.
- Keep blocking model code off the event loop, limit the queue, and free the model when a streaming client leaves.
- Separate "alive" from "ready", and keep weights out of the image.
- One request at a time makes users wait in line while most of the GPU's arithmetic goes unused.

Next: opening up a single generation step, to see what the model computes and where the time goes.
