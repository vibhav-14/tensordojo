# Production AI Systems

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Build in production · Slug: `production-ai-systems`

## Summary

How to build, ship and operate products on top of machine-learning models, especially large language models. The course covers the application stack around a model call, serving and scaling model-backed services, retrieval-augmented generation from embeddings and vector indexes to evaluation, agents and tool use, evaluation and monitoring, cost and latency engineering, reliability and failure modes, data pipelines and feedback loops, and safety, privacy and governance. A final module covers delivering AI systems inside customer organisations. Lessons are provider-neutral: they teach the patterns and the measurements, and use open tools in examples.

## Prerequisites

- `system-design-fundamentals`, modules 1-3 and 6 at least; later modules reference specific lessons.
- `transformers-and-language-models`, modules 1, 2 and 6.
- `machine-learning-fundamentals/classification-metrics` and `mathematics-for-machine-learning/confidence-intervals` for the evaluation module.

## Modules

1. The AI application stack (5 lessons)
2. Serving and scaling model-backed services (5)
3. Retrieval and RAG (9)
4. Agents and tool use (7)
5. Evaluation and monitoring (6)
6. Cost and latency engineering (4)
7. Reliability and failure modes (4)
8. Data pipelines and feedback loops (4)
9. Safety, privacy and governance (5)
10. Delivering AI with customers (2)

---

## Module 1: The AI application stack

Module slug: `ai-application-stack`. Goal: understand every layer between a user and a model.

#### 1.1 `ai-engineering-landscape` — Building on foundation models
- **Objective:** Define AI engineering as building products on top of pretrained models, map the stack from models to applications, and contrast it with traditional ML engineering.
- **Concepts:** foundation models as components; the AI application stack (models, inference, orchestration, retrieval, tools, evaluation, interface); differences from training-centric ML; where value and risk sit; roles on an AI product team.
- **Prerequisites:** `transformers-and-language-models/prompting-and-in-context-learning`
- **Practice:** none (orientation lesson)
- **Labs:** idea: a stack diagram whose layers link to lessons and show typical latency and cost shares
- **Notation:** none new
- **Length:** 15 min

#### 1.2 `anatomy-of-a-model-call` — Following a single request through the stack
- **Objective:** Trace a single model request from application code through tokenisation, the network, the inference server and back, and account for every millisecond and every token billed.
- **Concepts:** request construction (messages, roles, parameters); tokenisation and token counts; network and queueing time; prefill and decode time; streaming; usage accounting; error types and status codes.
- **Prerequisites:** `ai-engineering-landscape`, `transformers-and-language-models/tokenisation`
- **Practice:** new problem idea: `request-cost` (cost of a call from input and output tokens and per-token prices)
- **Labs:** `tokenizer-workbench` (cost mode)
- **Notation:** none new
- **Length:** 20 min

#### 1.3 `choosing-models` — Choosing models for a product
- **Objective:** Choose models by task quality, latency, cost, context length, modality, licence and deployment constraints, using your own evaluations rather than leaderboards alone.
- **Concepts:** open-weight versus hosted models; size and capability tiers; specialised versus general models; licence and data-use terms; latency and cost profiles; task-specific evaluation; re-evaluating as models change.
- **Prerequisites:** `anatomy-of-a-model-call`
- **Practice:** none
- **Labs:** `model-router-pareto`
- **Notation:** none new
- **Length:** 20 min

#### 1.4 `prompt-design-for-applications` — Prompt design for applications
- **Objective:** Write maintainable prompts for production: clear instructions, structure, examples and output formats, managed as versioned artefacts with tests.
- **Concepts:** system and user instructions; delimiting inputs; few-shot examples; output schemas; prompt templates and variables; prompt versioning; regression tests for prompts; avoiding brittle tricks.
- **Prerequisites:** `choosing-models`
- **Practice:** none
- **Labs:** idea: a prompt editor that shows the rendered prompt, token count and test-case results side by side
- **Notation:** none new
- **Length:** 20 min

