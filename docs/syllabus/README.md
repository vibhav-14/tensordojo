# TensorDojo study syllabus

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

This folder is the complete plan for the TensorDojo study section: every course, module and lesson, in teaching order, with objectives, prerequisites, practice problems, lab ideas and notation. Content coders write lessons from these entries batch by batch; reviewers check lessons against them. Nothing here is lesson prose.

TensorDojo is free and open source, and so is every lesson. All content is written from scratch for TensorDojo. Topics and ideas are free to teach; another author's explanations, examples, exercises, diagrams and course structure are not, and nothing here or in any lesson may copy or closely paraphrase them.

## How the study section is organised

The study section has three sections.

**Learn** teaches the ideas, from mathematics up to current research and the systems that run models.

| Order | Course | Slug | Lessons | Hours (approx.) |
| --- | --- | --- | --- | --- |
| 1 | [Mathematics for Machine Learning](mathematics-for-machine-learning.md) | `mathematics-for-machine-learning` | 127 | 47 |
| 2 | [Machine Learning Fundamentals](machine-learning-fundamentals.md) | `machine-learning-fundamentals` | 32 | 12 |
| 3 | [Deep Learning Foundations](deep-learning-foundations.md) | `deep-learning-foundations` | 44 | 19 |
| 4 | [Transformers and Language Models](transformers-and-language-models.md) | `transformers-and-language-models` | 45 | 19 |
| 5 | [Reinforcement Learning](reinforcement-learning.md) | `reinforcement-learning` | 19 | 8 |
| 6 | [AI Research Methods](ai-research-methods.md) | `ai-research-methods` | 30 | 11 |
| 7 | [Inference Engineering](inference-engineering.md) | `inference-engineering` | 50 | 23 |
| 8 | [Robotics Foundations](robotics-foundations.md) | `robotics-foundations` | 28 | 14 |

**Build in production** is a separate section about building and running real systems: system design first, then the systems that put models into products and keep them healthy.

| Order | Course | Slug | Lessons | Hours (approx.) |
| --- | --- | --- | --- | --- |
| 1 | [System Design Fundamentals](system-design-fundamentals.md) | `system-design-fundamentals` | 84 | 40 |
| 2 | [Production AI Systems](production-ai-systems.md) | `production-ai-systems` | 51 | 20 |
| 3 | [ML Engineering and MLOps](ml-engineering-and-mlops.md) | `ml-engineering-and-mlops` | 18 | 10 |

**Robotics and autonomous systems** teaches the engineering of robots, drones and autonomous systems, with a live 3-D simulation in every lesson of the new courses. It opens with [Robotics Foundations](robotics-foundations.md), listed under Learn above until the section exists in the platform, and continues with five courses. Machine Learning for Robots comes last because its deployment lessons build on the runtime monitors of the safety-critical course.

| Order | Course | Slug | Lessons | Hours (approx.) |
| --- | --- | --- | --- | --- |
| 1 | [Sensors and Calibration](sensors-and-calibration.md) | `sensors-and-calibration` | 33 | 15 |
| 2 | [State Estimation and Sensor Fusion](state-estimation-and-sensor-fusion.md) | `state-estimation-and-sensor-fusion` | 37 | 18 |
| 3 | [Aerial Robotics: Drones](aerial-robotics-drones.md) | `aerial-robotics-drones` | 32 | 16 |
| 4 | [Safety-Critical and Defence-Relevant Autonomy](safety-critical-autonomy.md) | `safety-critical-autonomy` | 35 | 18 |
| 5 | [Machine Learning for Robots](machine-learning-for-robots.md) | `machine-learning-for-robots` | 35 | 18 |

The safety-critical autonomy course carries the scope line from `workflow.md` at its top, and the estimation, drone and robot-learning courses apply it to their own examples: the section teaches reliability, security, verification and law, and never weapon targeting, munition guidance, lethality, evading detection or countermeasures, or attack tactics.

The files of the five new robotics courses extend the entry format in three small ways: each module lists **Readings** (real, legally available books and papers, with a level and a reason), every lesson's **Labs** names a `sim-` key from labs.md, and lessons near the scope line carry a **Scope** bullet saying what they leave out. Where a course has a Scope section, it binds every lesson in that course.

Total: 16 courses, 128 modules, 700 lessons, about 309 hours of reading and lab time before practice.

Supporting documents:

- [roadmaps.md](roadmaps.md): eight ordered paths across courses for different goals.
- [labs.md](labs.md): the 60 interactive labs to build, each mapped to the lessons that embed it, and the 133 live 3-D robotics simulations with the 14 shared scenes they are built from.
- [notation.md](notation.md): notation categories, the symbols each must cover, house conventions and the decoded-formula set.
- [coverage.md](coverage.md): lesson counts and the coverage review behind this syllabus.

### Why this order

Mathematics comes first because it underpins the existing practice problems and every later course; but no course requires finishing it. Each lesson lists its exact prerequisites, so a learner can enter a course and pull in only the maths lessons it needs (the roadmaps do exactly this). Within each course, modules and lessons appear in an order where every prerequisite inside the course comes earlier. Cross-course prerequisites form a graph without cycles; that graph is the topic map.

Courses that overlap divide the work deliberately rather than repeat it:

- Optimisers are derived in mathematics (module 10) and used in practice in deep learning (module 3).
- Reinforcement learning for language models is taught in depth in the reinforcement learning course (module 4); the transformers course covers the alignment pipeline around it and links there.
- Serving engines are taught from the inside in inference engineering; production AI systems treats them as components and focuses on the application around them.
- Search ranking and probabilistic data structures live in system design; production AI systems builds vector and hybrid retrieval on top of them.
- Distributed training is introduced in the transformers course; distributed inference and collective communication are developed in inference engineering.

