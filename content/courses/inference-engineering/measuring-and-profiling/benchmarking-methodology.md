---
slug: benchmarking-methodology
title: "Benchmarking an inference server"
summary: "Send load the way users do, raise it until something breaks, and write a report that somebody else can repeat."
estimated_minutes: 30
prerequisites: [slos-goodput-and-percentiles]
readings:
  - kind: book
    title: "Performance Modeling and Design of Computer Systems: Queueing Theory in Action"
    authors: ["Mor Harchol-Balter"]
    year: 2013
    where: "Chapter 2, sections 2.6 and 2.7 on closed and open networks"
    url: "https://www.cs.cmu.edu/~harchol/PerformanceModeling/book.html"
    level: intro
    why: "The vocabulary of queues, and how closed and open systems differ."
  - kind: paper
    title: "Open Versus Closed: A Cautionary Tale"
    authors: ["Bianca Schroeder", "Adam Wierman", "Mor Harchol-Balter"]
    year: 2006
    where: "NSDI 2006"
    url: "https://www.usenix.org/conference/nsdi-06/open-versus-closed-cautionary-tale"
    level: core
    why: "Measures how far open and closed load can disagree on real systems, and how to choose between them."
  - kind: paper
    title: "Scientific Benchmarking of Parallel Computing Systems: Twelve Ways to Tell the Masses when Reporting Performance Results"
    authors: ["Torsten Hoefler", "Roberto Belli"]
    year: 2015
    where: "SC 2015"
    url: "https://doi.org/10.1145/2807591.2807644"
    level: core
    why: "Rules for reporting performance so that others can interpret and check it."
  - kind: paper
    title: "Taming Throughput-Latency Tradeoff in LLM Inference with Sarathi-Serve"
    authors: ["Amey Agrawal", "Nitin Kedia", "Ashish Panwar", "Jayashree Mohan", "Nipun Kwatra", "Bhargav S. Gulavani", "Alexey Tumanov", "Ramachandran Ramjee"]
    year: 2024
    where: "arXiv:2403.02310"
    url: "https://arxiv.org/abs/2403.02310"
    level: advanced
    why: "Compares serving systems by the load they carry within a tail-latency limit, not by peak throughput."
  - kind: paper
    title: "ServeGen: Workload Characterization and Generation of Large Language Model Serving in Production"
    authors: ["Yuxing Xiang", "Xue Li", "Kun Qian", "Wenyuan Yu", "Ennan Zhai", "Xin Jin"]
    year: 2025
    where: "arXiv:2505.09999"
    url: "https://arxiv.org/abs/2505.09999"
    level: frontier
    why: "Studies real request streams from a cloud service, and what a naive synthetic workload gets wrong."
---

A team load-tests its new server. Sixteen clients send requests, each one waiting for its answer before asking again. The report says: 2.60 requests a second, $p_{99}$ of TTFT 0.82 s, 4.43 GB of cache at the peak. The target is a $p_{99}$ of at most 2 s, and the card has 6.5 GB for caches. Everything fits with room to spare.

At launch, users send the same requests at the same average rate. Now $p_{99}$ is 2.36 s, and the caches want 6.60 GB, which is more than the card has.

No number in the report was wrong. The test asked a question that nobody cares about. You will now reproduce both results, see what separates them, and learn to ask the right question.

## A server small enough to read

A simulation is ideal here, because it repeats exactly and shows everything. This one plays the example model on the example accelerator, with the lower bounds you worked out earlier as its times. A step reads 16 GB of weights and all cached tokens at 1,000 GB/s, and a prompt token costs 0.16 ms of arithmetic. The simulation adds the two, as if reading and arithmetic never overlapped, which makes a step with a prefill somewhat longer than the bound.

At every step, each running request gets one token. New requests join between steps, up to 32 at once, and the others wait in a queue. Save this as `bench.py`:

```python
import math
import random
from collections import deque

WEIGHTS = 0.016        # seconds per step to read 16 GB at 1,000 GB/s
CACHE = 131_072e-12    # seconds per step to read one cached token
PREFILL = 0.16e-3      # seconds of arithmetic per prompt token


def lengths(n, seed=1, spread=0.8):
    """(prompt, output) tokens: many short ones, a few very long ones."""
    rng = random.Random(seed)

    def draw(mean):
        x = mean * math.exp(rng.gauss(-spread**2 / 2, spread))
        return max(1, min(6 * mean, round(x)))

    return [(draw(1000), draw(200)) for _ in range(n)]


def poisson(rate, n, seed=2):
    """n arrival times with random gaps of 1/rate seconds on average."""
    rng, t, times = random.Random(seed), 0.0, []
    for _ in range(n):
        t += rng.expovariate(rate)
        times.append(t)
    return times


def serve(requests, arrivals, closed=False, slots=32, freeze_every=None):
    """If closed, each finished request triggers the next one."""
    arrivals, n = list(arrivals), len(requests)
    queue, active, log = deque(), [], {}
    now, seen, most, peak = 0.0, 0, 0, 0
    next_freeze = freeze_every or math.inf
    while len(log) < n:
        if not queue and not active:
            now = max(now, arrivals[seen])  # idle: jump to the next arrival
        if now >= next_freeze:
            now += 5  # nothing moves for 5 seconds
            next_freeze += freeze_every
        while seen < min(n, len(arrivals)) and arrivals[seen] <= now:
            queue.append(seen)
            seen += 1
        most = max(most, len(queue) + len(active))
        step = WEIGHTS
        while queue and len(active) < slots:
            i = queue.popleft()
            prompt, output = requests[i]
            active.append({"id": i, "cached": prompt, "left": output, "first": None})
            step += PREFILL * prompt
        cached = sum(r["cached"] for r in active)
        peak = max(peak, cached)
        now += step + CACHE * cached
        for r in active:  # every running request gets one token
            r["cached"] += 1
            r["left"] -= 1
            r["first"] = r["first"] or now
            if r["left"] == 0:
                log[r["id"]] = (arrivals[r["id"]], r["first"], now)
                if closed:
                    arrivals.append(now)
        active = [r for r in active if r["left"]]
    return [log[i] for i in range(n)], most, peak * 131_072 / 1e9


def percentile(values, p):
    return sorted(values)[math.ceil(len(values) * p / 100) - 1]


def report(name, result):
    log, most, peak = result
    end = log[-1][0]   # the last arrival
    start = 0.1 * end  # leave out the first tenth as warm-up
    ttft = [first - arrival for arrival, first, _ in log if arrival >= start]
    rate = sum(start <= last <= end for _, _, last in log) / (end - start)
    print(f"{name:11} {rate:4.2f}/s  p50 {percentile(ttft, 50):6.2f}  p99 {percentile(ttft, 99):6.2f}"
          f"  in flight {most:3}  cache {peak:4.2f} GB")
    return rate
```

`report` prints completed requests per second, two percentiles of TTFT in seconds, the most requests that were waiting or running at one moment, and the largest cache. The simulated server never crashes. It only tells you how much memory it wanted.

## The same rate, two results

Now the team's test, and then the launch. Both use the same 4,000 requests, with about 977 prompt and 199 output tokens on average. Put this in a second file, and add the later blocks to it as you go.

```python
from bench import *

N = 4000
work = lengths(N)
rate = report("16 clients", serve(work, [0.0] * 16, closed=True))
report("users", serve(work, poisson(rate, N)))
```

```
16 clients  2.60/s  p50   0.14  p99   0.82  in flight  16  cache 4.43 GB
users       2.61/s  p50   0.23  p99   2.36  in flight  42  cache 6.60 GB
```

