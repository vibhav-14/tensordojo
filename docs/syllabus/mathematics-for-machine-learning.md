# Mathematics for Machine Learning

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Learn · Slug: `mathematics-for-machine-learning`

## Summary

The mathematics a machine-learning practitioner actually uses, taught from the ground up and always tied back to code and to the TensorDojo practice problems. The course starts with the language of mathematics (sets, functions, logic, proof, notation), builds linear algebra from vectors to the singular value decomposition, develops single- and multivariable calculus up to automatic differentiation, turns that into optimisation, and then covers probability, statistical inference and information theory. Every lesson pairs a geometric or numerical intuition with the formal statement, a small worked example and a NumPy sketch, so a learner who finishes it can read the maths in a modern ML paper and implement it.

## Prerequisites

- School algebra: manipulating equations, exponents, simple functions and graphs.
- Basic Python. NumPy is introduced as needed in code examples; no prior NumPy knowledge is assumed.

## Modules

1. The language of mathematics (16 lessons)
2. Arrays of numbers: vectors, matrices and tensors (11)
3. Linear systems and transformations (8)
4. Vector spaces and rank (7)
5. Inner products, orthogonality and least squares (7)
6. Eigenvalues and spectral structure (8)
7. Matrix decompositions and numerical linear algebra (8)
8. Calculus of one variable (8)
9. Multivariable calculus and automatic differentiation (10)
10. Optimisation (10)
11. Probability and random variables (18)
12. Statistics and inference (9)
13. Information theory (7)

---

## Module 1: The language of mathematics

Module slug: `language-of-mathematics`. Goal: read and write the notation the rest of the curriculum uses, and reason precisely about definitions.

**As written:** the module has 15 lessons, not 16. The existing lesson `reading-set-notation` covers both 1.3 `sets-and-membership` and 1.4 `sets-by-rule` (including regions of the plane), so those two slugs are not separate lessons. Lessons keep the slugs `reading-set-notation`, `functions-and-mappings` (1.7) and `summation-and-product-notation` (1.9, planned as `sums-and-products`). Labs marked idea below, and the new practice problems proposed here, are not built yet.

#### 1.1 `how-to-read-maths` — Reading mathematics like a practitioner
- **Objective:** Learn how mathematical writing is organised into definitions, statements and arguments, and how to read an equation aloud term by term. Adopt the typographic conventions used throughout TensorDojo (scalars, vectors, matrices, sets).
- **Concepts:** definitions versus theorems versus examples; variables, constants and parameters; equality, definition and approximation; typographic conventions (italic scalars, bold vectors, capital matrices, calligraphic sets); reading strategy for dense formulas.
- **Prerequisites:** none
- **Practice:** none (orientation lesson)
- **Labs:** idea: a decoder for one-line formulas (`paper-equation-decoder` is not a registered lab)
- **Notation:** $=$, $:=$, $\approx$, $\equiv$, $\propto$, $x$, $\mathbf{x}$, $\mathbf{A}$, $\mathcal{S}$
- **Length:** 15 min

#### 1.2 `number-systems` — From counting numbers to the real line
- **Objective:** Distinguish the natural, integer, rational, real and complex numbers and know which one a model quantity lives in. Write intervals and Euclidean spaces correctly.
- **Concepts:** the chain of number systems and their containment; why the reals are needed (limits, irrational numbers); intervals (open, closed, half-open, unbounded); $\mathbb{R}^n$ as the home of feature vectors; complex numbers in brief (needed later for eigenvalues of rotations).
- **Prerequisites:** `how-to-read-maths`
- **Practice:** none
- **Labs:** idea: a zoomable number line that classifies a typed number into each system
- **Notation:** $\mathbb{N}$, $\mathbb{Z}$, $\mathbb{Q}$, $\mathbb{R}$, $\mathbb{C}$, $[a,b]$, $(a,b]$, $\mathbb{R}^n$, $\mathbb{R}_{\ge 0}$
- **Length:** 15 min

#### 1.3 `sets-and-membership` — Sets, elements and subsets
- **Objective:** Define a set, test membership and compare sets by inclusion and equality. Count elements of finite sets and recognise when two sets have the same size.
- **Concepts:** sets by listing elements; membership; subsets and proper subsets; set equality by double inclusion; the empty set; cardinality; equivalent (same-size) sets and bijections in outline; finite versus infinite sets.
- **Prerequisites:** `number-systems`
- **Practice:** new problem idea: `unique-labels` (return the sorted set of distinct class labels in a dataset and its size)
- **Labs:** idea: drag tokens into labelled circles and see subset relations update
- **Notation:** $\in$, $\notin$, $\subseteq$, $\subset$, $\emptyset$, $|A|$, $\{a, b, c\}$
- **Length:** 15 min

#### 1.4 `sets-by-rule` — Describing sets by a rule
- **Objective:** Write and read sets defined by a membership condition, including regions of the plane and of $\mathbb{R}^n$. Translate between a verbal description, a set-builder expression and a picture.
- **Concepts:** set-builder form; the role of the ambient set; conditions with several clauses; half-planes, discs, bands and boxes as sets; feasible regions in optimisation; decision regions of a classifier as sets.
- **Prerequisites:** `sets-and-membership`
- **Practice:** new problem idea: `points-in-region` (count the points satisfying a linear inequality)
- **Labs:** idea: `set-builder-explorer` (not a registered lab)
- **Notation:** $\{x \in A : P(x)\}$, $\{(x, y) \in \mathbb{R}^2 : x^2 + y^2 \le 1\}$
- **Length:** 20 min

#### 1.5 `set-operations` — Combining sets
- **Objective:** Compute unions, intersections, differences and complements, and use De Morgan's laws to simplify expressions. Relate set operations to boolean masks on arrays.
- **Concepts:** union, intersection, difference, symmetric difference, complement relative to a universe, De Morgan's laws, disjoint sets and partitions, power set, Venn diagrams, set operations as mask operations.
- **Prerequisites:** `sets-by-rule`
- **Practice:** new problem idea: `mask-combine` (combine boolean feature masks with and, or and not)
- **Labs:** `set-operations` (registered lab; embedded in the lesson)
- **Notation:** $\cup$, $\cap$, $\setminus$, $A^c$, $\triangle$, $2^A$ or $\mathcal{P}(A)$, $\bigcup_i$, $\bigcap_i$
- **Length:** 20 min

#### 1.6 `cartesian-products` — Pairs, tuples and product spaces
- **Objective:** Build ordered pairs and tuples, form Cartesian products and see $\mathbb{R}^n$, grids and datasets as products. Recognise relations as subsets of a product.
- **Concepts:** ordered pairs versus sets; $n$-tuples; $A \times B$; products as rectangles and grids; $\mathbb{R}^n = \mathbb{R} \times \dots \times \mathbb{R}$; hyperparameter grids; relations as subsets of products.
- **Prerequisites:** `set-operations`
- **Practice:** new problem idea: `hyperparameter-grid` (enumerate every combination from lists of options)
- **Labs:** idea: `set-builder-explorer` in product-of-intervals mode (not a registered lab)
- **Notation:** $(a, b)$, $A \times B$, $A^n$, $\prod_i A_i$
- **Length:** 15 min

#### 1.7 `functions-and-mappings` — Functions as rules between sets
- **Objective:** Define a function by its domain, codomain and rule, and classify it as injective, surjective or bijective. Compose functions and invert them where possible.
- **Concepts:** domain, codomain, image and range; graphs of functions; injective, surjective, bijective; composition; inverse functions; preimages; functions of several arguments; models as parameterised functions $f_\theta$.
- **Prerequisites:** `cartesian-products`
- **Practice:** new problem idea: `compose-pipeline` (apply a list of element-wise functions in order)
- **Labs:** idea: arrows between two finite sets, with the learner toggling arrows until the map is a bijection
- **Notation:** $f: A \to B$, $x \mapsto f(x)$, $g \circ f$, $f^{-1}$, $f(S)$, $f^{-1}(T)$, $f_\theta$
- **Length:** 20 min

#### 1.8 `indicator-functions` — Indicator functions and counting with them
- **Objective:** Use indicator functions to turn conditions into numbers, and write counts, frequencies and accuracy as sums of indicators. See why indicators are not differentiable and what that means for training.
- **Concepts:** indicator of a set; indicator of a predicate (Iverson bracket); counting and averaging with indicators; zero-one loss; accuracy as a mean of indicators; non-differentiability and surrogate losses (preview).
- **Prerequisites:** `functions-and-mappings`
- **Practice:** `accuracy-score`
- **Labs:** idea: a scatter of predictions where hovering a point shows its indicator value and the running mean
- **Notation:** $\mathbb{1}_A(x)$, $\mathbb{1}[P(x)]$, $[P]$
- **Length:** 15 min

#### 1.9 `sums-and-products` — Sigma and pi notation
- **Objective:** Read and manipulate sums and products written with index notation, including double sums and changes of index. Convert between index notation and vectorised NumPy code.
- **Concepts:** summation and product notation; index ranges and sets; linearity of sums; splitting and reordering double sums; telescoping; empty sums and products; sums as loops and as array reductions; logs turn products into sums.
- **Prerequisites:** `indicator-functions`
- **Practice:** `mean-squared-error`
- **Labs:** idea: an expression editor that highlights which array elements each index setting touches
- **Notation:** $\sum_{i=1}^{n}$, $\sum_{i \in S}$, $\prod_{i=1}^{n}$, $\sum_i \sum_j$
- **Length:** 20 min

#### 1.10 `bounds-and-boundaries` — Bounds, suprema and boundary points
- **Objective:** Distinguish maximum from supremum and minimum from infimum, and identify interior, boundary and closure points of a set. Understand why an optimum may lie on a boundary or not be attained at all.
- **Concepts:** upper and lower bounds; maximum and minimum; supremum and infimum; bounded sets; neighbourhoods; interior, boundary and closure; open and closed sets; attained versus unattained optima.
- **Prerequisites:** `sets-by-rule`
- **Practice:** none
- **Labs:** idea: shade a region and probe points with a shrinking disc to classify them as interior or boundary
- **Notation:** $\sup$, $\inf$, $\max$, $\min$, $\operatorname{int} A$, $\partial A$, $\bar{A}$, $B_\varepsilon(x)$
- **Length:** 20 min

#### 1.11 `argmax-and-argmin` — Arguments of the best value
- **Objective:** Read argmax and argmin as the inputs that achieve an extreme, handle ties and empty sets, and compute them from data. Connect argmax to classification decisions and argmin to training.
- **Concepts:** max versus argmax; set-valued argmax and tie-breaking; argmax over a finite set or a continuous domain; row-wise argmax on a score matrix; prediction as argmax of scores; training as argmin of a loss.
- **Prerequisites:** `bounds-and-boundaries`, `functions-and-mappings`
- **Practice:** `accuracy-score`; new problem idea: `row-argmax` (row-wise argmax with lowest-index tie-breaking)
- **Labs:** idea: drag a curve's control points and watch the argmax marker jump between local peaks
- **Notation:** $\arg\max_{x \in S} f(x)$, $\arg\min_\theta L(\theta)$, $\hat{y}$
- **Length:** 15 min

