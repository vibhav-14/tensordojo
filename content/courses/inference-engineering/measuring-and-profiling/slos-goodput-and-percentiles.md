---
slug: slos-goodput-and-percentiles
title: "SLOs, goodput and percentiles"
summary: "Turn \"fast enough\" into a target you can check, count only the requests that meet it, and combine percentiles from many hosts without fooling yourself."
estimated_minutes: 20
prerequisites: [latency-and-throughput-metrics, mathematics-for-machine-learning/descriptive-statistics]
problems: [goodput, percentile-latency, merging-digest]
notation: [sdf-latency-percentile]
readings:
  - kind: book
    title: "Site Reliability Engineering"
    authors: ["Betsy Beyer", "Chris Jones", "Jennifer Petoff", "Niall Richard Murphy"]
    year: 2016
    where: "Chapter 4, Service Level Objectives"
    url: "https://sre.google/sre-book/table-of-contents/"
    level: intro
    why: "How to choose what to measure and how strict to be, from people who run large services."
  - kind: paper
    title: "The Tail at Scale"
    authors: ["Jeffrey Dean", "Luiz André Barroso"]
    year: 2013
    where: "Communications of the ACM, volume 56, issue 2"
    url: "https://doi.org/10.1145/2408776.2408794"
    level: core
    why: "Why rare slow responses become common in large systems, and techniques that hide them."
  - kind: paper
    title: "DistServe: Disaggregating Prefill and Decoding for Goodput-optimized Large Language Model Serving"
    authors: ["Yinmin Zhong", "Shengyu Liu", "Junda Chen", "Jianbo Hu", "Yibo Zhu", "Xuanzhe Liu", "Xin Jin", "Hao Zhang"]
    year: 2024
    where: "arXiv:2401.09670"
    url: "https://arxiv.org/abs/2401.09670"
    level: advanced
    why: "Designs a whole serving system around goodput under separate TTFT and TPOT targets."
  - kind: paper
    title: "Computing Extremely Accurate Quantiles Using t-Digests"
    authors: ["Ted Dunning", "Otmar Ertl"]
    year: 2019
    where: "arXiv:1902.04023"
    url: "https://arxiv.org/abs/1902.04023"
    level: advanced
    why: "A small summary of a distribution that can be merged across hosts and stays accurate in the tail."
  - kind: paper
    title: "Revisiting Service Level Objectives and System Level Metrics in Large Language Model Serving"
    authors: ["Zhibin Wang", "Shipeng Li", "Yuhang Zhou", "Xue Li", "Zhonghui Zhang", "Nguyen Cam-Tu", "Rong Gu", "Chen Tian", "Guihai Chen", "Sheng Zhong"]
    year: 2024
    where: "arXiv:2410.14257"
    url: "https://arxiv.org/abs/2410.14257"
    level: frontier
    why: "Shows how the usual targets can be gamed, and proposes a goodput that follows the user's experience."
---

You raise a server's limit from 16 requests at once to 64 and repeat the load test. Completed requests go from 8 to 11 per second. The next day, users complain that the assistant has become slow.

Suppose you had checked every request against a limit for the first token and a limit for the pace of the stream:

| Limit | Completed | Fast enough | Completed and fast enough |
| --- | --- | --- | --- |
| 16 at once | 8.0 per second | 97 percent | 7.76 per second |
| 64 at once | 11.0 per second | 48 percent | 5.28 per second |

Throughput rose by 38 percent, and useful throughput fell by 32 percent. This lesson is about the last two columns: how to say what "fast enough" means, and how to count it.

## Say what fast enough means

A **service-level objective** (SLO) is a target for a measured quantity, precise enough that two people with the same data always agree whether it was met. For example:

> Over any 5 minutes, at least 95 percent of chat requests with prompts of up to 4,000 tokens get their first token within 500 ms, measured at the server.

