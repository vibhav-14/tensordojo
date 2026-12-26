# Coverage

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

This document records how complete the TensorDojo syllabus is and how that was checked.

## Summary

| Section | Courses | Modules | Lessons | Hours (approx.) |
| --- | --- | --- | --- | --- |
| Learn | 8 | 64 | 375 | 154 |
| Build in production | 3 | 30 | 153 | 70 |
| Robotics and autonomous systems | 5 | 34 | 172 | 85 |
| **Total** | **16** | **128** | **700** | **309** |

Robotics Foundations is counted under Learn until the robotics section exists in the platform; the robotics row counts the five courses added after it.

Alongside the lessons, the syllabus plans 60 new interactive labs (plus 3 existing visualisations), 8 roadmaps, a notation library of 24 categories with 32 decoded formulas, and 390 ideas for new practice problems. Twelve existing practice problems are linked from 93 lessons. The five new robotics courses add 133 live 3-D simulations, one named by every lesson of those courses, built from 14 shared scenes and 5 small standalone ones.

## Coverage review

The goal set for Phase C is that TensorDojo's study section is the most complete free ML curriculum available. To test the syllabus against that goal, a coverage review was carried out against the major paid ML-learning curricula, including their premium tiers as far as their public course indexes describe them, across mathematics for ML, AI research and paper reading, deep learning and language models, AI engineering, inference engineering, robotics, and system design.

How the review was done:

1. The public index pages of those curricula were read for topic coverage only. No lesson text, examples, exercises, diagrams, lab designs or course structure were copied, and no paywalled material was accessed.
2. Each covered topic was written down as a short neutral phrase in our own words, forming an internal checklist of about 440 topics. The checklist is kept outside the repository because it exists only to audit coverage.
3. Every checklist topic was mapped to the TensorDojo lessons that teach it. Topics that the syllabus does not teach were listed with the reason.
4. The syllabus was then extended with what a strong curriculum needs beyond that checklist: a full classical machine learning course, a reinforcement learning course, generative models up to diffusion and flow matching, statistics and experimental design, information theory, numerical stability, interpretability, evaluation methodology, robot learning, ML engineering and MLOps, and safety, privacy and governance for AI products.

Result: every checklist topic is covered by at least one lesson, except for the deliberate exclusions below.

### Deliberate exclusions

- **Framework-specific API tours.** Lessons teach concepts framework-neutrally, with one framework in code examples. A lesson-by-lesson tour of a second framework's APIs (its legacy high-level and estimator APIs, for instance) is not repeated; the ideas behind those lessons (layer and model APIs, input pipelines, checkpoints, transfer learning, style transfer, adversarial examples and so on) are all covered.
- **Vendor- and company-specific material.** Named commercial tools, cloud products and company architectures are not lesson topics. The underlying practices and patterns are taught, and case studies are described from public sources as engineering problems.
- **Non-ML productivity tools.** Utilities unrelated to learning ML (for example task planners) are out of scope.
- **Editorial streams.** A daily paper digest and a blog are excluded from Phase C by product decision, because they need a steady editorial stream rather than a build. The research-methods course teaches learners to follow research themselves.
- **Metered AI features.** Labs that call paid models are excluded because TensorDojo is free; every lab runs locally, and model behaviour in labs is precomputed or scripted.

## Lessons per course and module

### Learn

#### Mathematics for Machine Learning (`mathematics-for-machine-learning`): 127 lessons

| Module | Lessons |
| --- | --- |
| 1. The language of mathematics | 16 |
| 2. Arrays of numbers: vectors, matrices and tensors | 11 |
| 3. Linear systems and transformations | 8 |
| 4. Vector spaces and rank | 7 |
| 5. Inner products, orthogonality and least squares | 7 |
| 6. Eigenvalues and spectral structure | 8 |
| 7. Matrix decompositions and numerical linear algebra | 8 |
| 8. Calculus of one variable | 8 |
| 9. Multivariable calculus and automatic differentiation | 10 |
| 10. Optimisation | 10 |
| 11. Probability and random variables | 18 |
| 12. Statistics and inference | 9 |
| 13. Information theory | 7 |

#### Machine Learning Fundamentals (`machine-learning-fundamentals`): 32 lessons

| Module | Lessons |
| --- | --- |
| 1. The learning problem | 6 |
| 2. Regression | 4 |
| 3. Classification | 9 |
| 4. Evaluation and model selection | 6 |
| 5. Unsupervised learning | 5 |
| 6. Beyond independent examples | 2 |

#### Deep Learning Foundations (`deep-learning-foundations`): 44 lessons

| Module | Lessons |
| --- | --- |
| 1. Tensors and frameworks | 7 |
| 2. Building networks by hand | 7 |
| 3. Making training work | 7 |
| 4. Convolutional networks and vision | 8 |
| 5. Sequence models | 5 |
| 6. Generative models | 8 |
| 7. Representation learning beyond supervision | 2 |

#### Transformers and Language Models (`transformers-and-language-models`): 45 lessons

| Module | Lessons |
| --- | --- |
| 1. Text as data | 4 |
| 2. Attention in depth | 6 |
| 3. Assembling the transformer | 5 |
| 4. Pretraining at scale | 7 |
| 5. Modern architectures | 7 |
| 6. Generation | 3 |
| 7. Adaptation and alignment | 8 |
| 8. Beyond text | 3 |
| 9. Understanding and evaluating models | 2 |

#### Reinforcement Learning (`reinforcement-learning`): 19 lessons

| Module | Lessons |
| --- | --- |
| 1. Foundations of sequential decisions | 5 |
| 2. Learning from experience | 4 |
| 3. Reinforcement learning with neural networks | 7 |
| 4. Reinforcement learning for language models | 3 |