#### 1.5 `context-engineering` — Curating the context window
- **Objective:** Decide what goes into a model's context window and in what order, including instructions, retrieved documents, tool results, memory and history, within a token budget.
- **Concepts:** context as a scarce resource; ordering and position effects; summarising and pruning history; selecting retrieved content; tool result formatting; context budgets per component; long-context degradation.
- **Prerequisites:** `prompt-design-for-applications`
- **Practice:** new problem idea: `fit-context` (choose snippets by score to fit a token budget)
- **Labs:** `tokenizer-workbench` (context budget mode)
- **Notation:** none new
- **Length:** 25 min

---

## Module 2: Serving and scaling model-backed services

Module slug: `serving-and-scaling`. Goal: run model-backed services that scale and degrade gracefully.

#### 2.1 `llm-serving-architecture` — Architecture of an LLM-backed service
- **Objective:** Design the service architecture around model calls, with API layer, orchestration, queues, model backends and storage, and separate synchronous chat paths from asynchronous jobs.
- **Concepts:** request flow; synchronous versus asynchronous model work; queues for long jobs; session and conversation storage; streaming through proxies; idempotency for model calls; where inference engines fit.
- **Prerequisites:** `context-engineering`, `system-design-fundamentals/timeouts-retries-and-idempotency`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 2.2 `self-hosting-versus-apis` — Self-hosting models versus hosted APIs
- **Objective:** Compare self-hosting open models with hosted APIs on cost, latency, control, privacy and operational burden, and compute the break-even traffic for self-hosting.
- **Concepts:** per-token pricing versus GPU-hours; utilisation and break-even; data residency and privacy; customisation and fine-tuning; operational skills required; hybrid strategies.
- **Prerequisites:** `llm-serving-architecture`, `inference-engineering/capacity-planning`
- **Practice:** new problem idea: `self-host-breakeven` (monthly tokens at which a GPU fleet beats API pricing)
- **Labs:** `capacity-estimator` (API versus GPU cost)
- **Notation:** none new
- **Length:** 20 min

#### 2.3 `model-gateways-and-routing` — Model gateways and routing
- **Objective:** Put a gateway in front of models to centralise authentication, quotas, logging and failover, and route requests between models by difficulty, cost and quality.
- **Concepts:** gateway responsibilities; unified APIs across providers; per-tenant quotas; logging and redaction; model routing by rules or learned classifiers; cascades from cheap to expensive models; quality-cost Pareto fronts.
- **Prerequisites:** `self-hosting-versus-apis`, `system-design-fundamentals/load-balancing`
- **Practice:** new problem idea: `cascade-route` (cost and accuracy of a two-model cascade at a confidence threshold)
- **Labs:** `model-router-pareto`
- **Notation:** none new
- **Length:** 25 min

#### 2.4 `streaming-and-perceived-latency` — Streaming and perceived latency
- **Objective:** Improve perceived responsiveness with token streaming, early partial results and progress indicators, and handle streaming through proxies, cancellations and structured outputs.
- **Concepts:** time to first token as the main UX metric; streaming protocols; proxy buffering pitfalls; client cancellation and server-side abort; streaming structured output; progressive disclosure in interfaces.
- **Prerequisites:** `model-gateways-and-routing`, `inference-engineering/latency-and-throughput-metrics`
- **Practice:** none
- **Labs:** idea: the same response shown buffered and streamed, with measured time to first visible word
- **Notation:** none new
- **Length:** 20 min

#### 2.5 `provider-limits-and-quotas` — Rate limits, quotas and multi-provider failover
- **Objective:** Work within provider rate limits and quotas with client-side limiting, queuing and backoff, and fail over between models or providers without breaking behaviour.
- **Concepts:** requests-per-minute and tokens-per-minute limits; client-side token buckets; priority queues; backoff on throttling; provider outages; behavioural differences across fallback models; testing failover.
- **Prerequisites:** `streaming-and-perceived-latency`, `system-design-fundamentals/rate-limiting`
- **Practice:** none
- **Labs:** `timeout-and-retry-designer` (provider throttling mode)
- **Notation:** RPM, TPM
- **Length:** 20 min

---

## Module 3: Retrieval and RAG

Module slug: `retrieval-and-rag`. Goal: ground model outputs in the right information.