Five parts do the work: the **metric** (TTFT), the **threshold** (500 ms), the **share** of requests (95 percent), the **workload** (chat, up to 4,000 tokens) and the **window** (5 minutes). Leave one out and the target can be met by choosing convenient data. The workload is the part people forget. TTFT grows with the prompt, so a TTFT target without a prompt length says little.

The share is there because nobody can keep a target for *every* request.

Streaming services usually set one target for TTFT and one for TPOT. Together they also limit the whole answer. With 500 ms and 50 ms per token, an answer of 200 tokens takes at most $500 + 199 \times 50 = 10{,}450$ ms, about 10.5 s. If your product cannot wait that long, the targets are wrong.

## Percentiles, by hand

Here are the TTFTs of 20 requests in ms, sorted:

$$140,\ 150,\ 155,\ 160,\ 170,\ 175,\ 180,\ 185,\ 190,\ 200,$$
$$210,\ 220,\ 230,\ 240,\ 260,\ 280,\ 310,\ 420,\ 900,\ 2600$$

The mean is 368.75 ms. It describes nobody: 17 of the 20 requests were faster, and the slowest took seven times as long.

A percentile names a position in the sorted list instead. We use the **nearest-rank** rule: for $n$ values, $p_k$ is the value at position $\frac{k}{100} n$, rounded up and counting from 1.

| Percentile | Position | Value | In words |
| --- | --- | --- | --- |
| $p_{50}$ | 10 | 200 ms | the typical request |
| $p_{95}$ | 19 | 900 ms | about 1 request in 20 is slower |
| $p_{99}$ | 20 | 2,600 ms | with only 20 values, just the maximum |

The statistics lesson interpolated between neighbours, and tools differ in the rule they use. On thousands of requests they nearly agree. On 20 they do not, so say which rule you used.

Nearest rank has a useful property. "$p_{95}$ is at most 500 ms" and "at least 95 percent of requests took at most 500 ms" are the same statement. Check it here: $p_{95}$ is 900 ms, and 18 of 20 requests, 90 percent, were within 500 ms. Both say that the target was missed. So you can test an SLO by *counting*, without computing a percentile.

The slowest percent matters because users come back. If 1 in 100 requests is slow, independently of the others, a person who sends 20 messages meets at least one slow answer with probability $1 - 0.99^{20} \approx 18$ percent.

```check
question: "A run has 200 requests with 200 different latencies. Using nearest rank, how many of them are slower than the $p_{99}$ you report?"
answer: "2"
accept: ["two", "2 requests"]
explanation: "The position is $0.99 \\times 200 = 198$, so only positions 199 and 200 lie above it. Two or three unlucky requests decide this $p_{99}$, which is why it jumps from run to run."
```

## Goodput

**Goodput** is the rate of requests that meet *all* their latency targets. Its companion is the fraction of requests that do, often called **SLO attainment**.

Take 10 requests sent during 5 seconds, with targets of 500 ms for TTFT and 40 ms for TPOT:

| Request | TTFT (ms) | TPOT (ms) | Good? |
| --- | --- | --- | --- |
| 1 | 180 | 22 | yes |
| 2 | 240 | 31 | yes |
| 3 | 210 | 38 | yes |
| 4 | 620 | 24 | no, late start |
| 5 | 300 | 45 | no, slow stream |
| 6 | 190 | 27 | yes |
| 7 | 260 | 33 | yes |
| 8 | timed out | none | no |
| 9 | 230 | 52 | no, slow stream |
| 10 | 410 | 36 | yes |

Nine requests completed, so throughput is $9 / 5 = 1.8$ per second. Six are good, so goodput is $6 / 5 = 1.2$ per second and the fraction is $6 / 10 = 0.6$. Two details matter.

**Check each request against both targets.** Of the nine that completed, eight met the TTFT target and seven the TPOT target, but only six met both. Two separate percentiles cannot tell you this, because they do not say whether the same requests failed. (An answer of one token has no TPOT, so only its TTFT is checked.)

