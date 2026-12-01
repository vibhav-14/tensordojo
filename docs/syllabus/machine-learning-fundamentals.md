# Machine Learning Fundamentals

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Learn · Slug: `machine-learning-fundamentals`

## Summary

The classical machine-learning toolkit and the habits of mind that every later course relies on: framing a learning problem, fitting and regularising models, measuring generalisation honestly, and choosing between methods. Learners implement linear and logistic regression, nearest neighbours, trees, ensembles, support vector machines, clustering and dimensionality reduction from scratch in NumPy, then compare them with careful evaluation. The course bridges the mathematics course and deep learning, and it is where most of the existing TensorDojo practice problems live.

## Prerequisites

- `mathematics-for-machine-learning`, modules 1-5 and 10, plus lessons on probability through `maximum-likelihood`. Individual lessons list exactly what they need.
- Python with NumPy.

## Modules

1. The learning problem (6 lessons)
2. Regression (4)
3. Classification (9)
4. Evaluation and model selection (6)
5. Unsupervised learning (5)
6. Beyond independent examples (2)

---

## Module 1: The learning problem

Module slug: `learning-problem`. Goal: frame tasks as learning problems and understand what generalisation means.

#### 1.1 `what-is-machine-learning` — What it means for a program to learn
- **Objective:** Define machine learning as improving at a task from data and distinguish supervised, unsupervised, self-supervised and reinforcement learning. Recognise when a problem should not be solved with ML at all.
- **Concepts:** tasks, experience and performance measures; supervised, unsupervised, self-supervised and reinforcement learning; classification versus regression; parametric versus non-parametric models; when rules beat learning.
- **Prerequisites:** `mathematics-for-machine-learning/functions-and-mappings`
- **Practice:** none (orientation lesson)
- **Labs:** idea: a gallery of everyday tasks the learner sorts into learning paradigms
- **Notation:** $\mathcal{X}$, $\mathcal{Y}$, $f: \mathcal{X} \to \mathcal{Y}$, $\mathcal{D} = \{(\mathbf{x}^{(i)}, y^{(i)})\}_{i=1}^n$
- **Length:** 15 min

#### 1.2 `supervised-learning-setup` — Hypotheses, losses and risk
- **Objective:** Formalise supervised learning as choosing a hypothesis that minimises expected loss, and approximate that with empirical risk on training data. Choose a loss that matches the task.
- **Concepts:** hypothesis class; parameters; loss functions; expected risk; empirical risk minimisation; zero-one loss and surrogate losses; the data-generating distribution and the i.i.d. assumption.
- **Prerequisites:** `what-is-machine-learning`, `mathematics-for-machine-learning/expectation`, `mathematics-for-machine-learning/indicator-functions`
- **Practice:** `mean-squared-error`; `accuracy-score`
- **Labs:** idea: fit a line by dragging it while the empirical risk under different losses updates
- **Notation:** $\mathcal{H}$, $\ell(\hat{y}, y)$, $R(f) = \mathbb{E}[\ell(f(\mathbf{x}), y)]$, $\hat{R}_n(f)$
- **Length:** 20 min

#### 1.3 `generalisation-and-overfitting` — Generalisation, overfitting and underfitting
- **Objective:** Explain why low training error does not guarantee low test error, diagnose underfitting and overfitting from learning curves, and relate model capacity to both.
- **Concepts:** training versus test error; generalisation gap; capacity; underfitting and overfitting; learning curves; memorisation; double descent in outline.
- **Prerequisites:** `supervised-learning-setup`
- **Practice:** none
- **Labs:** `bias-variance-polyfit`
- **Notation:** $\hat{R}_{\text{train}}$, $\hat{R}_{\text{test}}$
- **Length:** 20 min

#### 1.4 `data-splits-and-cross-validation` — Train, validation and test splits
- **Objective:** Split data into training, validation and test sets correctly, use k-fold cross-validation when data is scarce, and handle grouped, stratified and time-ordered data.
- **Concepts:** hold-out validation; test set discipline; k-fold and stratified k-fold; leave-one-out; grouped splits; temporal splits; nested cross-validation for tuning and evaluation.
- **Prerequisites:** `generalisation-and-overfitting`
- **Practice:** new problem idea: `kfold-indices` (deterministic stratified k-fold index split)
- **Labs:** idea: a dataset strip coloured by fold that rotates through k iterations with per-fold scores
- **Notation:** $k$, $\mathcal{D}_{\text{train}}$, $\mathcal{D}_{\text{val}}$, $\mathcal{D}_{\text{test}}$
- **Length:** 20 min

