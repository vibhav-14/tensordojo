---
slug: data-modelling-for-change
title: "Data models that survive change"
summary: "Design data models and APIs that can absorb new features, with clear identifiers, explicit states, versioning and compatible changes."
estimated_minutes: 12
prerequisites: [logical-architecture]
---

A bicycle repair workshop wants to track jobs. A customer drops off a bike, a mechanic works on it, the customer pays and collects. The first version takes an afternoon to model. The difficulty comes later, when the workshop adds a second shop, lets customers book online and starts doing several repairs per visit. Code is easy to replace. Stored data, and the programs that have learned its shape, are not.

You cannot predict every feature. You can avoid the choices that make ordinary growth painful.

## Entities and relationships

Name the things the system remembers, the **entities**, and how they relate. Here: customers, bikes, jobs, parts and payments. A customer may own several bikes. A bike has many jobs over its life. A job uses many parts, and each kind of part appears in many jobs.

Get the counts right, because they are costly to change. If you put one `bike_description` column on the customer, the second bike has nowhere to go. If a job has a single `repair_type` column, "new brakes and a new chain" needs a second job or a comma-separated string. Ask of every link: can there ever be two? When the honest answer is yes, model it as a list from the start, such as a separate table of job items.

Also separate facts that change from facts about a moment. The price of a chain today belongs to the parts catalogue. The price charged on last month's job belongs to that job item. If the job only points at the catalogue, raising a price silently rewrites old invoices.

```check
question: "Jobs store only a reference to each part, and the invoice total is computed from the current catalogue prices. What goes wrong?"
choices:
  - "Invoices cannot include more than one part"
  - "Parts can no longer be searched by name"
  - "Changing a catalogue price changes the totals of jobs already billed"
  - "Nothing, because a single copy of each price is always correct"
answer: 2
explanation: "The price charged is a fact about that job and must be recorded on the job item. The reference still allows many parts and searching, but one current price cannot describe what was charged in the past."
```

## Stable identifiers

Give each entity an identifier that means nothing else and never changes. A phone number or a frame number looks like a natural key until a customer changes their number or a bike has no readable frame number. Store those as ordinary attributes, searchable and correctable.

Decide what the identifier must do. A sequential number is compact, but if shown to customers it reveals roughly how many jobs you have and invites guessing the next one. A random identifier avoids that and can be created by two shops independently, at the price of being longer and awkward to read aloud. A short human-friendly ticket code can exist alongside, as long as other data refers to the stable identifier. Guessable or not, identifiers never replace a permission check.

## Extensible attributes without bloat

New features bring new fields. Three options:

1. **Add a column.** Typed, indexable and documented by the schema. The default choice for anything you filter, sort or enforce.
2. **Add a related table.** For things that repeat or belong to only some records, such as e-bike battery checks.
3. **A free-form attribute field**, often JSON. Flexible for details you only display, such as "colour of handlebar tape".

The third is useful and easy to abuse. The database no longer checks types or required values, two writers spell a key differently, and every reader must handle every historical shape. When a key starts being queried or enforced, promote it to a column. A table with two hundred mostly empty columns is the opposite failure: nobody knows which combinations are valid.

## Model states explicitly

A job is not just "done" or "not done". Write the states and the allowed moves between them: received, in progress, waiting for parts, ready, collected, cancelled. A single `status` value with defined transitions beats a handful of booleans, because `is_ready` and `is_cancelled` can both be true and someone has to decide what that means.

Expect the list to grow. Code that reads statuses should treat an unknown value deliberately, for example by showing it as "other" instead of crashing or treating it as collected.

## Versioned records and history

Overwriting a row loses what it said before. If someone disputes a quote, you need what the customer approved. Store quotes as versions: each revision is a new row with a version number, and the job records which version was approved.

A version number also guards concurrent edits. A mechanic and the front desk both open version 3. The first save succeeds and creates version 4. The second says "update only if the version is still 3", which fails, so that person reloads instead of silently erasing the other's change.

```check
question: "Two people load a job at version 7. The first saves, making it version 8. The second then saves with the condition that the version is still 7. What happens?"
choices:
  - "The second save is rejected and can be retried after reloading"
  - "The second save overwrites the first"
  - "Both changes are merged automatically"
  - "The first save is undone"
answer: 0
explanation: "The condition is false because the stored version is now 8, so nothing is written. A version check detects the conflict; it does not merge or undo anything."
```

## Change in a backward-compatible way

Old and new code run side by side during every release, and other programs may call your API for years. A change is **backward compatible** when existing clients keep working.

Usually safe: adding an optional field to a response that clients are told to ignore if unknown, adding an optional request field with a default, adding a new endpoint. Breaking: removing or renaming a field, changing its meaning or unit, making an optional field required. Changing a price field from dollars to cents while keeping its name is the worst kind, because nothing fails loudly.

To rename a stored field, **expand, migrate, contract**: add the new field, write both, copy the old data across, move readers over, stop writing the old field, and only then remove it. Every step before the removal can be released and rolled back on its own. The removal cannot, so leave it until nothing uses the old field. When an API must break, offer a new version beside the old and give callers time to move.

## Model for access patterns

List the questions the system will ask: all open jobs for a shop, ordered by promised date; a customer's bikes and their history. Check that the model answers each without scanning everything, and add indexes (lookup structures that find rows without reading the whole table) for the frequent ones. A tidy model that cannot answer the daily question efficiently will be worked around with copies that drift apart. Adding the second shop is far easier if each job already records which shop holds it.

```check
question: "Which API change is most likely to break existing clients?"
choices:
  - "Adding an optional response field that clients ignore when unknown"
  - "Adding a new endpoint for battery checks"
  - "Adding an optional request field with a default value"
  - "Changing an amount field from whole dollars to cents under the same name"
answer: 3
explanation: "Old clients keep reading the field and now see values a hundred times too large, with no error. The other three leave every existing request and response meaning what it did before."
```

## Summary

- Model entities and their counts, and record facts about a moment (such as the price charged) where they happened.
- Use stable identifiers that carry no other meaning.
- Prefer typed columns and related tables; keep free-form fields for details you only display.
- Make states and versions explicit so that history and concurrent edits are handled.
- Change compatibly: expand, migrate, contract.
- Check the model against the questions the system will ask.

This ends the module. The next one, **Servers, networks and APIs**, starts with concurrency inside one server.
