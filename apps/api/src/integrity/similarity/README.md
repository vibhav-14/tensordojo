# Similarity engine

The plagiarism and AI-fingerprint check from [the contest plan](../../../../../docs/plan-tensor-competes.md), section 4, layer 4. It is a pure library: no database, no HTTP, no model calls. Its output is evidence for a human reviewer, never a verdict.

## What it does

1. **Tokenise** each submission ([python-tokenizer.ts](python-tokenizer.ts), [cpp-tokenizer.ts](cpp-tokenizer.ts)), written by hand with no dependencies:
   - comments, whitespace, blank lines and Python docstrings vanish;
   - identifiers become positional placeholders (`$0`, `$1`, ...) in order of first use, one consistent mapping per file;
   - keywords and library names (`print`, `cout`, `vector`) are kept. Names that are also common variable names (`count`, `max`, `first`) are kept only when called or used as a member (`max(`, `.count`), so a variable named `count` renames like any other;
   - every number is `NUM` and every string or character literal is `STR`. `keepIntegersUpTo` keeps small integers as themselves;
   - a Python block comes out as `{ ... }` with the header's `:` dropped, and a logical line ends in `;`, the same shape C++ has;
   - Python string prefixes, triple quotes and f-strings (nested quotes included), C++ raw strings, character literals, digit separators, line splices and preprocessor lines are each handled as one unit. `#include <x>` is two tokens, and a `#define` keeps its normalised body.
2. **Fingerprint** with winnowing ([winnow.ts](winnow.ts)), after Schleimer, Wilkerson and Aiken (SIGMOD 2003), implemented from the idea. Every run of `k` tokens (a k-gram) is hashed. In each window of `w` consecutive hashes the smallest is kept (the rightmost on a tie). Placeholders are renumbered inside each k-gram, so `$4 = $4 + $9` hashes like `$0 = $0 + $1`. That makes a k-gram independent of where in the file its names were first used, so reordering functions does not change it.
3. **Compare** ([similarity.ts](similarity.ts)):
   - `comparePair(a, b)` gives the Jaccard index of the two fingerprint sets, the containment of each set in the other, the shared fingerprint count and the matched regions;
   - `findSimilarPairs(submissions)` runs all pairs. An inverted index from fingerprint to submissions counts shared fingerprints, so a pair with nothing in common costs nothing. It returns a report:
     - `pairs`: the pairs above the thresholds, strongest first. Only the strongest `maxPairsWithRegions` (default 100) carry matched regions, because a ring of m copies has m(m-1)/2 pairs. `comparePair` gives any other pair's regions on demand;
     - `clusters`: the groups that flagged pairs link (union-find), largest first, so a ring shows up once;
     - `widelyShared`: groups of submissions that hold the same fingerprints when those fingerprints are held by more than `widelySharedFraction` of all authors (and by at least 3). A leak passed around a large group shows up here even where single pairs look ordinary;
     - `unscorable`: see Robustness below.

     Two submissions with the same `userId` are never paired, and a fingerprint counts each author once. If one author can submit several times, pass `userId`, or pass only each author's final submission;

   - `compareWithReferences(submissions, references)` gives each submission its closest reference, for example a solution an AI model wrote before the contest, with the same scores and regions.
4. **Suppress boilerplate.** Every k-gram (not only the winnowed ones) of the `boilerplate` files (starter code, fast I/O templates, common includes) is ignored everywhere. Nothing else is ignored by default. `suppressCommonFraction` is an explicit opt-in: with it, `findSimilarPairs` also ignores a fingerprint held by more than that fraction of authors. It is off by default because a large leak ring is exactly such a fingerprint, and sock-puppet accounts could push any fingerprint over the line on purpose. Widely shared fingerprints are still reported in `widelyShared` either way.
5. **Matched regions.** Each shared fingerprint is a k-token match. Matches that continue each other in both files chain into one stretch, looked up by diagonal so chaining stays linear. The longest stretches are taken first, at most 50 per pair, and a stretch is dropped if it overlaps one already taken. A fingerprint repeated so often in a pair that it has more than 16 possible pairings starts no region; it still counts in the scores, and `repetitiveFingerprints` says how many were left out. A region ending in a multi-line string ends on that string's last line. Each region is a 1-based, inclusive line range in each original file, ready to show side by side.

## Parameters

| Option                   | Default     | Why                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------ | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `k`                      | 5 tokens    | Shortest run that can match. Given in the brief, and it holds up on the fixtures: the most similar independent pair (two Dijkstra solutions) stays at 0.13 Jaccard. A larger k also separates them (k=10, w=6: independent pairs at most 0.07 containment), but it weakens the disguised Kadane copy from 0.98 to 0.68 Jaccard, because short functions leave few whole k-grams once their boundaries move. |
| `w`                      | 4           | Any shared run of `w + k - 1` = 8 tokens is guaranteed to be found (tested). About one in every (w+1)/2 k-grams is kept.                                                                                                                                                                                                                                                                                    |
| `jaccardThreshold`       | 0.5         | Flags a pair whose Jaccard index reaches it.                                                                                                                                                                                                                                                                                                                                                                |
| `containmentThreshold`   | 0.7         | Flags a pair when either file's containment in the other reaches it. This catches one solution pasted inside a longer file.                                                                                                                                                                                                                                                                                 |
| `minSharedFingerprints`  | 8           | Stops a tiny file from flagging just by being contained.                                                                                                                                                                                                                                                                                                                                                    |
| `suppressCommonFraction` | unset (off) | See boilerplate above. Turn it on only if idioms nobody declared drown the review, and know that it can hide a ring.                                                                                                                                                                                                                                                                                        |
| `widelySharedFraction`   | 0.1         | Report fingerprints held by more than 10% of authors as their own signal.                                                                                                                                                                                                                                                                                                                                   |
| `maxPairsWithRegions`    | 100         | Matched regions are the costly part; the rest are given on demand by `comparePair`.                                                                                                                                                                                                                                                                                                                         |
| `keepIntegersUpTo`       | unset       | Off by default, because copiers tweak constants (`+ 1` to `+ 2`). Keeping integers up to 2 lowers the Dijkstra pair from 0.26 to 0.17 containment and leaves the copies at 1.00, so it is worth trying when tuning.                                                                                                                                                                                         |