#### 1.5 `features-and-preprocessing` — Features and preprocessing
- **Objective:** Turn raw data into model-ready features with scaling, encoding and imputation, fitted on training data only. Explain why scaling matters for distance-based and gradient-based methods.
- **Concepts:** numerical, categorical, ordinal and text features; min-max scaling; standardisation; one-hot and ordinal encoding; missing-value imputation; log transforms for skewed features; fitting transforms on the training split only; feature crosses.
- **Prerequisites:** `data-splits-and-cross-validation`, `mathematics-for-machine-learning/descriptive-statistics`
- **Practice:** `min-max-normalize`
- **Labs:** idea: a scatter of two features on very different scales where toggling scaling changes nearest-neighbour results
- **Notation:** $x' = \frac{x - \min}{\max - \min}$, $z = \frac{x - \mu}{\sigma}$
- **Length:** 25 min

#### 1.6 `bias-variance-tradeoff` — The bias-variance trade-off
- **Objective:** Decompose expected squared error into bias, variance and noise, and use the decomposition to reason about model complexity, regularisation and ensembling.
- **Concepts:** bias-variance-noise decomposition; averaging over training sets; complexity and the U-shaped test curve; regularisation reduces variance; ensembles reduce variance; limits of the classical picture.
- **Prerequisites:** `generalisation-and-overfitting`, `mathematics-for-machine-learning/estimators`
- **Practice:** none
- **Labs:** `bias-variance-polyfit`
- **Notation:** $\mathbb{E}[(y - \hat{f})^2] = \operatorname{Bias}^2 + \operatorname{Var} + \sigma^2$
- **Length:** 25 min

---

## Module 2: Regression

Module slug: `regression`. Goal: fit, regularise and evaluate regression models.

#### 2.1 `linear-regression-gradient-descent` — Linear regression by gradient descent
- **Objective:** Train linear regression with batch and mini-batch gradient descent, derive the update from the MSE gradient, and compare the result with the closed-form solution.
- **Concepts:** MSE objective; gradient $\frac{2}{n}\mathbf{X}^\top(\mathbf{X}\mathbf{w} - \mathbf{y})$; bias handling; learning rate choice; feature scaling and convergence speed; stopping criteria.
- **Prerequisites:** `features-and-preprocessing`, `mathematics-for-machine-learning/linear-regression-matrix-form`, `mathematics-for-machine-learning/gradient-descent`
- **Practice:** `linear-regression-gd-step`; `mean-squared-error`
- **Labs:** `least-squares-fit` (gradient-descent mode); `gradient-descent-path`
- **Notation:** $\mathbf{w} \leftarrow \mathbf{w} - \eta\nabla_\mathbf{w}\operatorname{MSE}$
- **Length:** 25 min

#### 2.2 `basis-functions` — Polynomial and basis-function regression
- **Objective:** Fit non-linear relationships with linear models over transformed features, and see how adding features increases capacity and the risk of overfitting.
- **Concepts:** polynomial features; radial basis functions; splines in outline; linear in parameters, non-linear in inputs; ill-conditioning of high-degree polynomials; feature explosion.
- **Prerequisites:** `linear-regression-gradient-descent`, `bias-variance-tradeoff`
- **Practice:** new problem idea: `polynomial-features` (expand a column into powers up to degree d)
- **Labs:** `bias-variance-polyfit`
- **Notation:** $\boldsymbol{\phi}(\mathbf{x})$, $\hat{y} = \mathbf{w}^\top\boldsymbol{\phi}(\mathbf{x})$
- **Length:** 20 min