#### 3.1 `embeddings-for-retrieval` — Representing text as search vectors
- **Objective:** Turn text and other data into vectors with embedding models, choose similarity measures, and understand what embedding spaces capture and miss.
- **Concepts:** embedding models and training objectives; dimensions and normalisation; cosine versus dot product; asymmetric query and document embeddings; domain mismatch; multilingual and multimodal embeddings; embedding versioning.
- **Prerequisites:** `provider-limits-and-quotas`, `deep-learning-foundations/self-supervised-learning`
- **Practice:** `cosine-similarity-matrix`
- **Labs:** `ann-index-explorer` (embedding space view)
- **Notation:** $\mathbf{e} = f(x)$, $s(q, d) = \cos(\mathbf{e}_q, \mathbf{e}_d)$
- **Length:** 25 min

#### 3.2 `document-processing-and-chunking` — Document processing and chunking
- **Objective:** Extract clean text and structure from PDFs, web pages and other formats, split documents into chunks that keep meaning intact, and check whether a corpus is ready for retrieval.
- **Concepts:** parsing PDFs, HTML and office documents; tables and images; layout and OCR issues; fixed-size, recursive and structure-aware chunking; overlap; metadata for filtering; readiness checks (extraction quality, duplicates, coverage).
- **Prerequisites:** `embeddings-for-retrieval`
- **Practice:** new problem idea: `chunk-text` (split tokens into overlapping chunks with boundaries at sentence ends)
- **Labs:** `chunking-and-retrieval`
- **Notation:** none new
- **Length:** 25 min

#### 3.3 `vector-indexes` — Approximate nearest-neighbour indexes
- **Objective:** Explain why exact search does not scale and how graph-based, inverted-file and tree-based indexes find near neighbours fast, and tune their recall-latency trade-off.
- **Concepts:** exact search cost; recall at k; navigable small-world graphs and hierarchical layers; inverted-file indexes with clustering; search parameters (candidate lists, probes); build time and memory; updates and deletions.
- **Prerequisites:** `document-processing-and-chunking`, `machine-learning-fundamentals/k-means`
- **Practice:** new problem idea: `recall-at-k` (recall of approximate results against exact neighbours)
- **Labs:** `ann-index-explorer`
- **Notation:** recall@$k$, $M$, efSearch, nprobe
- **Length:** 30 min

#### 3.4 `vector-compression` — Shrinking vector indexes
- **Objective:** Shrink vector indexes with scalar, product and binary quantisation and dimensionality reduction, and rescore candidates to recover accuracy.
- **Concepts:** memory cost of float vectors; scalar quantisation to int8; product quantisation with sub-space codebooks; binary quantisation and Hamming distance; reduced-dimension embeddings; two-stage search with rescoring.
- **Prerequisites:** `vector-indexes`, `inference-engineering/weight-quantisation`
- **Practice:** new problem idea: `product-quantize` (encode vectors with given sub-space codebooks)
- **Labs:** `ann-index-explorer` (compression mode)
- **Notation:** PQ, $m$ sub-spaces
- **Length:** 25 min

#### 3.5 `vector-databases` — Vector databases and storage choices
- **Objective:** Choose between vector extensions to existing databases, dedicated vector databases and libraries, based on workload, filtering needs and scale, and understand how a vector database executes a query.
- **Concepts:** storage options matched to workload; metadata filtering (pre-, post- and in-filtering); query execution from embedding to result; sharding and replication of indexes; freshness and updates; multi-tenancy; cost.
- **Prerequisites:** `vector-compression`, `system-design-fundamentals/choosing-a-data-store`
- **Practice:** none
- **Labs:** idea: a filtered vector query traced through index search and filter stages, comparing filtering strategies
- **Notation:** none new
- **Length:** 25 min

#### 3.6 `hybrid-search-and-reranking` — Hybrid search and reranking
- **Objective:** Combine keyword and vector retrieval, fuse their rankings, and improve precision with cross-encoder or model-based rerankers.
- **Concepts:** strengths of lexical and semantic retrieval; reciprocal rank fusion; score normalisation; cross-encoders versus bi-encoders; reranking cost; late-interaction models in outline.
- **Prerequisites:** `vector-databases`, `system-design-fundamentals/relevance-ranking`
- **Practice:** new problem idea: `reciprocal-rank-fusion` (fuse several ranked lists)
- **Labs:** `chunking-and-retrieval` (hybrid mode)
- **Notation:** $\operatorname{RRF}(d) = \sum_r\frac{1}{k + \operatorname{rank}_r(d)}$
- **Length:** 25 min