#### AI Research Methods (`ai-research-methods`): 30 lessons

| Module | Lessons |
| --- | --- |
| 1. Reading papers | 5 |
| 2. Decoding the mathematics of papers | 6 |
| 3. Designing experiments | 6 |
| 4. Reproducing results | 3 |
| 5. Writing and sharing research | 3 |
| 6. The research frontier | 7 |

#### Inference Engineering (`inference-engineering`): 50 lessons

| Module | Lessons |
| --- | --- |
| 1. Orientation and hardware | 5 |
| 2. Running a first model | 4 |
| 3. Inside generation | 5 |
| 4. Measuring and profiling | 6 |
| 5. Making one request cheaper | 5 |
| 6. Kernels | 4 |
| 7. Decoding acceleration | 2 |
| 8. Serving many requests at once | 4 |
| 9. Multi-GPU and distributed inference | 5 |
| 10. Serving runtimes | 3 |
| 11. Production inference | 5 |
| 12. Capstone | 2 |

#### Robotics Foundations (`robotics-foundations`): 28 lessons

| Module | Lessons |
| --- | --- |
| 1. Robots and space | 3 |
| 2. Kinematics | 4 |
| 3. Actuation, dynamics and control | 5 |
| 4. Perception and state estimation | 5 |
| 5. Motion planning | 4 |
| 6. Robot learning | 4 |
| 7. Building a robot | 3 |

### Build in production

#### System Design Fundamentals (`system-design-fundamentals`): 84 lessons

| Module | Lessons |
| --- | --- |
| 1. Approaching a design | 5 |
| 2. Servers, networks and APIs | 5 |
| 3. Resilient request paths | 5 |
| 4. Caching | 3 |
| 5. Background work, queues and logs | 4 |
| 6. Relational data | 8 |
| 7. Beyond relational storage | 6 |
| 8. Agreement and coordination across machines | 6 |
| 9. How databases lay data on disk | 5 |
| 10. Running systems in production | 5 |
| 11. Keyword search | 5 |
| 12. Analytics and probabilistic data structures | 3 |
| 13. Domain patterns | 5 |
| 14. Design builds | 14 |
| 15. Case studies | 5 |

#### Production AI Systems (`production-ai-systems`): 51 lessons

| Module | Lessons |
| --- | --- |
| 1. The AI application stack | 5 |
| 2. Serving and scaling model-backed services | 5 |
| 3. Retrieval and RAG | 9 |
| 4. Agents and tool use | 7 |
| 5. Evaluation and monitoring | 6 |
| 6. Cost and latency engineering | 4 |
| 7. Reliability and failure modes | 4 |
| 8. Data pipelines and feedback loops | 4 |
| 9. Safety, privacy and governance | 5 |
| 10. Delivering AI with customers | 2 |

#### ML Engineering and MLOps (`ml-engineering-and-mlops`): 18 lessons

| Module | Lessons |
| --- | --- |
| 1. Engineering foundations | 4 |
| 2. Data, pipelines and experiments | 4 |
| 3. Packaging and delivery | 4 |
| 4. Orchestration and operations | 5 |
| 5. Capstone | 1 |

### Robotics and autonomous systems

#### Sensors and Calibration (`sensors-and-calibration`): 33 lessons

| Module | Lessons |
| --- | --- |
| 1. Sensor models and noise | 6 |
| 2. Inertial and magnetic sensors | 6 |
| 3. Altitude and global position | 4 |
| 4. Cameras | 6 |
| 5. Extrinsic and kinematic calibration | 6 |
| 6. Time and validation | 5 |

#### State Estimation and Sensor Fusion (`state-estimation-and-sensor-fusion`): 37 lessons

| Module | Lessons |
| --- | --- |
| 1. Probabilistic state estimation | 5 |
| 2. Kalman filters | 6 |
| 3. Nonlinear filters and fusion architectures | 7 |
| 4. Attitude estimation | 3 |
| 5. Particle filters | 4 |
| 6. Factor graphs and smoothing | 5 |
| 7. Visual-inertial odometry and SLAM | 7 |

#### Aerial Robotics: Drones (`aerial-robotics-drones`): 32 lessons

| Module | Lessons |
| --- | --- |
| 1. Multirotor fundamentals | 4 |
| 2. Propulsion and power | 4 |
| 3. The flight controller | 5 |
| 4. Flight control and tuning | 6 |
| 5. Trajectories and missions | 3 |
| 6. Safe operations | 6 |
| 7. Simulation, testing and flight logs | 4 |

#### Safety-Critical and Defence-Relevant Autonomy (`safety-critical-autonomy`): 35 lessons

| Module | Lessons |
| --- | --- |
| 1. System safety engineering | 6 |
| 2. Runtime assurance | 4 |
| 3. Verification and validation of ML components | 5 |
| 4. Robustness and adversarial defence | 4 |
| 5. Security of robotic systems | 6 |
| 6. Assurance frameworks and testing | 4 |
| 7. Humans, ethics and law | 6 |

#### Machine Learning for Robots (`machine-learning-for-robots`): 35 lessons

| Module | Lessons |
| --- | --- |
| 1. The robot learning problem | 4 |
| 2. Perception for manipulation and navigation | 5 |
| 3. Imitation learning | 6 |
| 4. Reinforcement learning and learned dynamics | 6 |
| 5. Sim-to-real transfer | 5 |
| 6. Vision-language-action models | 4 |
| 7. Evaluating and deploying robot policies | 5 |

<!-- prettier-ignore-end -->