#### 2.3 `regularised-regression` — Ridge, lasso and elastic net
- **Objective:** Regularise linear regression with $L_2$, $L_1$ and combined penalties, compute the ridge closed form, and select the penalty strength by cross-validation.
- **Concepts:** ridge closed form $(\mathbf{X}^\top\mathbf{X} + \lambda\mathbf{I})^{-1}\mathbf{X}^\top\mathbf{y}$; lasso and sparsity; coordinate descent in outline; elastic net; regularisation paths; not penalising the bias.
- **Prerequisites:** `basis-functions`, `mathematics-for-machine-learning/regularisation-as-optimisation`
- **Practice:** new problem idea: `ridge-closed-form` (ridge solution without penalising the intercept)
- **Labs:** idea: a regularisation path plot of coefficients against $\lambda$ for ridge and lasso side by side
- **Notation:** $\lambda$, $\|\mathbf{w}\|_2^2$, $\|\mathbf{w}\|_1$
- **Length:** 25 min

#### 2.4 `regression-metrics` — Measuring regression quality
- **Objective:** Evaluate regression models with MSE, RMSE, MAE, $R^2$ and quantile losses, and choose a metric that matches the cost of errors. Inspect residuals for systematic problems.
- **Concepts:** MSE and RMSE; MAE and robustness; $R^2$ and its pitfalls; MAPE and its failure near zero; quantile (pinball) loss; residual plots; heteroscedasticity.
- **Prerequisites:** `regularised-regression`
- **Practice:** `mean-squared-error`; new problem idea: `r2-score` (coefficient of determination with a constant-target guard)
- **Labs:** idea: a residual plot that reveals curvature when the learner fits a line to curved data
- **Notation:** $\operatorname{RMSE}$, $\operatorname{MAE}$, $R^2 = 1 - \frac{\sum(y - \hat{y})^2}{\sum(y - \bar{y})^2}$
- **Length:** 20 min

---

## Module 3: Classification

Module slug: `classification`. Goal: build and understand the main families of classifiers.

#### 3.1 `logistic-regression` — Logistic regression
- **Objective:** Model class probabilities with a sigmoid over a linear score, train by minimising binary cross-entropy, and interpret the weights and the decision boundary.
- **Concepts:** log-odds and the sigmoid; probabilistic interpretation; binary cross-entropy as negative log-likelihood; gradient $\mathbf{X}^\top(\hat{\mathbf{p}} - \mathbf{y})$; linear decision boundary; regularisation; separable data and diverging weights.
- **Prerequisites:** `regression-metrics`, `mathematics-for-machine-learning/gradients-of-ml-functions`, `mathematics-for-machine-learning/maximum-likelihood`
- **Practice:** `sigmoid`; `binary-cross-entropy`
- **Labs:** `decision-boundary`
- **Notation:** $\hat{p} = \sigma(\mathbf{w}^\top\mathbf{x} + b)$, $\log\frac{p}{1 - p}$
- **Length:** 25 min

#### 3.2 `softmax-regression` — Multiclass classification with softmax
- **Objective:** Extend logistic regression to many classes with a softmax over linear scores and categorical cross-entropy, and compare one-versus-rest with a joint softmax model.
- **Concepts:** score matrix; softmax probabilities; categorical cross-entropy; one-hot targets; gradient $\mathbf{p} - \mathbf{y}$; argmax prediction; one-versus-rest and one-versus-one.
- **Prerequisites:** `logistic-regression`
- **Practice:** `stable-softmax`; `accuracy-score`
- **Labs:** `decision-boundary` (multiclass mode); `softmax-temperature`
- **Notation:** $\mathbf{p} = \operatorname{softmax}(\mathbf{W}\mathbf{x} + \mathbf{b})$, $\hat{y} = \arg\max_k p_k$
- **Length:** 25 min

#### 3.3 `nearest-neighbours` — k-nearest neighbours and the curse of dimensionality
- **Objective:** Classify and regress with k-nearest neighbours, choose $k$ and a distance metric, and explain why distances become less informative in high dimensions.
- **Concepts:** instance-based learning; distance metrics and cosine similarity; choosing $k$; weighted votes; computational cost and indexing; curse of dimensionality and distance concentration; embeddings make neighbours meaningful again.
- **Prerequisites:** `softmax-regression`, `mathematics-for-machine-learning/norms-and-distances`
- **Practice:** `cosine-similarity-matrix`; new problem idea: `knn-predict` (k-NN majority vote with deterministic tie-breaking)
- **Labs:** `decision-boundary` (k-NN mode)
- **Notation:** $\mathcal{N}_k(\mathbf{x})$
- **Length:** 20 min