Scores on the realistic fixtures in [`__fixtures__/solutions.ts`](__fixtures__/solutions.ts), at the defaults:

| Pair                                                                               | Jaccard | Max containment | Flagged                   |
| ---------------------------------------------------------------------------------- | ------- | --------------- | ------------------------- |
| Kadane vs a copy that is renamed, re-commented, reformatted and reordered (Python) | 0.98    | 1.00            | yes                       |
| Sliding window vs a renamed, reformatted copy (C++)                                | 1.00    | 1.00            | yes                       |
| Kadane vs prefix-minimum, independent (Python)                                     | 0.04    | 0.09            | no                        |
| Grid BFS, matrix vs frontier, independent (Python)                                 | 0.07    | 0.13            | no                        |
| Sliding window vs binary search, independent (C++)                                 | 0.02    | 0.04            | no                        |
| Dijkstra, priority queue vs set, independent (C++)                                 | 0.13    | 0.26            | no                        |
| Two independent fillings of the same starter code (Python), without suppression    | 0.52    | 0.80            | **yes, a false positive** |
| The same, with the starter declared as boilerplate                                 | 0.08    | 0.21            | no                        |

The thresholds sit roughly halfway between the most similar independent pair (0.26) and the weakest disguised copy (0.98). These are a handful of hand-written fixtures, not contest data. The plan says thresholds are tuned on practice contests first; do that before trusting them.

## Limits

- **It catches copy-and-rename, not semantic rewrites.** Renamed variables, reordered functions, changed comments and whitespace, re-wrapped lines and moved braces all still match. A solution rewritten by hand with a different loop structure, recursion instead of iteration, a different data structure, or one retyped by an AI model asked to "rewrite this differently" will not match. A determined cheater can beat it.
- **Cross-language copies are missed.** The token shapes of Python and C++ are close, but a solution ported by hand from one language to the other shares almost no k-grams with its source.
- **Short programs are noisy.** A 10-line solution has few fingerprints, and standard idioms can make up most of them. `minSharedFingerprints` guards the worst of it. A reviewer should weigh a high score on a tiny program lightly.
- **Standard algorithms look alike.** Two textbook Dijkstra solutions score higher than unrelated code (0.26 containment above) because the algorithm has one natural shape. On a problem whose intended solution is a single standard algorithm, expect more pairs near the threshold.
- **Undeclared starter code makes false positives.** Always pass the problem's starter code and the common templates as `boilerplate`.
- **Matched regions are approximate at their edges.** A region can run a line into the next function, where generic tokens such as `return ...; } def` match too.
- **Some evasions still work.** Junk interleaved between the copied lines, every few tokens (no-op statements, dead branches, `#if 0` blocks), breaks the shared runs below the 8 tokens winnowing guarantees, and the copy stops matching. Junk added only around the copied code lowers the Jaccard index, but containment still catches it.
- **The performance test uses synthetic random programs**, which share less than real solutions do. Real contests, where many solutions converge, will flag more pairs and run somewhat slower.
- **A reference only finds what it resembles.** An AI model gives different code on different runs, so generate several solutions per model and problem.

## Robustness

A batch never fails because of one submission. A submission is set aside as unscorable, with its id, a reason and a detail, and the rest are compared, when it:

- holds a NUL character;
- is over 256 KB, has a line over 10,000 characters, or makes over 100,000 tokens;
- makes a tokeniser throw.

Nothing is silently truncated. `comparePair` throws `UnscorableSubmissionError` for such a file instead.

The tokenisers are linear on hostile input. f-strings nested deeper than 8 are read as plain strings, and a field looks back at most two characters for a string prefix. CR-only and CRLF line endings and a byte order mark are normalised away, and identifiers are read by code point, so letters such as `𝐱` rename like any other. [hostile-input.test.ts](hostile-input.test.ts) covers these, each with a time bound.

## Performance

[performance.test.ts](performance.test.ts) runs `findSimilarPairs` on 2,000 synthetic Python submissions of about 60 lines each, with 10 disguised copies planted. It finds exactly the 10 planted pairs, in about 3.3 s on one machine (a 4-core i3-9100F) when run alone. It took 1.1 s while fingerprints held by more than 10% of submissions were ignored by default; counting them, so that a ring stays visible, costs the difference. These timings are from one machine and vary with load. The test's limit is 10 s, leaving headroom for a loaded CI machine.
