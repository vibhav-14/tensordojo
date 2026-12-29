---
slug: capacity-planning
title: "Capacity planning for inference"
summary: "Turn a traffic forecast and a load test into a number of replicas that keeps its latency promise, then into a cost per million tokens."
estimated_minutes: 25
prerequisites: [benchmarking-methodology]
problems: [replicas-needed, capacity-estimate, self-host-breakeven]
notation: [sdf-littles-law, sdf-ceiling]
readings:
  - kind: paper
    title: "A Proof for the Queuing Formula: L = λW"
    authors: ["John D. C. Little"]
    year: 1961
    where: "Operations Research, volume 9, issue 3"
    url: "https://doi.org/10.1287/opre.9.3.383"
    level: core
    why: "The original proof of the law this lesson uses to turn a request rate into requests in progress."
  - kind: book
    title: "Performance Modeling and Design of Computer Systems: Queueing Theory in Action"
    authors: ["Mor Harchol-Balter"]
    year: 2013
    where: "Chapter 6, Little's Law and Other Operational Laws; Chapter 15, Capacity Provisioning for Server Farms"
    url: "https://www.cs.cmu.edu/~harchol/PerformanceModeling/book.html"
    level: advanced
    why: "The queueing theory behind headroom: how many servers keep waiting rare as the load grows."
  - kind: paper
    title: "DistServe: Disaggregating Prefill and Decoding for Goodput-optimized Large Language Model Serving"
    authors: ["Yinmin Zhong", "Shengyu Liu", "Junda Chen", "Jianbo Hu", "Yibo Zhu", "Xuanzhe Liu", "Xin Jin", "Hao Zhang"]
    year: 2024
    where: "arXiv:2401.09670"
    url: "https://arxiv.org/abs/2401.09670"
    level: advanced
    why: "Plans capacity by the highest rate per GPU that still meets both latency targets."
  - kind: paper
    title: "Splitwise: Efficient generative LLM inference using phase splitting"
    authors: ["Pratyush Patel", "Esha Choukse", "Chaojie Zhang", "Aashaka Shah", "Íñigo Goiri", "Saeed Maleki", "Ricardo Bianchini"]
    year: 2023
    where: "arXiv:2311.18677"
    url: "https://arxiv.org/abs/2311.18677"
    level: frontier
    why: "Sizes whole clusters for throughput, cost and power when each phase gets its own machines."
---

Your chat assistant launches in a month. The product team expects 120,000 users a day, each asking 6 questions. You have a load test of one replica. How many GPUs do you order, and what will a million tokens cost?

A quick answer: 720,000 requests a day is 8.3 per second, one replica completes 3.4 per second when pushed, so order 3. That plan misses its latency target for most of every day. The right answer here is 14. This lesson shows where the other 11 come from, and then how to pay for fewer of them.

A **replica** is one complete copy of the model that can serve requests alone. Here it is one example accelerator with the example model. A larger model may need several GPUs per replica, so plan in replicas and multiply at the end. All traffic, measurements and prices below are invented. Put your own in their place.

## From a day to its busiest hour

The [lesson on estimation](/learn/system-design-fundamentals/estimation-and-latency-numbers) guessed a peak factor, the peak rate divided by the average rate. If you have hourly counts from a similar product, you can compute it. Suppose the busiest hour holds 12.5 percent of the day's requests:

- Average rate: $720{,}000 / 86{,}400 = 8.33$ requests per second.
- Busiest hour: $0.125 \times 720{,}000 = 90{,}000$ requests, and $90{,}000 / 3{,}600 = 25$ per second.

The peak factor is $0.125 \times 24 = 3$. An hour with an even share would hold $1/24$ of the day, so the factor is the hour's share times 24.

Use the busiest *day* you must survive, not the average one. And write down the tokens per request, here 600 prompt and 200 output tokens on average. A forecast in requests alone is incomplete, because a longer answer is more work.

```check
question: "A forecast says 2,592,000 requests a day, with 10 percent of them in the busiest hour. What is the average rate during that hour, in requests per second?"
answer: "72"
accept: ["72 requests per second", "72 per second", "72/s", "72 req/s"]
explanation: "The hour holds 259,200 requests, and $259{,}200 / 3{,}600 = 72$. The daily average is 30 per second, and the peak factor is $0.10 \\times 24 = 2.4$."
```

## What one replica can promise