#### 3.4 `naive-bayes` — Naive Bayes
- **Objective:** Build a generative classifier from class priors and per-feature likelihoods under the naive independence assumption, with Laplace smoothing, and compare generative with discriminative classifiers.
- **Concepts:** generative versus discriminative models; Bayes' rule for classification; conditional independence assumption; Bernoulli, multinomial and Gaussian naive Bayes; Laplace smoothing; log-space computation; text classification.
- **Prerequisites:** `softmax-regression`, `mathematics-for-machine-learning/bayes-rule`
- **Practice:** new problem idea: `multinomial-naive-bayes` (log-posteriors for word-count vectors with smoothing)
- **Labs:** idea: word-count sliders showing how each word shifts the class posterior
- **Notation:** $p(y \mid \mathbf{x}) \propto p(y)\prod_j p(x_j \mid y)$
- **Length:** 20 min

#### 3.5 `support-vector-machines` — Support vector machines
- **Objective:** Derive the maximum-margin classifier, extend it to soft margins with the hinge loss, and read support vectors from the dual solution.
- **Concepts:** margin; hard-margin primal; soft margin and slack; hinge loss; regularisation parameter $C$; dual problem and support vectors; SVM as hinge loss plus $L_2$ penalty trained with subgradient descent.
- **Prerequisites:** `logistic-regression`, `mathematics-for-machine-learning/kkt-and-duality`
- **Practice:** new problem idea: `hinge-loss` (mean hinge loss and its subgradient)
- **Labs:** `decision-boundary` (SVM mode with margin display)
- **Notation:** $\max_\mathbf{w}\frac{2}{\|\mathbf{w}\|}$, $\xi_i$, $C$, $\max(0, 1 - y\,\mathbf{w}^\top\mathbf{x})$
- **Length:** 30 min

#### 3.6 `kernel-methods` — Kernels and the kernel trick
- **Objective:** Replace inner products with kernel functions to learn non-linear boundaries without explicit feature maps, and recognise valid kernels as positive semidefinite similarity functions.
- **Concepts:** feature maps; kernel trick; linear, polynomial and RBF kernels; Gram matrices and Mercer's condition; kernel ridge regression; scaling limits ($O(n^2)$ memory); random features in outline; Gaussian processes in outline.
- **Prerequisites:** `support-vector-machines`, `mathematics-for-machine-learning/quadratic-forms`
- **Practice:** new problem idea: `rbf-kernel-matrix` (pairwise RBF kernel matrix between two sets of points)
- **Labs:** `decision-boundary` (kernel and bandwidth controls)
- **Notation:** $k(\mathbf{x}, \mathbf{x}') = \langle\boldsymbol{\phi}(\mathbf{x}), \boldsymbol{\phi}(\mathbf{x}')\rangle$, $\mathbf{K}$, $\gamma$
- **Length:** 25 min

#### 3.7 `decision-trees` — Decision trees
- **Objective:** Grow a decision tree by greedily choosing splits that reduce impurity, measured by Gini or entropy, and control overfitting with depth limits and pruning.
- **Concepts:** recursive partitioning; Gini impurity; entropy and information gain; regression trees with variance reduction; stopping rules; pruning; handling categorical features; interpretability and instability.
- **Prerequisites:** `naive-bayes`, `mathematics-for-machine-learning/entropy`
- **Practice:** new problem idea: `best-split` (best threshold on one feature by Gini impurity)
- **Labs:** idea: click to place axis-aligned splits on a 2D dataset and watch impurity and the tree diagram update
- **Notation:** $G = 1 - \sum_k p_k^2$, $\operatorname{IG} = H(\text{parent}) - \sum\frac{n_c}{n}H(\text{child})$
- **Length:** 25 min

#### 3.8 `bagging-and-random-forests` — Ensembles, bagging and random forests
- **Objective:** Combine many models to reduce variance with bagging and random forests, estimate error with out-of-bag samples, and compare voting, averaging and stacking.
- **Concepts:** ensembles and the wisdom of crowds; bootstrap aggregation; random feature subsets; out-of-bag error; feature importance and its biases; voting and stacking; ensembles of neural networks.
- **Prerequisites:** `decision-trees`, `bias-variance-tradeoff`, `mathematics-for-machine-learning/bootstrap`
- **Practice:** new problem idea: `majority-vote` (combine classifier predictions by plurality vote)
- **Labs:** `decision-boundary` (forest mode with tree-count slider)
- **Notation:** $\hat{f}(\mathbf{x}) = \frac{1}{B}\sum_b\hat{f}_b(\mathbf{x})$
- **Length:** 25 min

