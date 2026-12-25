---
slug: estimation-and-latency-numbers
title: "Back-of-the-envelope estimation"
summary: "Estimate traffic, storage, bandwidth and machine counts from requirements, and check a design against order-of-magnitude latencies."
estimated_minutes: 15
prerequisites: [clarifying-requirements, mathematics-for-machine-learning/asymptotic-notation]
problems: [capacity-estimate, replicas-needed]
notation: [sdf-qps, sdf-seconds-per-day, approximately-equal, sdf-littles-law, sdf-ceiling, big-o]
---

You are asked to design a plant diary. People photograph their houseplants, write short notes and scroll back through them. Before choosing a database or counting servers, you need to know the size of the problem. Is this one small machine or fifty? A few minutes of arithmetic usually settles it.

An estimate is not a forecast. You want the right power of ten and an honest list of assumptions, so that a reader can change one input and see what follows. Round freely, keep the units attached and write every assumption down.

## Daily totals to rates per second

Suppose, as an invented starting point, the diary has 600,000 daily active users. Each one writes 2 entries a day and opens their feed 30 times. That is $1.2 \times 10^6$ writes and $1.8 \times 10^7$ reads per day.

Capacity is planned in requests per second, usually written **QPS** (queries per second). A day has $86{,}400$ seconds, which is close enough to $10^5$ to do the division in your head:

- Writes: $1.2 \times 10^6 / 10^5 = 12$ QPS, against an exact $13.9$.
- Reads: $1.8 \times 10^7 / 10^5 = 180$ QPS, against an exact $208$.

The shortcut reads about 14% low. That is fine for deciding between one machine and twenty, and not fine for a limit you must not exceed.

Traffic is not spread evenly. People use a plant diary in the morning and evening, not at 4 a.m. Multiply the average by a **peak-to-average ratio**. Without measurements, a factor of 3 is a reasonable assumption for a consumer product used in one region, and you should replace it with real data as soon as you have any. With the exact averages, the peak is $625$ reads and about $42$ writes per second.

The ratio of reads to writes is 15 to 1. That single number already suggests where effort will pay: make reading cheap.

```check
question: "A service receives 8.64 million requests a day, and its busiest hour runs at four times the daily average rate. What peak rate should you plan for?"
choices:
  - "100 QPS"
  - "25 QPS"
  - "400 QPS"
  - "34,560 QPS"
answer: 2
explanation: "8,640,000 divided by 86,400 seconds is 100 requests per second on average, and four times that is 400. 100 ignores the peak, 25 divides by the ratio instead of multiplying, and 34,560 comes from dividing the daily total by 1,000 instead of by 86,400 before applying the factor of four."
```

## Storage growth

Storage is writes multiplied by size, added up over time. Treat text and photos separately, because their sizes differ by orders of magnitude. Assume an entry's text and metadata take 1 KB, and one entry in four carries a 400 KB photo. Use decimal units, where 1 KB is $10^3$ bytes.

- Text: $1.2 \times 10^6 \times 1$ KB $= 1.2$ GB a day, about $438$ GB a year.
- Photos: $300{,}000 \times 400$ KB $= 120$ GB a day, about $43.8$ TB a year.

Keeping three copies to survive disk failures turns the photo figure into about $131$ TB after one year, and it keeps growing by that much each year even if usage stays flat. Indexes and backups add more. The text would fit on one machine for years. The photos need a different kind of storage, and you learned that from two multiplications.

## Bandwidth

Bandwidth is the request rate multiplied by the bytes each request moves. Assume a feed read returns 200 KB, mostly thumbnails. At the peak of 625 reads a second:

$$
625 \times 200\ \text{KB} = 125\ \text{MB/s}
$$

Network links are quoted in bits, so multiply by 8: that is 1 Gbit/s of outgoing traffic. Photo uploads are far smaller: 120 GB a day averages about 1.4 MB/s, or about 4 MB/s at three times the average. The outgoing photos dominate, so serving them from somewhere other than your application servers is worth considering.

## Machine counts

Divide the peak load by what one machine handles while still meeting its latency target, then add headroom. That per-machine figure must be measured. Assume a load test shows 200 requests per second per application server, and you want 25% headroom. The peak is $625 + 42 \approx 667$ requests per second, so:

$$
\left\lceil \frac{667 \times 1.25}{200} \right\rceil = \lceil 4.17 \rceil = 5
$$