The service promises that at least 95 percent of requests get their first token within 500 ms *and* stream at 50 ms per token or less. You sweep the load with random arrivals and the expected prompt and output lengths:

| Offered (requests/s) | Meet both targets | Good requests per second | Promise kept? |
| --- | --- | --- | --- |
| 1.5 | 99.6 percent | 1.49 | yes |
| 2.0 | 99 percent | 1.98 | yes |
| 2.5 | 96 percent | 2.40 | yes |
| 3.0 | 85 percent | 2.55 | no |
| 4.0 | 30 percent | 1.20 | no |

The capacity of a replica is **2.5 requests per second**: the highest offered rate at which the promise holds. This is goodput in the DistServe sense from the lesson on SLOs. Two other numbers tempt people:

- **3.4**, the completed requests per second when overloaded. It is the biggest number in the report, and at that rate most users wait too long.
- **3.0**, the row with the most good requests per second. More requests succeed there than at 2.5, but 15 percent fail, and you promised at most 5.

## Headroom, whole replicas and a spare

At the peak you need $25 / 2.5 = 10$ replicas, if everything goes as forecast. Three things will not.

**The forecast is wrong, and traffic is bursty.** An hourly average hides busy minutes, and a router never spreads requests perfectly. So plan for more than the forecast. With 25 percent **headroom** you size for $25 \times 1.25 = 31.25$ requests per second. The factor is a judgement. Choose it from how wrong past forecasts were and how much the busiest minutes exceed their hour.

**Replicas are whole.** $31.25 / 2.5 = 12.5$, so you need 13. Round up once, at the very end.

**Machines fail.** They also restart for every new version. A replacement has to start, load the weights and warm up, which can take minutes. If you want the full headroom while one replica is missing, add a spare: $13 + 1 = 14$. In one line:

$$n = \left\lceil \frac{\lambda_{\text{peak}} \times h}{g} \right\rceil + s$$

where $\lambda_{\text{peak}}$ is the peak arrival rate, $h$ the headroom factor, $g$ the capacity of a replica at the SLO and $s$ the number of spares.

At the forecast peak, each of the 14 replicas gets 1.79 requests per second, 71 percent of its capacity. With one missing, 13 get 1.92 each, 77 percent. Both are inside the region where the promise held.

Ask what can fail *together*. If your replicas are spread over 3 zones and must survive the loss of a zone, the other two must hold all 13. That means 7 per zone, 21 in total. Surviving a zone costs far more than surviving a machine.

One trap is in the wording. "25 percent headroom" multiplies the load by 1.25, which is the same as running at $1/1.25 = 80$ percent of capacity. "Run at 75 percent" is a different rule and multiplies by $1/0.75 = 1.33$. Agree on one, and do not apply both.

```check
question: "The peak is 40 requests per second. One replica keeps its SLO up to 3 per second and needs 2 GPUs. You want 30 percent headroom and one spare replica. How many GPUs do you need?"
answer: "38"
accept: ["38 GPUs"]
explanation: "$40 \\times 1.3 / 3 = 17.33$, so 18 replicas, plus one spare makes 19. Two GPUs each gives 38. Round up in replicas: a spare GPU without its partner serves nobody."
```

## Check the plan with Little's law

Rates say nothing about memory. **Little's law** connects them. In a stable system, the average number of requests in progress is the arrival rate times the average time each one stays:

$$L = \lambda W$$

At 2.5 requests per second, the load test measured an average TTFT of 240 ms and an average TPOT of 40 ms. So a request stays about $W = 0.24 + 199 \times 0.04 = 8.2$ s, and $L = 2.5 \times 8.2 = 20.5$ requests are in progress on one replica.

Do they fit? From the [lesson on cache memory](/learn/inference-engineering/kv-cache-memory), a token takes 131,072 bytes and 6.5 GB are free for caches. Count every request at its full 800 tokens, 0.105 GB each. Then 61 fit, and the 20.5 need only 2.15 GB. Memory is not the limit here, with room to spare for busy moments.

You can also run the check backwards. If at most $L_{\max}$ requests fit, no replica can sustain more than $L_{\max} / W$ requests per second, however fast its arithmetic. With 4,000 tokens per request, only 12 fit. If each stays 10 s, the ceiling is 1.2 per second.

Keep in mind that $L$ is an *average*. The number in progress moves above and below it all the time, and long answers stay longest. A plan in which the average just fits will run out of memory regularly.

