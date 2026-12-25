---
slug: trade-offs-and-guarantees
title: "Naming trade-offs and keeping it simple"
summary: "State each design decision as a benefit and a cost, keep four properties apart and notice when more infrastructure makes a system worse."
estimated_minutes: 12
prerequisites: [estimation-and-latency-numbers]
notation: [sdf-serial-availability, approximately-equal, sdf-availability-nines]
---

A small chain of physiotherapy clinics wants online appointment booking. An enthusiastic first sketch has a load balancer (spreads requests over several servers), six services, a cache (keeps quick copies of data that is read often), a message queue (holds work to be done later) and a database split across several machines. Every box is something real systems use. The question is what each one buys here, and what it costs.

A design decision is a trade. You give something up to get something else, and a decision stated with only its benefit is half a decision.

## Write decisions as trade-offs

A useful sentence has four parts: **we choose X, to get Y, at the cost of Z, which is acceptable because W.** For example:

- "We keep appointment data in one relational database, to get simple transactions (groups of changes that either all happen or none do) that prevent double booking, at the cost of a single machine limiting write capacity, which is acceptable because peak writes are about 2 per second."
- "We send reminder emails from a background job, to keep booking fast, at the cost that a reminder may go out a few minutes late, which is acceptable because it is due the day before."

The last clause matters most. It names the fact that would have to change for the decision to be wrong. If the clinics grew a thousandfold, or a regulator required confirmation within seconds, you know which sentence to revisit.

```check
question: "Which statement describes a trade-off well?"
choices:
  - "We will use a cache because caches are fast"
  - "We cache clinic opening hours for 10 minutes to cut database reads, accepting that a change can take up to 10 minutes to show, which is fine because hours change a few times a year"
  - "We use a queue so the system is scalable and reliable"
  - "We avoid a cache because caches are bad practice"
answer: 1
explanation: "It states the benefit, the cost (staleness of up to 10 minutes) and why that cost is acceptable. The others assert a benefit or a verdict with no cost and no condition under which the decision would change."
```

## Four properties that are not the same

These words are often blurred, and a design that blurs them spends money on the wrong one.

- **Availability**: can a user do what they came to do, right now?
- **Durability**: once the system has said "saved", will the data still be there later?
- **Consistency**: do readers see changes in the way the feature needs, for instance never two confirmed bookings for one slot?
- **Cost**: what do you pay, in money and in human effort, to have all this?

They are separate: improving one can leave another unchanged, or make it worse. A second copy of the database updated a few seconds behind the first improves durability and can keep reads available during a failure, but a reader of that copy may see a slot as free after it was taken. Refusing bookings whenever the copy cannot be updated protects the data and reduces availability. Nightly backups on separate storage help durability and do nothing for availability during the hours a restore takes.

So ask about each property separately. "Do we need it to survive a disk failure?" and "do we need it to keep accepting bookings while that disk is being replaced?" have different answers and different prices.

## Each component adds cost, delay and a way to fail

When a request needs several components in turn and they fail independently, the availability of the whole is the product of the parts: $A = A_1 A_2 \cdots A_n$. It is never higher than that of the weakest part.

Suppose each component is up 99.9% of the time, an assumed figure for illustration:

| Request path | Availability | Downtime per year |
|---|---|---|
| Application server and database | $0.999^2 \approx 99.80\%$ | $\approx$ 17.5 hours |
| Application server, cache and database, all required | $0.999^3 \approx 99.70\%$ | $\approx$ 26 hours |

Adding a required cache cost about 9 hours a year. Redundancy works the other way: two independent copies, each up 99% of the time, where either can serve, are both down only $0.01 \times 0.01$ of the time, giving 99.99%. The word "independent" carries that result. Two servers that share a power supply, a configuration file or a software bug fail together, and the calculation overstates what you have. Switching between copies can itself fail.

A cache also need not be required. If the application reads the database when the cache is down, the cache does not enter the product, but only if the database can survive the full load without it.

```check
question: "A request needs three services in sequence, each available 99% of the time and failing independently. About what is the availability of the request?"
choices:
  - "99%"
  - "99.7%"
  - "97%"
  - "99.9999%"
answer: 2
explanation: "The availabilities multiply: 0.99 cubed is about 0.970. 99% is only one of the three, 99.7% is the answer for three parts at 99.9%, and 99.9999% is what three redundant copies would give if any one sufficed."
```

## Count all of the cost

A cost-aware design looks at more than the price of servers.

- **Compute**: machines or functions that run your code.
- **Storage**: bytes held, including replicas, indexes and backups.
- **Egress**: data sent out of a provider or between regions, often billed per gigabyte. At an assumed price of 0.08 dollars per GB, sending 2 TB a month costs 160 dollars, which may exceed the servers in a small system.
- **Operations**: the time people spend upgrading, monitoring, securing, restoring and being woken. This is usually the cost that sketches leave out.

Every component you add must be configured, patched, watched and understood by whoever is on call. A queue brings questions that did not exist before: what if a message is delivered twice, how do we notice a growing backlog, what happens to a message that always fails? These have good answers, and later lessons give them, but they are work.

## When one machine is enough

Use the estimate. Say the clinics take 3,000 bookings a day, nearly all within ten opening hours. That averages about 0.08 a second, so planning for a peak of 2 writes and 50 reads per second is generous. They add about 5 GB of new data a year. One database server on modest hardware handles this with a wide margin. A second server as a standby, and tested backups, address the failures that matter. Splitting the data across machines would add cross-machine transactions, rebalancing and harder debugging, in exchange for capacity nobody needs.

Adding infrastructure makes a system worse when the failure or limit it addresses is less likely, or less harmful, than the failures it introduces. Start with the simplest design that meets the numbers, and write down the signal that would trigger the next step: "when the database stays above 60% CPU at peak, add a read replica (a copy that serves only reads)."

## Which decisions can be undone

Some choices are **reversible**: a cache's expiry time, the size of a worker pool, whether reminders go out from one job or two. Make them quickly and change them when data says so. Others are expensive to reverse: the identifiers you hand to other systems, the way data is divided among machines, a public API others depend on, deleting data you did not keep. Spend your review time on these.

```check
question: "Which decision for the booking system deserves the most scrutiny before launch?"
choices:
  - "How many minutes clinic opening hours are cached"
  - "Whether the reminder job runs every 5 or every 10 minutes"
  - "The format of the appointment identifiers that partner clinics will store in their own systems"
  - "The number of web worker processes"
answer: 2
explanation: "Once partners have stored identifiers, changing the format means coordinating every partner and migrating their data. The other three are settings you can change on your own in minutes."
```

## Summary

- State each decision as choice, benefit, cost and the reason the cost is acceptable.
- Availability, durability, consistency and cost are separate properties; ask about each one.
- Required components in a chain multiply their availabilities; redundancy helps only as far as failures are independent.
- Count compute, storage, egress and operations, and add infrastructure only when the numbers call for it.
- Spend review time on decisions that are expensive to reverse.

Next, **modules, boundaries and service decomposition** draws the parts of a system and who owns which data.