Look at the column "in flight". Sixteen clients can never have more than 16 requests in the server, because each waits for its answer. The server has 32 places, so nobody ever queued for one. **The test could not create the situation it was supposed to test.** Users do not wait for each other. At one moment there were 42 requests, and 10 of them had no place.

These two kinds of load have names.

- **Closed loop**: a fixed number of clients, each sending its next request when the last one is done. When the server slows down, the clients send less. With $c$ clients that never pause, the rate is $c$ divided by the end-to-end latency.
- **Open loop**: requests arrive at times that do not depend on the server. When it slows down, they keep coming and pile up.

The rate at which requests arrive is written $\lambda$ (lambda), in requests per second. A closed loop does not let you choose $\lambda$. It is a result, and the server you are testing decides it.

```check
question: "Ten closed-loop clients send requests without pausing, and each request takes 4 s from start to end. Then the server gets slower and each takes 10 s. How many requests per second do the clients send now?"
answer: "1"
accept: ["1.0", "1/s", "1 per second", "one"]
explanation: "Each client sends one request every 10 s, so ten of them send $10 / 10 = 1$ per second, down from $10 / 4 = 2.5$. The load fell just when the server got into trouble. Real users would not have been so kind."
```

## What random arrivals look like

How should open-loop arrivals be spaced? If many people act independently, a good first model is the **Poisson process**: the gaps between arrivals are random, with an average of $1 / \lambda$, and the chance that a gap is longer than $t$ seconds is $e^{-\lambda t}$. The function `poisson` draws such gaps.

Random gaps are uneven. Whatever $\lambda$ is, 39 percent of the gaps are shorter than half the average, since $1 - e^{-0.5} \approx 0.39$. At 2.6 requests a second, about 5 percent of all seconds bring 6 requests or more. These clumps fill the queue. Spacing requests evenly removes them, and gives another flattering number:

```python
report("even gaps", serve(work, [i / rate for i in range(N)]))
```

```
even gaps   2.60/s  p50   0.15  p99   0.84  in flight  31  cache 6.36 GB
```

Real traffic is usually less regular than Poisson. It has a daily rhythm, and events and retries bring many requests at once. If you have a log of real arrival times, replay it. If not, use Poisson and say so.

Closed loops are not always wrong. A nightly job with 64 workers *is* a closed loop. So decide what you want to imitate:

| Benchmark | Load | Question |
| --- | --- | --- |
| **Offline** | everything is there at the start | How long does the whole job take? |
| Closed loop | a fixed number of workers | How fast do these workers get on? |
| **Online**, open loop | arrivals at a chosen rate $\lambda$ | What do users feel at this rate? |

A chat lies between the last two. New conversations arrive like an open loop, and inside each one the next message waits for the last answer.

## The freeze that nobody saw

There is a worse case. Suppose the server freezes for 5 seconds once every two minutes:

```python
report("16 clients", serve(work, [0.0] * 16, closed=True, freeze_every=120))
report("users", serve(work, poisson(rate, N), freeze_every=120))
```

```
16 clients  2.49/s  p50   0.14  p99   0.82  in flight  16  cache 4.43 GB
users       2.61/s  p50   0.28  p99   6.15  in flight  50  cache 6.62 GB
```

The closed-loop $p_{99}$ is exactly what it was without freezes. During a freeze, nearly all of the 16 clients are in the middle of an answer. They already have their first token, and they ask nothing new until the server moves again. The requests that would have waited were never sent, so they are missing from the data. Users who arrived in those 5 seconds had to wait until the freeze was over, and then in the queue that had built up. There were enough of them to move $p_{99}$ from 2.36 to 6.15 s.

This error is called **coordinated omission**: the load generator coordinates with the server, without meaning to, and omits the worst measurements. More requests do not help, since the bad moments are always the ones left out.

An open-loop tool can make the same mistake. Suppose a request is due at a certain time, but all of the tool's connections are busy, and the request leaves 3 seconds late. If the clock starts when it leaves, those 3 seconds vanish. **Start the clock when the request was due, not when it was sent.**

