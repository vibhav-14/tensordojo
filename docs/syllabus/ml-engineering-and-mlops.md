# ML Engineering and MLOps

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Build in production · Slug: `ml-engineering-and-mlops`

## Summary

The engineering practices that take a model from a notebook to a maintained production service: project structure, version control, testing, data and model versioning, reproducible pipelines, experiment tracking, data validation, containers, model APIs, continuous integration and delivery, container orchestration, monitoring and retraining. The course is built around one project that grows lesson by lesson and ends as a complete, monitored, automatically deployed ML service. Tools are named as examples; every lesson teaches the practice first so it transfers to other tools.

## Prerequisites

- `machine-learning-fundamentals`, modules 1-4.
- Comfortable with Python and the command line.
- `system-design-fundamentals/apis-and-service-communication` and `system-design-fundamentals/observability` are referenced in later modules.

## Modules

1. Engineering foundations (4 lessons)
2. Data, pipelines and experiments (4)
3. Packaging and delivery (4)
4. Orchestration and operations (5)
5. Capstone (1)

---

## Module 1: Engineering foundations

Module slug: `engineering-foundations`. Goal: structure ML work like maintainable software.

#### 1.1 `what-is-mlops` — What MLOps is and why it exists
- **Objective:** Describe the lifecycle of an ML system from data to monitoring, the ways ML systems accrue technical debt, and the maturity levels of ML operations.
- **Concepts:** ML lifecycle stages; differences from traditional software (data dependencies, silent failures, retraining); hidden technical debt; maturity levels from manual to automated; roles and handoffs.
- **Prerequisites:** `machine-learning-fundamentals/evaluation-pitfalls`
- **Practice:** none (orientation lesson)
- **Labs:** idea: a lifecycle diagram where each stage links to the lesson that automates it
- **Notation:** none new
- **Length:** 15 min

#### 1.2 `version-control-for-ml` — Version control for ML projects
- **Objective:** Use git and a hosting service effectively for ML work: branching, reviews, ignoring data and artefacts, and keeping notebooks reviewable.
- **Concepts:** commits, branches and merges; pull requests and code review; ignore rules for data, checkpoints and secrets; large files; notebook diffs and conversion to scripts; tagging releases.
- **Prerequisites:** `what-is-mlops`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 1.3 `python-project-structure` — Structuring an ML codebase
- **Objective:** Organise an ML project as a package with clear modules for data, features, models and evaluation, using object-oriented design, configuration files and dependency management.
- **Concepts:** package layout; separating library code from scripts and notebooks; classes for pipeline components; configuration with files and overrides; dependency pinning and environments; logging; command-line entry points.
- **Prerequisites:** `version-control-for-ml`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 1.4 `testing-ml-code` — Testing ML code
- **Objective:** Write unit tests for data transforms and model components, tests that training runs and improves on a tiny dataset, and tests for numerical correctness.
- **Concepts:** unit tests for transforms; shape and dtype tests; deterministic seeds; smoke-training tests; numerical tolerance assertions; property-based tests; test data fixtures; what not to test.
- **Prerequisites:** `python-project-structure`
- **Practice:** `min-max-normalize` (write tests for it); `accuracy-score`
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

---

## Module 2: Data, pipelines and experiments

Module slug: `data-pipelines-experiments`. Goal: make every result reproducible from versioned code, data and configuration.

#### 2.1 `data-versioning` — Versioning data and models
- **Objective:** Version datasets and model artefacts alongside code using content-addressed storage and remote object stores, so any past result can be reproduced.
- **Concepts:** why git alone is not enough for data; content hashing and pointer files; remote storage backends; dataset snapshots; model artefact versioning; storage costs and retention.
- **Prerequisites:** `testing-ml-code`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 2.2 `reproducible-pipelines` — Reproducible ML pipelines
- **Objective:** Define an ML workflow as a pipeline of stages with declared inputs, outputs and parameters, so that only changed stages rerun, and run it against remote storage.
- **Concepts:** pipeline stages (ingest, validate, transform, train, evaluate); dependency graphs; caching by input hashes; parameters files; remote artefact storage; pipeline orchestration tools in outline.
- **Prerequisites:** `data-versioning`
- **Practice:** none
- **Labs:** idea: a pipeline graph where changing a parameter highlights the stages that must rerun
- **Notation:** none new
- **Length:** 25 min

#### 2.3 `experiment-tracking-and-registry` — Experiment tracking and model registries
- **Objective:** Log parameters, metrics, artefacts and code versions for every run, compare runs, and promote models through a registry with stages and approvals.
- **Concepts:** run metadata; metrics over time; artefact logging; comparing runs; hosted and self-hosted tracking servers; model registry stages; lineage from model to data and code.
- **Prerequisites:** `reproducible-pipelines`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 2.4 `data-validation` — Data validation and ingestion components
- **Objective:** Build ingestion and validation components that check schemas, ranges, missing values and distribution shifts before data reaches training or serving.
- **Concepts:** ingestion from databases, files and APIs; schema definitions; value and range checks; missing-value checks; distribution checks against a reference; validation reports; failing pipelines on bad data; training-serving skew.
- **Prerequisites:** `experiment-tracking-and-registry`, `machine-learning-fundamentals/features-and-preprocessing`
- **Practice:** `min-max-normalize`; new problem idea: `schema-check` (report rows violating type and range rules)
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

---