#### 3.7 `rag-pipeline-design` — Designing a RAG pipeline
- **Objective:** Assemble retrieval, context construction and generation into a retrieval-augmented system with citations, and decide when retrieval should run.
- **Concepts:** indexing and query pipelines; query rewriting; retrieval depth; context assembly and deduplication; grounding instructions; citations; refusing when evidence is missing; freshness and access control in retrieval.
- **Prerequisites:** `hybrid-search-and-reranking`
- **Practice:** none
- **Labs:** `chunking-and-retrieval` (end-to-end mode)
- **Notation:** none new
- **Length:** 30 min

#### 3.8 `evaluating-rag` — Evaluating retrieval and RAG
- **Objective:** Evaluate retrieval with recall and ranking metrics and generation with faithfulness and answer quality, and localise failures to the right pipeline stage.
- **Concepts:** labelled query sets; retrieval metrics (recall at k, MRR, NDCG); context relevance; faithfulness and groundedness; answer correctness; component-wise error analysis; regression suites.
- **Prerequisites:** `rag-pipeline-design`, `system-design-fundamentals/query-processing-and-relevance`
- **Practice:** new problem idea: `recall-at-k` shared with the vector indexes lesson
- **Labs:** `eval-confidence`
- **Notation:** none new
- **Length:** 25 min

#### 3.9 `advanced-rag` — Advanced retrieval patterns
- **Objective:** Extend basic RAG with multi-step and agentic retrieval, structured and graph-based knowledge, long-context alternatives and retrieval over tables and code.
- **Concepts:** iterative and multi-hop retrieval; retrieval as a tool; knowledge graphs and entity linking; text-to-query over structured data; parent-child and hierarchical chunks; long-context versus retrieval trade-offs.
- **Prerequisites:** `evaluating-rag`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

---

## Module 4: Agents and tool use

Module slug: `agents-and-tools`. Goal: build systems where models take actions safely and effectively.

#### 4.1 `tool-calling` — Tool calling
- **Objective:** Let a model call functions by describing tools with schemas, parse and validate the calls, execute them and return results, and design tools that models use well.
- **Concepts:** tool schemas; the model's choice to call a tool; argument validation; executing and returning results; parallel tool calls; tool design (names, descriptions, granularity, errors); permissions per tool.
- **Prerequisites:** `advanced-rag`, `transformers-and-language-models/constrained-decoding`
- **Practice:** none
- **Labs:** `agent-trace-viewer` (single tool call)
- **Notation:** none new
- **Length:** 25 min

#### 4.2 `the-agent-loop` — Agents as observe-decide-act loops
- **Objective:** Implement an agent as a loop of model reasoning, tool calls and observations until a stop condition, with budgets, step limits and human checkpoints.
- **Concepts:** observe-think-act loops; stop conditions; step, time and cost budgets; error recovery; human-in-the-loop approvals; logging full traces; when a fixed workflow beats an agent.
- **Prerequisites:** `tool-calling`
- **Practice:** none
- **Labs:** `agent-trace-viewer`
- **Notation:** none new
- **Length:** 25 min

#### 4.3 `model-context-protocol` — Standard tool and context protocols
- **Objective:** Connect agents to tools and data sources through a standard client-server protocol for tools, resources and prompts, and build a small server.
- **Concepts:** client-host-server roles; tools, resources and prompts as primitives; transports; capability negotiation; authentication and authorisation; security risks of third-party servers.
- **Prerequisites:** `the-agent-loop`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 4.4 `agent-memory` — Memory for agents
- **Objective:** Give agents short-term and long-term memory with conversation summaries, retrieved notes and structured profiles, and decide what to remember and forget.
- **Concepts:** working memory in context; summarisation of history; long-term memory stores; retrieval of memories; writing policies and consolidation; user control and privacy; memory corruption and drift.
- **Prerequisites:** `model-context-protocol`, `rag-pipeline-design`
- **Practice:** none
- **Labs:** idea: a memory workbench where the learner sets write and retrieval policies and sees which facts an agent recalls later
- **Notation:** none new
- **Length:** 25 min