Here is that rule for a real server. It uses `one_request` and the imports from the load test of the HTTP server lesson, and `poisson` from above:

```python
def on_schedule(due):
    time.sleep(max(0, due - time.perf_counter()))
    late = time.perf_counter() - due
    try:
        first, total = one_request(None)
    except OSError:
        return None  # refused or broken: count it as a failure
    return late + first, late + total


times = poisson(rate=0.5, n=100)
with ThreadPoolExecutor(len(times)) as pool:  # a thread for every request
    start = time.perf_counter() + 1
    results = list(pool.map(on_schedule, [start + t for t in times]))
```

There is one thread per request, so none waits for another to finish. For thousands of requests you would use async code, but the clock rule stays.

```check
question: "A request is due at second 12.0 of the test. The tool has no free connection until 15.5, sends it then, and the first token arrives at 15.9. Which TTFT, in seconds, should the benchmark record?"
answer: "3.9"
accept: ["3.9 s", "3.9s", "3.9 seconds"]
explanation: "The user wanted to ask at 12.0 and saw something at 15.9, so $15.9 - 12.0 = 3.9$ s. Counting from the moment of sending gives 0.4 s and hides the wait. If the tool itself is too weak and the server was free, fix the tool and repeat the run."
```

## Sweep the load

One rate gives one point. To know a server, raise $\lambda$ step by step and watch what happens. The same requests and the same pattern of gaps, only squeezed together, make the rows comparable.

```python
for r in (1, 1.5, 2, 2.25, 2.5, 2.75, 3, 3.5, 4):
    report(f"rate {r}", serve(work, poisson(r, N)))
```

```
rate 1      1.01/s  p50   0.16  p99   0.91  in flight  18  cache 3.21 GB
rate 1.5    1.51/s  p50   0.17  p99   1.03  in flight  25  cache 4.57 GB
rate 2      2.01/s  p50   0.19  p99   1.18  in flight  35  cache 6.60 GB
rate 2.25   2.26/s  p50   0.20  p99   1.32  in flight  38  cache 6.59 GB
rate 2.5    2.51/s  p50   0.22  p99   1.85  in flight  41  cache 6.61 GB
rate 2.75   2.76/s  p50   0.25  p99   3.06  in flight  45  cache 6.64 GB
rate 3      3.01/s  p50   0.33  p99   4.63  in flight  51  cache 6.83 GB
rate 3.5    3.48/s  p50   6.22  p99  16.73  in flight  95  cache 7.55 GB
rate 4      3.49/s  p50  84.86  p99 148.35  in flight 561  cache 7.55 GB
```

Plot $p_{99}$ against the completed rate and you get the **latency-throughput curve**. It is almost flat at first: from 1 to 2 requests a second, $p_{99}$ grows by 0.27 s. Then it bends. From 2.25 to 2.75, a load only 22 percent higher more than doubles $p_{99}$. This bend is called the **knee**. Beyond it the curve is nearly vertical. The median hardly notices: at 2.75 it is still 0.25 s.

The knee comes well before the maximum. As a server gets busier, it has less spare time to clear the queue that each clump leaves behind, and the next clump finds the queue still there.

Now look for three boundaries.

1. **Memory.** Up to 1.5 requests a second, the caches fit in 6.5 GB. At 2 they no longer do. The limit of 32 places counted requests, but memory is used by tokens, and a few long requests at the same time were enough.
2. **The SLO.** At 2.5 the $p_{99}$ is within 2 s, and at 2.75 it is not.
3. **Saturation.** At a rate of 4, only 3.49 requests a second are completed. That is the most this server can do, and extra load only makes the queue longer.

The first boundary you meet is the server's capacity. This server can be advertised with 3.49 requests a second and can be used at 1.5, a factor of 2.3. The sweep also says what to fix first. If the server admitted requests by the tokens they need, it would not run out of memory. More of them would wait, though, so sweep again after the change.