#### 1.12 `logic-and-boolean-algebra` — Statements, connectives and boolean algebra
- **Objective:** Identify statements and predicates, combine them with connectives, and evaluate them with truth tables. Simplify boolean expressions with the laws of boolean algebra.
- **Concepts:** propositions and truth values; predicates with free variables; negation, conjunction, disjunction, exclusive or; truth tables; tautology and contradiction; boolean algebra laws (commutative, associative, distributive, De Morgan, absorption); logic gates and boolean tensors.
- **Prerequisites:** `set-operations`
- **Practice:** new problem idea: `truth-table` (enumerate a formula's truth table over n variables)
- **Labs:** idea: build a formula from blocks and see its truth table and an equivalent simplified form
- **Notation:** $\neg$, $\land$, $\lor$, $\oplus$, $\top$, $\bot$
- **Length:** 20 min

#### 1.13 `implication-and-equivalence` — If, only if and if and only if
- **Objective:** Read conditional statements correctly and relate a conditional to its converse, inverse and contrapositive. Recognise necessary and sufficient conditions in theorem statements.
- **Concepts:** material implication and its truth table; converse, inverse, contrapositive; biconditional; necessary versus sufficient conditions; logical equivalence; common misreadings in papers.
- **Prerequisites:** `logic-and-boolean-algebra`
- **Practice:** none
- **Labs:** idea: a statement card the learner flips into its converse and contrapositive, with counterexamples generated for false ones
- **Notation:** $\Rightarrow$, $\Leftarrow$, $\Leftrightarrow$, $\therefore$ ($\iff$ is the same symbol as $\Leftrightarrow$; $\models$ is not taught in module 1)
- **Length:** 15 min

#### 1.14 `quantifiers` — For all and there exists
- **Objective:** Read and negate statements with universal and existential quantifiers, including nested ones whose order matters. Parse quantified definitions such as limits and continuity.
- **Concepts:** universal and existential quantifiers; domains of quantification; negating quantified statements; order of nested quantifiers; unique existence; quantified definitions in analysis and learning theory.
- **Prerequisites:** `implication-and-equivalence`
- **Practice:** none
- **Labs:** idea: a small grid world where the learner checks quantified claims such as "every row has a red cell" against generated grids
- **Notation:** $\forall$, $\exists$, $\exists!$, $\nexists$
- **Length:** 15 min

#### 1.15 `proof-techniques` — How mathematical arguments work
- **Objective:** Recognise and write short direct proofs, proofs by contrapositive, contradiction and cases, inductive proofs, and disproofs by counterexample. Know which technique suits which statement shape.
- **Concepts:** direct proof; contrapositive; contradiction; proof by cases; constructive versus non-constructive existence; counterexamples; mathematical induction and strong induction; recursive definitions; theorem, lemma, proposition, corollary; end-of-proof marks.
- **Prerequisites:** `quantifiers`
- **Practice:** none
- **Labs:** idea: a proof-step sorter where the learner orders shuffled lines of a short proof
- **Notation:** $\blacksquare$, $\square$, Q.E.D., "w.l.o.g.", "iff"
- **Length:** 25 min

#### 1.16 `asymptotic-notation` — Growth rates and big O
- **Objective:** Compare how functions grow and express algorithmic cost with big O, big Omega and big Theta. Estimate the cost of common ML operations such as matrix multiplication and attention.
- **Concepts:** dominant terms; big O, big Omega, big Theta, little o and little omega; polynomial, logarithmic and exponential growth; time and memory complexity; cost of dot products, matrix products and pairwise attention scores.
- **Prerequisites:** `functions-and-mappings`, `sums-and-products`
- **Practice:** `cosine-similarity-matrix` (reason about its $O(mnd)$ cost)
- **Labs:** idea: plot several growth curves on linear and log axes and slide $n$ until one overtakes another
- **Notation:** $O(\cdot)$, $\Omega(\cdot)$, $\Theta(\cdot)$, $o(\cdot)$, $\omega(\cdot)$
- **Length:** 20 min

---

## Module 2: Arrays of numbers: vectors, matrices and tensors

Module slug: `vectors-matrices-tensors`. Goal: compute fluently with the objects every model is made of, by hand and in NumPy.

#### 2.1 `vectors` — Vectors as arrows and as lists
- **Objective:** Treat a vector both as an arrow with length and direction and as an ordered list of components in $\mathbb{R}^n$. Add vectors, scale them and form linear combinations.
- **Concepts:** geometric and algebraic views; components and coordinates; column versus row vectors; zero vector; vector addition and scalar multiplication; linear combinations; feature vectors and embeddings as points.
- **Prerequisites:** `cartesian-products`
- **Practice:** new problem idea: `linear-combination` (compute a weighted sum of vectors)
- **Labs:** `vector-playground`
- **Notation:** $\mathbf{v} \in \mathbb{R}^n$, $v_i$, $\mathbf{0}$, $\alpha\mathbf{v}$, $\mathbf{u} + \mathbf{v}$
- **Length:** 20 min

#### 2.2 `norms-and-distances` — Measuring length and distance
- **Objective:** Compute $L_1$, $L_2$, $L_\infty$ and general $L_p$ norms, and the distances they induce. Explain how the choice of norm changes geometry, sparsity and robustness.
- **Concepts:** norm axioms; Euclidean, Manhattan and max norms; unit balls for different $p$; unit vectors and normalisation; distance metrics; why $L_1$ encourages sparsity and $L_2$ penalises large entries; squared norm versus norm.
- **Prerequisites:** `vectors`
- **Practice:** new problem idea: `l2-normalize-rows` (normalise each row to unit length, guarding zero rows)
- **Labs:** `vector-playground` (unit-ball overlay for $p = 1, 2, \infty$)
- **Notation:** $\|\mathbf{x}\|_1$, $\|\mathbf{x}\|_2$, $\|\mathbf{x}\|_\infty$, $\|\mathbf{x}\|_p$, $d(\mathbf{x}, \mathbf{y})$, $\hat{\mathbf{x}}$
- **Length:** 20 min

#### 2.3 `dot-product` — The dot product and cosine similarity
- **Objective:** Compute dot products algebraically and interpret them geometrically through angles and projections. Use cosine similarity to compare embeddings and know its edge cases.
- **Concepts:** algebraic definition; geometric formula with the angle; orthogonality; the Cauchy-Schwarz inequality; cosine similarity and its range; dot product as unnormalised similarity; scalar projection.
- **Prerequisites:** `norms-and-distances`
- **Practice:** `cosine-similarity-matrix`
- **Labs:** `vector-playground` (angle and projection readout)
- **Notation:** $\mathbf{u} \cdot \mathbf{v}$, $\mathbf{u}^\top \mathbf{v}$, $\langle \mathbf{u}, \mathbf{v} \rangle$, $\cos\theta$, $\perp$
- **Length:** 25 min

#### 2.4 `matrices` — Matrices as tables and as maps
- **Objective:** Read a matrix's shape and entries and multiply a matrix by a vector in two ways: as row dot products and as a combination of columns. See a matrix as a function from $\mathbb{R}^n$ to $\mathbb{R}^m$.
- **Concepts:** rows, columns, shape $m \times n$; entry indexing; matrix-vector product as dot products and as a column combination; a matrix as a linear map; weight matrices in a linear layer.
- **Prerequisites:** `dot-product`, `functions-and-mappings`
- **Practice:** new problem idea: `matvec` (matrix-vector product without NumPy's matmul)
- **Labs:** `matrix-as-transform`
- **Notation:** $\mathbf{A} \in \mathbb{R}^{m \times n}$, $A_{ij}$, $\mathbf{a}_j$, $\mathbf{A}\mathbf{x}$
- **Length:** 20 min

#### 2.5 `matrix-multiplication` — Multiplying matrices four ways
- **Objective:** Multiply matrices using the entry, column, row and outer-product views and check shape compatibility. Explain why multiplication is associative but not commutative and estimate its cost.
- **Concepts:** shape rule; entry-wise definition; column view; row view; sum of outer products; associativity and non-commutativity; distributivity; cost $O(mnp)$; batched products.
- **Prerequisites:** `matrices`
- **Practice:** `cosine-similarity-matrix`; new problem idea: `matmul-naive` (triple-loop matrix product with shape checking)
- **Labs:** idea: highlight the row and column that produce a selected output cell, then switch to the outer-product view
- **Notation:** $\mathbf{A}\mathbf{B}$, $(\mathbf{A}\mathbf{B})_{ij} = \sum_k A_{ik} B_{kj}$
- **Length:** 25 min

#### 2.6 `transpose-and-symmetry` — Transposes and symmetric matrices
- **Objective:** Transpose matrices and vectors, apply the transpose rules for sums and products, and recognise symmetric matrices. Write dot products and quadratic expressions with transposes.
- **Concepts:** transpose definition; $(\mathbf{A}^\top)^\top = \mathbf{A}$; $(\mathbf{A}\mathbf{B})^\top = \mathbf{B}^\top\mathbf{A}^\top$; symmetric and skew-symmetric matrices; Gram matrices $\mathbf{X}^\top\mathbf{X}$ are symmetric; memory layout and why transposes are cheap views.
- **Prerequisites:** `matrix-multiplication`
- **Practice:** `matrix-transpose`
- **Labs:** idea: reflect a matrix across its diagonal with an animated flip
- **Notation:** $\mathbf{A}^\top$, $\mathbf{x}^\top\mathbf{y}$, $\mathbf{x}\mathbf{y}^\top$
- **Length:** 15 min

#### 2.7 `special-matrices-and-trace` — Identity, diagonal, triangular and friends
- **Objective:** Recognise identity, zero, diagonal, triangular, permutation, orthogonal and block matrices and what each does as a map. Compute the trace and the Frobenius norm and use the cyclic property of the trace.
- **Concepts:** identity and zero matrices; all-ones vector and matrix; diagonal scaling; upper and lower triangular; permutation matrices; orthogonal matrices (preview); block matrices; trace and its cyclic property; Frobenius norm as $\sqrt{\operatorname{tr}(\mathbf{A}^\top\mathbf{A})}$.
- **Prerequisites:** `transpose-and-symmetry`
- **Practice:** new problem idea: `trace-and-frobenius` (compute both for a square matrix)
- **Labs:** `matrix-as-transform` (preset gallery)
- **Notation:** $\mathbf{I}_n$, $\mathbf{0}$, $\mathbf{1}$, $\operatorname{diag}(\mathbf{d})$, $\operatorname{tr}(\mathbf{A})$, $\|\mathbf{A}\|_F$
- **Length:** 20 min

#### 2.8 `elementwise-and-outer-products` — Hadamard, outer and Kronecker products
- **Objective:** Distinguish element-wise products from matrix products and compute outer products. Recognise where each appears in neural networks, such as gating and gradient formulas.
- **Concepts:** Hadamard product; element-wise functions; outer product as a rank-one matrix; Kronecker product in outline; gating in LSTMs and gated linear units; outer products in weight gradients.
- **Prerequisites:** `matrix-multiplication`
- **Practice:** `sigmoid` (an element-wise function over arrays)
- **Labs:** idea: two small matrices with a toggle between $\odot$, matmul and outer product, highlighting contributing entries
- **Notation:** $\mathbf{A} \odot \mathbf{B}$, $\mathbf{u}\mathbf{v}^\top$, $\mathbf{u} \otimes \mathbf{v}$, $\mathbf{A} \otimes \mathbf{B}$
- **Length:** 15 min

#### 2.9 `tensors-and-shapes` — Tensors, axes and shape reasoning
- **Objective:** Work with arrays of three or more axes, name their axes and reason about shapes through reshapes, transposes and reductions. Read and write Einstein summation expressions.
- **Concepts:** order (rank) of a tensor; axes and their meaning (batch, sequence, feature, channel, height, width); shape notation; reshape versus permute; contiguous memory; reductions along an axis; einsum notation for products and contractions.
- **Prerequisites:** `elementwise-and-outer-products`
- **Practice:** `matrix-transpose`; new problem idea: `einsum-batched-matmul` (implement a batched matrix product from an einsum spec)
- **Labs:** `shape-tracer` (generic tensor mode)
- **Notation:** $\mathcal{T} \in \mathbb{R}^{B \times T \times D}$, $T_{btd}$, einsum strings such as `bij,bjk->bik`
- **Length:** 25 min

#### 2.10 `broadcasting` — Broadcasting rules
- **Objective:** Predict the result shape of an operation between arrays of different shapes using broadcasting rules. Use broadcasting to vectorise per-row and per-column operations and avoid its common silent bugs.
- **Concepts:** alignment from trailing axes; size-one expansion; adding a bias vector to a batch; per-column statistics; keepdims; accidental outer products from shape mismatches; memory cost of materialising broadcasts.
- **Prerequisites:** `tensors-and-shapes`
- **Practice:** `min-max-normalize`; `stable-softmax`
- **Labs:** idea: two shape boxes that align, stretch and either fuse or flash a mismatch
- **Notation:** shape tuples such as $(n, 1)$ and $(1, d)$
- **Length:** 20 min

#### 2.11 `data-as-matrices` — Datasets, batches and images as arrays
- **Objective:** Represent tabular data, mini-batches, images and token sequences as matrices and tensors with a consistent axis convention. Compute per-feature statistics and simple feature scaling.
- **Concepts:** design matrix (rows are samples, columns are features); labels as a vector; one-hot encoding; mini-batches; images as height-width-channel tensors; sequences as index arrays; per-column mean, min and max; min-max scaling and standardisation preview.
- **Prerequisites:** `broadcasting`
- **Practice:** `min-max-normalize`
- **Labs:** idea: a small table that the learner reshapes into a batch tensor while a diagram tracks which row went where
- **Notation:** $\mathbf{X} \in \mathbb{R}^{n \times d}$, $\mathbf{y} \in \mathbb{R}^n$, $\mathbf{x}^{(i)}$, $x_j^{(i)}$
- **Length:** 20 min

---

## Module 3: Linear systems and transformations

Module slug: `linear-systems-and-maps`. Goal: solve linear systems, understand what a matrix does to space, and know when it can be undone.

#### 3.1 `linear-systems-geometry` — Linear equations as lines, planes and hyperplanes
- **Objective:** Interpret each linear equation as a line, plane or hyperplane and a system as their intersection. Write a system as $\mathbf{A}\mathbf{x} = \mathbf{b}$ and switch between the row picture and the column picture.
- **Concepts:** linear equations and hyperplanes; normal vectors; intersection of constraints; row picture; column picture ($\mathbf{b}$ as a combination of columns); augmented matrix; decision boundaries of linear classifiers as hyperplanes.
- **Prerequisites:** `matrices`, `sets-by-rule`
- **Practice:** none
- **Labs:** idea: two or three draggable lines or planes whose intersection point (or lack of one) updates live
- **Notation:** $\mathbf{A}\mathbf{x} = \mathbf{b}$, $[\mathbf{A} \mid \mathbf{b}]$, $\mathbf{w}^\top\mathbf{x} + b = 0$
- **Length:** 20 min

#### 3.2 `gaussian-elimination` — Gaussian elimination step by step
- **Objective:** Apply elementary row operations to reach row echelon and reduced row echelon form, identify pivots and free variables, and back-substitute. Understand elimination as the workhorse behind solvers.
- **Concepts:** elementary row operations and why they preserve solutions; row echelon form; reduced row echelon form; pivots; free variables; back-substitution; partial pivoting for stability; operation count.
- **Prerequisites:** `linear-systems-geometry`
- **Practice:** new problem idea: `rref` (reduced row echelon form with partial pivoting and a tolerance)
- **Labs:** `row-reduction-stepper`
- **Notation:** $R_i \leftarrow R_i - c R_j$, $R_i \leftrightarrow R_j$, $\operatorname{rref}(\mathbf{A})$
- **Length:** 30 min

#### 3.3 `solution-sets` — One, none or infinitely many solutions
- **Objective:** Classify a system as having a unique solution, no solution or infinitely many, from its echelon form. Describe infinite solution sets as a particular solution plus the solutions of the homogeneous system.
- **Concepts:** consistency; homogeneous systems; trivial and non-trivial solutions; particular plus homogeneous structure; parametric description of solution sets; under- and over-determined systems.
- **Prerequisites:** `gaussian-elimination`
- **Practice:** none
- **Labs:** `row-reduction-stepper` (solution-set view)
- **Notation:** $\mathbf{x} = \mathbf{x}_p + t\,\mathbf{v}$
- **Length:** 20 min

#### 3.4 `linear-transformations` — What a matrix does to space
- **Objective:** Define linear transformations, find the matrix of a transformation from where it sends the basis vectors, and recognise rotations, scalings, shears, reflections and projections. Read matrix products as compositions of transformations.
- **Concepts:** linearity (additivity and homogeneity); columns as images of basis vectors; rotations, scalings, shears, reflections, projections in 2D; composition as matrix product; order of composition; non-linear maps for contrast.
- **Prerequisites:** `matrix-multiplication`, `functions-and-mappings`
- **Practice:** new problem idea: `rotate-points` (rotate 2D points by an angle with a rotation matrix)
- **Labs:** `matrix-as-transform`
- **Notation:** $T(\mathbf{x}) = \mathbf{A}\mathbf{x}$, $\mathbf{R}_\theta$, $T_2 \circ T_1$
- **Length:** 25 min

#### 3.5 `determinants` — Determinants as signed volume
- **Objective:** Interpret the determinant as the factor by which a matrix scales area or volume and its sign as orientation. Compute determinants of small matrices and through elimination, and connect a zero determinant to singularity.
- **Concepts:** area of the image of the unit square; sign and orientation; $2 \times 2$ and $3 \times 3$ formulas; cofactor expansion; determinant via elimination; multiplicativity; $\det(\mathbf{A}^\top) = \det(\mathbf{A})$; singular matrices collapse dimension; log-determinants in probability.
- **Prerequisites:** `linear-transformations`, `gaussian-elimination`
- **Practice:** new problem idea: `determinant-by-elimination` (determinant via row reduction, tracking swaps)
- **Labs:** `matrix-as-transform` (area readout)
- **Notation:** $\det(\mathbf{A})$, $|\mathbf{A}|$, $\log\det$
- **Length:** 25 min

#### 3.6 `matrix-inverse` — Undoing a transformation
- **Objective:** State the conditions under which a square matrix is invertible and compute an inverse by Gauss-Jordan elimination or the $2 \times 2$ formula. Know why numerical code solves systems instead of forming inverses.
- **Concepts:** inverse as the undo map; equivalent conditions for invertibility (non-zero determinant, full rank, trivial null space); Gauss-Jordan; $(\mathbf{A}\mathbf{B})^{-1} = \mathbf{B}^{-1}\mathbf{A}^{-1}$; inverse of transpose; solving versus inverting in practice.
- **Prerequisites:** `determinants`, `solution-sets`
- **Practice:** new problem idea: `inverse-2x2` (inverse of a 2x2 matrix or an error for a singular one)
- **Labs:** `matrix-as-transform` (apply then undo)
- **Notation:** $\mathbf{A}^{-1}$, $\mathbf{A}^{-\top}$
- **Length:** 20 min

#### 3.7 `lu-factorisation` — Elimination as a factorisation
- **Objective:** Record elimination steps as a factorisation $\mathbf{A} = \mathbf{L}\mathbf{U}$ (with pivoting, $\mathbf{P}\mathbf{A} = \mathbf{L}\mathbf{U}$) and use it to solve many systems with the same matrix cheaply.
- **Concepts:** elimination matrices; lower and upper triangular factors; forward and back substitution; pivoting and permutation matrices; reuse of a factorisation; cost comparison.
- **Prerequisites:** `matrix-inverse`, `special-matrices-and-trace`
- **Practice:** new problem idea: `triangular-solve` (forward substitution for a lower-triangular system)
- **Labs:** `row-reduction-stepper` (record-the-multipliers mode)
- **Notation:** $\mathbf{P}\mathbf{A} = \mathbf{L}\mathbf{U}$
- **Length:** 20 min

#### 3.8 `affine-maps` — Affine maps and homogeneous coordinates
- **Objective:** Describe affine maps as a linear map followed by a translation and represent them with homogeneous coordinates. Recognise a neural network layer $\mathbf{W}\mathbf{x} + \mathbf{b}$ as an affine map.
- **Concepts:** translation is not linear; affine maps; composition of affine maps; homogeneous coordinates and augmented matrices; affine layers; affine invariance; robot poses preview.
- **Prerequisites:** `linear-transformations`
- **Practice:** new problem idea: `affine-layer` (compute $\mathbf{X}\mathbf{W}^\top + \mathbf{b}$ for a batch)
- **Labs:** `matrix-as-transform` (translation slider in homogeneous mode)
- **Notation:** $\mathbf{x} \mapsto \mathbf{A}\mathbf{x} + \mathbf{b}$, $\begin{bmatrix}\mathbf{A} & \mathbf{b}\\ \mathbf{0}^\top & 1\end{bmatrix}$
- **Length:** 20 min

---

## Module 4: Vector spaces and rank

Module slug: `vector-spaces`. Goal: understand span, independence, basis, dimension and rank well enough to reason about what a model can and cannot represent.

#### 4.1 `span` — Everything reachable by combination
- **Objective:** Determine the span of a set of vectors and describe it geometrically as a point, line, plane or whole space. Decide whether a vector lies in a span by solving a linear system.
- **Concepts:** span as the set of all linear combinations; geometric pictures in 2D and 3D; membership test via $\mathbf{A}\mathbf{x} = \mathbf{b}$; spanning sets; representational capacity of a linear model.
- **Prerequisites:** `vectors`, `solution-sets`
- **Practice:** none
- **Labs:** `span-and-independence`
- **Notation:** $\operatorname{span}\{\mathbf{v}_1, \dots, \mathbf{v}_k\}$
- **Length:** 20 min

#### 4.2 `linear-independence` — Redundancy among vectors
- **Objective:** Test a set of vectors for linear independence and identify redundant vectors. Connect independence to unique representation and to collinear features in data.
- **Concepts:** definition through the trivial combination; tests via elimination; dependence as redundancy; at most $n$ independent vectors in $\mathbb{R}^n$; multicollinearity in regression.
- **Prerequisites:** `span`
- **Practice:** none
- **Labs:** `span-and-independence` (dependence detector)
- **Notation:** $\sum_i c_i\mathbf{v}_i = \mathbf{0} \Rightarrow c_i = 0$
- **Length:** 20 min

#### 4.3 `subspaces` — Subspaces of a vector space
- **Objective:** Check the subspace conditions and recognise common subspaces and non-examples. Understand vector spaces abstractly enough to see functions and polynomials as vectors.
- **Concepts:** vector space axioms in outline; subspace test (contains zero, closed under addition and scaling); lines and planes through the origin; affine subsets are not subspaces; function spaces and polynomial spaces as vector spaces.
- **Prerequisites:** `linear-independence`
- **Practice:** none
- **Labs:** idea: draw a set and test closure by dragging two members and watching whether their sum stays inside
- **Notation:** $V$, $W \le V$, $\mathcal{P}_n$
- **Length:** 15 min

#### 4.4 `column-and-null-space` — Column space and null space
- **Objective:** Compute the column space and null space of a matrix and interpret them as reachable outputs and lost inputs. Use them to decide when $\mathbf{A}\mathbf{x} = \mathbf{b}$ is solvable and when solutions are unique.
- **Concepts:** column space; null space (kernel); solvability condition; uniqueness and the null space; computing a null-space basis from RREF; information lost by a projection.
- **Prerequisites:** `subspaces`
- **Practice:** none
- **Labs:** `span-and-independence` (matrix mode showing image and kernel)
- **Notation:** $\operatorname{col}(\mathbf{A})$, $\mathcal{C}(\mathbf{A})$, $\operatorname{null}(\mathbf{A})$, $\ker(\mathbf{A})$, $\mathcal{N}(\mathbf{A})$
- **Length:** 25 min

#### 4.5 `basis-and-coordinates` — Bases and the coordinates they give
- **Objective:** Define a basis, find coordinates of a vector relative to a basis and explain why they are unique. Recognise the standard basis and non-standard bases used in practice.
- **Concepts:** basis as an independent spanning set; coordinates relative to a basis; uniqueness of coordinates; standard basis; bases for column and null spaces; bases in function spaces (polynomials, Fourier) in outline.
- **Prerequisites:** `column-and-null-space`
- **Practice:** none
- **Labs:** idea: a skewed coordinate grid drawn from two chosen basis vectors, with a point's coordinates read off live
- **Notation:** $\mathcal{B} = \{\mathbf{b}_1, \dots, \mathbf{b}_n\}$, $[\mathbf{x}]_\mathcal{B}$, $\mathbf{e}_i$
- **Length:** 20 min

#### 4.6 `dimension-and-rank` — How many independent directions: rank and nullity
- **Objective:** Compute the dimension of a subspace and the rank and nullity of a matrix, and apply the rank-nullity theorem. Interpret rank as the number of independent directions a matrix can output.
- **Concepts:** dimension; rank as dimension of the column space; row rank equals column rank; nullity; rank-nullity theorem; full rank and rank deficiency; rank of products; low-rank structure preview.
- **Prerequisites:** `basis-and-coordinates`
- **Practice:** new problem idea: `matrix-rank` (rank via elimination with a numerical tolerance)
- **Labs:** `span-and-independence` (rank counter)
- **Notation:** $\dim V$, $\operatorname{rank}(\mathbf{A})$, $\operatorname{nullity}(\mathbf{A})$
- **Length:** 20 min

#### 4.7 `change-of-basis` — Same map, different coordinates
- **Objective:** Convert coordinates between bases with a change-of-basis matrix and express a linear map in a new basis. Understand similar matrices as the same transformation seen in different coordinates.
- **Concepts:** change-of-basis matrix; converting coordinates both ways; matrix of a map in a new basis; similarity $\mathbf{P}^{-1}\mathbf{A}\mathbf{P}$; choosing a basis that makes a map simple (motivation for eigenvectors).
- **Prerequisites:** `dimension-and-rank`, `matrix-inverse`
- **Practice:** none
- **Labs:** idea: two overlaid grids for two bases, with a transformation shown in either coordinate system
- **Notation:** $\mathbf{P}_{\mathcal{B} \leftarrow \mathcal{C}}$, $\mathbf{P}^{-1}\mathbf{A}\mathbf{P}$
- **Length:** 25 min

---

## Module 5: Inner products, orthogonality and least squares

Module slug: `orthogonality`. Goal: use orthogonality to project, decompose and fit, ending with linear regression in matrix form.

#### 5.1 `inner-products` — Inner products and the geometry they induce
- **Objective:** Generalise the dot product to inner products, and derive norms, distances and angles from them. Recognise weighted inner products and where they appear.
- **Concepts:** inner product axioms; induced norm; angles and orthogonality in general inner product spaces; weighted inner products $\mathbf{x}^\top\mathbf{M}\mathbf{y}$; Mahalanobis distance preview; inner products of functions in outline.
- **Prerequisites:** `dot-product`, `subspaces`
- **Practice:** none
- **Labs:** idea: a weighted inner product whose unit circle deforms into an ellipse as weights change
- **Notation:** $\langle \mathbf{x}, \mathbf{y} \rangle$, $\langle \mathbf{x}, \mathbf{y} \rangle_\mathbf{M}$, $\|\mathbf{x}\| = \sqrt{\langle \mathbf{x}, \mathbf{x} \rangle}$
- **Length:** 20 min

#### 5.2 `orthogonal-complements` — Orthogonal sets and the four fundamental subspaces
- **Objective:** Identify orthogonal sets and orthogonal complements and show that orthogonal non-zero vectors are independent. Relate the four fundamental subspaces of a matrix through orthogonality.
- **Concepts:** orthogonal sets; independence of orthogonal vectors; orthogonal complement; row space and left null space; null space is orthogonal to row space; left null space is orthogonal to column space; dimensions of the four subspaces.
- **Prerequisites:** `inner-products`, `dimension-and-rank`
- **Practice:** none
- **Labs:** `span-and-independence` (show complement)
- **Notation:** $W^\perp$, $\operatorname{row}(\mathbf{A})$, $\mathcal{N}(\mathbf{A}^\top)$
- **Length:** 20 min

#### 5.3 `orthonormal-bases` — Orthonormal bases and orthogonal matrices
- **Objective:** Work with orthonormal bases, where coordinates are just dot products, and with orthogonal matrices, which preserve lengths and angles. Recognise rotations and reflections as orthogonal matrices.
- **Concepts:** orthonormal sets; coordinates by projection; orthogonal matrices $\mathbf{Q}^\top\mathbf{Q} = \mathbf{I}$; preservation of norms and inner products; determinant $\pm 1$; rotations and reflections; orthogonal initialisation preview.
- **Prerequisites:** `orthogonal-complements`
- **Practice:** new problem idea: `is-orthogonal` (check $\mathbf{Q}^\top\mathbf{Q} \approx \mathbf{I}$ within a tolerance)
- **Labs:** `matrix-as-transform` (orthogonal preset family)
- **Notation:** $\mathbf{Q}$, $\mathbf{Q}^\top = \mathbf{Q}^{-1}$
- **Length:** 15 min

#### 5.4 `orthogonal-projection` — Projecting onto lines and subspaces
- **Objective:** Project a vector onto a line and onto a subspace, and show that the residual is orthogonal to the subspace. Build and recognise projection matrices.
- **Concepts:** projection onto a line; projection onto the column space of $\mathbf{A}$; residual orthogonality; projection matrix $\mathbf{A}(\mathbf{A}^\top\mathbf{A})^{-1}\mathbf{A}^\top$; idempotence and symmetry; projection with an orthonormal basis.
- **Prerequisites:** `orthonormal-bases`
- **Practice:** new problem idea: `project-onto-line` (project rows of a matrix onto a direction)
- **Labs:** `vector-playground` (projection mode)
- **Notation:** $\operatorname{proj}_W(\mathbf{x})$, $\mathbf{P}^2 = \mathbf{P}$, $\mathbf{P} = \mathbf{Q}\mathbf{Q}^\top$
- **Length:** 25 min

#### 5.5 `gram-schmidt-and-qr` — Gram-Schmidt and the QR factorisation
- **Objective:** Turn any basis into an orthonormal one with the Gram-Schmidt process and record the result as $\mathbf{A} = \mathbf{Q}\mathbf{R}$. Know why modified Gram-Schmidt or Householder reflections are used numerically.
- **Concepts:** Gram-Schmidt step by step; QR factorisation; upper triangular $\mathbf{R}$; classical versus modified Gram-Schmidt; Householder reflections in outline; loss of orthogonality in floating point.
- **Prerequisites:** `orthogonal-projection`
- **Practice:** new problem idea: `gram-schmidt` (orthonormalise columns, skipping dependent ones)
- **Labs:** idea: three vectors in 3D straightened one at a time, with each subtracted projection drawn
- **Notation:** $\mathbf{A} = \mathbf{Q}\mathbf{R}$
- **Length:** 25 min

#### 5.6 `least-squares` — The best approximate solution
- **Objective:** Solve inconsistent systems in the least-squares sense via the normal equations and via QR, and interpret the solution as a projection. Understand why least squares minimises the sum of squared residuals.
- **Concepts:** overdetermined systems; residuals; minimising $\|\mathbf{A}\mathbf{x} - \mathbf{b}\|_2^2$; normal equations; geometric derivation via projection; solving with QR; conditioning of $\mathbf{A}^\top\mathbf{A}$.
- **Prerequisites:** `gram-schmidt-and-qr`
- **Practice:** `mean-squared-error`
- **Labs:** `least-squares-fit`
- **Notation:** $\hat{\mathbf{x}} = \arg\min_\mathbf{x}\|\mathbf{A}\mathbf{x} - \mathbf{b}\|_2^2$, $\mathbf{A}^\top\mathbf{A}\hat{\mathbf{x}} = \mathbf{A}^\top\mathbf{b}$
- **Length:** 25 min

#### 5.7 `linear-regression-matrix-form` — Regression as a matrix problem
- **Objective:** Set up linear regression with a design matrix and bias column, derive the closed-form solution and compare it with gradient descent. Interpret coefficients, residuals and the fitted values as a projection.
- **Concepts:** model $\hat{\mathbf{y}} = \mathbf{X}\mathbf{w}$; bias via a column of ones; mean squared error; closed-form solution; hat matrix; fitted values and residuals; when the closed form fails (rank deficiency); the gradient of the MSE (preview of calculus).
- **Prerequisites:** `least-squares`, `data-as-matrices`
- **Practice:** `mean-squared-error`; `linear-regression-gd-step`
- **Labs:** `least-squares-fit` (regression mode)
- **Notation:** $\mathbf{X}$, $\mathbf{w}$, $\hat{\mathbf{y}}$, $\mathbf{H} = \mathbf{X}(\mathbf{X}^\top\mathbf{X})^{-1}\mathbf{X}^\top$
- **Length:** 25 min

---

## Module 6: Eigenvalues and spectral structure

Module slug: `eigen-and-spectral`. Goal: find the directions a matrix leaves unchanged and use them to understand powers, dynamics, curvature and covariance.

#### 6.1 `eigenvectors-intuition` — Directions a matrix only stretches
- **Objective:** Define eigenvectors and eigenvalues and find them geometrically for $2 \times 2$ matrices. Explain why eigenvectors make a matrix's action easy to describe.
- **Concepts:** $\mathbf{A}\mathbf{v} = \lambda\mathbf{v}$; invariant directions; stretching, shrinking and flipping; eigenspaces; matrices with no real eigenvectors (rotations); eigenvectors of projections and reflections.
- **Prerequisites:** `linear-transformations`, `column-and-null-space`
- **Practice:** none
- **Labs:** `eigen-direction-finder`
- **Notation:** $\lambda$, $\mathbf{v}$, $E_\lambda$
- **Length:** 20 min

#### 6.2 `characteristic-polynomial` — Computing eigenvalues
- **Objective:** Compute eigenvalues from the characteristic polynomial and eigenvectors from null spaces. Use the trace and determinant as checks, and interpret complex eigenvalues as rotation.
- **Concepts:** $\det(\mathbf{A} - \lambda\mathbf{I}) = 0$; $2 \times 2$ shortcut with trace and determinant; algebraic and geometric multiplicity; complex conjugate eigenvalues; eigenvalues of triangular matrices; why numerical software does not use the polynomial.
- **Prerequisites:** `eigenvectors-intuition`, `determinants`
- **Practice:** new problem idea: `eigen-2x2` (eigenvalues of a 2x2 matrix, real or complex)
- **Labs:** `eigen-direction-finder` (polynomial plot)
- **Notation:** $p(\lambda) = \det(\mathbf{A} - \lambda\mathbf{I})$, $\sum\lambda_i = \operatorname{tr}\mathbf{A}$, $\prod\lambda_i = \det\mathbf{A}$
- **Length:** 25 min

#### 6.3 `diagonalisation` — Diagonalisation and matrix powers
- **Objective:** Diagonalise a matrix with a full set of eigenvectors and use it to compute powers and functions of matrices. Recognise when a matrix cannot be diagonalised.
- **Concepts:** $\mathbf{A} = \mathbf{P}\mathbf{D}\mathbf{P}^{-1}$; conditions for diagonalisability; powers $\mathbf{A}^k$; functions of matrices; defective matrices; change of basis to the eigenbasis.
- **Prerequisites:** `characteristic-polynomial`, `change-of-basis`
- **Practice:** none
- **Labs:** idea: apply a matrix repeatedly to a cloud of points and watch them align with the dominant eigenvector
- **Notation:** $\mathbf{A} = \mathbf{P}\mathbf{D}\mathbf{P}^{-1}$, $\mathbf{A}^k = \mathbf{P}\mathbf{D}^k\mathbf{P}^{-1}$, $\boldsymbol{\Lambda}$
- **Length:** 20 min

#### 6.4 `spectral-theorem` — Symmetric matrices and the spectral theorem
- **Objective:** State the spectral theorem for real symmetric matrices and use the eigendecomposition $\mathbf{A} = \mathbf{Q}\boldsymbol{\Lambda}\mathbf{Q}^\top$. Interpret it as a rotation, an axis-aligned scaling and a rotation back.
- **Concepts:** real eigenvalues; orthogonal eigenvectors; $\mathbf{A} = \mathbf{Q}\boldsymbol{\Lambda}\mathbf{Q}^\top$; sum of rank-one projections $\sum\lambda_i\mathbf{q}_i\mathbf{q}_i^\top$; Rayleigh quotient and extreme eigenvalues.
- **Prerequisites:** `diagonalisation`, `orthonormal-bases`
- **Practice:** none
- **Labs:** `eigen-direction-finder` (symmetric mode)
- **Notation:** $\mathbf{A} = \mathbf{Q}\boldsymbol{\Lambda}\mathbf{Q}^\top$, $R(\mathbf{x}) = \frac{\mathbf{x}^\top\mathbf{A}\mathbf{x}}{\mathbf{x}^\top\mathbf{x}}$
- **Length:** 25 min

#### 6.5 `quadratic-forms` — Quadratic forms, definiteness and covariance
- **Objective:** Classify a symmetric matrix as positive definite, positive semidefinite or indefinite and picture its quadratic form as a bowl, valley or saddle. Show that covariance and Gram matrices are positive semidefinite.
- **Concepts:** $\mathbf{x}^\top\mathbf{A}\mathbf{x}$; definiteness through eigenvalues; level sets as ellipses or hyperbolas; curvature of quadratic objectives; covariance matrices and Gram matrices are PSD; kernels as PSD similarity.
- **Prerequisites:** `spectral-theorem`
- **Practice:** none
- **Labs:** `quadratic-form-surface`
- **Notation:** $\mathbf{A} \succ 0$, $\mathbf{A} \succeq 0$, $\mathbf{x}^\top\mathbf{A}\mathbf{x}$
- **Length:** 25 min

#### 6.6 `power-iteration` — Finding eigenvectors numerically
- **Objective:** Implement power iteration to find the dominant eigenvector and explain its convergence rate. See it at work in ranking and in estimating a matrix's spectral norm.
- **Concepts:** repeated multiplication and normalisation; convergence governed by $|\lambda_2 / \lambda_1|$; Rayleigh quotient estimate; deflation in outline; link-based ranking; spectral norm estimation for spectral normalisation.
- **Prerequisites:** `diagonalisation`
- **Practice:** new problem idea: `power-iteration` (dominant eigenpair to a tolerance)
- **Labs:** `eigen-direction-finder` (iterate button)
- **Notation:** $\mathbf{v}_{k+1} = \mathbf{A}\mathbf{v}_k / \|\mathbf{A}\mathbf{v}_k\|$
- **Length:** 20 min

#### 6.7 `markov-chains` — Markov chains and stationary distributions
- **Objective:** Represent a Markov chain with a transition matrix, compute multi-step probabilities, and find a stationary distribution as an eigenvector with eigenvalue one. Know when chains converge.
- **Concepts:** states and transitions; row-stochastic matrices; $n$-step transitions as matrix powers; stationary distribution; irreducibility and aperiodicity in outline; mixing; random-walk ranking; foundation for MCMC and reinforcement learning.
- **Prerequisites:** `power-iteration`
- **Practice:** new problem idea: `stationary-distribution` (stationary vector of a small transition matrix)
- **Labs:** idea: a state graph with animated probability mass flowing until it settles
- **Notation:** $\mathbf{P}$, $P_{ij} = \Pr(X_{t+1} = j \mid X_t = i)$, $\boldsymbol{\pi}^\top\mathbf{P} = \boldsymbol{\pi}^\top$
- **Length:** 25 min

#### 6.8 `linear-dynamics` — Linear dynamical systems and stability
- **Objective:** Predict whether repeated application of a matrix makes a state grow, decay or oscillate from its eigenvalues. Connect this to exploding and vanishing gradients in deep and recurrent networks and to control systems.
- **Concepts:** $\mathbf{x}_{t+1} = \mathbf{A}\mathbf{x}_t$; spectral radius; stability conditions; oscillation from complex eigenvalues; continuous-time systems and the matrix exponential in outline; gradient products through many layers.
- **Prerequisites:** `diagonalisation`
- **Practice:** none
- **Labs:** idea: a 2D phase portrait whose trajectories spiral in or out as the learner edits the matrix
- **Notation:** $\rho(\mathbf{A})$, $e^{\mathbf{A}t}$
- **Length:** 20 min

---

## Module 7: Matrix decompositions and numerical linear algebra

Module slug: `matrix-decompositions`. Goal: master the singular value decomposition and its uses, and compute reliably in floating point.

#### 7.1 `svd-geometry` — The SVD as rotate, stretch, rotate
- **Objective:** Describe any matrix as a rotation (or reflection), an axis-aligned stretch and another rotation. Interpret singular values as the lengths of the axes of the ellipse that the unit circle maps to.
- **Concepts:** unit circle to ellipse; right singular vectors as input directions; left singular vectors as output directions; singular values as stretch factors; SVD exists for every matrix, square or not.
- **Prerequisites:** `spectral-theorem`
- **Practice:** none
- **Labs:** `svd-stretch`
- **Notation:** $\mathbf{A} = \mathbf{U}\boldsymbol{\Sigma}\mathbf{V}^\top$, $\sigma_1 \ge \sigma_2 \ge \dots \ge 0$
- **Length:** 20 min

#### 7.2 `computing-the-svd` — Computing and reading the SVD
- **Objective:** Relate the SVD to the eigendecompositions of $\mathbf{A}^\top\mathbf{A}$ and $\mathbf{A}\mathbf{A}^\top$, and read rank, column space and null space from it. Distinguish full, thin and compact SVDs.
- **Concepts:** singular values as square roots of eigenvalues of $\mathbf{A}^\top\mathbf{A}$; full versus thin versus compact SVD; rank as number of non-zero singular values; bases for the four fundamental subspaces; outer-product expansion $\sum\sigma_i\mathbf{u}_i\mathbf{v}_i^\top$.
- **Prerequisites:** `svd-geometry`, `orthogonal-complements`
- **Practice:** none
- **Labs:** `svd-stretch` (factor view)
- **Notation:** $\mathbf{A} = \sum_{i=1}^{r}\sigma_i\mathbf{u}_i\mathbf{v}_i^\top$
- **Length:** 25 min

#### 7.3 `low-rank-approximation` — Low-rank approximation
- **Objective:** Truncate the SVD to get the best rank-$k$ approximation of a matrix and measure the error. Apply low rank to compression, denoising and parameter-efficient fine-tuning.
- **Concepts:** truncated SVD; Eckart-Young-Mirsky theorem; error in Frobenius and spectral norm; energy captured by top singular values; image compression; low-rank weight updates; parameter counts of factorised matrices.
- **Prerequisites:** `computing-the-svd`
- **Practice:** new problem idea: `rank-k-approx` (best rank-k approximation and its Frobenius error)
- **Labs:** `svd-stretch` (image compression mode)
- **Notation:** $\mathbf{A}_k$, $\|\mathbf{A} - \mathbf{A}_k\|_F^2 = \sum_{i>k}\sigma_i^2$
- **Length:** 25 min

#### 7.4 `pseudoinverse` — The pseudoinverse
- **Objective:** Define the Moore-Penrose pseudoinverse through the SVD and use it to get least-squares and minimum-norm solutions. Know how small singular values make it unstable and how truncation or regularisation helps.
- **Concepts:** pseudoinverse via SVD; least-squares solution for tall matrices; minimum-norm solution for wide matrices; small singular values and instability; truncated pseudoinverse; ridge regression as a filtered pseudoinverse.
- **Prerequisites:** `low-rank-approximation`, `least-squares`
- **Practice:** none
- **Labs:** idea: a slider for a matrix's smallest singular value showing the solution blow up as it nears zero
- **Notation:** $\mathbf{A}^+ = \mathbf{V}\boldsymbol{\Sigma}^+\mathbf{U}^\top$
- **Length:** 20 min

#### 7.5 `principal-component-analysis` — PCA: directions of greatest variance
- **Objective:** Derive PCA as finding the directions of maximum variance, compute it from the covariance eigendecomposition or the SVD of centred data, and choose the number of components. Use PCA for visualisation, compression and whitening.
- **Concepts:** centring; covariance matrix; variance along a direction as a quadratic form; principal directions and scores; explained variance ratio; PCA via SVD; reconstruction error; whitening; limitations (linearity, scale sensitivity).
- **Prerequisites:** `low-rank-approximation`, `quadratic-forms`
- **Practice:** new problem idea: `pca-project` (project centred data onto the top k components)
- **Labs:** `pca-projector`
- **Notation:** $\bar{\mathbf{x}}$, $\mathbf{S} = \frac{1}{n-1}\mathbf{X}_c^\top\mathbf{X}_c$, $\mathbf{Z} = \mathbf{X}_c\mathbf{V}_k$
- **Length:** 30 min

#### 7.6 `cholesky-and-choosing-factorisations` — Cholesky and choosing a factorisation
- **Objective:** Compute the Cholesky factorisation of a positive definite matrix and use it to solve systems and sample correlated Gaussians. Choose between LU, QR, Cholesky, eigendecomposition and SVD for a given task.
- **Concepts:** $\mathbf{A} = \mathbf{L}\mathbf{L}^\top$; existence for positive definite matrices; solving with two triangular systems; sampling $\mathcal{N}(\boldsymbol{\mu}, \boldsymbol{\Sigma})$; log-determinant from the Cholesky factor; cost and stability comparison of factorisations.
- **Prerequisites:** `quadratic-forms`, `lu-factorisation`
- **Practice:** new problem idea: `cholesky` (Cholesky factor or an error when not positive definite)
- **Labs:** idea: a decision table where the learner picks a factorisation for each task and sees cost and stability notes
- **Notation:** $\mathbf{A} = \mathbf{L}\mathbf{L}^\top$
- **Length:** 20 min

#### 7.7 `matrix-norms-and-conditioning` — Matrix norms and the condition number
- **Objective:** Compute operator, spectral, Frobenius and nuclear norms and the condition number, and explain how conditioning bounds error amplification. Recognise ill-conditioned problems in regression and optimisation.
- **Concepts:** induced (operator) norms; spectral norm as $\sigma_{\max}$; Frobenius and nuclear norms; condition number $\sigma_{\max}/\sigma_{\min}$; sensitivity of $\mathbf{A}\mathbf{x} = \mathbf{b}$ to perturbations; conditioning and gradient descent speed (preview); preconditioning in outline.
- **Prerequisites:** `computing-the-svd`
- **Practice:** new problem idea: `condition-number` (spectral condition number via singular values)
- **Labs:** `svd-stretch` (condition readout)
- **Notation:** $\|\mathbf{A}\|_2$, $\|\mathbf{A}\|_*$, $\kappa(\mathbf{A})$
- **Length:** 20 min

#### 7.8 `floating-point` — Floating-point numbers and numerical stability
- **Objective:** Explain how floating-point numbers are stored, what rounding, overflow and underflow do, and why some formulas lose accuracy. Compare FP32, FP16, BF16 and FP8 and apply standard stabilisation tricks.
- **Concepts:** sign, exponent and mantissa; machine epsilon; rounding error; overflow and underflow; catastrophic cancellation; non-associativity of floating-point addition; FP32, FP16, BF16 and FP8 ranges and precision; stable computation patterns (subtracting the max, log-space arithmetic, Kahan summation in outline).
- **Prerequisites:** `number-systems`, `asymptotic-notation`
- **Practice:** `stable-softmax`
- **Labs:** `quantisation-explorer` (float-format mode)
- **Notation:** $\varepsilon_{\text{mach}}$, $\operatorname{fl}(x)$
- **Length:** 25 min

---

## Module 8: Calculus of one variable

Module slug: `calculus-of-one-variable`. Goal: a working, ML-oriented command of derivatives, approximations and integrals.

#### 8.1 `functions-and-graphs` — The function families ML relies on
- **Objective:** Recognise linear, polynomial, exponential, logarithmic, trigonometric and piecewise functions from their formulas and graphs. Predict how shifting, scaling and composing changes a graph.
- **Concepts:** linear and affine functions; polynomials; exponentials and logarithms; trigonometric functions; piecewise functions such as ReLU and absolute value; transformations of graphs; monotonicity; even and odd functions.
- **Prerequisites:** `functions-and-mappings`
- **Practice:** `leaky-relu`
- **Labs:** `activation-explorer` (general function mode)
- **Notation:** $f(x)$, $e^x$, $\ln x$, $\log_b x$, $\max(0, x)$, $|x|$
- **Length:** 20 min

#### 8.2 `limits-and-continuity` — Limits and continuity
- **Objective:** Evaluate limits informally and with the epsilon-delta definition, and decide whether a function is continuous. Recognise limits that underlie derivatives, asymptotes and numerical precision.
- **Concepts:** one-sided limits; limits at infinity; the epsilon-delta definition; continuity and types of discontinuity; squeeze theorem; limits of sequences preview.
- **Prerequisites:** `functions-and-graphs`, `quantifiers`
- **Practice:** none
- **Labs:** idea: an epsilon band and a delta window the learner shrinks to test a limit claim
- **Notation:** $\lim_{x \to a} f(x)$, $\lim_{x \to a^+}$, $\varepsilon$, $\delta$
- **Length:** 25 min

#### 8.3 `derivatives` — The derivative and its rules
- **Objective:** Define the derivative as a limit of difference quotients and interpret it as slope and rate of change. Differentiate with the power, sum, product and quotient rules and know where functions such as ReLU are not differentiable.
- **Concepts:** difference quotients; tangent lines; differentiability; derivative of common functions; linearity of differentiation; product and quotient rules; higher derivatives; kinks and subgradients (ReLU at zero); numerical derivative by finite differences.
- **Prerequisites:** `limits-and-continuity`
- **Practice:** `leaky-relu` (reason about its derivative); new problem idea: `finite-difference` (central-difference derivative estimate)
- **Labs:** idea: a secant line whose second point slides towards the first until it becomes the tangent
- **Notation:** $f'(x)$, $\frac{df}{dx}$, $\frac{d}{dx}$, $f''(x)$, $\dot{x}$
- **Length:** 30 min

#### 8.4 `chain-rule` — Differentiating compositions
- **Objective:** Differentiate compositions of functions with the chain rule and trace derivatives through a chain of nested operations. See the chain rule as the single idea behind backpropagation.
- **Concepts:** composition; chain rule in Lagrange and Leibniz notation; long chains; computational graphs for one variable; local derivatives multiplied along a path; implicit differentiation in outline.
- **Prerequisites:** `derivatives`
- **Practice:** `sigmoid` (derivative via the chain rule)
- **Labs:** `backprop-tracer` (scalar chain mode)
- **Notation:** $(f \circ g)'(x) = f'(g(x))\,g'(x)$, $\frac{dz}{dx} = \frac{dz}{dy}\frac{dy}{dx}$
- **Length:** 25 min

#### 8.5 `exp-log-and-sigmoid` — Exponentials, logarithms, sigmoid and log-sum-exp
- **Objective:** Use the algebra and calculus of exponentials and logarithms, and derive the sigmoid and softmax derivatives. Compute log-sum-exp and softmax without overflow.
- **Concepts:** exponent and log laws; derivatives of $e^x$ and $\ln x$; natural versus base-2 logs; sigmoid and its derivative $\sigma(1-\sigma)$; tanh; softplus; log-sum-exp and the max-shift trick; softmax as normalised exponentials; log-probabilities.
- **Prerequisites:** `chain-rule`, `floating-point`
- **Practice:** `sigmoid`; `stable-softmax`
- **Labs:** `activation-explorer`; `softmax-temperature`
- **Notation:** $\sigma(x) = \frac{1}{1 + e^{-x}}$, $\tanh$, $\operatorname{softplus}$, $\operatorname{LSE}(\mathbf{x}) = \log\sum_i e^{x_i}$, $\operatorname{softmax}(\mathbf{x})_i$
- **Length:** 25 min

#### 8.6 `taylor-approximation` — Linear and Taylor approximation
- **Objective:** Approximate functions locally by tangent lines and Taylor polynomials and bound the error. Use first- and second-order approximations to understand optimisation steps and numerical derivatives.
- **Concepts:** linearisation; Taylor polynomials and series; remainder term; radius of convergence in outline; first-order and second-order models of a loss; finite-difference error analysis.
- **Prerequisites:** `exp-log-and-sigmoid`
- **Practice:** new problem idea: `taylor-exp` (Taylor approximation of exp to n terms and its error)
- **Labs:** idea: a polynomial-order slider overlaying Taylor approximations on a curve around a movable centre
- **Notation:** $f(x) \approx f(a) + f'(a)(x - a) + \tfrac{1}{2}f''(a)(x - a)^2$, $O((x-a)^3)$
- **Length:** 20 min

#### 8.7 `integrals` — Integrals, area and accumulation
- **Objective:** Define the definite integral through Riemann sums, evaluate integrals with antiderivatives, substitution and integration by parts, and interpret integrals as accumulated quantities and probabilities.
- **Concepts:** Riemann sums and partitions; definite integral; fundamental theorem of calculus; antiderivatives; substitution; integration by parts; improper integrals; the Gaussian integral; numerical integration (trapezoid rule).
- **Prerequisites:** `derivatives`, `sums-and-products`
- **Practice:** new problem idea: `trapezoid-integral` (trapezoid-rule integral of sampled values)
- **Labs:** idea: a partition slider showing Riemann rectangles converging to the area
- **Notation:** $\int_a^b f(x)\,dx$, $F(x)$, $\int_{-\infty}^{\infty}e^{-x^2}dx = \sqrt{\pi}$
- **Length:** 30 min

#### 8.8 `sequences-series-and-averages` — Sequences, series and moving averages
- **Objective:** Decide whether sequences and series converge, sum geometric series, and analyse exponential moving averages including bias correction. Recognise these in optimisers, discounting and smoothing.
- **Concepts:** sequences and limits; geometric series; convergence tests in outline; exponential moving average as a geometric weighting; effective window $1/(1-\beta)$; bias correction at start-up; discounted returns preview.
- **Prerequisites:** `limits-and-continuity`, `sums-and-products`
- **Practice:** new problem idea: `ema` (exponential moving average with optional bias correction)
- **Labs:** idea: a noisy signal with an EMA overlay and a $\beta$ slider
- **Notation:** $(a_n)$, $\sum_{k=0}^\infty r^k = \frac{1}{1-r}$, $m_t = \beta m_{t-1} + (1 - \beta)x_t$, $\hat{m}_t$
- **Length:** 20 min

---

## Module 9: Multivariable calculus and automatic differentiation

Module slug: `multivariable-calculus`. Goal: differentiate functions of many variables, including vector- and matrix-valued ones, and understand how autodiff does it at scale.

#### 9.1 `functions-of-several-variables` — Surfaces, level sets and contours
- **Objective:** Visualise functions of two or more variables as surfaces, contour plots and level sets. Read a loss landscape from its contours.
- **Concepts:** scalar fields; graphs as surfaces; level curves and level sets; contour plots; slices; loss landscapes and their features (valleys, ridges, plateaus).
- **Prerequisites:** `functions-and-graphs`, `vectors`
- **Practice:** none
- **Labs:** `gradient-field` (contour mode)
- **Notation:** $f: \mathbb{R}^n \to \mathbb{R}$, $\{\mathbf{x} : f(\mathbf{x}) = c\}$
- **Length:** 15 min

#### 9.2 `partial-derivatives` — Partial derivatives
- **Objective:** Compute partial derivatives by holding other variables fixed and interpret them as slopes along coordinate directions. Check partial derivatives numerically.
- **Concepts:** definition of the partial derivative; geometric meaning; rules carry over from one variable; mixed partials and symmetry; numerical partial derivatives.
- **Prerequisites:** `functions-of-several-variables`, `derivatives`
- **Practice:** `linear-regression-gd-step`
- **Labs:** `gradient-field` (slice mode)
- **Notation:** $\frac{\partial f}{\partial x_i}$, $\partial_i f$, $f_x$
- **Length:** 20 min

#### 9.3 `gradients` — Gradients and directional derivatives
- **Objective:** Assemble partial derivatives into the gradient, use it to compute directional derivatives, and show that it points in the direction of steepest ascent and is perpendicular to level sets.
- **Concepts:** gradient vector; directional derivative as a dot product; steepest ascent and descent; gradient orthogonal to level sets; magnitude as maximal rate of change; gradient of a sum.
- **Prerequisites:** `partial-derivatives`, `dot-product`
- **Practice:** `linear-regression-gd-step`
- **Labs:** `gradient-field`
- **Notation:** $\nabla f(\mathbf{x})$, $\nabla_\theta L$, $D_\mathbf{u}f = \nabla f \cdot \mathbf{u}$
- **Length:** 25 min

#### 9.4 `jacobians` — Jacobians and linearisation of maps
- **Objective:** Compute the Jacobian of a vector-valued function and use it as the best linear approximation of the map near a point. Read the shapes of Jacobians in neural network layers.
- **Concepts:** vector-valued functions; Jacobian matrix and its shape; first-order approximation $f(\mathbf{x} + \boldsymbol{\delta}) \approx f(\mathbf{x}) + \mathbf{J}\boldsymbol{\delta}$; Jacobian of a linear layer and of element-wise activations (diagonal); Jacobian determinant preview.
- **Prerequisites:** `gradients`, `matrices`
- **Practice:** `sigmoid` (diagonal Jacobian of an element-wise map)
- **Labs:** idea: a small grid around a point mapped through a non-linear function next to its Jacobian approximation
- **Notation:** $\mathbf{J}_f(\mathbf{x}) = \frac{\partial \mathbf{f}}{\partial \mathbf{x}}$, $J_{ij} = \frac{\partial f_i}{\partial x_j}$
- **Length:** 25 min

#### 9.5 `multivariate-chain-rule` — The chain rule in many dimensions
- **Objective:** Apply the multivariate chain rule as a product of Jacobians and as a sum over paths in a computational graph. Compute gradients through a two-layer network by hand.
- **Concepts:** total derivative; chain rule as Jacobian products; sum over paths; computational graphs; gradients through compositions such as $L(\sigma(\mathbf{W}\mathbf{x} + \mathbf{b}))$; total versus partial derivatives.
- **Prerequisites:** `jacobians`, `chain-rule`
- **Practice:** `linear-regression-gd-step`
- **Labs:** `backprop-tracer` (vector mode)
- **Notation:** $\frac{\partial L}{\partial \mathbf{x}} = \frac{\partial L}{\partial \mathbf{y}}\frac{\partial \mathbf{y}}{\partial \mathbf{x}}$, $\frac{dL}{dx}$ versus $\frac{\partial L}{\partial x}$
- **Length:** 25 min

#### 9.6 `hessians` — The Hessian and second-order behaviour
- **Objective:** Compute the Hessian, use it in a second-order Taylor approximation and classify critical points with its eigenvalues. Explain why saddle points dominate in high dimensions.
- **Concepts:** Hessian matrix and its symmetry; second-order Taylor expansion; curvature along directions; classifying minima, maxima and saddles; Hessian of quadratic and least-squares objectives; Hessian-vector products in outline.
- **Prerequisites:** `multivariate-chain-rule`, `quadratic-forms`
- **Practice:** none
- **Labs:** `quadratic-form-surface` (Hessian-at-a-point mode)
- **Notation:** $\mathbf{H} = \nabla^2 f$, $H_{ij} = \frac{\partial^2 f}{\partial x_i \partial x_j}$
- **Length:** 25 min

#### 9.7 `matrix-calculus` — Matrix calculus identities
- **Objective:** Differentiate scalar functions of vectors and matrices using a consistent layout convention and a small set of identities. Derive the least-squares gradient and the gradient of a linear layer's weights.
- **Concepts:** numerator versus denominator layout; gradients of $\mathbf{a}^\top\mathbf{x}$, $\mathbf{x}^\top\mathbf{A}\mathbf{x}$ and $\|\mathbf{A}\mathbf{x} - \mathbf{b}\|^2$; derivatives with respect to matrices; the trace trick; differentials as a derivation method; shape checking as a sanity test.
- **Prerequisites:** `hessians`, `special-matrices-and-trace`
- **Practice:** `linear-regression-gd-step`
- **Labs:** idea: a shape checker where the learner proposes a gradient formula and sees whether the shapes compose
- **Notation:** $\frac{\partial}{\partial \mathbf{x}}\mathbf{x}^\top\mathbf{A}\mathbf{x} = (\mathbf{A} + \mathbf{A}^\top)\mathbf{x}$, $\frac{\partial L}{\partial \mathbf{W}}$, $d\,\operatorname{tr}(\cdot)$
- **Length:** 30 min

#### 9.8 `gradients-of-ml-functions` — Gradients of losses and activations
- **Objective:** Derive the gradients of mean squared error, sigmoid with binary cross-entropy, and softmax with cross-entropy, including the softmax Jacobian. See why these pairings give simple, well-behaved gradients.
- **Concepts:** MSE gradient; sigmoid plus binary cross-entropy gives $\hat{y} - y$; softmax Jacobian $\operatorname{diag}(\mathbf{p}) - \mathbf{p}\mathbf{p}^\top$; softmax plus cross-entropy gives $\mathbf{p} - \mathbf{y}$; numerical issues and fused implementations.
- **Prerequisites:** `matrix-calculus`, `exp-log-and-sigmoid`
- **Practice:** `binary-cross-entropy`; `stable-softmax`; `mean-squared-error`
- **Labs:** `softmax-temperature` (gradient overlay)
- **Notation:** $\frac{\partial \mathcal{L}}{\partial \mathbf{z}} = \mathbf{p} - \mathbf{y}$
- **Length:** 25 min

#### 9.9 `automatic-differentiation` — Forward and reverse mode autodiff
- **Objective:** Explain how automatic differentiation computes exact derivatives by applying the chain rule to elementary operations, and compare forward mode (JVP) with reverse mode (VJP). Verify gradients with finite differences.
- **Concepts:** autodiff versus symbolic and numerical differentiation; evaluation traces; forward mode and Jacobian-vector products; reverse mode and vector-Jacobian products; why reverse mode suits many-inputs-one-output losses; memory cost of storing activations; stop-gradient; gradient checking.
- **Prerequisites:** `gradients-of-ml-functions`
- **Practice:** new problem idea: `scalar-autodiff` (a tiny reverse-mode autodiff for add, multiply and tanh)
- **Labs:** `backprop-tracer`
- **Notation:** $\mathbf{J}\mathbf{v}$ (JVP), $\mathbf{v}^\top\mathbf{J}$ (VJP), $\bar{x} = \frac{\partial L}{\partial x}$, $\operatorname{sg}(\cdot)$
- **Length:** 30 min

#### 9.10 `multiple-integrals` — Multiple integrals and change of variables
- **Objective:** Evaluate double integrals as iterated integrals over regions and change variables using the Jacobian determinant. Use these tools for joint probability densities and density transformations.
- **Concepts:** double integrals over rectangles and general regions; Fubini's theorem; polar coordinates; change of variables and $|\det\mathbf{J}|$; triple integrals in outline; link to joint densities and normalising flows.
- **Prerequisites:** `integrals`, `jacobians`, `determinants`
- **Practice:** none
- **Labs:** idea: a region in the plane deformed by a coordinate change, with area elements shown before and after
- **Notation:** $\iint_R f(x, y)\,dA$, $\int\!\!\int f\,dx\,dy$, $|\det\mathbf{J}|$
- **Length:** 30 min

---

## Module 10: Optimisation

Module slug: `optimisation`. Goal: understand the algorithms that train models and the theory that explains when they work.

#### 10.1 `optimisation-problems` — Objectives, constraints and critical points
- **Objective:** Formulate an optimisation problem with variables, an objective and constraints, and find and classify critical points. Distinguish local from global optima and attained from unattained ones.
- **Concepts:** objective, decision variables and constraints; feasible set; local and global minima; first-order necessary condition $\nabla f = \mathbf{0}$; second-order conditions; saddle points; empirical risk minimisation as an optimisation problem.
- **Prerequisites:** `hessians`, `argmax-and-argmin`
- **Practice:** none
- **Labs:** `gradient-field` (critical point markers)
- **Notation:** $\min_{\mathbf{x} \in \mathcal{X}} f(\mathbf{x})$, $\mathbf{x}^*$, "s.t."
- **Length:** 20 min

#### 10.2 `convexity` — Convex sets and convex functions
- **Objective:** Recognise convex sets and functions, test convexity with the second-derivative and Hessian criteria, and state why every local minimum of a convex function is global. Apply Jensen's inequality.
- **Concepts:** convex sets; convex functions and the chord definition; first- and second-order conditions; strict and strong convexity; operations that preserve convexity; Jensen's inequality; convex losses (MSE, logistic) versus non-convex neural networks.
- **Prerequisites:** `optimisation-problems`
- **Practice:** `binary-cross-entropy` (a convex loss in the logits)
- **Labs:** idea: draw chords on a curve and see them flagged when they dip below the graph
- **Notation:** $f(\lambda\mathbf{x} + (1 - \lambda)\mathbf{y}) \le \lambda f(\mathbf{x}) + (1 - \lambda)f(\mathbf{y})$, $\mathbb{E}[f(X)] \ge f(\mathbb{E}[X])$
- **Length:** 25 min

#### 10.3 `gradient-descent` — Gradient descent
- **Objective:** Implement gradient descent, choose a step size and analyse convergence on quadratic objectives. Explain how the condition number causes zig-zagging and slow progress.
- **Concepts:** update rule; learning rate; convergence for smooth convex functions; divergence when the step is too large; zig-zagging in ill-conditioned valleys; stopping criteria; line search in outline.
- **Prerequisites:** `convexity`, `matrix-norms-and-conditioning`
- **Practice:** `linear-regression-gd-step`
- **Labs:** `gradient-descent-path`
- **Notation:** $\boldsymbol{\theta}_{t+1} = \boldsymbol{\theta}_t - \eta\nabla L(\boldsymbol{\theta}_t)$, $\eta$
- **Length:** 25 min

#### 10.4 `stochastic-gradient-descent` — Stochastic and mini-batch gradient descent
- **Objective:** Replace full gradients with unbiased mini-batch estimates and understand the resulting noise, its benefits and its costs. Reason about batch size, epochs and learning-rate interaction.
- **Concepts:** gradient as an average over examples; unbiased stochastic estimates; variance and batch size; epochs and shuffling; noise as implicit regularisation; linear scaling heuristics in outline; convergence with decaying step sizes.
- **Prerequisites:** `gradient-descent`
- **Practice:** `linear-regression-gd-step`
- **Labs:** `optimiser-race` (batch-size slider)
- **Notation:** $\hat{\mathbf{g}} = \frac{1}{|B|}\sum_{i \in B}\nabla\ell_i$, $\mathbb{E}[\hat{\mathbf{g}}] = \nabla L$
- **Length:** 20 min

#### 10.5 `momentum` — Momentum and acceleration
- **Objective:** Add momentum to gradient descent, interpret it as an exponential moving average of gradients and as a heavy ball, and compare it with Nesterov acceleration on ill-conditioned problems.
- **Concepts:** velocity update; EMA interpretation; damping of oscillations; Nesterov momentum; effective learning rate; momentum hyperparameter choices.
- **Prerequisites:** `stochastic-gradient-descent`, `sequences-series-and-averages`
- **Practice:** new problem idea: `momentum-step` (one SGD-with-momentum update)
- **Labs:** `optimiser-race`
- **Notation:** $\mathbf{v}_{t+1} = \mu\mathbf{v}_t + \nabla L$, $\mu$
- **Length:** 20 min

#### 10.6 `adaptive-optimisers` — Adaptive methods: AdaGrad, RMSProp, Adam and AdamW
- **Objective:** Derive per-parameter adaptive step sizes from AdaGrad through RMSProp to Adam, including bias correction, and explain why AdamW decouples weight decay. Know the role of each hyperparameter.
- **Concepts:** per-coordinate scaling; accumulated squared gradients; exponential averages of first and second moments; bias correction; epsilon for stability; decoupled weight decay; memory cost of optimiser state; newer optimisers (sign-based, orthogonalised updates) in outline.
- **Prerequisites:** `momentum`
- **Practice:** new problem idea: `adam-step` (one Adam update with bias correction)
- **Labs:** `optimiser-race`
- **Notation:** $m_t$, $v_t$, $\hat{m}_t$, $\hat{v}_t$, $\beta_1$, $\beta_2$, $\epsilon$, $\lambda$
- **Length:** 25 min

#### 10.7 `newton-methods` — Newton and quasi-Newton methods
- **Objective:** Derive Newton's method from the second-order Taylor model, explain its fast local convergence and its cost, and describe how quasi-Newton methods and Gauss-Newton approximate the Hessian.
- **Concepts:** Newton step; quadratic convergence; damping; cost of Hessians in high dimensions; BFGS and L-BFGS ideas; Gauss-Newton and Levenberg-Marquardt for least squares; natural gradient in outline.
- **Prerequisites:** `gradient-descent`, `taylor-approximation`
- **Practice:** new problem idea: `newton-root` (Newton's method for a scalar root with a tolerance)
- **Labs:** `optimiser-race` (Newton overlay on a quadratic)
- **Notation:** $\boldsymbol{\theta}_{t+1} = \boldsymbol{\theta}_t - \mathbf{H}^{-1}\nabla L$
- **Length:** 25 min

#### 10.8 `lagrange-multipliers` — Constrained optimisation with Lagrange multipliers
- **Objective:** Solve equality-constrained problems with Lagrange multipliers and interpret the solution geometrically as tangency between a level set and the constraint. Read the multiplier as a sensitivity.
- **Concepts:** constraint surfaces; gradients parallel at the optimum; the Lagrangian; solving the stationarity system; multiplier as shadow price; examples (maximum entropy distribution, projection onto a sphere).
- **Prerequisites:** `optimisation-problems`, `gradients`
- **Practice:** none
- **Labs:** idea: a constraint curve and moving level sets, with the tangency point and gradient arrows highlighted
- **Notation:** $\mathcal{L}(\mathbf{x}, \boldsymbol{\lambda}) = f(\mathbf{x}) + \boldsymbol{\lambda}^\top\mathbf{g}(\mathbf{x})$
- **Length:** 25 min

#### 10.9 `kkt-and-duality` — Inequality constraints, KKT conditions and duality
- **Objective:** Extend Lagrange multipliers to inequality constraints with the KKT conditions, including complementary slackness, and form the Lagrangian dual. Recognise these ideas in support vector machines and constrained policy optimisation.
- **Concepts:** inequality constraints; KKT conditions; complementary slackness; active and inactive constraints; dual function and dual problem; weak and strong duality; projected gradient methods.
- **Prerequisites:** `lagrange-multipliers`, `convexity`
- **Practice:** none
- **Labs:** idea: a feasible polygon where constraints light up as active or inactive as the objective rotates
- **Notation:** $\mu_i \ge 0$, $\mu_i g_i(\mathbf{x}) = 0$, $g(\boldsymbol{\lambda}, \boldsymbol{\mu}) = \inf_\mathbf{x}\mathcal{L}$
- **Length:** 30 min

#### 10.10 `regularisation-as-optimisation` — Regularisation through penalties and constraints
- **Objective:** Add $L_1$ and $L_2$ penalties to an objective, show their equivalence to norm constraints, and explain geometrically why $L_1$ yields sparse solutions. Connect weight decay to $L_2$ regularisation.
- **Concepts:** penalised objectives; constraint view and the unit-ball picture; ridge and lasso; sparsity from corners of the $L_1$ ball; weight decay in SGD and AdamW; elastic net; proximal steps (soft thresholding) in outline.
- **Prerequisites:** `kkt-and-duality`, `norms-and-distances`
- **Practice:** new problem idea: `soft-threshold` (element-wise soft-thresholding operator)
- **Labs:** idea: loss contours meeting an $L_1$ diamond or $L_2$ disc as the penalty strength changes
- **Notation:** $L(\boldsymbol{\theta}) + \lambda\|\boldsymbol{\theta}\|_2^2$, $\lambda\|\boldsymbol{\theta}\|_1$
- **Length:** 25 min

---

## Module 11: Probability and random variables

Module slug: `probability-and-random-variables`. Goal: model uncertainty precisely, from events and conditional probability to multivariate Gaussians, limit theorems and sampling.

#### 11.1 `probability-foundations` — Outcomes, events and the rules of probability
- **Objective:** Describe random experiments with sample spaces and events, apply the axioms and derived rules, and count outcomes with permutations and combinations. Contrast frequentist and Bayesian readings of probability.
- **Concepts:** sample spaces and events; axioms; complement and inclusion-exclusion rules; equally likely outcomes; permutations, combinations and binomial coefficients; interpretations of probability.
- **Prerequisites:** `set-operations`, `sums-and-products`
- **Practice:** new problem idea: `n-choose-k` (exact binomial coefficients without overflow)
- **Labs:** idea: a dice and card simulator with empirical frequencies converging to exact probabilities
- **Notation:** $\Omega$, $\Pr(A)$, $P(A)$, $\binom{n}{k}$, $n!$
- **Length:** 25 min

#### 11.2 `conditional-probability` — Conditional probability and independence
- **Objective:** Compute conditional probabilities, apply the multiplication rule, and test events for independence and conditional independence. Recognise common reasoning errors about conditioning.
- **Concepts:** definition of conditional probability; multiplication (chain) rule; independence; conditional independence; probability trees; the prosecutor's fallacy and other errors.
- **Prerequisites:** `probability-foundations`
- **Practice:** none
- **Labs:** `bayes-updater` (tree mode)
- **Notation:** $P(A \mid B)$, $A \perp B$, $A \perp B \mid C$
- **Length:** 20 min

#### 11.3 `bayes-rule` — Total probability and Bayes' rule
- **Objective:** Use the law of total probability and Bayes' rule to update beliefs with evidence, with attention to base rates. Recognise Bayes' rule in classifiers and in Bayesian inference.
- **Concepts:** partitions and total probability; Bayes' rule; prior, likelihood, evidence, posterior; base-rate neglect; diagnostic test example with natural frequencies; odds form; sequential updating.
- **Prerequisites:** `conditional-probability`
- **Practice:** new problem idea: `posterior-update` (posterior over discrete hypotheses after a sequence of observations)
- **Labs:** `bayes-updater`
- **Notation:** $P(H \mid E) = \frac{P(E \mid H)P(H)}{P(E)}$, $p(\theta \mid \mathcal{D}) \propto p(\mathcal{D} \mid \theta)p(\theta)$
- **Length:** 25 min

#### 11.4 `random-variables` — Random variables, mass, density and distribution functions
- **Objective:** Define random variables as functions of outcomes and describe their distributions with PMFs, PDFs and CDFs. Explain why a density value is not a probability and compute probabilities and quantiles from a CDF.
- **Concepts:** random variables; discrete versus continuous; PMF; PDF; CDF and its properties; quantile function; mixed distributions in outline; support.
- **Prerequisites:** `bayes-rule`, `integrals`
- **Practice:** none
- **Labs:** `distribution-zoo` (PMF/PDF/CDF toggle)
- **Notation:** $X$, $p_X(x)$, $f_X(x)$, $F_X(x) = P(X \le x)$, $F^{-1}(q)$, $X \sim P$
- **Length:** 25 min

#### 11.5 `expectation` — Expected value
- **Objective:** Compute expectations of discrete and continuous random variables and of functions of them, and use linearity of expectation to simplify problems. Read expectation notation with subscripts as used in ML objectives.
- **Concepts:** expected value; law of the unconscious statistician; linearity; expectation of indicators; expectations that do not exist; subscripted expectations $\mathbb{E}_{x \sim p}$; empirical averages as estimates.
- **Prerequisites:** `random-variables`
- **Practice:** `mean-squared-error` (an empirical expectation)
- **Labs:** idea: a balance beam that tips to the mean as the learner drags probability mass
- **Notation:** $\mathbb{E}[X]$, $\mathbb{E}_{x \sim p}[f(x)]$, $\mu$
- **Length:** 20 min

#### 11.6 `variance-and-moments` — Variance, standard deviation and moments
- **Objective:** Compute variance and standard deviation, use the identity $\operatorname{Var}(X) = \mathbb{E}[X^2] - \mathbb{E}[X]^2$, and describe shape with higher moments. Apply scaling rules for variance.
- **Concepts:** variance and standard deviation; computational formula; $\operatorname{Var}(aX + b)$; standardisation; skewness and kurtosis; moment generating functions in outline; heavy tails.
- **Prerequisites:** `expectation`
- **Practice:** `min-max-normalize` (contrast with standardisation)
- **Labs:** `distribution-zoo` (moment readout)
- **Notation:** $\operatorname{Var}(X)$, $\sigma^2$, $\sigma$, $\mathbb{E}[X^k]$, $M_X(t)$
- **Length:** 20 min

#### 11.7 `discrete-distributions` — Discrete distributions
- **Objective:** Recognise and use the Bernoulli, binomial, geometric, Poisson, categorical and multinomial distributions, knowing their PMFs, means, variances and typical uses in ML.
- **Concepts:** Bernoulli (binary labels); binomial (counts of successes); geometric (waiting time); Poisson (event counts); categorical (class labels, next tokens); multinomial; one-hot encoding of categorical outcomes.
- **Prerequisites:** `variance-and-moments`
- **Practice:** `binary-cross-entropy` (Bernoulli likelihood)
- **Labs:** `distribution-zoo`
- **Notation:** $\operatorname{Bern}(p)$, $\operatorname{Bin}(n, p)$, $\operatorname{Geom}(p)$, $\operatorname{Pois}(\lambda)$, $\operatorname{Cat}(\boldsymbol{\pi})$, $\operatorname{Mult}(n, \boldsymbol{\pi})$
- **Length:** 25 min

#### 11.8 `continuous-distributions` — Continuous distributions
- **Objective:** Recognise and use the uniform, normal, exponential, Laplace, beta and gamma distributions, knowing their densities, parameters and roles in modelling and initialisation.
- **Concepts:** uniform; normal and the standard normal; exponential and memorylessness; Laplace; beta (probabilities) and gamma (positive quantities); Student's t in outline; location and scale families.
- **Prerequisites:** `variance-and-moments`
- **Practice:** none
- **Labs:** `distribution-zoo`
- **Notation:** $\mathcal{U}(a, b)$, $\mathcal{N}(\mu, \sigma^2)$, $\operatorname{Exp}(\lambda)$, $\operatorname{Laplace}(\mu, b)$, $\operatorname{Beta}(\alpha, \beta)$, $\operatorname{Gamma}(k, \theta)$, $\phi$, $\Phi$
- **Length:** 25 min

#### 11.9 `transforming-random-variables` — Functions of random variables
- **Objective:** Derive the distribution of a function of a random variable with the CDF method and the change-of-variables formula. Generate samples from any distribution by inverse transform sampling.
- **Concepts:** CDF method; change of variables for monotone maps with $|dg^{-1}/dy|$; multivariate change of variables with Jacobian determinants; inverse transform sampling; the reparameterisation idea preview.
- **Prerequisites:** `continuous-distributions`, `multiple-integrals`
- **Practice:** new problem idea: `inverse-cdf-sample` (map uniform samples to exponential samples)
- **Labs:** `distribution-zoo` (transform mode)
- **Notation:** $Y = g(X)$, $f_Y(y) = f_X(g^{-1}(y))\left|\frac{d}{dy}g^{-1}(y)\right|$
- **Length:** 25 min

#### 11.10 `joint-distributions` — Joint, marginal and conditional distributions
- **Objective:** Work with joint distributions of two or more variables, discrete and continuous, and derive marginals and conditionals from them. Test independence from a joint table or density.
- **Concepts:** joint PMF tables; joint PDFs; marginalisation by summing or integrating; conditional distributions; independence as factorisation; the chain rule for distributions; graphical intuition for factorisation.
- **Prerequisites:** `discrete-distributions`, `continuous-distributions`, `multiple-integrals`
- **Practice:** new problem idea: `marginals-from-joint` (row and column marginals and a conditional from a joint table)
- **Labs:** idea: a joint heatmap with margins that update and a draggable slice showing the conditional
- **Notation:** $p(x, y)$, $p(x) = \sum_y p(x, y)$, $p(y \mid x)$, $p(x_1, \dots, x_n) = \prod_i p(x_i \mid x_{<i})$
- **Length:** 30 min

#### 11.11 `covariance-and-correlation` — Measuring linear association
- **Objective:** Compute covariance, correlation and covariance matrices and interpret them as measures of linear association. Explain why zero correlation does not imply independence and correlation does not imply causation.
- **Concepts:** covariance; correlation coefficient and its range; covariance matrix; sample covariance; uncorrelated versus independent; non-linear dependence; spurious correlation.
- **Prerequisites:** `joint-distributions`
- **Practice:** `cosine-similarity-matrix` (correlation as cosine of centred vectors)
- **Labs:** idea: a scatter plot where the learner drags points and watches correlation update, including a parabola with zero correlation
- **Notation:** $\operatorname{Cov}(X, Y)$, $\rho_{XY}$, $\boldsymbol{\Sigma}$, $\Sigma_{ij}$
- **Length:** 20 min

#### 11.12 `conditional-expectation` — Conditional expectation and variance
- **Objective:** Compute conditional expectations and use the laws of total expectation and total variance. See the conditional mean as the best predictor under squared error.
- **Concepts:** $\mathbb{E}[X \mid Y = y]$ and $\mathbb{E}[X \mid Y]$ as a random variable; law of total expectation; law of total variance; conditional mean minimises expected squared error; regression as estimating a conditional mean.
- **Prerequisites:** `covariance-and-correlation`
- **Practice:** none
- **Labs:** idea: a scatter with vertical bins showing conditional means forming a regression curve
- **Notation:** $\mathbb{E}[X \mid Y]$, $\operatorname{Var}(X) = \mathbb{E}[\operatorname{Var}(X \mid Y)] + \operatorname{Var}(\mathbb{E}[X \mid Y])$
- **Length:** 20 min

#### 11.13 `sums-of-random-variables` — Sums and linear combinations of random variables
- **Objective:** Compute the mean and variance of sums and linear combinations of random variables, with and without independence. Understand convolution as the distribution of a sum and apply these rules to initialisation and batch averages.
- **Concepts:** mean of a sum; variance of a sum with covariance terms; $\operatorname{Var}(\mathbf{a}^\top\mathbf{X}) = \mathbf{a}^\top\boldsymbol{\Sigma}\mathbf{a}$; i.i.d. averages and $\sigma^2/n$; convolution; variance of a neuron's pre-activation at initialisation.
- **Prerequisites:** `covariance-and-correlation`
- **Practice:** none
- **Labs:** idea: add independent dice or uniform variables and watch the distribution of the sum form
- **Notation:** $\operatorname{Var}(X + Y) = \operatorname{Var}X + \operatorname{Var}Y + 2\operatorname{Cov}(X, Y)$, $f_{X+Y} = f_X * f_Y$, i.i.d.
- **Length:** 20 min

#### 11.14 `multivariate-gaussian` — The multivariate Gaussian
- **Objective:** Write the multivariate normal density, picture its covariance as an ellipse, and derive marginals, conditionals and the distribution of linear transformations. Sample from it with a Cholesky factor.
- **Concepts:** density and normalising constant; Mahalanobis distance; covariance ellipses and eigenvectors; marginals and conditionals are Gaussian; linear transforms of Gaussians; sums of independent Gaussians; sampling with $\boldsymbol{\mu} + \mathbf{L}\mathbf{z}$.
- **Prerequisites:** `sums-of-random-variables`, `cholesky-and-choosing-factorisations`, `spectral-theorem`
- **Practice:** none
- **Labs:** `gaussian-ellipse`
- **Notation:** $\mathcal{N}(\boldsymbol{\mu}, \boldsymbol{\Sigma})$, $(\mathbf{x} - \boldsymbol{\mu})^\top\boldsymbol{\Sigma}^{-1}(\mathbf{x} - \boldsymbol{\mu})$
- **Length:** 30 min

#### 11.15 `limit-theorems` — The law of large numbers and the central limit theorem
- **Objective:** State the law of large numbers and the central limit theorem, and use them to justify empirical averages and approximate their uncertainty. See how quickly averages concentrate and where the CLT fails.
- **Concepts:** convergence of sample means; weak law of large numbers; central limit theorem; standard error $\sigma/\sqrt{n}$; heavy-tailed counterexamples; why mini-batch gradients look Gaussian.
- **Prerequisites:** `sums-of-random-variables`, `continuous-distributions`
- **Practice:** none
- **Labs:** `clt-sampler`
- **Notation:** $\bar{X}_n$, $\bar{X}_n \xrightarrow{p} \mu$, $\sqrt{n}(\bar{X}_n - \mu) \xrightarrow{d} \mathcal{N}(0, \sigma^2)$
- **Length:** 25 min

#### 11.16 `concentration-inequalities` — Concentration inequalities
- **Objective:** Bound tail probabilities with the Markov, Chebyshev and Hoeffding inequalities and use them to size evaluation sets and reason about generalisation.
- **Concepts:** Markov's inequality; Chebyshev's inequality; Hoeffding's inequality for bounded variables; union bound; sample size for a desired accuracy; generalisation bounds in outline.
- **Prerequisites:** `limit-theorems`
- **Practice:** none
- **Labs:** `eval-confidence` (bound versus simulation)
- **Notation:** $P(X \ge a) \le \frac{\mathbb{E}[X]}{a}$, $P(|\bar{X} - \mu| \ge t) \le 2e^{-2nt^2}$
- **Length:** 20 min

#### 11.17 `monte-carlo` — Monte Carlo estimation and sampling methods
- **Objective:** Estimate expectations and integrals by sampling, quantify the error, and reduce it with importance sampling. Use rejection sampling to draw from awkward distributions.
- **Concepts:** Monte Carlo estimator; unbiasedness and $1/\sqrt{n}$ error; importance sampling and weights; effective sample size; rejection sampling; variance reduction (control variates, antithetic) in outline; importance ratios in reinforcement learning preview.
- **Prerequisites:** `limit-theorems`, `transforming-random-variables`
- **Practice:** new problem idea: `importance-sampling-estimate` (weighted estimate of an expectation from proposal samples)
- **Labs:** `monte-carlo-estimator`
- **Notation:** $\hat{\mu} = \frac{1}{n}\sum_i f(x_i)$, $w(x) = \frac{p(x)}{q(x)}$
- **Length:** 25 min

#### 11.18 `markov-chain-monte-carlo` — Markov chain Monte Carlo
- **Objective:** Sample from a distribution known only up to a constant with Metropolis-Hastings and Gibbs sampling, and diagnose mixing. Connect MCMC to Bayesian inference and to energy-based and diffusion models.
- **Concepts:** unnormalised densities; Markov chains with a target stationary distribution; detailed balance; Metropolis-Hastings acceptance rule; Gibbs sampling; burn-in, autocorrelation and mixing; Langevin dynamics in outline.
- **Prerequisites:** `monte-carlo`, `markov-chains`
- **Practice:** new problem idea: `metropolis-step` (one Metropolis step for a 1D target with a fixed random draw)
- **Labs:** `monte-carlo-estimator` (MCMC trace mode)
- **Notation:** $\tilde{p}(x)$, $\alpha = \min\left(1, \frac{\tilde{p}(x')q(x \mid x')}{\tilde{p}(x)q(x' \mid x)}\right)$
- **Length:** 30 min

---

## Module 12: Statistics and inference

Module slug: `statistics-and-inference`. Goal: learn from data with quantified uncertainty, and evaluate models honestly.

#### 12.1 `descriptive-statistics` — Summarising data
- **Objective:** Summarise datasets with measures of centre, spread and position, choose robust statistics when outliers are present, and standardise or rescale features.
- **Concepts:** mean, median, mode; range, variance, standard deviation, interquartile range; quantiles and percentiles; robust statistics; z-scores and standardisation; min-max scaling; histograms and box plots.
- **Prerequisites:** `variance-and-moments`, `data-as-matrices`
- **Practice:** `min-max-normalize`
- **Labs:** idea: a histogram where dragging one outlier shows the mean and standard deviation moving while the median and IQR barely change
- **Notation:** $\bar{x}$, $s^2$, $\tilde{x}$, $Q_1$, $Q_3$, $z = \frac{x - \bar{x}}{s}$
- **Length:** 20 min

#### 12.2 `estimators` — Sampling distributions and properties of estimators
- **Objective:** Treat a statistic as a random variable with a sampling distribution, and evaluate estimators by bias, variance, mean squared error and consistency. Explain the $n - 1$ in the sample variance.
- **Concepts:** population versus sample; statistics and sampling distributions; standard error; bias; variance; MSE decomposition into bias squared plus variance; consistency; Bessel's correction.
- **Prerequisites:** `limit-theorems`, `descriptive-statistics`
- **Practice:** none
- **Labs:** `clt-sampler` (estimator comparison mode)
- **Notation:** $\hat{\theta}$, $\operatorname{Bias}(\hat{\theta}) = \mathbb{E}[\hat{\theta}] - \theta$, $\operatorname{MSE}(\hat{\theta})$, $\operatorname{SE}$
- **Length:** 25 min

#### 12.3 `maximum-likelihood` — Maximum likelihood estimation
- **Objective:** Write the likelihood and log-likelihood of a dataset, maximise it analytically for Bernoulli and Gaussian models, and recognise that minimising cross-entropy and mean squared error are maximum likelihood in disguise.
- **Concepts:** likelihood function; log-likelihood; MLE for Bernoulli, categorical and Gaussian; negative log-likelihood as a loss; MSE as Gaussian NLL; cross-entropy as categorical NLL; properties of MLE in outline (consistency, asymptotic normality).
- **Prerequisites:** `estimators`, `gradients-of-ml-functions`
- **Practice:** `binary-cross-entropy`; `mean-squared-error`
- **Labs:** idea: data points and a parameter slider showing the likelihood curve and its peak
- **Notation:** $\mathcal{L}(\theta; \mathcal{D})$, $\ell(\theta) = \log\mathcal{L}$, $\hat{\theta}_{\text{MLE}}$, NLL
- **Length:** 30 min

#### 12.4 `bayesian-inference` — Bayesian inference and MAP estimation
- **Objective:** Combine a prior with a likelihood to get a posterior, use conjugate priors such as beta-binomial, and compute MAP estimates. Interpret $L_2$ and $L_1$ regularisation as Gaussian and Laplace priors.
- **Concepts:** prior, likelihood, posterior; conjugacy (beta-binomial, normal-normal); posterior mean versus MAP; credible intervals; regularisation as a prior; posterior predictive distribution; Bayesian versus frequentist uncertainty.
- **Prerequisites:** `maximum-likelihood`, `bayes-rule`
- **Practice:** none
- **Labs:** `bayes-updater` (beta-binomial mode)
- **Notation:** $p(\theta \mid \mathcal{D})$, $\hat{\theta}_{\text{MAP}}$, $p(x^* \mid \mathcal{D}) = \int p(x^* \mid \theta)p(\theta \mid \mathcal{D})\,d\theta$
- **Length:** 30 min

#### 12.5 `confidence-intervals` — Confidence intervals
- **Objective:** Construct confidence intervals for means and proportions using normal and t approximations, and interpret them correctly as statements about the procedure. Choose sample sizes for a target width.
- **Concepts:** interval estimation; coverage; normal-approximation intervals; Student's t interval; proportion intervals (Wald, Wilson); sample size planning; common misinterpretations.
- **Prerequisites:** `estimators`, `continuous-distributions`
- **Practice:** new problem idea: `wilson-interval` (Wilson score interval for an accuracy estimate)
- **Labs:** `confidence-interval-coverage`
- **Notation:** $\bar{x} \pm z_{\alpha/2}\frac{s}{\sqrt{n}}$, $t_{n-1}$, $1 - \alpha$
- **Length:** 25 min

#### 12.6 `bootstrap` — The bootstrap
- **Objective:** Estimate standard errors and confidence intervals for any statistic by resampling the data, and know when the bootstrap is unreliable. Apply it to evaluation metrics.
- **Concepts:** resampling with replacement; bootstrap distribution; percentile intervals; bootstrap standard error; paired bootstrap for model comparison; failure cases (small samples, dependent data, extremes).
- **Prerequisites:** `confidence-intervals`
- **Practice:** new problem idea: `bootstrap-ci` (percentile bootstrap interval with a seeded generator)
- **Labs:** `eval-confidence` (bootstrap mode)
- **Notation:** $\mathcal{D}^{*b}$, $\hat{\theta}^{*b}$, $B$
- **Length:** 20 min

#### 12.7 `hypothesis-testing` — Hypothesis tests and p-values
- **Objective:** Set up null and alternative hypotheses, compute test statistics and p-values, and reason about type I and type II errors and power. Avoid the standard misreadings of p-values.
- **Concepts:** null and alternative hypotheses; test statistics; p-values; significance level; type I and type II errors; power and sample size; one- and two-sided tests; z, t and chi-squared tests in outline; permutation tests.
- **Prerequisites:** `confidence-intervals`
- **Practice:** new problem idea: `permutation-test` (two-sample permutation p-value with a seeded generator)
- **Labs:** idea: two overlapping sampling distributions with draggable threshold showing alpha, beta and power
- **Notation:** $H_0$, $H_1$, $\alpha$, $\beta$, $p$
- **Length:** 25 min

#### 12.8 `comparing-models` — Comparing models and running experiments
- **Objective:** Decide whether one model is genuinely better than another using paired tests, effect sizes and corrections for multiple comparisons. Design simple online A/B tests.
- **Concepts:** paired versus unpaired comparisons; McNemar's test for classifiers; effect size; multiple comparisons and Bonferroni and Holm corrections; false discovery rate; A/B test design and peeking; variance across random seeds.
- **Prerequisites:** `hypothesis-testing`, `bootstrap`
- **Practice:** `accuracy-score`
- **Labs:** `eval-confidence`
- **Notation:** $\alpha/m$, $\Delta$, FDR
- **Length:** 25 min

#### 12.9 `confounding-and-causality` — Correlation, confounding and experiments
- **Objective:** Recognise confounding, selection bias and Simpson's paradox, and explain why randomised experiments support causal claims that observational data alone cannot. Draw simple causal diagrams.
- **Concepts:** confounders; selection bias; Simpson's paradox; randomisation; causal graphs in outline; interventions versus observations; why distribution shift breaks correlational models.
- **Prerequisites:** `comparing-models`, `conditional-expectation`
- **Practice:** none
- **Labs:** idea: a grouped dataset where toggling the grouping variable flips the apparent trend
- **Notation:** $\operatorname{do}(X = x)$, $X \to Y \leftarrow Z$
- **Length:** 20 min

---

## Module 13: Information theory

Module slug: `information-theory`. Goal: measure information and the difference between distributions, and connect these measures to losses and to language-model evaluation.

#### 13.1 `entropy` — Surprise and entropy
- **Objective:** Define the information content of an outcome and the entropy of a distribution, compute them in bits and nats, and show that the uniform distribution maximises entropy.
- **Concepts:** surprisal $-\log p$; entropy as expected surprisal; units (bits, nats); entropy of Bernoulli and uniform distributions; maximum entropy; entropy of a softmax output as a measure of confidence.
- **Prerequisites:** `expectation`, `exp-log-and-sigmoid`
- **Practice:** new problem idea: `entropy` (entropy of each row of a probability matrix, handling zeros)
- **Labs:** `entropy-and-kl`
- **Notation:** $I(x) = -\log p(x)$, $H(X) = -\sum_x p(x)\log p(x)$, $H(p)$
- **Length:** 20 min

#### 13.2 `joint-and-conditional-entropy` — Joint and conditional entropy
- **Objective:** Compute joint and conditional entropy and apply the chain rule for entropy. Show that conditioning cannot increase entropy on average.
- **Concepts:** joint entropy; conditional entropy; chain rule $H(X, Y) = H(X) + H(Y \mid X)$; conditioning reduces entropy; entropy of sequences and per-token entropy.
- **Prerequisites:** `entropy`, `joint-distributions`
- **Practice:** none
- **Labs:** idea: a Venn-style diagram of $H(X)$, $H(Y)$ and their overlap that resizes as the joint table changes
- **Notation:** $H(X, Y)$, $H(Y \mid X)$
- **Length:** 15 min

#### 13.3 `cross-entropy` — Cross-entropy as a loss
- **Objective:** Define cross-entropy between a true and a predicted distribution, show that minimising it equals maximum likelihood, and compute binary and categorical cross-entropy stably from logits.
- **Concepts:** cross-entropy; relation $H(p, q) = H(p) + D_{\text{KL}}(p \| q)$; binary and categorical cross-entropy; label smoothing; computing from logits with log-sum-exp; clipping probabilities.
- **Prerequisites:** `entropy`, `maximum-likelihood`
- **Practice:** `binary-cross-entropy`; `stable-softmax`
- **Labs:** `entropy-and-kl` (cross-entropy mode)
- **Notation:** $H(p, q) = -\sum_x p(x)\log q(x)$, $\mathcal{L}_{\text{CE}}$, $\mathcal{L}_{\text{BCE}}$
- **Length:** 20 min

#### 13.4 `kl-divergence` — Kullback-Leibler divergence
- **Objective:** Define KL divergence, prove it is non-negative with Jensen's inequality, and contrast forward and reverse KL and their mode-covering and mode-seeking behaviour. Recognise KL terms in VAEs, distillation and RL fine-tuning.
- **Concepts:** KL definition; non-negativity (Gibbs' inequality); asymmetry; forward versus reverse KL; KL between Gaussians in closed form; KL penalties and estimators from samples.
- **Prerequisites:** `cross-entropy`, `convexity`
- **Practice:** new problem idea: `kl-divergence` (KL between discrete distributions with zero handling)
- **Labs:** `entropy-and-kl`
- **Notation:** $D_{\text{KL}}(p \,\|\, q) = \sum_x p(x)\log\frac{p(x)}{q(x)}$
- **Length:** 25 min

#### 13.5 `mutual-information` — Mutual information
- **Objective:** Define mutual information as the reduction in uncertainty about one variable from knowing another, compute it from a joint table, and see its uses in feature selection and representation learning.
- **Concepts:** mutual information as KL between joint and product of marginals; relation to entropies; symmetry and non-negativity; zero if and only if independent; data processing inequality; contrastive objectives as mutual-information bounds in outline.
- **Prerequisites:** `kl-divergence`, `joint-and-conditional-entropy`
- **Practice:** new problem idea: `mutual-information` (mutual information from a joint count table)
- **Labs:** `entropy-and-kl` (joint mode)
- **Notation:** $I(X; Y) = H(X) - H(X \mid Y)$
- **Length:** 20 min

#### 13.6 `perplexity-and-compression` — Perplexity, coding and compression
- **Objective:** Relate entropy to the shortest average code length, interpret perplexity as an effective branching factor, and convert between loss, perplexity and bits per byte for language models.
- **Concepts:** prefix codes; source coding theorem in outline; Huffman and arithmetic coding ideas; cross-entropy as code length under a model; perplexity $e^{H}$ or $2^{H}$; bits per byte and tokenizer-independent comparison; prediction as compression.
- **Prerequisites:** `cross-entropy`
- **Practice:** new problem idea: `perplexity` (perplexity from per-token log-probabilities)
- **Labs:** idea: build a Huffman tree for a short text and compare its average code length with the entropy
- **Notation:** $\operatorname{PPL} = \exp\left(-\frac{1}{N}\sum_t\log p(x_t \mid x_{<t})\right)$, bpb
- **Length:** 20 min

#### 13.7 `divergences-between-distributions` — Other divergences and distances
- **Objective:** Compare Jensen-Shannon divergence, total variation distance, f-divergences and the Wasserstein distance, and know which generative models and evaluation metrics use each.
- **Concepts:** Jensen-Shannon divergence; total variation; f-divergence family; Wasserstein (earth mover's) distance in one dimension; behaviour when supports do not overlap; links to GAN objectives and to distribution-level evaluation metrics.
- **Prerequisites:** `kl-divergence`
- **Practice:** new problem idea: `wasserstein-1d` (1D earth mover's distance between two equal-size samples)
- **Labs:** `entropy-and-kl` (divergence comparison mode)
- **Notation:** $D_{\text{JS}}$, $\delta_{\text{TV}}$, $D_f$, $W_1$
- **Length:** 25 min

<!-- prettier-ignore-end -->