#### 4.5 `planning-and-verification` — Planning and verifiable plans
- **Objective:** Make agents plan before acting, express plans in a checkable form, verify steps and outcomes, and recover from failed steps.
- **Concepts:** plan-then-execute; plan representations (lists, graphs, code); pre-conditions and post-conditions; verifiers and tests as checks; replanning on failure; reflection loops and their limits.
- **Prerequisites:** `agent-memory`, `transformers-and-language-models/reasoning-models`
- **Practice:** none
- **Labs:** `agent-trace-viewer` (plan view)
- **Notation:** none new
- **Length:** 25 min

#### 4.6 `multi-agent-systems` — Multi-agent systems
- **Objective:** Decide when splitting work across several agents helps, and design orchestrator-worker and peer patterns with clear interfaces, shared state and cost control.
- **Concepts:** orchestrator-worker patterns; parallel sub-agents; handoffs and interfaces; shared state and conflicts; cost and latency multiplication; evaluation of multi-agent systems; failure cascades.
- **Prerequisites:** `planning-and-verification`
- **Practice:** none
- **Labs:** `agent-trace-viewer` (multi-agent mode)
- **Notation:** none new
- **Length:** 25 min

#### 4.7 `agent-harnesses-and-sandboxes` — Agent harnesses and sandboxes
- **Objective:** Build the harness around an agent: execution sandboxes, file and network permissions, computer and browser control, checkpoints and observability, so agents act safely in real environments.
- **Concepts:** harness responsibilities; sandboxed code execution; least-privilege permissions; network egress controls; computer-use and browser agents; checkpoints and rollback; approval prompts; audit logs.
- **Prerequisites:** `multi-agent-systems`
- **Practice:** none
- **Labs:** `prompt-injection-sandbox` (agent permissions mode)
- **Notation:** none new
- **Length:** 30 min

---

## Module 5: Evaluation and monitoring

Module slug: `evaluation-and-monitoring`. Goal: know whether an AI system works and notice when it stops working.

#### 5.1 `evaluation-strategy` — An evaluation strategy for AI products
- **Objective:** Define what "good" means for an AI feature, choose evaluation methods at each stage from development to production, and make evaluation a release gate.
- **Concepts:** product success criteria; task-level metrics; offline evaluation suites; human review; online metrics; evaluation-driven development; release gates and regression budgets.
- **Prerequisites:** `agent-harnesses-and-sandboxes`, `machine-learning-fundamentals/classification-metrics`
- **Practice:** `accuracy-score`
- **Labs:** none
- **Notation:** none new
- **Length:** 20 min

#### 5.2 `building-eval-sets` — Building evaluation datasets
- **Objective:** Build evaluation sets from real usage, expert examples and targeted synthetic cases, with clear grading criteria, and size them for the precision you need.
- **Concepts:** sampling from production traffic; coverage of edge cases; labelling guidelines and agreement; synthetic adversarial cases; grading rubrics; dataset versioning; sample size for confidence.
- **Prerequisites:** `evaluation-strategy`, `mathematics-for-machine-learning/confidence-intervals`
- **Practice:** new problem idea: `cohens-kappa` (inter-annotator agreement from two label lists)
- **Labs:** `eval-confidence`
- **Notation:** $\kappa$
- **Length:** 25 min

#### 5.3 `model-graded-evaluation` — Model-graded evaluation
- **Objective:** Use models as graders with rubrics and reference answers, validate them against human labels, and control for their known biases.
- **Concepts:** rubric-based grading; pairwise versus absolute grading; reference-guided grading; position and verbosity bias; self-preference; calibrating graders against human labels; cost of grading.
- **Prerequisites:** `building-eval-sets`
- **Practice:** none
- **Labs:** idea: a set of responses graded by a rubric with toggles revealing position bias when order is swapped
- **Notation:** none new
- **Length:** 20 min

#### 5.4 `online-evaluation` — Online evaluation and experiments
- **Objective:** Evaluate changes with live traffic using implicit and explicit feedback, A/B tests and shadow deployments, and interpret noisy online signals.
- **Concepts:** explicit feedback (ratings) and implicit signals (edits, retries, abandonment); A/B testing for AI features; shadow and canary deployments; novelty effects; guardrail metrics; sample size and duration.
- **Prerequisites:** `model-graded-evaluation`, `mathematics-for-machine-learning/comparing-models`
- **Practice:** none
- **Labs:** `eval-confidence` (A/B mode)
- **Notation:** none new
- **Length:** 25 min