#### 3.9 `boosting` — Boosting and gradient-boosted trees
- **Objective:** Build strong models from weak learners added sequentially, from AdaBoost to gradient boosting as gradient descent in function space, and tune learning rate, depth and number of rounds.
- **Concepts:** weak learners; AdaBoost re-weighting; gradient boosting fits pseudo-residuals; shrinkage; early stopping; regularised boosted trees as the standard for tabular data; boosting versus bagging.
- **Prerequisites:** `bagging-and-random-forests`
- **Practice:** new problem idea: `boosting-residuals` (one round of gradient boosting with a decision stump on squared loss)
- **Labs:** idea: a 1D regression where each boosting round adds a step function to the running fit
- **Notation:** $F_m(\mathbf{x}) = F_{m-1}(\mathbf{x}) + \nu h_m(\mathbf{x})$
- **Length:** 25 min

---

## Module 4: Evaluation and model selection

Module slug: `evaluation`. Goal: measure models in ways that reflect real costs and survive scrutiny.

#### 4.1 `classification-metrics` — Accuracy, precision, recall and F1
- **Objective:** Compute and interpret the confusion matrix, accuracy, precision, recall, specificity and F-scores, including macro and micro averages for multiclass problems.
- **Concepts:** confusion matrix; accuracy and its failure under imbalance; precision and recall; specificity; F1 and F-beta; macro, micro and weighted averaging; top-k accuracy.
- **Prerequisites:** `softmax-regression`
- **Practice:** `accuracy-score`; new problem idea: `precision-recall-f1` (per-class and macro scores from labels)
- **Labs:** `threshold-and-roc` (confusion-matrix panel)
- **Notation:** TP, FP, TN, FN, $P = \frac{TP}{TP + FP}$, $R = \frac{TP}{TP + FN}$, $F_\beta$
- **Length:** 25 min

#### 4.2 `roc-and-pr-curves` — Thresholds, ROC and precision-recall curves
- **Objective:** Turn scores into decisions with thresholds, trace ROC and precision-recall curves, compute their areas, and choose an operating point from costs.
- **Concepts:** score thresholds; ROC curve and AUC; AUC as a ranking probability; precision-recall curve and average precision; when PR is more informative than ROC; cost-sensitive threshold choice.
- **Prerequisites:** `classification-metrics`
- **Practice:** new problem idea: `roc-auc` (AUC via the rank-sum formula with ties)
- **Labs:** `threshold-and-roc`
- **Notation:** TPR, FPR, AUC, AP
- **Length:** 25 min

#### 4.3 `calibration` — Calibration of predicted probabilities
- **Objective:** Check whether predicted probabilities match observed frequencies with reliability diagrams and calibration error, and fix miscalibration with temperature scaling or isotonic regression.
- **Concepts:** calibration; reliability diagrams; expected calibration error; overconfidence of deep networks; Platt scaling; temperature scaling; isotonic regression; proper scoring rules (log loss, Brier score).
- **Prerequisites:** `roc-and-pr-curves`, `mathematics-for-machine-learning/cross-entropy`
- **Practice:** `binary-cross-entropy`; new problem idea: `expected-calibration-error` (ECE with equal-width bins)
- **Labs:** idea: a reliability diagram with a temperature slider that bends the curve towards the diagonal
- **Notation:** ECE, $\operatorname{softmax}(\mathbf{z}/T)$, Brier score
- **Length:** 20 min

#### 4.4 `class-imbalance` — Learning from imbalanced data
- **Objective:** Recognise the effects of class imbalance on training and metrics and apply resampling, class weights, threshold moving and appropriate metrics.
- **Concepts:** base rates; misleading accuracy; oversampling and undersampling; synthetic minority oversampling in outline; class-weighted and focal losses; threshold moving; stratified evaluation.
- **Prerequisites:** `calibration`
- **Practice:** `accuracy-score`; `binary-cross-entropy` (weighted variant)
- **Labs:** `threshold-and-roc` (imbalance slider)
- **Notation:** $w_k \propto 1/n_k$, $\mathcal{L}_{\text{focal}} = -(1 - p_t)^\gamma\log p_t$
- **Length:** 20 min