**Failed requests count.** The timeout stays in the denominator. Imagine 1,000 requests of which 60 time out and 900 meet the targets. Among the 940 that finished, 95.7 percent are good, and a 95 percent goal looks met. Among those that users sent, it is 90 percent. The mistake is easy to make, because a request that never finished often leaves no latency in the log. Worse, an overloaded server that drops its slowest requests then appears to get *faster*. When you compute percentiles, treat a failure as infinitely slow, and report the failure rate next to them.

Report the rate and the fraction together. A rate of 5.28 good requests per second sounds fine until you learn that more than half of the requests were too slow. Some papers, such as DistServe in the reading list, combine the two: they call goodput the highest request rate per GPU at which, say, 90 percent of requests still meet the targets. Say which meaning you use.

```check
question: "In 60 seconds, clients send 240 requests, and 12 fail. Of the rest, 18 miss only the TTFT target, 14 miss only the TPOT target and 4 miss both. What is the goodput in requests per second?"
answer: "3.2"
accept: ["3.2 requests per second", "3.2 req/s", "3.2/s", "3.20"]
explanation: "Good requests: $240 - 12 - 18 - 14 - 4 = 192$, and $192 / 60 = 3.2$ per second. The fraction is $192 / 240 = 80$ percent of what was sent."
```

```check
question: "Every request completed. $p_{95}$ of TTFT is within its target and so is $p_{95}$ of TPOT. What do you know about the share of requests that meet both?"
choices:
  - "It is at least 95 percent."
  - "It is at least 90 percent."
  - "It is exactly 90.25 percent, which is 0.95 times 0.95."
answer: 1
explanation: "Up to 5 percent miss the first target and up to 5 percent miss the second. If these are different requests, 10 percent fail. If they are the same ones, only 5 percent do. Multiplying is right only when exactly 5 percent miss each target and the misses are independent, and an overloaded server often causes both together."
```

Remember also that TPOT can hide a stall. A stream of 200 tokens with 198 gaps of 20 ms and one of 3 s has a TPOT of 35 ms, so it counts as good here. If stalls matter to your users, add a target for the longest inter-token gap.

## Percentiles do not average

Two hosts serve the same model. Host A handled 900 requests: 890 took 200 ms and 10 took 400 ms. Host B handled 100 and is unhealthy, so some of its requests took 3,000 ms and the others 300 ms. Your dashboard gets one $p_{99}$ from each host. What is the $p_{99}$ of the service?

Compare two versions of host B, one with 5 slow requests and one with 20:

```python
import math


def percentile(values, p):
    rank = math.ceil(len(values) * p / 100)
    return sorted(values)[rank - 1]


host_a = [200] * 890 + [400] * 10
for slow in (5, 20):
    host_b = [300] * (100 - slow) + [3000] * slow
    a, b = percentile(host_a, 99), percentile(host_b, 99)
    print(slow, a, b, (a + b) / 2, percentile(host_a + host_b, 99))
```

| Slow on B | A's $p_{99}$ | B's $p_{99}$ | Average | Weighted by requests | True $p_{99}$ of all 1,000 |
| --- | --- | --- | --- | --- | --- |
| 5 | 400 ms | 3,000 ms | 1,700 ms | 660 ms | **400 ms** |
| 20 | 400 ms | 3,000 ms | 1,700 ms | 660 ms | **3,000 ms** |

Follow it by hand. The true $p_{99}$ is at position 990 of 1,000. With 5 slow requests, positions 996 to 1,000 are the slow ones, and position 990 falls among the 400 ms values. With 20, positions 981 to 1,000 are slow, and position 990 is one of them.

Now look at the first columns. The hosts report *the same two numbers* in both rows, while the truth differs by a factor of 7.5. So better weights would not help. **No formula** on the two percentiles can be right both times, because what decides the answer, how many requests on B were slow, is not in them.