#### 5.5 `llm-observability` — Observability for LLM applications
- **Objective:** Trace every model call, retrieval and tool step with inputs, outputs, tokens, latency and cost, and use traces for debugging, evaluation and cost attribution.
- **Concepts:** spans for model, retrieval and tool steps; prompt and response logging with redaction; token and cost metrics; latency breakdowns; sampling of traces; linking feedback to traces; dashboards per feature and tenant.
- **Prerequisites:** `online-evaluation`, `system-design-fundamentals/observability`
- **Practice:** none
- **Labs:** `agent-trace-viewer` (cost and latency columns)
- **Notation:** none new
- **Length:** 20 min

#### 5.6 `drift-and-regressions` — Drift, regressions and model updates
- **Objective:** Detect input drift, quality regressions and behaviour changes from model or prompt updates, and run safe migrations to new model versions.
- **Concepts:** input distribution drift; embedding-based drift detection; quality monitoring on sampled traffic; silent provider model updates; pinning versions; migration evaluation; rollback plans.
- **Prerequisites:** `llm-observability`
- **Practice:** new problem idea: `population-stability-index` (PSI between two binned distributions)
- **Labs:** none
- **Notation:** PSI
- **Length:** 20 min

---

## Module 6: Cost and latency engineering

Module slug: `cost-and-latency`. Goal: deliver quality at a sustainable cost and speed.

#### 6.1 `token-economics` — Token economics
- **Objective:** Model the cost of an AI feature per request, per user and per month from token counts and prices, find the biggest cost drivers, and set budgets.
- **Concepts:** input versus output token pricing; context growth in conversations; retrieval and tool overheads; agent step multiplication; per-feature cost attribution; unit economics; budgets and alerts.
- **Prerequisites:** `drift-and-regressions`
- **Practice:** new problem idea: `conversation-cost` (cumulative cost of a multi-turn chat that resends history)
- **Labs:** `model-router-pareto` (cost model)
- **Notation:** none new
- **Length:** 20 min

#### 6.2 `caching-for-llm-apps` — Caching for LLM applications
- **Objective:** Reduce cost and latency with prompt-prefix caching, exact response caching and semantic caching, and avoid serving stale or wrong cached answers.
- **Concepts:** provider and engine prefix caching; structuring prompts for cache hits; exact-match response caches; semantic caches with similarity thresholds; invalidation; personalisation and privacy in caches.
- **Prerequisites:** `token-economics`, `system-design-fundamentals/cache-consistency-and-stampedes`
- **Practice:** none
- **Labs:** `cache-simulator` (semantic cache threshold)
- **Notation:** none new
- **Length:** 20 min

#### 6.3 `latency-engineering` — Latency engineering for AI applications
- **Objective:** Cut end-to-end latency with smaller or routed models, parallel calls, speculative execution, shorter outputs and streaming, guided by a latency budget per stage.
- **Concepts:** latency budgets; critical path analysis; parallelising independent calls; output length control; smaller models for sub-tasks; precomputation; speculative and early execution.
- **Prerequisites:** `caching-for-llm-apps`
- **Practice:** none
- **Labs:** idea: a pipeline Gantt chart where the learner parallelises and swaps steps to meet a latency budget
- **Notation:** none new
- **Length:** 20 min

#### 6.4 `batch-and-offline-inference` — Batch and offline inference
- **Objective:** Process large volumes of model work offline with batch interfaces and self-hosted batch jobs, trading latency for lower cost and higher throughput.
- **Concepts:** batch APIs and discounts; job orchestration; throughput-optimised engine settings; checkpointing progress; retries and partial failures; data pipelines around batch inference.
- **Prerequisites:** `latency-engineering`, `system-design-fundamentals/job-scheduling-and-work-queues`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 20 min

---

## Module 7: Reliability and failure modes

Module slug: `ai-reliability`. Goal: anticipate how AI systems fail and contain the damage.