A sweep over the number of clients would have missed all this:

```python
report("32 clients", serve(work, [0.0] * 32, closed=True))
```

```
32 clients  3.50/s  p50   0.15  p99   0.90  in flight  32  cache 7.55 GB
```

Full throughput at a $p_{99}$ of 0.90 s looks like a perfect server. With users at the same rate, $p_{99}$ was 16.73 s.

## Past saturation, latency means nothing

At a rate of 4 the $p_{99}$ was 148 s. Run the same test for longer:

```python
for n in (2000, 4000, 8000):
    report(f"n = {n}", serve(lengths(n), poisson(4, n)))
```

```
n = 2000    3.50/s  p50  40.83  p99  82.30  in flight 318  cache 6.71 GB
n = 4000    3.49/s  p50  84.86  p99 148.35  in flight 561  cache 7.55 GB
n = 8000    3.49/s  p50 169.00  p99 291.52  in flight 1093  cache 7.58 GB
```

Twice the requests give about twice the $p_{99}$. The queue grows as long as the test runs, so the number describes the length of your test and not the server. When the completed rate stays below the arrival rate, report "saturated" and the completed rate, but no latency.

```check
question: "You send 40 requests a second for 10 minutes. The server completes 31 a second, and $p_{99}$ of TTFT is 170 s. What should the report say about this rate?"
choices:
  - "The $p_{99}$ at 40 requests a second is 170 s."
  - "The server is saturated at about 31 requests a second. The latency depends on how long the test ran."
  - "The server handles 40 requests a second, with high latency."
answer: 1
explanation: "Every second, 9 more requests join the queue, so a longer test gives a longer wait, and 170 s is no property of the server. It does not handle 40 a second either, since it completes 31."
```

## Requests that look like yours

Many quick tests give every request the same length. Take our averages, 977 prompt and 199 output tokens, and compare at the same arrival times:

```python
report("all equal", serve([(977, 199)] * N, poisson(2.5, N)))
report("mixed", serve(work, poisson(2.5, N)))
```

```
all equal   2.51/s  p50   0.19  p99   0.93  in flight  39  cache 4.71 GB
mixed       2.51/s  p50   0.22  p99   1.85  in flight  41  cache 6.61 GB
```

The average work is the same, but the test with equal lengths halves $p_{99}$ and wants 1.90 GB less memory. Long prompts block everyone's next step, and long requests overlap by chance. So take pairs of lengths from your own logs. Keep prompt and output of a request together, because they can be related. Without logs, publish the distribution that you assumed.

Three more things to get right:

- **Different texts.** Some servers keep the cache of a prompt and reuse it when the next one starts the same way. If your test repeats one prompt, prefill nearly disappears. Share as much text between requests as your users do, for example the system prompt.
- **How answers end.** For speed comparisons, many tools force every answer to a set length, so that two servers do the same work. This is fine if the lengths are realistic and you say so.
- **Warm-up.** The first requests may compile code, fill caches or open connections, which makes them slow. They also find an empty server, which makes them fast. Either way they do not show normal service. Send some requests first, leave out the first part of the run, and say how much. That is why `report` skips a tenth.

## One run is one draw

Here is the rate of 2.5 again, five times, each with new lengths and new arrival times:

```python
for k in range(1, 6):
    report(f"run {k}", serve(lengths(N, seed=10 * k), poisson(2.5, N, seed=10 * k + 1)))
```

```
run 1       2.51/s  p50   0.22  p99   1.56  in flight  39  cache 6.11 GB
run 2       2.52/s  p50   0.22  p99   1.40  in flight  37  cache 6.27 GB
run 3       2.45/s  p50   0.23  p99   1.49  in flight  42  cache 6.25 GB
run 4       2.52/s  p50   0.22  p99   1.86  in flight  41  cache 6.17 GB
run 5       2.50/s  p50   0.24  p99   1.94  in flight  42  cache 6.67 GB
```

