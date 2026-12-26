---
slug: clarifying-requirements
title: "Functional and non-functional requirements"
summary: "Turn an open-ended product request into explicit behaviour and measurable targets for scale, latency, availability, durability, consistency and cost."
estimated_minutes: 12
notation: [sdf-availability-nines, sdf-latency-percentile, approximately-equal]
---

A community centre asks you for "an app where neighbours can borrow tools from each other". It sounds like a complete request. It is not. It does not say whether a drill can be reserved for next week, whether money changes hands, how many neighbours there are, or what should happen if two people ask for the same ladder at once. Two engineers could build very different systems from that sentence and both believe they had followed it.

Design starts by replacing the sentence with statements you can check. They come in two kinds. **Functional requirements** say what the system does. **Non-functional requirements** say how well it must do it: how much load, how fast, how often it may be down, what it must never lose and what it may cost.

## Start with users and use cases

List who uses the system and what each of them is trying to get done. For the tool library:

- A **borrower** searches for a tool, requests it for some dates, collects it and returns it.
- A **lender** lists a tool, approves or declines requests and records the return.
- An **organiser** removes bad listings and settles disputes.

Each verb is a candidate feature. Now split them into **core** and **deferred**. Core features are those without which the product has no point: listing a tool, searching, requesting dates and approving a request. Chat, ratings, deposits and a map view can wait. Write the deferred list down too. A deferred feature that nobody recorded tends to reappear halfway through the build as an assumption somebody else made.

## Separate reads from writes

For every core use case, mark whether it reads data, changes it, or both. Searching the catalogue is a **read path**. Requesting a tool is a **write path**. The distinction matters because the two often need different things. Searches happen far more often than bookings and can usually tolerate a catalogue that is a few seconds behind. A booking happens rarely but must not be accepted twice.

Tracing each path also exposes missing questions. To show search results you need to know whether borrowed tools are hidden or shown as unavailable. To approve a request you need to know whether other pending requests for the same dates are declined automatically.

## Put numbers on the non-functional targets

"Fast", "reliable" and "scalable" are wishes. A requirement needs a number, a unit and the conditions under which it applies. The figures below are invented targets for the tool library, the sort of thing you would propose and then confirm with whoever asked.

| Property | Question to ask | Example target |
|---|---|---|
| Scale | How many users and actions? | 20,000 registered households, 2,000 searches and 150 booking requests a day |
| Latency | How long may an operation take? | 95% of searches answered within 500 ms |
| Availability | How often may it be unusable? | 99.5% of each month |
| Durability | What may never be lost? | Once a booking is confirmed to the user, it survives the loss of one disk |
| Consistency | Who must see a change, and how soon? | No two confirmed bookings of one tool overlap; search may lag by 60 s |
| Cost | What can be spent? | At most 40 dollars a month to run |

Latency targets are usually stated as percentiles. $p_{95}$ is the value that 95% of measurements do not exceed. If nine searches in ten take 0.2 s and the tenth takes 4 s, the average is 0.58 s, which looks tolerable, but $p_{95}$ is 4 s. A percentile says more about what people experience. Also say where you measure. A time measured inside the server leaves out the user's own network.

```check
question: "Which of these is a usable non-functional requirement for the search page?"
choices:
  - "Search should feel instant to users"
  - "Search must be highly scalable"
  - "95% of searches return within 500 ms, measured at the server, at up to 1 search per second"
  - "Search results appear in a list sorted by distance"
answer: 2
explanation: "It names a measure, a threshold, where it is measured and the load it applies to, so a test can pass or fail it. The first two have no number, and sorting by distance describes behaviour, which makes it a functional requirement."
```

## Availability in nines

Availability targets are often described by counting nines. The allowed downtime is the remaining fraction multiplied by the length of the period. A year of 365 days has 8,760 hours, so:

| Availability | Common name | Downtime per year | Downtime per 30 days |
|---|---|---|---|
| 99% | two nines | 3.65 days | 7.2 hours |
| 99.9% | three nines | $\approx$ 8.8 hours | 43.2 minutes |
| 99.99% | four nines | $\approx$ 53 minutes | $\approx$ 4.3 minutes |
| 99.999% | five nines | $\approx$ 5.3 minutes | $\approx$ 26 seconds |

Each extra nine cuts the allowance to a tenth. It also changes how you have to work. With 8.8 hours a year, a person can be woken, find the fault and fix it, provided such faults are rare. With 5 minutes a year, recovery has to be automatic. Do not ask for more nines than the use justifies: a neighbour who cannot book a hedge trimmer at 3 a.m. can try again later.

State what counts as "available" as well. A site whose pages load while every booking fails is not available in any sense the user cares about.

## Durability is a separate target

Availability asks whether you can use the system now. **Durability** asks whether data that was accepted will still exist later. A service can be down for an hour and lose nothing, and it can be up all day while silently discarding records.

Say which data needs what. A confirmed booking and a tool listing are the lender's and borrower's records, and losing them breaks trust. A cached list of popular tools can be rebuilt in seconds. A target such as "after a disaster we restore from a backup, losing at most 24 hours of changes" is honest and cheap. "Never lose anything" is neither a plan nor affordable.

## Consistency is decided feature by feature

**Consistency** here means which view of the data a reader is allowed to see after a change. It is rarely one setting for the whole product. Booking needs a strict rule: once the drill is confirmed for Saturday, a second confirmation for Saturday must be refused, even if the two requests arrive in the same second. Search can be relaxed: if a new listing appears a minute late, nobody is harmed.

Asking for the strictest behaviour everywhere makes a design slower, more expensive and less available. Asking for the loosest everywhere lets the double booking happen.

```check
question: "Which feature of the tool library most needs the newest data at the moment of the decision?"
choices:
  - "The count of tools listed, shown on the home page"
  - "Accepting a booking for a tool on particular dates"
  - "A lender's profile description"
  - "A weekly list of popular tools"
answer: 1
explanation: "Accepting a booking on stale data can confirm two overlapping loans, which the users cannot both honour. The other three can be out of date for a while with no lasting harm."
```

## Keep a constraints and assumptions log

Some facts limit you before you design anything: two part-time volunteers will maintain it, it must work on old phones, personal addresses must not be shown publicly. These are **constraints**. Other statements are **assumptions**: you believe there will be about 2,000 searches a day, but nobody has measured it. Write both down, with who can confirm each and what would change if it turned out false.

A log entry can be one line: "Assumption: under 1 search per second at peak. Owner: organiser. If wrong by ten times, revisit the single-server plan." This lets reviewers disagree with a specific line instead of with the whole design, and tells a future maintainer why a choice was reasonable at the time.

A useful order in practice is: restate the problem in your own words, list users and core use cases, mark read and write paths, attach numbers, record what you assumed, then ask the asker to correct it. Corrections at this stage cost a sentence. After the system is built, they can cost weeks.

```check
question: "A service promises 99.9% availability over a 30-day month. About how much downtime does that allow in the month?"
choices:
  - "43 minutes"
  - "4.3 minutes"
  - "8.8 hours"
  - "7.2 hours"
answer: 0
explanation: "A 30-day month has 43,200 minutes, and 0.1% of that is 43.2 minutes. 4.3 minutes corresponds to 99.99%, 8.8 hours is the yearly allowance at 99.9%, and 7.2 hours is the monthly allowance at 99%."
```

## Summary

- Functional requirements say what the system does; non-functional requirements say how well, with a number, a unit and conditions.
- List users and use cases, split core from deferred features and mark each path as a read or a write.
- Availability (can it be used now) and durability (is saved data still there) are separate targets; each extra nine cuts allowed downtime to a tenth.
- Decide consistency feature by feature, and write constraints and assumptions down with an owner.

Next, **back-of-the-envelope estimation** turns these targets into request rates, storage and machine counts.
