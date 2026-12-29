---
slug: latency-and-throughput-metrics
title: "Latency and throughput metrics"
summary: "Turn token timestamps into time to first token, time per output token, inter-token latency, end-to-end latency and throughput, and see how improving one can worsen another."
estimated_minutes: 25
prerequisites: [kv-cache-memory]
problems: [latency-metrics]
readings:
  - kind: paper
    title: "How many words do we read per minute? A review and meta-analysis of reading rate"
    authors: ["Marc Brysbaert"]
    year: 2019
    where: "Journal of Memory and Language, volume 109, article 104047"
    url: "https://doi.org/10.1016/j.jml.2019.104047"
    level: intro
    why: "The evidence behind the reading speeds that a streamed answer has to keep up with."
  - kind: paper
    title: "Etalon: Holistic Performance Evaluation Framework for LLM Inference Systems"
    authors: ["Amey Agrawal", "Anmol Agarwal", "Nitin Kedia", "Jayashree Mohan", "Souvik Kundu", "Nipun Kwatra", "Ramachandran Ramjee", "Alexey Tumanov"]
    year: 2024
    where: "arXiv:2407.07000"
    url: "https://arxiv.org/abs/2407.07000"
    level: core
    why: "Shows what the usual latency metrics hide, and proposes one that notices stalls in a stream."
  - kind: paper
    title: "Taming Throughput-Latency Tradeoff in LLM Inference with Sarathi-Serve"
    authors: ["Amey Agrawal", "Nitin Kedia", "Ashish Panwar", "Jayashree Mohan", "Nipun Kwatra", "Bhargav S. Gulavani", "Alexey Tumanov", "Ramachandran Ramjee"]
    year: 2024
    where: "arXiv:2403.02310"
    url: "https://arxiv.org/abs/2403.02310"
    level: advanced
    why: "Explains why larger batches raise throughput and disturb running streams, and how scheduling softens the trade."
  - kind: paper
    title: "Andes: Defining and Enhancing Quality-of-Experience in LLM-Based Text Streaming Services"
    authors: ["Jiachen Liu", "Jae-Won Chung", "Zhiyu Wu", "Fan Lai", "Myungjin Lee", "Mosharaf Chowdhury"]
    year: 2024
    where: "arXiv:2404.16283"
    url: "https://arxiv.org/abs/2404.16283"
    level: frontier
    why: "Judges a stream by the user's whole timeline, then schedules requests to improve that."
---

The dashboard says the server produces 538 tokens a second. A user writes that it is slow: nothing happened for four seconds, and then the text crept along at 45 tokens a second. Both are right. They measured different things and used the same word, speed.

This lesson gives each of those things a name and a formula. All of them come from the same raw data: the time a request was sent, and the time each token arrived.

## One request, eight timestamps

A client sends a request at time 0. Eight tokens arrive at these times, in milliseconds:

| Token | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Arrival | 400 | 420 | 440 | 460 | 640 | 660 | 680 | 700 |