The server did not change, yet $p_{99}$ runs from 1.40 to 1.94 s, even with 4,000 requests per run. In four of the five runs the caches fit in 6.5 GB, and in the fifth they do not. After run 1 alone you would have called this rate safe. For memory the worst run decides, because one bad moment is enough to stop the server.

So repeat the runs near a boundary, and report the lowest and highest result. Check your answer the same way. At a rate of 1.5, the same five runs never need more than 5.27 GB, so that capacity stands.

## A report that can be repeated

A stranger with the same hardware should be able to get your numbers without asking you anything. Copy this and fill in every line:

```
QUESTION     What decision does this support? What are the SLOs?

SERVER       Model, exact revision, number format
             Accelerator, how many, memory, driver version
             Serving software and version, full start command
             Limits: requests at once, tokens per step, longest request
             Reuse of prompts between requests: on or off

LOAD         Open loop, closed loop or offline
             Arrival process; the rates tried; seed or log file
             Prompt and output tokens: mean, p50, p99; where they come from
             Text shared between prompts; how answers end
             Client: where it runs, software and version, exact command

METHOD       Clock starts when a request is due; TTFT and TPOT as defined in ...
             Warm-up left out; duration and requests per rate; number of runs
             Percentile rule

RESULTS      For each rate, with lowest and highest over the runs:
               arrival rate, completed rate, failures and timeouts
               TTFT p50, p99; TPOT p50, p99; longest gap between tokens
               goodput; peak memory
             Boundaries: memory, SLO, saturation
             Raw data: one line per request, and the code that made the tables

LIMITS       What this test does not show
```

The raw data matters most. From one line per request (due, sent, first token, last token, token counts, error) anyone can compute a metric that you forgot.

## The usual mistakes

Each of these is easy to make, because the easy way also gives the nicer number.

| Mistake | Why it happens | Instead |
| --- | --- | --- |
| A closed loop to predict what users feel | A loop with $c$ workers is the simplest client to write | Open loop, at chosen rates |
| Starting the clock at sending | The tool only knows when it sent | Start at the due time |
| Peak throughput quoted as capacity | It is the largest number on the page | The highest rate that keeps the SLO and fits in memory |
| Throughput and latency from different runs | Each run was tuned for one of them | Every row gives both |
| One fixed length, one repeated prompt | No data at hand | Lengths and shared text from logs |
| The client is the bottleneck | It shares the server's machine, or runs one busy thread | Log how late requests leave, and watch the client's CPU |
| Failed requests left out | They have no latency | Count them as misses, as in the last lesson |
| Comparing two servers at default settings | It is quick, and looks neutral | Same model, format, lengths and limits; tune both, and list the settings |

```check
question: "Server B beats server A: its $p_{99}$ TTFT is 0.4 s against 0.9 s. Both got the same 5,000 different prompts from a log, from 20 closed-loop clients. B completed 3 requests a second and A completed 5. What went wrong?"
choices:
  - "Nothing, because both servers got the same prompts and the same number of clients."
  - "The servers were tested at different loads, because in a closed loop each server sets its own rate."
  - "The prompts should have been identical, so that the comparison is fair."
answer: 1
explanation: "B was slower overall, so its clients asked less often and it had an easier time. Send both the same arrivals at the same rates and compare whole curves. Repeating one prompt would make things worse, since a server may reuse its work."
```

## Summary

- A closed loop slows down with the server, so it hides queues and freezes. To see what users feel, send requests in an open loop at a chosen rate $\lambda$.
- Start the clock when a request was due.
- Sweep the rate and look for three boundaries: memory, the SLO and saturation. The first one is the capacity. Past saturation, report no latency.
- Use realistic, varied lengths and texts, leave out the warm-up, and repeat runs near the knee.
- Publish settings, versions, load and raw data, so that others can repeat it.

You now know how much load a server takes, but not what holds it back. Next: finding out which hardware limit binds.