## Module 3: Packaging and delivery

Module slug: `packaging-and-delivery`. Goal: package models as services and ship them automatically.

#### 3.1 `containers-for-ml` — Containers for ML
- **Objective:** Package an ML application and its dependencies in a container image, keep images small and reproducible, and run containers with GPU access.
- **Concepts:** images and containers; layered builds and caching; multi-stage builds; pinning base images and dependencies; model weights in or out of images; GPU runtime support; container registries.
- **Prerequisites:** `data-validation`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 3.2 `serving-models-with-web-apis` — Serving a model through a web API
- **Objective:** Expose a trained model through a typed HTTP API with request validation, batching where useful, health endpoints and basic load testing.
- **Concepts:** API frameworks with schema validation; loading models at startup; synchronous versus async endpoints; health and readiness checks; input validation and error handling; simple batching; load tests.
- **Prerequisites:** `containers-for-ml`, `system-design-fundamentals/apis-and-service-communication`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 30 min

#### 3.3 `continuous-integration-for-ml` — Automated checks on every change
- **Objective:** Run linting, tests, data validation and small training-and-evaluation checks automatically on every change, with clear pass and fail gates.
- **Concepts:** CI workflows; caching dependencies and data; fast versus slow test tiers; evaluation thresholds as gates; reporting metrics on pull requests; secrets in CI.
- **Prerequisites:** `serving-models-with-web-apis`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 3.4 `continuous-delivery-to-the-cloud` — Continuous delivery to the cloud
- **Objective:** Build, push and deploy a model service to a cloud environment automatically after tests pass, with environment promotion and rollback.
- **Concepts:** build and push pipelines; infrastructure as code in outline; staging and production environments; cloud object storage for artefacts; deployment strategies (rolling, blue-green, canary); rollback; least-privilege credentials.
- **Prerequisites:** `continuous-integration-for-ml`, `system-design-fundamentals/safe-change-and-migrations`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 30 min

---

## Module 4: Orchestration and operations

Module slug: `orchestration-and-operations`. Goal: run ML services at scale and keep them healthy.

#### 4.1 `kubernetes-fundamentals` — Container orchestration fundamentals
- **Objective:** Understand pods, deployments, services, config and secrets in a container orchestrator, and deploy a first application to a local and a managed cluster.
- **Concepts:** cluster architecture; pods and deployments; services and ingress; config maps and secrets; resource requests and limits; namespaces; local clusters versus managed clusters; declarative manifests.
- **Prerequisites:** `continuous-delivery-to-the-cloud`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 30 min

#### 4.2 `deploying-models-on-kubernetes` — Deploying models on an orchestrator
- **Objective:** Deploy a model service on a cluster with GPU scheduling, autoscaling, rolling updates and persistent model storage.
- **Concepts:** GPU node pools and scheduling; horizontal pod autoscaling on custom metrics; rolling updates and readiness gates; model storage volumes; model-serving frameworks on orchestrators in outline; cost controls.
- **Prerequisites:** `kubernetes-fundamentals`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 30 min

#### 4.3 `metrics-and-dashboards` — Metrics collection and dashboards
- **Objective:** Collect service and model metrics with a pull-based metrics system, build dashboards and alerts, and deploy the monitoring stack on the cluster.
- **Concepts:** metric exposition and scraping; counters, gauges and histograms; service metrics (latency, errors, throughput); model metrics (prediction distribution, confidence); dashboards; alert rules; monitoring stack deployment.
- **Prerequisites:** `deploying-models-on-kubernetes`, `system-design-fundamentals/observability`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 30 min

#### 4.4 `ml-monitoring-and-retraining` — Model monitoring and retraining
- **Objective:** Monitor deployed models for data drift, prediction drift and performance decay, decide when to retrain, and automate retraining with safeguards.
- **Concepts:** delayed labels; data and prediction drift metrics; performance monitoring with sampled labels; retraining triggers (schedule, drift, performance); automated retraining pipelines; champion-challenger evaluation; rollback.
- **Prerequisites:** `metrics-and-dashboards`
- **Practice:** new problem idea: `population-stability-index` shared with production AI systems
- **Labs:** none
- **Notation:** PSI
- **Length:** 25 min

#### 4.5 `feature-and-data-platforms` — Feature stores and data platforms
- **Objective:** Understand how feature stores, data warehouses, document databases and streaming platforms supply consistent features to training and serving.
- **Concepts:** offline and online feature stores; point-in-time correct joins; training-serving consistency; document and key-value stores for application data; streaming features; data platform ownership.
- **Prerequisites:** `ml-monitoring-and-retraining`
- **Practice:** none
- **Labs:** idea: a timeline showing how a naive join leaks future feature values into training rows
- **Notation:** none new
- **Length:** 25 min

---

## Module 5: Capstone

Module slug: `mlops-capstone`. Goal: ship a complete ML system.

#### 5.1 `end-to-end-mlops-capstone` — Capstone: an end-to-end ML service
- **Objective:** Build and operate a complete ML system: versioned data, a reproducible pipeline with validation, tracked experiments, a containerised API, CI/CD to a cluster, monitoring with dashboards and a retraining path, and document it in a runbook.
- **Concepts:** integrating every module; architecture document; runbook and on-call notes; cost review; post-launch review.
- **Prerequisites:** `feature-and-data-platforms`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 180 min

<!-- prettier-ignore-end -->