Write $t_0$ for the moment of sending, $t_i$ for the arrival of token $i$, and $N$ for the number of output tokens (the last module's $T_{\text{out}}$). Four measurements follow.

**Time to first token (TTFT)** is the wait before anything appears: $t_1 - t_0 = 400$ ms.

**End-to-end latency (E2E)** is the wait for the complete answer: $t_N - t_0 = 700$ ms.

**Inter-token latency (ITL)** is the gap between two neighbouring tokens, $t_{i+1} - t_i$. It is a list, not one number: 20, 20, 20, 180, 20, 20, 20 ms.

**Time per output token (TPOT)** is the average of that list, one number for the request:

$$\text{TPOT} = \frac{t_N - t_1}{N - 1} = \frac{700 - 400}{7} \approx 42.9 \text{ ms.}$$

The gaps add up to last minus first, so two timestamps and a count are enough. Rearranged, the definitions fit together exactly:

$$\text{E2E} = \text{TTFT} + (N - 1) \times \text{TPOT}.$$

So end-to-end latency depends on how long the answer is, while the others hardly do.

```check
question: "A server has a TTFT of 300 ms and a TPOT of 20 ms. How long does an answer of 151 tokens take from sending to the last token, in seconds?"
answer: "3.3"
accept: ["3.3 s", "3.3s", "3.30", "3.3 seconds"]
explanation: "The 151 tokens have 150 gaps, so the answer takes $300 + 150 \\times 20 = 3{,}300$ ms, or 3.3 s."
```

## What the average hides

A TPOT of 42.9 ms describes no gap that occurred. Six gaps were 20 ms and one was 180 ms, so the user saw a pause in the middle of quick text. You already know a likely cause: the server stopped decoding to prefill somebody else's long prompt. A stream with gaps of exactly 42.9 ms would have the same TTFT, TPOT and E2E, and no pause at all.

So keep the individual gaps, and report the largest or a high percentile next to TPOT.

Check the definitions before you compare two reports. Some tools use "inter-token latency" for the average that we call TPOT. Some papers call the single gaps *time between tokens* (TBT). Some papers report *normalised latency*, which is $\text{E2E} / N$. For our request that is $700 / 8 = 87.5$ ms, twice the TPOT, because it spreads the first wait over all tokens.

```check
question: "Two servers give the same TTFT, TPOT and end-to-end latency for a 200-token answer. Users say only one of them stutters. Which measurement would show the difference?"
choices:
  - "The number of tokens divided by end-to-end latency."
  - "The largest inter-token latency of each answer."
  - "The normalised latency, end-to-end latency divided by the number of tokens."
answer: 1
explanation: "A stutter is one long gap. The other two choices use only the total time and the token count, which are equal for both servers, so they come out equal too."
```

## Which number does the user feel?

That depends on who consumes the tokens.

**A person reading.** Adults read English non-fiction silently at about 238 words a minute on average, according to the review listed below. If a word takes 1.3 tokens (an assumption; measure it with your tokenizer), that is

$$\frac{238 \times 1.3}{60} \approx 5.2 \text{ tokens a second, or one every 194 ms.}$$

At a TPOT of 50 ms the text already arrives almost four times faster than this person reads. Halving it again helps people who skim or copy the answer. The others gain more from a shorter TTFT, because during that wait they have nothing to read.

The same arithmetic tells you when a stall hurts. At 20 ms per token, 50 tokens have arrived about one second after the first. The reader has finished about 5 of them, and the other 45 last for almost 9 seconds. A one-second pause now does not leave them without text. The same pause after the third token does.

**A program.** A classifier, a field extractor or an agent that waits for a complete tool call can do nothing with half an answer. Only end-to-end latency counts.

**Nobody in particular.** A job that summarises a million documents overnight has no one waiting. What counts is how much gets done per hour, and that is throughput.

## Throughput: the server's side

**Throughput** is work completed divided by time, over all requests in a window. *Request throughput* counts requests a second and *token throughput* counts tokens a second. State which tokens. A request with 3,000 tokens of prompt and 30 of output is 3,030 tokens or 30, a factor of 101 between two honest-looking claims. Report input and output separately.

Now separate two rates that share a unit:

- **Per-user rate**: how fast one stream grows, $1 / \text{TPOT}$.
- **System throughput**: how fast all streams together grow.

Take the example accelerator and model again, with 4,000 tokens of cache per request. A decode step reads 16 GB of weights once and 0.524 GB of cache for each request, at 1,000 GB/s. Every request in the batch gets one token per step:

| Requests in the batch | Step, which is the TPOT | Per-user rate | System throughput |
| --- | --- | --- | --- |
| 1 | 16.5 ms | 60.5 tokens/s | 60.5 tokens/s |
| 4 | 18.1 ms | 55.3 tokens/s | 221 tokens/s |
| 8 | 20.2 ms | 49.5 tokens/s | 396 tokens/s |
| 12 | 22.3 ms | 44.9 tokens/s | 538 tokens/s |

These are lower bounds on time, so real numbers are worse, but the shape is real. From 1 to 12 requests the server produces 8.9 times as much, and each user's stream slows by 26 percent. That is the trade: **a larger batch gives higher throughput and a higher TPOT.** The 538 on the dashboard and the 45 that the user saw in the opening are the same server at the same moment.

```check
question: "A server steadily produces 800 output tokens a second while 40 users are streaming at once, all at the same pace. What is the TPOT, in milliseconds?"
answer: "50"
accept: ["50 ms", "50ms", "50 milliseconds"]
explanation: "Each user gets $800 / 40 = 20$ tokens a second, and $1 / 20$ s is 50 ms. Taking $1 / 800$ s, or 1.25 ms, would be the mistake of treating system throughput as one user's speed."
```

## Where the wait goes when the server is full

Only 12 of these requests fit in memory. What happens to number 13? It waits for a place. Its TPOT will be as good as everyone's, but its TTFT now includes the queue.

How long is the queue? Suppose every answer has 500 tokens. The 499 decode steps take $499 \times 22.3$ ms, about 11.1 s, so 12 places serve at most $12 / 11.1$, about 1.1 requests a second. If requests arrive faster than that, the line never gets shorter. TTFT then grows for as long as the surge lasts, while TPOT and throughput look perfect.

So one setting, the largest batch allowed, moves three numbers. Raise it, as far as memory allows, and throughput rises, TPOT gets worse, and queues shrink. Lower it, and streams run faster while more people wait in line. This is why a single metric cannot tell you that a server improved. A claim needs at least TTFT, TPOT and throughput, all measured at the same load.

```check
question: "To make streams faster, a team lowers the maximum batch size from 12 to 4. The server was already full at 12. What should they expect?"
choices:
  - "Lower TPOT, but higher TTFT and lower throughput."
  - "Lower TPOT and lower TTFT, with the same throughput."
  - "Higher TPOT, with higher throughput."
answer: 0
explanation: "Steps get shorter, so TPOT falls. In the table, throughput drops from 538 to 221 tokens a second. The same requests now queue for fewer places, so the wait for the first token grows. A smaller batch does not raise TPOT."
```

## Where do you put the clock?

"TTFT" is incomplete until you say who measured it. Follow one request whose first token reaches the user after 440 ms:

| Event | Time |
| --- | --- |
| Client sends the request | 0 ms |
| Server receives it | 40 ms |
| It leaves the queue and prefill starts | 240 ms |
| First token is ready and sent | 400 ms |
| Client receives it | 440 ms |

The client reports 440 ms. The server, timing from arrival, reports 360 ms. A timer around the model reports 160 ms. All three are correct. The user feels the client's number. The others tell you where to look: here 200 ms went to the queue, more than to prefill.

Never subtract a timestamp taken on one machine from one taken on another, since their clocks disagree. Compare durations: $440 - 360 = 80$ ms were spent outside the server.

The client has three traps of its own:

- **Pieces are not tokens.** One streamed event may carry several tokens, or none, such as an event that only announces the role. Take the token count from the server's usage report or from the tokenizer.
- **Buffering.** A proxy that collects the response delivers everything at once. The client then sees a TTFT close to its E2E and gaps near zero.
- **Hidden tokens.** Some models write a long reasoning section first, which the product may not show. The user waits for the first *visible* token, so measure that too.

```check
question: "Your client measures a TTFT of 2.10 s and an end-to-end latency of 2.12 s for a 100-token answer. The server's own log shows a TTFT of 0.30 s and a TPOT of 18 ms. What is the best explanation?"
choices:
  - "The prefill is slow, so the server needs more FLOP/s."
  - "The request waited in the server's queue for 1.8 s."
  - "Something between server and client holds the stream back and releases it all at once."
answer: 2
explanation: "The server finished after about $0.30 + 99 \\times 0.018 = 2.08$ s, which matches the client's end-to-end latency. Only the spacing was lost, so the response was buffered on the way. A slow prefill, or a queue counted by the log, would show in the server's TTFT. A queue before that timer would have pushed the end back by 1.8 s as well."
```

## Measure all of it

This client extends the load test from the lesson on serving. Run it against the `server.py` you wrote there. It keeps every arrival time and works out the metrics afterwards:

```python
import json
import time
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen

URL = "http://127.0.0.1:8000/v1/chat/completions"
CLIENTS = 4


def one_request(_):
    body = {"model": "demo", "messages": [{"role": "user", "content": "Hi"}], "stream": True}
    request = Request(URL, json.dumps(body).encode(), {"Content-Type": "application/json"})
    arrivals = []
    sent = time.perf_counter()
    with urlopen(request) as response:
        for line in response:
            now = time.perf_counter()
            if line.startswith(b"data: {"):
                delta = json.loads(line[6:])["choices"][0]["delta"]
                if delta.get("content"):  # skip events without text
                    arrivals.append(now)
    return sent, arrivals


with ThreadPoolExecutor(CLIENTS) as pool:
    results = sorted(pool.map(one_request, range(CLIENTS)), key=lambda r: r[1][0])

for sent, arrivals in results:
    gaps = [b - a for a, b in zip(arrivals, arrivals[1:])]
    print(
        f"TTFT {arrivals[0] - sent:5.2f} s   TPOT {sum(gaps) / len(gaps) * 1000:5.1f} ms   "
        f"largest gap {max(gaps) * 1000:5.1f} ms   E2E {arrivals[-1] - sent:5.2f} s"
    )

window = max(a[-1] for _, a in results) - min(s for s, _ in results)
tokens = sum(len(a) for _, a in results)
print(f"system: {tokens / window:.1f} tokens/s, {len(results) / window:.2f} requests/s")
```

Counting events as tokens is right here only because the stand-in sends one word per event.

In the ideal case, every stream has a TPOT of 20 ms, or 50 tokens a second. The TTFTs are 0.02, 1.30, 2.58 and 3.86 s. The system produces $4 \times 64 = 256$ tokens in 5.12 s, which is also 50 tokens a second. Your numbers will be worse, because sleeping takes longer than asked, on some systems by a lot. The pattern stays.

Compare the two rates. When system throughput equals the rate of a single stream although four clients are waiting, the server is not batching.

## Four mistakes to avoid

- **Dividing by $N$ instead of $N - 1$.** Counting tokens comes naturally, but the time runs over gaps. With two tokens you get half the true value. A single token has no TPOT, so leave it out and do not record zero.
- **Comparing end-to-end latency across different answer lengths.** A model that writes twice as much looks slower at the same speed. Fix the output length, or compare TTFT and TPOT.
- **Adding or averaging per-user rates to get throughput.** Streams start and stop at different times. In the test above, four streams of 50 tokens a second add up to 200, and the server never produced more than 50. Count tokens and divide by the length of the window.
- **Reporting only the mean.** The four TTFTs above average 1.94 s, which none of the four users experienced.

## Summary

- TTFT is the wait for the first token, ITL each later gap, TPOT the mean of those gaps, and E2E the whole wait. $\text{E2E} = \text{TTFT} + (N - 1) \times \text{TPOT}$.
- TPOT hides stalls, so look at the largest gaps too.
- Readers feel TTFT and stalls, programs feel E2E, and overnight jobs need throughput.
- A larger batch raises system throughput and TPOT together. A full server hides its overload in TTFT.
- Say where the clock was, what counts as a token, and how many requests were running.

The practice problem computes these measurements from raw timestamps, including the answers with one token or none.

Next: using percentiles to say which values are good enough, and counting only the requests that reach them.