#### 4.5 `hyperparameter-search` — Hyperparameter search
- **Objective:** Tune hyperparameters with grid search, random search, Bayesian optimisation and early-stopping schedulers, within a fixed compute budget and without leaking the test set.
- **Concepts:** hyperparameters versus parameters; grid search; random search and why it often wins; log-scale search spaces; Bayesian optimisation with surrogate models; successive halving and bandit-based early stopping; nested validation.
- **Prerequisites:** `data-splits-and-cross-validation`, `boosting`
- **Practice:** new problem idea: `successive-halving` (simulate successive halving over given learning curves)
- **Labs:** idea: a 2D hyperparameter landscape where grid and random samples are compared for finding the best region
- **Notation:** $\boldsymbol{\lambda}$, $\arg\min_{\boldsymbol{\lambda}}\hat{R}_{\text{val}}(\boldsymbol{\lambda})$
- **Length:** 25 min

#### 4.6 `evaluation-pitfalls` — Leakage and other evaluation pitfalls
- **Objective:** Detect and prevent data leakage, train-test contamination, distribution shift and other ways an evaluation can overstate performance.
- **Concepts:** target leakage; preprocessing leakage; duplicate and near-duplicate examples across splits; temporal leakage; distribution shift (covariate, label, concept); overfitting to the validation set; benchmark contamination.
- **Prerequisites:** `hyperparameter-search`, `class-imbalance`
- **Practice:** none
- **Labs:** idea: a pipeline diagram where the learner finds the step that leaks test information
- **Notation:** $p_{\text{train}}(\mathbf{x}) \ne p_{\text{test}}(\mathbf{x})$
- **Length:** 20 min

---

## Module 5: Unsupervised learning

Module slug: `unsupervised-learning`. Goal: find structure in unlabelled data.

#### 5.1 `k-means` — k-means clustering
- **Objective:** Cluster data with Lloyd's algorithm, understand it as coordinate descent on within-cluster squared distance, and choose $k$ and initialisation sensibly.
- **Concepts:** clustering objective; assignment and update steps; convergence to local optima; k-means++ initialisation; choosing $k$ (elbow, silhouette); spherical cluster assumption; vector quantisation.
- **Prerequisites:** `nearest-neighbours`
- **Practice:** new problem idea: `kmeans-step` (one assignment-and-update iteration)
- **Labs:** idea: step through k-means on a 2D dataset, placing initial centroids by hand
- **Notation:** $\boldsymbol{\mu}_k$, $\sum_i\min_k\|\mathbf{x}^{(i)} - \boldsymbol{\mu}_k\|^2$
- **Length:** 20 min

#### 5.2 `gaussian-mixtures-and-em` — Gaussian mixtures and expectation-maximisation
- **Objective:** Model data as a mixture of Gaussians, fit it with the EM algorithm, and interpret EM as alternating between inferring latent assignments and maximising the expected log-likelihood.
- **Concepts:** latent variables; mixture models; responsibilities; E-step and M-step; monotone likelihood increase; soft versus hard clustering; EM as coordinate ascent on a lower bound (preview of the ELBO).
- **Prerequisites:** `k-means`, `mathematics-for-machine-learning/multivariate-gaussian`, `mathematics-for-machine-learning/maximum-likelihood`
- **Practice:** new problem idea: `gmm-responsibilities` (E-step responsibilities for a 1D mixture)
- **Labs:** `gaussian-ellipse` (mixture fitting mode)
- **Notation:** $\pi_k$, $\gamma_{ik}$, $p(\mathbf{x}) = \sum_k\pi_k\mathcal{N}(\mathbf{x} \mid \boldsymbol{\mu}_k, \boldsymbol{\Sigma}_k)$
- **Length:** 30 min