```check
question: "Requests stay 10 s on average, and the caches of 24 of them fit on a replica. You plan to send it a steady 3 requests per second. What happens?"
choices:
  - "It works, because 3 is less than 24."
  - "It works, because only 0.3 requests are in progress on average."
  - "It cannot work: 30 requests would be in progress on average, and only 24 fit."
answer: 2
explanation: "$L = 3 \\times 10 = 30$. The ceiling is $24 / 10 = 2.4$ per second, so the queue grows for as long as 3 arrive. The first choice compares a rate with a count, and the second divides where it should multiply."
```

## What a million tokens cost

Assume an accelerator costs 2 dollars an hour. Fourteen of them for a day cost $14 \times 24 \times 2 = 672$ dollars. A day brings 432 million input tokens and 144 million output tokens, 576 million together. That is 1.17 dollars per million tokens, or 0.093 cents per request.

One blended number hides a lot, because input and output tokens do not cost the same. To separate them, look at what the device does. In the load test at 2.5 requests per second, each second contained 0.30 s of prefill for 1,500 input tokens and 0.70 s of decoding for 500 output tokens:

| | Device time per token | Time per million | At 2 dollars an hour |
| --- | --- | --- | --- |
| Input | $0.30 / 1{,}500 = 0.2$ ms | 200 s | 0.11 dollars |
| Output | $0.70 / 500 = 1.4$ ms | 1,400 s | 0.78 dollars |

An output token costs 7 times an input token, because prefill handles many prompt tokens in one pass. The split is a convention, and it blurs when a server mixes both phases in one step. The total bill is not a convention, so check your split against it.

And here it fails the check: $432 \times 0.11 + 144 \times 0.78$ is about 160 dollars, not 672. The table assumes that every replica runs at full capacity all day. **Utilisation** is the share of capacity you use:

$$U = \frac{\text{average rate}}{\text{total capacity}} = \frac{8.33}{14 \times 2.5} = 23.8\%$$

You pay for the other 76.2 percent too, so divide by $U$. Input costs **0.47 dollars** per million and output **3.27 dollars**. Now $432 \times 0.467 + 144 \times 3.267 = 672$, as it should be.

This $U$ compares requests with capacity. It is not the utilisation that a GPU monitor shows, which can read 100 percent on a replica that serves a single user.

A cost per million tokens without its utilisation is therefore half a number. When a report says "0.78 dollars per million output tokens", ask how busy the machine was.

```check
question: "A replica costs 3.60 dollars an hour and produces 1,000 output tokens per second at full capacity. Ignore the input tokens. Your traffic uses 25 percent of its capacity on average. What does a million output tokens cost, in dollars?"
answer: "4"
accept: ["4.00", "$4", "$4.00", "4 dollars"]
explanation: "3.60 dollars an hour is 0.001 dollars per second. At full capacity a million tokens take 1,000 s and cost 1 dollar. At 25 percent you pay for four times as many hours per token, so 4 dollars."
```

## The plan in code

Written as code, the plan can be rerun whenever a number changes:

```python
from fractions import Fraction
from math import ceil


def exact(x):
    return Fraction(str(x))


def replicas(peak, per_replica, headroom=1.25, spares=1):
    return ceil(exact(peak) * exact(headroom) / exact(per_replica)) + spares


price = 2.00  # dollars per replica and hour: an assumption, use your own
fleet = replicas(peak=25, per_replica=2.5)
utilisation = (720_000 / 86_400) / (fleet * 2.5)


def dollars_per_million(seconds_per_token):
    return seconds_per_token * 1e6 * price / 3600 / utilisation


print(fleet, fleet * 24 * price, round(utilisation, 3))  # 14 672.0 0.238
print(round(dollars_per_million(0.0002), 2))  # input: 0.47
print(round(dollars_per_million(0.0014), 2))  # output: 3.27
```

Why the fractions? In floating point, `100 * 1.1` is slightly more than 110. For replicas that take 10 requests per second each, `ceil(100 * 1.1 / 10)` gives 12 when 11 are enough. The rounding error buys a machine.

Now ask what the plan depends on:

| Change | Replicas |
| --- | --- |
| The plan | 14 |
| Twice the traffic | 26 |
| Answers of 300 tokens instead of 200 | 18 |

