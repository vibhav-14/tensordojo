# Plan: Tensor Competes

<!-- prettier-ignore-start -->

A new top-level tab, **Compete** (`/compete`), for timed programming contests. It sits alongside Problems and Learn. Like the rest of TensorDojo it is free for everyone. The big requirement is a contest environment that is **hard to cheat in and does not allow AI assistance**. This document is the plan. It is maintainer work (application code and security), built after the current content waves are flowing.

## 1. What a learner sees

- **Contest list:** upcoming contests (countdown, register button), running ones, and past ones (scoreboard, editorial, "practise this contest").
- **Contest page:**
  - a problem list with points and solve counts;
  - a live scoreboard;
  - a clarifications box where questions go to the problem setters and answers can go to everyone;
  - a timer.
- **Contest editor:** a locked-down workspace (section 4) with the statement, code, a language picker, Run on samples, and Submit.
- **After the contest:**
  - the final standings and rating changes;
  - editorials;
  - the problems move into the practice archive with all tests;
  - virtual contests, where you replay a past contest against its original scoreboard.
- **Profile:** contest rating and history, alongside the existing solved-problem stats.

## 2. Contest formats

| Format | Scoring | Use |
|---|---|---|
| **ICPC style** | Problems solved, then penalty time (20 minutes per wrong attempt before the accepted one) | The default for rated contests |
| **IOI style** | Partial points per test group, best submission counts | Beginner contests and ML-flavoured tasks |
| **Practice / virtual** | Unrated, same scoring | Anyone, anytime |

There are two problem types:
- programs that read stdin and write stdout, for backend and data-processing tasks (no traditional algorithm puzzles: see "What belongs in the catalogue" in [`content/README.md`](../content/README.md));
- the existing TensorDojo function-style problems, for ML-flavoured contests.

## 3. The judge, extended

The existing judge already runs code in a Docker sandbox, and the API derives the verdicts. Contests add:
- **More languages:** Python and C++ first, then Java. Each language gets its own compile step, time multiplier and memory limit.
- **stdin/stdout problems** with token-by-token comparison, plus **custom checkers** for problems with many right answers or float tolerance.
- **Per-test limits** for time and memory, and verdicts AC / WA / TLE / MLE / RE / CE.
- **A submission queue** with priority for contest traffic, and rejudging when a test is fixed mid-contest.
- **Hidden tests stay on the server.** During a contest the user sees only the verdict and the first failing test number, never the data. The sandbox has no network access.

## 4. Anti-cheat: layered, honest about limits

**No browser-only system can fully stop someone using a second device.** The goal is to make cheating hard, likely to be caught, and not worth it, while keeping the privacy cost low. There are five layers.

**Layer 1: a locked contest editor**
- Only the built-in editor can submit. There is no file upload and no drag-and-drop.
- Paste is blocked, except for text copied from inside the same editor during the session.
- Autocomplete is limited to the language's keywords and identifiers in the file. There is no AI completion and no extensions.
- The contest page uses a strict content security policy, and network access is limited to our API.

**Layer 2: editor telemetry and replay**
- Every edit is recorded as a stream of insertions and deletions with timestamps, and stored with each submission.
- Reviewers can replay how the code was written.
- The system flags:
  - large blocks of code appearing at once;
  - typing speed far above the person's own baseline;
  - code written top to bottom with no edits;
  - long idle gaps followed by complete solutions.

**Layer 3: focus and fullscreen**
- Rated contests run in fullscreen.
- Leaving fullscreen, switching tabs or windows, or losing focus is logged with timestamps.
- A few exits give a warning. Repeated or long ones flag the participant for review.

**Layer 4: similarity and AI fingerprinting**
- **Plagiarism check:** after the contest, every pair of accepted submissions is compared using normalised tokens (identifiers renamed, formatting removed) and a winnowing fingerprint. The check is our own implementation.
- **AI fingerprint:** before each contest, solutions to every problem are generated with several current AI models. Contest submissions are then compared with those fingerprints and flagged on a close match.
- **AI-resistant problem setting:** every new problem is tried against current models before release. If they solve it trivially, it is reworked. Problems are never published before the contest.

**Layer 5: identity, review and consequences**
- **Rated contests** need a verified account and one account per person. Device and account signals catch multiple accounts.
- **Review:** flags from layers 2–4 go to a human review queue, with the replay, the focus log and the similarity evidence side by side. Nothing is decided automatically.
- **Consequences:** results can be disqualified or ratings rolled back, with a visible appeals process.
- **Optional proctored mode** (opt-in only, for special or prize contests): webcam and screen share recorded with explicit consent, kept for a stated short period, and covered by a published privacy policy. It is never needed for normal rated contests.

The anti-cheat claim we make publicly is "monitored and reviewed", never "uncheatable".

## 5. Ratings

- **Rating system:** Elo-style ratings per contest (a Glicko-style variant handles uncertainty for new players). Only rated contests count.
- **Fairness:** ratings change only after the review window closes, so cheaters don't distort other people's changes.

## 6. Build phases

| Phase | Delivers | Notes |
|---|---|---|
| **D1** | Contest model and API: contests, registration, a timer, problem sets, submissions tied to a contest, ICPC scoring, a live scoreboard. The judge gains stdin/stdout, C++ and per-test limits. | Security review of the new judge paths, as Phase A did |
| **D2** | The locked contest editor: paste and upload rules, restricted autocomplete, CSP, fullscreen and focus logging | Accessibility: keyboard use and screen readers still work |
| **D3** | Editor telemetry and replay storage, plus the review queue UI for moderators | Storage and retention policy for the telemetry |
| **D4** | The similarity checker, AI fingerprinting, flag rules, disqualification and appeals | Thresholds are tuned on practice contests first |
| **D5** | Ratings, virtual contests, editorials, and the practice archive for past contests | |
| **D6** | Optional proctored mode | Opt-in, with a privacy policy before launch |

**D2 is done.** The locked contest editor, the rated-contest notice with focus and fullscreen logging, the write-only integrity-event API and the solve route's CSP are in place; [contest-integrity.md](contest-integrity.md) describes them and what they cannot stop. Moderator review of the logs is D3.

**Content.** Contest problems are original and written fresh for each contest. A problem-setting track (statements, tests, a checker, and an AI-resistance check) can go to the collaborator once D1 exists. Contest problems stay unpublished until their contest starts, so they live outside the public repo until then.

**Open questions for the maintainer**
1. The languages at launch: Python and C++ (recommended), or more.
2. Whether the first contests are ICPC-style only (recommended) or both formats.
3. Whether unpublished contest problems live in a private repo, or in an encrypted store that the API loads at contest start.

<!-- prettier-ignore-end -->
