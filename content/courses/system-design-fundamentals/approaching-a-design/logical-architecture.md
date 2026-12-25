---
slug: logical-architecture
title: "Modules, boundaries and service decomposition"
summary: "Draw modules and data ownership before choosing technologies, and choose between a modular monolith and microservices."
estimated_minutes: 12
prerequisites: [trade-offs-and-guarantees]
---

A community theatre sells tickets. People browse shows, pick seats, pay and receive tickets by email, and volunteers at the door scan them. It is tempting to begin by naming technologies: which database, which queue, which cloud service. Those choices are easier and better once you know what the parts of the system are, what each is responsible for and who owns which data. That picture is the **logical architecture**. It says nothing yet about how many machines there are.

## Components and responsibilities

Start from the use cases and group behaviour that changes for the same reason. For the theatre, one reasonable split is:

| Module | Responsibility | Data it owns |
|---|---|---|
| Catalogue | Shows, performances, prices | Shows, performances, prices |
| Seating | Which seats are free, held or sold | Seat states, holds |
| Orders | Turning a hold into a purchase | Orders, order lines |
| Payments | Talking to the payment provider | Payment attempts |
| Tickets | Issuing and checking tickets | Tickets, scan records |
| Notifications | Sending email | Send history |

A good description of a module fits in one sentence without "and also". If you cannot say what a module is for, or two modules both claim a rule such as "a seat cannot be sold twice", the boundary needs work.

## Data ownership

Each piece of data should have **one owner**: the only module that writes it and enforces its rules. Other modules ask the owner, through a function call or an API, instead of reading or changing its tables directly.

Suppose Orders updated the seat state table itself. The rule about holds expiring after ten minutes would now live in two places. Someone changes it in Seating and not in Orders, and seats are sold while another customer is still paying for them. With ownership, Orders calls something like `confirm_hold(hold_id)`, and Seating alone decides whether the hold is still valid.

Ownership is how you find coupling. If two modules write the same table, or one module reads another's tables to compute something, they cannot change independently, whatever the diagram says.

```check
question: "The Tickets module needs the name of a show to print on a ticket. Which approach respects data ownership?"
choices:
  - "Query the Catalogue module's shows table directly from Tickets"
  - "Let Tickets keep its own editable list of show names"
  - "Ask the Catalogue module through its interface for the show's details"
  - "Let Catalogue and Tickets both write to a shared shows table"
answer: 2
explanation: "Catalogue owns shows, so other modules ask it. Querying its table ties Tickets to Catalogue's internal schema, an editable second list creates two sources of truth, and shared writes leave no single place that enforces the rules."
```

## Synchronous and asynchronous boundaries

A call across a boundary is **synchronous** when the caller waits for the answer, and **asynchronous** when it records that work must happen and carries on.

Ask what the user needs before the response. To show "your seats are booked", Orders must know that Seating accepted the hold and Payments took the money, so those calls are synchronous. The confirmation email can follow a few seconds later, so Orders records that an email is due and Notifications sends it. If the email provider is down, ticket sales continue.

The price is that the work now happens later. The page cannot report that the email failed, the job needs retries, and a retried job must not send three copies. Recording "email due" must also be reliable: if the order is saved and the note to send is lost, the customer gets nothing.

## Start with a modular monolith

A **modular monolith** is one deployable program whose code is divided into modules with explicit interfaces. **Microservices** are separately deployed programs, each owning its data, that talk over the network.

The theatre's modules can all live in one program. A call between them is a function call: it takes well under a microsecond of overhead, cannot be lost in transit and can sit inside one database transaction. Split into services, the same call becomes a network request that can time out with an unknown outcome. Was the seat confirmed or not? The call to the outside payment provider has this problem in either design. You then need retries that are safe to repeat, a way to trace a request across programs, separate deployments and a plan for data that no longer updates in one transaction.

Services do buy things. A team can release its service without waiting for others, one part can be scaled or isolated on its own, and a crash in one is less likely to take down the rest. Those benefits matter when many teams get in each other's way, or one part has very different load or safety needs. A volunteer-run theatre has neither.

```check
question: "Which situation best justifies moving one module into its own service?"
choices:
  - "Image resizing for posters uses so much memory that it regularly crashes the process that sells tickets"
  - "The codebase has more than ten files"
  - "Microservices are what large companies use"
  - "Two modules often change together in the same release"
answer: 0
explanation: "Isolating a part that harms others is a concrete benefit that outweighs a network boundary here. File count and fashion say nothing about need, and modules that change together are a reason to keep them together or to redraw the boundary."
```

## Isolate storage behind an interface

Inside a module, keep the code that talks to the database behind a narrow interface, often called the **repository pattern**. The rules of Seating call `find_free_seats(performance_id)` and `hold(seat_ids)`. Only the repository knows the queries and table layout.

This makes the rules testable with an in-memory version, and keeps a change of schema from spreading through the whole program. It is not a promise that you can swap databases for free: a repository that relies on transactions assumes a store that has them. Do not build layers of abstraction for a swap nobody plans.

## Let boundaries evolve

Your first split will be partly wrong. That is expected. Inside one program, moving a function from one module to another is a code change and a review. Between two services with their own databases it is a data migration and a coordinated release. This is a strong reason to find the boundaries in a monolith first and extract a service only when a clear signal appears.

Watch for those signals: changes that always touch the same two modules suggest they are really one, and a module that everything calls with slightly different needs may be doing two jobs. Review the module table when features are added, the same way you review code.

```check
question: "In the theatre design, why is sending the confirmation email a good candidate for an asynchronous boundary?"
choices:
  - "Email is never important"
  - "Asynchronous work cannot fail"
  - "It removes the need to retry"
  - "The customer's booking does not depend on the email being sent before the page responds"
answer: 3
explanation: "The sale is complete without the email, so the response need not wait for the provider. The email still matters, asynchronous work can fail, and retries with protection against duplicates are still needed."
```

## Summary

- Draw modules, their responsibilities and their data before choosing technologies.
- Give each piece of data one owner; other modules ask the owner instead of touching its tables.
- Keep a call synchronous when the response depends on it; defer the rest and make retries safe.
- Start with a modular monolith, and extract a service only for a concrete need such as isolation or independent scaling.

Next, **data models that survive change** looks inside a module at how its data is shaped.