#### 7.1 `failure-modes-of-ai-systems` — How AI systems fail
- **Objective:** Catalogue the failure modes of model-backed systems, including hallucination, instruction drift, format errors, refusals, tool misuse, retrieval misses and non-determinism, and match each to detection and mitigation.
- **Concepts:** hallucination and unsupported claims; format and schema violations; over- and under-refusal; tool misuse and loops; retrieval failures; non-determinism; long-tail inputs; compounding errors in multi-step systems.
- **Prerequisites:** `batch-and-offline-inference`
- **Practice:** none
- **Labs:** idea: a gallery of failing traces that the learner classifies by failure mode
- **Notation:** none new
- **Length:** 20 min

#### 7.2 `guardrails-and-validation` — Guardrails and output validation
- **Objective:** Validate inputs and outputs with schemas, rules and classifier checks, repair or retry invalid outputs, and avoid guardrails that hurt usefulness more than they help.
- **Concepts:** schema validation and repair; constrained decoding; content classifiers; policy checks; grounding checks against sources; retry with feedback; measuring false positives of guardrails.
- **Prerequisites:** `failure-modes-of-ai-systems`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 20 min

#### 7.3 `fallbacks-and-degradation` — Fallbacks and graceful degradation
- **Objective:** Design fallbacks for model and provider failures, timeouts and low-confidence outputs, so the product degrades gracefully instead of failing.
- **Concepts:** timeouts per step; fallback models; cached and default responses; confidence thresholds and abstention; human escalation; partial results; communicating degraded modes to users.
- **Prerequisites:** `guardrails-and-validation`, `system-design-fundamentals/load-shedding-and-circuit-breakers`
- **Practice:** none
- **Labs:** `timeout-and-retry-designer`
- **Notation:** none new
- **Length:** 20 min

#### 7.4 `testing-ai-systems` — Testing AI systems
- **Objective:** Test model-backed software with deterministic unit tests around model calls, recorded fixtures, property checks and evaluation suites in continuous integration.
- **Concepts:** separating deterministic code from model calls; mocking and recorded responses; property-based checks on outputs; snapshot tests and their brittleness; evaluation suites in CI with thresholds; testing agents in sandboxes.
- **Prerequisites:** `fallbacks-and-degradation`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

---

## Module 8: Data pipelines and feedback loops

Module slug: `data-and-feedback`. Goal: use data from the product to make the system better over time.

#### 8.1 `data-pipelines-for-ai` — Data pipelines for AI systems
- **Objective:** Build pipelines that collect, clean, label and version data for retrieval indexes, evaluation sets and fine-tuning, with lineage and access control.
- **Concepts:** ingestion and change capture; cleaning and deduplication; labelling workflows; dataset versioning and lineage; index refresh pipelines; data contracts; access control and consent.
- **Prerequisites:** `testing-ai-systems`, `system-design-fundamentals/queues-and-streams`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 8.2 `feedback-loops` — Feedback loops and data flywheels
- **Objective:** Turn user interactions into improvements through feedback collection, error analysis and targeted fixes, while avoiding feedback loops that amplify bias or degrade quality.
- **Concepts:** collecting explicit and implicit feedback; error analysis cadence; prioritising fixes; flywheels from usage to data to model; selection bias in feedback; degenerate loops and model collapse risks.
- **Prerequisites:** `data-pipelines-for-ai`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 20 min

#### 8.3 `synthetic-data` — Synthetic data
- **Objective:** Generate synthetic examples for evaluation and training with models, control their diversity and quality, and avoid contamination and collapse.
- **Concepts:** generation from seeds and personas; diversity controls; filtering and verification; synthetic preference data; contamination of evaluation sets; distribution mismatch; mixing synthetic and real data.
- **Prerequisites:** `feedback-loops`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 20 min

#### 8.4 `fine-tuning-in-production` — Fine-tuning in a production system
- **Objective:** Decide when fine-tuning is worth operating, build a repeatable train-evaluate-deploy pipeline for fine-tuned models, and manage their lifecycle as base models change.
- **Concepts:** criteria for fine-tuning in production; training pipelines; evaluation gates; adapter-based deployment; version management; re-tuning on base model upgrades; cost of ownership.
- **Prerequisites:** `synthetic-data`, `transformers-and-language-models/fine-tuning-recipes`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 20 min

---

## Module 9: Safety, privacy and governance

Module slug: `safety-privacy-governance`. Goal: ship AI systems that are secure, respect privacy and meet obligations.