#### 5.3 `other-clustering` — Hierarchical and density-based clustering
- **Objective:** Cluster with agglomerative linkage methods and with density-based methods, read a dendrogram, and evaluate clusterings with and without ground truth.
- **Concepts:** agglomerative clustering; single, complete and average linkage; dendrograms; density-based clustering with core points and noise; clusters of arbitrary shape; silhouette score; adjusted Rand index.
- **Prerequisites:** `k-means`
- **Practice:** none
- **Labs:** idea: a dendrogram whose cut height the learner drags while cluster colours update on the scatter plot
- **Notation:** $d(C_a, C_b)$, $\varepsilon$, MinPts
- **Length:** 20 min

#### 5.4 `nonlinear-dimensionality-reduction` — Visualising high-dimensional data
- **Objective:** Reduce dimensionality beyond PCA with random projections, neighbour-embedding methods and manifold learning, and read their plots without over-interpreting cluster sizes and distances.
- **Concepts:** manifold hypothesis; random projections and the Johnson-Lindenstrauss lemma in outline; neighbour-embedding methods (t-SNE, UMAP) and their objectives; perplexity hyperparameter; what distances in a 2D embedding do and do not mean.
- **Prerequisites:** `other-clustering`, `mathematics-for-machine-learning/principal-component-analysis`, `mathematics-for-machine-learning/kl-divergence`
- **Practice:** none
- **Labs:** `pca-projector` (comparison mode with a precomputed neighbour embedding)
- **Notation:** $p_{j \mid i}$, $q_{ij}$
- **Length:** 25 min

#### 5.5 `anomaly-detection` — Anomaly and novelty detection
- **Objective:** Detect unusual examples with density estimates, distance-based scores, isolation methods and reconstruction error, and evaluate detectors when anomalies are rare.
- **Concepts:** anomalies, outliers and novelties; density-based scores; Mahalanobis distance; isolation forests in outline; reconstruction-error methods; threshold selection; out-of-distribution detection for neural networks.
- **Prerequisites:** `gaussian-mixtures-and-em`, `roc-and-pr-curves`
- **Practice:** new problem idea: `zscore-outliers` (flag points beyond a z-score threshold per feature)
- **Labs:** idea: a 2D scatter with a contour of anomaly scores and a threshold slider
- **Notation:** $s(\mathbf{x})$, $D_M(\mathbf{x})$
- **Length:** 20 min

---

## Module 6: Beyond independent examples

Module slug: `structured-data`. Goal: handle data where examples are ordered in time or tied together by users and items.

#### 6.1 `time-series-fundamentals` — Time series and forecasting
- **Objective:** Describe time series with trend, seasonality and autocorrelation, build baselines and autoregressive models, and evaluate forecasts with time-respecting splits.
- **Concepts:** stationarity; trend and seasonality; autocorrelation; naive and seasonal baselines; autoregressive and moving-average models in outline; lag features for ML models; rolling-origin evaluation; neural forecasters preview.
- **Prerequisites:** `evaluation-pitfalls`, `regularised-regression`
- **Practice:** new problem idea: `lag-features` (build a lagged design matrix from a series)
- **Labs:** idea: a series decomposed into trend, seasonal and residual parts with adjustable window
- **Notation:** $y_t$, $\hat{y}_{t+h \mid t}$, $\rho_k$, AR($p$)
- **Length:** 25 min

#### 6.2 `recommender-basics` — Collaborative filtering and matrix factorisation
- **Objective:** Recommend items from interaction data with neighbourhood methods and matrix factorisation, handle implicit feedback and cold start, and evaluate rankings.
- **Concepts:** user-item matrices; user-based and item-based similarity; latent-factor models; alternating least squares and SGD; implicit feedback; cold start; ranking metrics (precision at k, recall at k, NDCG).
- **Prerequisites:** `nearest-neighbours`, `regularised-regression`, `mathematics-for-machine-learning/low-rank-approximation`
- **Practice:** `cosine-similarity-matrix`; new problem idea: `ndcg-at-k` (NDCG at k for ranked recommendations)
- **Labs:** idea: a small rating matrix whose missing entries fill in as latent dimension and regularisation change
- **Notation:** $\mathbf{R} \approx \mathbf{U}\mathbf{V}^\top$, $\hat{r}_{ui} = \mathbf{u}_u^\top\mathbf{v}_i$, NDCG@$k$
- **Length:** 25 min

<!-- prettier-ignore-end -->