The brackets mean round up. Then ask what happens when one machine fails at the peak. Four survivors handle 800 per second, which covers 667, so five is enough to lose one. Had the result been exactly on the edge, you would add a spare.

Some requests stay open long enough that their number matters too. **Little's law** says that in a stable system $L = \lambda W$: the average number of requests in progress equals the arrival rate times the time each one spends inside. At $\lambda = 667$ per second and $W = 0.05$ s, about $33$ requests are in progress across the fleet. If a slow dependency stretches $W$ to 1 s, that becomes about $667$, and thread or connection limits that were generous now run out. A later lesson uses this to size pools.

## Powers and the latency ladder

One approximation carries most of the work: $2^{10} = 1024 \approx 10^3$, so $2^{20} \approx 10^6$ and $2^{30} \approx 10^9$. A 32-bit identifier has $2^{32} \approx 4.3 \times 10^9$ values, which is plenty for users and possibly not for events.

Latency has a similar ladder. These are rough orders of magnitude, and real figures vary with hardware and distance:

| Operation | Order of magnitude |
|---|---|
| Read from processor cache | 1 ns |
| Read from main memory | 100 ns |
| Read a small block from an SSD | 100 µs |
| Round trip inside one datacentre | 0.5 ms |
| Seek on a spinning disk | 10 ms |
| Round trip between distant continents | 100 ms or more |

1 ms is 1,000 µs, and 1 µs is 1,000 ns.

Use it to reject designs before building them. Suppose a feed page makes one database query for the list of entries and then one more for each of 30 entries, in sequence, with each query costing a 0.5 ms round trip plus 1 ms of work. That is $31 \times 1.5 = 46.5$ ms. It is acceptable today, but the cost grows as $O(n)$ in the number of entries, and one combined query would pay the round trip once. If the database sat on another continent at 100 ms per round trip, the same page would take over 3 seconds. No faster processor fixes that; only fewer round trips, running them at the same time, or nearer data does.

```check
question: "A request must make 5 calls, one after another, to a service on another continent, with a 100 ms round trip each. Its latency target is 300 ms. What follows?"
choices:
  - "Faster servers at the far end will meet the target"
  - "The round trips alone take 500 ms, so the calls must be reduced, run together or moved closer"
  - "Adding more application servers will meet the target"
  - "The target is met because each call is only 100 ms"
answer: 1
explanation: "Five sequential round trips of 100 ms cost 500 ms before any work is done. Faster or additional servers do not shorten the distance, and the calls add up because each waits for the one before."
```

## Show your working

Finish with a small table of assumptions and results. For the plant diary:

| Quantity | Assumption | Result |
|---|---|---|
| Daily users and actions | 600,000 users, each 2 writes and 30 feed reads | $1.2 \times 10^6$ writes, $1.8 \times 10^7$ reads a day |
| Peak rate | 3 times the daily average | about 625 reads and 42 writes a second |
| Sizes and storage | 1 KB of text, a 400 KB photo on 1 entry in 4 | 438 GB of text and 43.8 TB of photos a year, one copy |
| Feed bandwidth | 200 KB per read | 125 MB/s, or 1 Gbit/s, at peak |
| Application servers | 200 requests a second each, 25% headroom | 5 servers |

When someone says photos will be 2 MB and not 400 KB, you can redo one line: the daily volume becomes 600 GB and the yearly figure five times larger. Then ask which decision, if any, changes. An estimate is useful only for the decisions it informs.

```check
question: "A queue of work arrives at 50 jobs per second and each job spends 0.2 seconds in the system on average. About how many jobs are in the system?"
answer: "10"
accept: ["10 jobs", "ten"]
explanation: "Little's law gives $L = \\lambda W = 50 \\times 0.2 = 10$."
```

## Summary

- Turn daily totals into average rates (a day is about $10^5$ seconds), then multiply by a peak-to-average ratio.
- Storage is writes times size over time, plus copies; bandwidth is request rate times bytes per request.
- Machine count is peak load times headroom over measured capacity, rounded up; then check that losing one machine is survivable.
- Little's law, $L = \lambda W$, gives the requests in progress.
- Sequential round trips add up, so compare a design with the latency ladder before building it.

Next, **naming trade-offs and keeping it simple** uses these numbers to decide what is worth building.