#### 9.1 `prompt-injection-and-ai-security` — Prompt injection and AI security
- **Objective:** Understand prompt injection, data exfiltration and tool abuse in AI applications, and design layered defences based on privilege separation rather than prompt wording alone.
- **Concepts:** direct and indirect prompt injection; untrusted content in context; data exfiltration channels (links, tool calls); tool and agent abuse; privilege separation and least privilege; human confirmation for sensitive actions; supply-chain risks for models and plugins; security testing.
- **Prerequisites:** `fine-tuning-in-production`, `system-design-fundamentals/security-privacy-and-multitenancy`
- **Practice:** none
- **Labs:** `prompt-injection-sandbox`
- **Notation:** none new
- **Length:** 30 min

#### 9.2 `red-teaming` — Red-teaming AI systems
- **Objective:** Plan and run red-team exercises against an AI product, combining manual and automated attacks, and turn findings into fixes and regression tests.
- **Concepts:** threat modelling for AI features; manual adversarial testing; automated attack generation; jailbreak categories; harmful-output evaluation; prioritising findings; regression suites from findings.
- **Prerequisites:** `prompt-injection-and-ai-security`
- **Practice:** none
- **Labs:** `prompt-injection-sandbox` (red-team scoring mode)
- **Notation:** none new
- **Length:** 25 min

#### 9.3 `privacy-and-sensitive-data` — Privacy and sensitive data
- **Objective:** Handle personal and confidential data in AI systems through minimisation, redaction, access control, retention limits and provider data terms.
- **Concepts:** personal data in prompts, logs and indexes; detection and redaction; access control in retrieval; retention and deletion across caches and logs; provider data-use terms; training-data leakage and memorisation; regional data residency.
- **Prerequisites:** `red-teaming`
- **Practice:** new problem idea: `redact-emails` (mask email addresses and phone numbers in text)
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 9.4 `governance-and-compliance` — Governance, documentation and regulation
- **Objective:** Document AI systems with model and system cards, risk assessments and audit trails, and understand how major AI regulations classify and constrain systems.
- **Concepts:** model and system cards; risk assessment and classification; human oversight requirements; audit logging; incident reporting; regulatory frameworks by region in outline; internal review processes.
- **Prerequisites:** `privacy-and-sensitive-data`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 9.5 `responsible-deployment` — Fairness and responsible deployment
- **Objective:** Measure and mitigate unfair performance differences across user groups, communicate system limitations honestly, and design for appropriate reliance.
- **Concepts:** group fairness metrics; disaggregated evaluation; sources of bias (data, labels, deployment); mitigation options; transparency and disclosure; over-reliance and automation bias; accessibility.
- **Prerequisites:** `governance-and-compliance`, `machine-learning-fundamentals/classification-metrics`
- **Practice:** `accuracy-score` (per-group variant); new problem idea: `group-metrics` (accuracy and true-positive rate per group and the largest gap)
- **Labs:** `threshold-and-roc` (per-group thresholds)
- **Notation:** none new
- **Length:** 25 min

---

## Module 10: Delivering AI with customers

Module slug: `delivering-ai`. Goal: take AI systems from prototype to production inside a customer's organisation.

#### 10.1 `scoping-ai-projects` — Scoping AI projects with customers
- **Objective:** Work with a customer to find high-value, feasible AI use cases, define success metrics and evaluation data up front, and plan a staged path from prototype to production.
- **Concepts:** discovery interviews; use-case prioritisation by value and feasibility; data and integration audits; success metrics and baselines; prototype scope; stakeholder management; change management for users.
- **Prerequisites:** `responsible-deployment`
- **Practice:** none
- **Labs:** idea: a value-feasibility matrix where the learner places candidate use cases and sees a recommended first project
- **Notation:** none new
- **Length:** 20 min

#### 10.2 `deploying-in-customer-environments` — Deploying in customer environments
- **Objective:** Deploy AI systems into customer infrastructure and workflows, handling security reviews, integration with existing systems, on-premises or private-cloud constraints and handover.
- **Concepts:** security and procurement reviews; integration with identity, data and workflow systems; private networking and on-premises models; observability in someone else's environment; documentation and runbooks; training users; handover and support.
- **Prerequisites:** `scoping-ai-projects`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

<!-- prettier-ignore-end -->