## Syllabus entry format

Each course file has a summary, prerequisites, the module list and then one entry per lesson:

```
#### <module>.<n> `<lesson-slug>` — <Lesson title>
- **Objective:** two or three sentences on what the learner will be able to do.
- **Concepts:** the key concepts the lesson must cover, separated by semicolons.
- **Prerequisites:** lessons that must come first, or "none".
- **Practice:** existing TensorDojo problems, and/or "new problem idea: `slug` (one-line spec)".
- **Labs:** lab keys from labs.md (optionally with a mode), and/or "idea: ..." for a future lab.
- **Notation:** symbols the lesson introduces (see notation.md).
- **Length:** estimated reading and lab time in minutes, excluding practice problems.
```

Reference conventions:

- A bare slug in backticks (`gradients`) is a lesson in the same course. A prefixed slug (`mathematics-for-machine-learning/gradients`) is a lesson in another course. These map directly to the `prerequisites` front matter of lesson files.
- Lesson slugs are unique within a course. Module slugs are given at the top of each module and are the folder names under `content/courses/<course>/`.
- **Practice** names only problems that exist in `content/problems/`. Twelve current problems are linked from 93 lessons. A "new problem idea" is a proposal for the problem track, not a commitment: 390 distinct ideas appear, written as small, pure-Python functions with deterministic tests so they fit the existing judge. An "existing problem idea" points to an idea another lesson already proposes, so the two lessons share one problem. Ideas are added to the problem backlog when the lesson that needs them is written.
- **Labs** names keys defined in labs.md. Three of them (`activation-explorer`, `softmax-temperature`, `gradient-descent-path`) exist already; the rest are to be built in Phase C. Inline "idea: ..." labs are suggestions the lesson can ship without.
- **Length** is a budget, not a target. Lessons that run more than 50% over budget should be split.

## How a lesson is structured

Every lesson file follows the same shape, so learners always know where they are. Lesson files are Markdown with KaTeX, embedded lab and check-question directives, and front matter (`slug`, `title`, `summary`, `prerequisites`, `problems`, `labs`, `notation`, `estimated_minutes`) as defined by slice C1.

1. **Why this matters.** A short motivating problem from ML practice that the lesson will solve. One paragraph.
2. **Intuition.** The idea in pictures and plain words before any formalism. This is where the lab usually sits.
3. **The precise version.** Definitions, statements and derivations, with every symbol introduced before it is used and consistent with notation.md.
4. **Worked example.** Small numbers worked by hand, then the same computation in a few lines of NumPy (or the framework, from deep learning module 1 on).
5. **In practice.** How the idea shows up in real ML code, papers or systems, including the usual pitfalls and numerical concerns.
6. **Check yourself.** Three to five short questions with answers revealed on demand: at least one computation, one conceptual question and one "spot the mistake".
7. **Practice this.** Links to the linked problems, with a sentence on what each exercises.
8. **Summary.** Three to six bullets a learner could use for revision, and a pointer to the next lesson.

Build-in-production lessons replace the worked example with a worked scenario (requirements, a design or decision, and its numbers), and design builds follow the arc set out at the top of the design-builds module.

## Quality bar

A lesson is ready to merge only when it meets all of the following. Reviewers check each item.

- **Correct.** Every mathematical statement, derivation, number and code sample is right. Code runs as shown and its output matches the text. Every self-check answer is right and unambiguous.
- **Original.** Written from scratch for TensorDojo. No text, examples, exercises, diagrams, lab designs or structure copied or closely paraphrased from any other course, book, site or video. Standard results are stated in our own words with our own examples. No other learning site is named.
- **Matches its syllabus entry.** Covers every listed concept, meets the objective, introduces the listed notation, links the listed problems and labs, and stays within roughly the length budget. Deviations are agreed by updating this syllabus in the same change.
- **Honest about prerequisites.** Uses nothing that is not in its prerequisites or earlier in the lesson; anything else is linked, not assumed.
- **Clear.** Plain, precise English; short paragraphs; one idea per section; terms defined at first use; British spelling, matching the rest of TensorDojo.
- **Accessible.** Every figure and lab has a text alternative; maths is readable by screen readers through KaTeX; nothing relies on colour alone.
- **Durable.** Teaches ideas that will still be true in five years, and isolates fast-moving details (specific models, tools, versions, prices) in clearly marked "in practice" notes that are cheap to update. Frontier lessons are reviewed yearly.
- **Safe.** Security, red-teaming and adversarial lessons teach defence and evaluation; they do not provide working attacks against real systems.

## Writing in batches

Content is written in batches of about twelve lessons, normally one module or a contiguous run within a module, so that a batch's prerequisites are already merged. Suggested first batches, in order: mathematics modules 1-2 (they underpin the existing problems), then machine learning fundamentals modules 1-3, then deep learning foundations modules 1-2. Courses can proceed in parallel once their cross-course prerequisites exist. Each batch also adds any notation entries its lessons introduce and registers any labs it embeds that already exist.

## Changing the syllabus

The syllabus is a living plan. Changes go through review like code: keep slugs stable once a lesson is published (rename by adding a redirect, never by reusing a slug), keep prerequisites acyclic and earlier in order, and update roadmaps.md, labs.md and coverage.md when lessons are added, split or removed. Every file here is wrapped in Prettier range-ignore comments because Prettier rewrites underscores inside LaTeX; keep new content inside them and keep tables tidy by hand.

<!-- prettier-ignore-end -->