The last row uses the device times from above. A request costs $600 \times 0.2 + 200 \times 1.4 = 400$ ms, which matches 2.5 per second. With 300 output tokens it costs 540 ms, so about 1.85 per second fit. The number of *requests* did not change, and still you need four more replicas. This is a first estimate. Repeat the load test with the new lengths before you order.

## Reserved or on demand?

**On-demand** capacity is paid by the hour, only while you hold it. **Reserved** capacity is cheaper per hour, but you pay for every hour of a fixed term. Assume 2.00 dollars on demand and 1.20 reserved. A reserved replica costs $24 \times 1.20 = 28.80$ dollars a day. On demand, the same money buys 14.4 hours. In general:

$$\text{break-even share of hours} = \frac{\text{reserved price}}{\text{on-demand price}} = \frac{1.20}{2.00} = 60\%$$

A replica that you need for more than 60 percent of all hours should be reserved. So ask the question replica by replica, not once for the fleet. Here is the day in four parts, with the formula from above applied to each. The rates add up to the same 720,000 requests:

| Hours per day | Requests per second | Replicas |
| --- | --- | --- |
| 8 | 2.5 | 3 |
| 10 | 8 | 5 |
| 5 | 15 | 9 |
| 1 | 25 | 14 |

Replicas 1 to 3 are needed for 24 hours, and replicas 4 and 5 for 16. Both are above 14.4 hours, so reserve five. Replicas 6 to 9 are needed for 6 hours and the last five for a single hour, so rent those on demand:

| Way to buy | Dollars per day |
| --- | --- |
| 14 on demand, always on | 672 |
| 14 reserved | 403 |
| All on demand, following the traffic | 266 |
| 5 reserved, the rest on demand | **202** |

The mixed plan costs 30 percent of the first one for the same traffic. All prices per token fall by the same factor, to 0.14 dollars per million input tokens and 0.98 per million output tokens.

The cheapest row has conditions. The extra replicas must be *ready* before the traffic arrives, so start them early or on a schedule. On-demand GPUs may be sold out in the hour you need them. And a reservation is a bet on the forecast. For a new product, a common order is to start on demand, watch the real traffic for a few weeks, and then reserve the part that never goes away.

```check
question: "You can reserve a replica for one year (365 days) at 1.20 dollars per hour, or rent it on demand at 2.00 dollars per hour. It would run day and night, but the project may be cancelled. After how many days of use does the reservation become the cheaper choice?"
answer: "219"
accept: ["219 days"]
explanation: "The year costs $8{,}760 \\times 1.20 = 10{,}512$ dollars however long you use it. On demand that pays for $10{,}512 / 2 = 5{,}256$ hours, which is 219 days, or 60 percent of the year."
```

## Where plans go wrong

- **Sizing for the average.** Forecasts arrive as daily totals, and dividing by 86,400 feels complete. Here it hides a factor of 3.
- **Using maximum throughput.** It is the headline of most benchmark reports. Find the highest rate that keeps the SLO.
- **Benchmarking other lengths.** A test with short prompts and answers is easy to run, and its capacity does not apply to your users.
- **Stacking margins.** The product team adds 30 percent "to be safe", then the platform team, then you. That is $1.3^3 = 2.2$ times the need. Keep the forecast honest, and add headroom once, where everybody can see it.
- **Quoting cost at full load.** The benchmark ran at full load, so its cost does too. Divide by the utilisation you expect.
- **Never looking again.** Models, engine versions and users change. Compare the plan with measured traffic every month, and repeat the load test after every change to the server.

A plan also needs an answer for the day it is wrong. Decide beforehand what the service does above its capacity: queue, turn some requests away, or shorten answers. If it accepts everything, everybody waits.

## Summary

- Go from requests per day to the busiest hour, and keep the token lengths next to the rate.
- A replica's capacity is the highest offered rate at which the SLO still holds, not its maximum throughput.
- Replicas: peak times headroom, divided by that capacity, rounded up once, plus spares for what may fail together.
- Little's law, $L = \lambda W$, gives the requests in progress. Their caches must fit, with room above the average.
- Cost per token is the cost at full capacity divided by utilisation. Output tokens usually cost much more than input tokens.
- Reserve a replica if you need it for a larger share of hours than the reserved price is of the on-demand price.

The practice problems compute replicas from goodput and headroom, size a service from its daily traffic, and find the volume at which your own GPUs beat paying for an API by the token.

You can now say what a server must deliver, measure it, find its limit and put a price on it. The next module starts to lower that price, by making every request cheaper.