Averaging feels natural because it works for means: weight each host's mean by its number of requests and you get the exact overall mean. A mean is a sum divided by a count, and sums add up. A percentile is a position in a sorted list, and positions change when lists are merged. The same mistake hides in charts that average each minute's $p_{99}$ into a daily figure.

One thing does hold: the pooled percentile lies between the smallest and the largest of the hosts' percentiles. If every host meets the target, so does the service. If the hosts disagree, you need more data.

```check
question: "Three hosts report $p_{99}$ TTFTs of 300, 350 and 900 ms. The target is a service-wide $p_{99}$ of at most 500 ms. Was it met?"
choices:
  - "No: the average is about 517 ms."
  - "No: one host is above 500 ms."
  - "These numbers cannot tell."
answer: 2
explanation: "The pooled value lies somewhere between 300 and 900 ms, on either side of the target. It depends on how many requests each host served and how many were slow. The slow host deserves a look in any case, since its own users feel it."
```

## What to send instead

Send something that adds up.

- **Counters.** Each host counts its requests and its good requests. Add both over all hosts and divide. Goodput from different hosts in the same window can simply be added.
- **Histograms** with the same bucket edges on every host. Add the counts bucket by bucket, then read off the percentile.
- **Mergeable sketches**, such as the t-digest. They adapt their buckets to the data and give a close estimate.

Here is the second version of our two hosts as histograms:

| Bucket | Host A | Host B | Sum | Running total |
| --- | --- | --- | --- | --- |
| up to 250 ms | 890 | 0 | 890 | 890 |
| 250 to 500 ms | 10 | 80 | 90 | 980 |
| 500 to 1,000 ms | 0 | 0 | 0 | 980 |
| 1,000 to 4,000 ms | 0 | 20 | 20 | 1,000 |

Position 990 is in the last bucket, so $p_{99}$ is somewhere between 1,000 and 4,000 ms. That is coarse but true. The share within 500 ms is exactly $980 / 1{,}000 = 98$ percent, because 500 is a bucket edge. So put an edge at every threshold in your SLOs.

## The same test gives a different p99

Percentiles far out in the tail rest on few requests, and so they are noisy. This continues the code above. It draws five runs from one fixed distribution, so nothing about the "server" changes between them:

```python
import random

random.seed(0)
for n in (200, 1000, 10000):
    runs = [[random.lognormvariate(math.log(250), 0.6) for _ in range(n)] for _ in range(5)]
    print(n, [round(percentile(r, 50)) for r in runs], [round(percentile(r, 99)) for r in runs])
```

| Requests per run | $p_{50}$ of five runs (ms) | $p_{99}$ of five runs (ms) |
| --- | --- | --- |
| 200 | 242 to 277 | 843 to 1,138 |
| 1,000 | 243 to 254 | 923 to 1,105 |
| 10,000 | 246 to 251 | 982 to 1,013 |

The true values are 250 and about 1,010 ms. With 200 requests, one run looks 26 percent better than another by pure luck. A real server usually varies more than this, because slow requests come in groups: one long prefill delays everybody behind it.

So run a test several times, and give the number of requests and the lowest and highest result. Only trust an improvement that is clearly larger than that spread.

## Summary

- An SLO names a metric, a threshold, a share of requests, a workload and a window.
- Percentiles show the typical request and the tail; the mean hides both. "$p_{95}$ within the target" means "at least 95 percent within the target".
- Goodput counts requests that meet every target at once. Failures stay in the denominator.
- Percentiles from hosts or minutes cannot be averaged. Pool the data, or add counters and histograms.
- A $p_{99}$ from a few hundred requests is mostly luck. Repeat the run and report the spread.

The practice problems compute goodput and nearest-rank percentiles. The third is harder: it builds a small digest from batches of measurements, the kind that hosts can send and a dashboard can merge.

Next: producing the load, so that these numbers describe a server as real users would find it.
