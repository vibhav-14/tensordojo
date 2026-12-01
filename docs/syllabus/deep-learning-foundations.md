# Deep Learning Foundations

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Learn · Slug: `deep-learning-foundations`

## Summary

From tensors to trained networks. Learners first become fluent with a tensor library, then build neurons, layers, backpropagation and a full training loop from scratch before using a framework's autograd. The course covers the practical craft of making training work (initialisation, normalisation, optimisers, schedules, regularisation, debugging), the classic architectures for images and sequences, and modern generative models up to diffusion. Every architecture is introduced through the problem it solved, and every lesson ends with a small, runnable experiment.

## Prerequisites

- `machine-learning-fundamentals`, module 1 and lessons through `softmax-regression`.
- `mathematics-for-machine-learning`: tensors and broadcasting, the multivariate chain rule, automatic differentiation, and gradient-based optimisation.
- Python; NumPy. The framework (PyTorch in examples) is taught in module 1.

## Modules

1. Tensors and frameworks (7 lessons)
2. Building networks by hand (7)
3. Making training work (7)
4. Convolutional networks and vision (8)
5. Sequence models (5)
6. Generative models (8)
7. Representation learning beyond supervision (2)

---

## Module 1: Tensors and frameworks

Module slug: `tensors-and-frameworks`. Goal: write correct, vectorised tensor code and a clean training loop.

#### 1.1 `tensor-library-basics` — Creating and inspecting tensors
- **Objective:** Create tensors from data, ranges, constants and random generators, and inspect their shape, dtype and device. Convert between NumPy arrays and framework tensors without unwanted copies.
- **Concepts:** tensor creation (from lists, zeros, ones, identity, ranges, linspace, random); dtypes and precision; devices; seeding random generators; sharing memory with NumPy; in-place versus out-of-place operations.
- **Prerequisites:** `mathematics-for-machine-learning/tensors-and-shapes`
- **Practice:** `matrix-transpose`
- **Labs:** `shape-tracer` (tensor creation mode)
- **Notation:** shape $(B, T, D)$, dtype names (float32, bfloat16, int64)
- **Length:** 20 min

#### 1.2 `reshaping-indexing-joining` — Indexing, reshaping and joining tensors
- **Objective:** Select data with basic, boolean and advanced indexing, change layout with reshape, view, permute, squeeze and unsqueeze, and combine tensors with concatenation and stacking.
- **Concepts:** slicing and strides; boolean masks; gather and scatter; reshape versus view and contiguity; flatten; adding and removing size-one axes; permute and transpose; concatenate versus stack; splitting and chunking.
- **Prerequisites:** `tensor-library-basics`
- **Practice:** `matrix-transpose`; new problem idea: `gather-rows` (select per-row elements by an index vector)
- **Labs:** `shape-tracer` (reshape mode)
- **Notation:** $\mathbf{X}[:, j]$, $\mathbf{X}[\mathbf{m}]$
- **Length:** 25 min

#### 1.3 `vectorisation-and-einsum` — Vectorised tensor code
- **Objective:** Replace Python loops with broadcasting, batched matrix products and einsum, and verify vectorised code against a slow reference. Explain the performance difference.
- **Concepts:** broadcasting in frameworks; batched matmul; einsum for contractions, traces and outer products; reductions with keepdims; numerical equivalence testing; interpreter overhead versus kernel calls.
- **Prerequisites:** `reshaping-indexing-joining`, `mathematics-for-machine-learning/broadcasting`
- **Practice:** `cosine-similarity-matrix`; `min-max-normalize`
- **Labs:** `shape-tracer` (einsum mode)
- **Notation:** einsum strings such as `bhqd,bhkd->bhqk`
- **Length:** 25 min

#### 1.4 `autograd-in-practice` — Automatic differentiation in a framework
- **Objective:** Use a framework's autograd to compute gradients, understand the dynamic computation graph, and control gradient tracking. Check autograd results against manual and numerical gradients.
- **Concepts:** requires-grad flags; the recorded graph; backward calls and gradient accumulation; zeroing gradients; detach and no-grad contexts; leaf versus non-leaf tensors; custom backward functions in outline; gradient checking.
- **Prerequisites:** `vectorisation-and-einsum`, `mathematics-for-machine-learning/automatic-differentiation`
- **Practice:** `linear-regression-gd-step` (reproduce with autograd)
- **Labs:** `backprop-tracer` (framework comparison)
- **Notation:** $\nabla_\theta L$, $\operatorname{sg}(\cdot)$
- **Length:** 25 min

#### 1.5 `training-loop-anatomy` — The anatomy of a training loop
- **Objective:** Write a complete training loop from dataset to evaluation using modules, a loss, an optimiser and data loaders, and recognise how high-level training APIs wrap the same steps.
- **Concepts:** datasets and data loaders; modules and parameters; forward pass, loss, backward pass, optimiser step; train and eval modes; validation loops; logging; high-level training and estimator-style APIs; callbacks.
- **Prerequisites:** `autograd-in-practice`, `machine-learning-fundamentals/data-splits-and-cross-validation`
- **Practice:** `linear-regression-gd-step`; `mean-squared-error`
- **Labs:** idea: an annotated loop where clicking each line shows the tensors it touches
- **Notation:** $\theta \leftarrow \operatorname{step}(\theta, \nabla_\theta L)$
- **Length:** 25 min

#### 1.6 `data-input-pipelines` — Efficient data input pipelines
- **Objective:** Feed models efficiently with streaming datasets, sharded record files, parallel loading, prefetching and on-the-fly augmentation, and diagnose a data-bound training job.
- **Concepts:** map-style versus iterable datasets; sharded binary record formats; parallel workers; prefetching and pinned memory; shuffling buffers; augmentation pipelines; tokenised dataset storage; identifying input bottlenecks.
- **Prerequisites:** `training-loop-anatomy`
- **Practice:** none
- **Labs:** idea: a timeline of loader workers and GPU steps showing idle gaps that shrink with more workers and prefetching
- **Notation:** none new
- **Length:** 20 min

#### 1.7 `devices-and-checkpoints` — Devices, checkpoints and reproducibility
- **Objective:** Move models and data between CPU and GPU, measure the speed difference, save and restore checkpoints that include optimiser state, and make runs reproducible.
- **Concepts:** CPU versus GPU execution; device transfers and their cost; synchronisation and timing pitfalls; state dictionaries; checkpointing model, optimiser and scheduler state; resuming training; seeds and deterministic algorithms; exporting models.
- **Prerequisites:** `data-input-pipelines`
- **Practice:** none
- **Labs:** idea: a benchmark chart of matrix-multiply time on CPU and GPU across sizes, revealing the crossover point
- **Notation:** none new
- **Length:** 20 min

---

## Module 2: Building networks by hand

Module slug: `networks-by-hand`. Goal: build and train a multilayer network with nothing but NumPy, then understand exactly what a framework does for you.

#### 2.1 `artificial-neuron` — A single artificial neuron
- **Objective:** Implement a neuron as a weighted sum plus bias followed by an activation, train it on a linearly separable problem, and see why a single neuron cannot solve XOR.
- **Concepts:** weights and bias; pre-activation and activation; the perceptron rule; a neuron as logistic regression; geometric view as a hyperplane; XOR and the need for hidden layers.
- **Prerequisites:** `training-loop-anatomy`, `machine-learning-fundamentals/logistic-regression`
- **Practice:** `sigmoid`
- **Labs:** `decision-boundary` (single neuron mode)
- **Notation:** $z = \mathbf{w}^\top\mathbf{x} + b$, $a = g(z)$
- **Length:** 20 min

#### 2.2 `activation-functions` — Activation functions
- **Objective:** Compare sigmoid, tanh, ReLU, leaky ReLU, GELU, SiLU and softplus by shape, derivative, saturation and cost, and choose sensibly for hidden and output layers.
- **Concepts:** why non-linearity is needed; saturation and vanishing gradients; dying ReLU and leaky variants; smooth activations (GELU, SiLU); output activations matched to losses; computational cost.
- **Prerequisites:** `artificial-neuron`, `mathematics-for-machine-learning/exp-log-and-sigmoid`
- **Practice:** `sigmoid`; `leaky-relu`
- **Labs:** `activation-explorer`
- **Notation:** $\operatorname{ReLU}(x) = \max(0, x)$, $\operatorname{LeakyReLU}_\alpha$, $\operatorname{GELU}(x) = x\Phi(x)$, $\operatorname{SiLU}(x) = x\sigma(x)$
- **Length:** 20 min

#### 2.3 `layers-and-mlps` — Layers and multilayer perceptrons
- **Objective:** Stack neurons into fully connected layers and layers into a multilayer perceptron, count parameters, and understand the universal approximation theorem and its limits.
- **Concepts:** a layer as an affine map plus activation; batch computation $\mathbf{X}\mathbf{W}^\top + \mathbf{b}$; depth and width; parameter counting; universal approximation (what it does and does not promise); why depth helps.
- **Prerequisites:** `activation-functions`, `mathematics-for-machine-learning/affine-maps`
- **Practice:** new problem idea: `mlp-forward` (forward pass of a two-layer MLP with ReLU)
- **Labs:** `tiny-mlp-trainer` (forward-only mode)
- **Notation:** $\mathbf{h}^{(l)} = g(\mathbf{W}^{(l)}\mathbf{h}^{(l-1)} + \mathbf{b}^{(l)})$, $L$ layers
- **Length:** 25 min

#### 2.4 `loss-functions` — Loss functions for neural networks
- **Objective:** Match losses to tasks: MSE and Huber for regression, binary and categorical cross-entropy for classification, and know the stable logit-based implementations.
- **Concepts:** MSE, MAE and Huber; binary cross-entropy from probabilities and from logits; categorical cross-entropy; label smoothing; multi-label versus multi-class; reduction choices (mean, sum); losses as negative log-likelihoods.
- **Prerequisites:** `layers-and-mlps`, `mathematics-for-machine-learning/cross-entropy`
- **Practice:** `mean-squared-error`; `binary-cross-entropy`; `stable-softmax`
- **Labs:** idea: overlay several loss curves as functions of the margin or residual, with their gradients
- **Notation:** $\mathcal{L}_{\text{MSE}}$, $\mathcal{L}_\delta$ (Huber), $\mathcal{L}_{\text{CE}}$
- **Length:** 20 min

#### 2.5 `backpropagation` — Backpropagation
- **Objective:** Derive backpropagation for a multilayer network as reverse-mode differentiation, propagating error signals layer by layer, and compute every weight gradient by hand for a tiny network.
- **Concepts:** forward pass caching; local gradients; error signal $\boldsymbol{\delta}^{(l)}$; weight gradient as an outer product; bias gradient; gradients through activations; computational and memory cost.
- **Prerequisites:** `loss-functions`, `mathematics-for-machine-learning/multivariate-chain-rule`
- **Practice:** `linear-regression-gd-step`
- **Labs:** `backprop-tracer`
- **Notation:** $\boldsymbol{\delta}^{(l)} = \frac{\partial L}{\partial \mathbf{z}^{(l)}}$, $\frac{\partial L}{\partial \mathbf{W}^{(l)}} = \boldsymbol{\delta}^{(l)}\mathbf{h}^{(l-1)\top}$
- **Length:** 30 min

#### 2.6 `backprop-from-scratch` — Implementing backpropagation in NumPy
- **Objective:** Implement layers with forward and backward methods in NumPy, compose them into a network, and verify the gradients against finite differences.
- **Concepts:** layer interface (forward, backward, parameters, gradients); caching inputs; composing layers; gradient checking with central differences; relative error tolerances; common bugs (shape, sign, forgotten bias).
- **Prerequisites:** `backpropagation`
- **Practice:** new problem idea: `linear-layer-backward` (input, weight and bias gradients of a linear layer)
- **Labs:** `backprop-tracer` (code-linked mode)
- **Notation:** none new
- **Length:** 35 min

#### 2.7 `train-an-mlp-from-scratch` — Training a network end to end
- **Objective:** Train the from-scratch network on a real dataset with mini-batch SGD, monitor training and validation loss, and compare the result with the same model in a framework.
- **Concepts:** mini-batching; epochs; learning-rate choice; loss and accuracy curves; overfitting signs; matching a framework implementation numerically; why frameworks matter at scale.
- **Prerequisites:** `backprop-from-scratch`, `mathematics-for-machine-learning/stochastic-gradient-descent`
- **Practice:** `accuracy-score`; `stable-softmax`
- **Labs:** `tiny-mlp-trainer`
- **Notation:** none new
- **Length:** 35 min

---

## Module 3: Making training work

Module slug: `training-craft`. Goal: train deep networks reliably and diagnose them when they fail.

#### 3.1 `weight-initialisation` — Weight initialisation
- **Objective:** Explain how initial weight scale controls the variance of activations and gradients through depth, and derive Xavier and He initialisation from variance arguments.
- **Concepts:** symmetry breaking; variance propagation through layers; exploding and vanishing activations; Xavier (Glorot) and He (Kaiming) schemes; fan-in and fan-out; orthogonal initialisation; initialising residual branches small.
- **Prerequisites:** `train-an-mlp-from-scratch`, `mathematics-for-machine-learning/sums-of-random-variables`
- **Practice:** new problem idea: `he-init-std` (He and Xavier standard deviations for a layer shape)
- **Labs:** `init-and-normalisation`
- **Notation:** $\operatorname{Var}(W) = \frac{2}{n_{\text{in}}}$, $\frac{2}{n_{\text{in}} + n_{\text{out}}}$
- **Length:** 25 min

#### 3.2 `normalisation-layers` — Batch, layer and RMS normalisation
- **Objective:** Implement batch normalisation, layer normalisation and RMS normalisation, explain what each normalises over and why, and handle train versus inference behaviour.
- **Concepts:** normalising activations; batch statistics and running averages; layer normalisation per example; RMS normalisation without centring; learnable scale and shift; group normalisation; pre-norm versus post-norm placement.
- **Prerequisites:** `weight-initialisation`
- **Practice:** new problem idea: `rmsnorm` (RMS normalisation with a learnable gain and epsilon)
- **Labs:** `init-and-normalisation`
- **Notation:** $\hat{x} = \frac{x - \mu}{\sqrt{\sigma^2 + \epsilon}}$, $\gamma$, $\beta$, $\operatorname{RMS}(\mathbf{x}) = \sqrt{\frac{1}{d}\sum x_i^2}$
- **Length:** 25 min

#### 3.3 `optimisers-in-practice` — Choosing and tuning optimisers
- **Objective:** Train networks with SGD with momentum, Adam and AdamW, tune their hyperparameters, and know the typical defaults for vision and language models.
- **Concepts:** parameter groups; momentum and Nesterov; Adam defaults; decoupled weight decay; not decaying norms and biases; gradient clipping by norm; optimiser state memory; when SGD generalises better.
- **Prerequisites:** `normalisation-layers`, `mathematics-for-machine-learning/adaptive-optimisers`
- **Practice:** new problem idea: `clip-grad-norm` (scale a list of gradient arrays to a maximum global norm)
- **Labs:** `optimiser-race` (network loss surface slice)
- **Notation:** $\|\mathbf{g}\|_2 \le c$
- **Length:** 25 min

#### 3.4 `learning-rate-schedules` — Learning-rate schedules and warmup
- **Objective:** Design learning-rate schedules with warmup, step decay, cosine decay and linear decay, find a good peak learning rate with a range test, and explain why warmup stabilises early training.
- **Concepts:** constant versus decaying schedules; step and exponential decay; cosine annealing; linear warmup; warmup-stable-decay schedules; learning-rate range test; interaction with batch size.
- **Prerequisites:** `optimisers-in-practice`
- **Practice:** new problem idea: `cosine-schedule` (learning rate at step t for warmup plus cosine decay)
- **Labs:** idea: a schedule designer plotting the learning rate and a toy loss curve that reacts to it
- **Notation:** $\eta_t = \eta_{\min} + \tfrac{1}{2}(\eta_{\max} - \eta_{\min})(1 + \cos\frac{\pi t}{T})$
- **Length:** 20 min

#### 3.5 `regularisation-for-deep-networks` — Regularising deep networks
- **Objective:** Reduce overfitting with dropout, weight decay, data augmentation, label smoothing and early stopping, and understand what each does to the effective model.
- **Concepts:** dropout and inverted scaling; dropout as ensemble averaging; weight decay; data augmentation as encoded invariances; mixup and cutout in outline; label smoothing; early stopping on validation loss.
- **Prerequisites:** `learning-rate-schedules`, `machine-learning-fundamentals/bias-variance-tradeoff`
- **Practice:** new problem idea: `inverted-dropout` (apply inverted dropout with a given mask)
- **Labs:** `tiny-mlp-trainer` (regularisation toggles)
- **Notation:** $\tilde{\mathbf{h}} = \frac{\mathbf{m} \odot \mathbf{h}}{1 - p}$, $\mathbf{m} \sim \operatorname{Bern}(1 - p)$
- **Length:** 25 min

#### 3.6 `residual-connections` — Gradient flow and residual connections
- **Objective:** Explain vanishing and exploding gradients through depth and show how residual connections, careful normalisation and gating keep gradients flowing in very deep networks.
- **Concepts:** products of Jacobians through depth; vanishing and exploding gradients; skip connections and the identity path; residual stream view; gradient clipping; highway and gated connections; depth scaling.
- **Prerequisites:** `regularisation-for-deep-networks`, `mathematics-for-machine-learning/linear-dynamics`
- **Practice:** none
- **Labs:** `init-and-normalisation` (residual toggle with gradient-norm-per-layer plot)
- **Notation:** $\mathbf{h}^{(l+1)} = \mathbf{h}^{(l)} + F(\mathbf{h}^{(l)})$
- **Length:** 20 min

#### 3.7 `debugging-training` — Debugging neural network training
- **Objective:** Diagnose failing training runs systematically: overfit a single batch, read loss curves, inspect gradient and activation statistics, and isolate data, model and optimisation bugs.
- **Concepts:** start small and overfit one batch; sanity-check initial loss; loss curve shapes (divergence, plateaus, noisy, spikes); NaNs and infinities; gradient norms per layer; dead units; data pipeline checks; ablating one change at a time.
- **Prerequisites:** `residual-connections`
- **Practice:** none
- **Labs:** idea: a gallery of pathological loss curves where the learner matches each to its likely cause
- **Notation:** none new
- **Length:** 25 min

---

## Module 4: Convolutional networks and vision

Module slug: `convolutional-networks`. Goal: understand convolution and the architectures and techniques of computer vision.

#### 4.1 `convolution` — The convolution operation
- **Objective:** Compute 2D convolutions (cross-correlations) by hand and in code, explain weight sharing and translation equivariance, and see classic kernels detect edges and blur.
- **Concepts:** discrete convolution and cross-correlation; kernels and feature maps; weight sharing; local connectivity; translation equivariance; multiple input and output channels; parameter count versus a dense layer.
- **Prerequisites:** `debugging-training`
- **Practice:** new problem idea: `conv2d-valid` (single-channel valid 2D cross-correlation)
- **Labs:** `convolution-explorer`
- **Notation:** $(\mathbf{X} \star \mathbf{K})_{ij} = \sum_{m,n}X_{i+m,j+n}K_{mn}$, $C_{\text{in}}$, $C_{\text{out}}$
- **Length:** 25 min

#### 4.2 `cnn-building-blocks` — Padding, stride, pooling and receptive fields
- **Objective:** Compute output shapes for any combination of kernel size, padding, stride and dilation, use pooling to downsample, and calculate the receptive field of a stack of layers.
- **Concepts:** padding modes; stride; dilation; output size formula; max and average pooling; global average pooling; receptive field growth; 1x1 convolutions; depthwise separable convolutions.
- **Prerequisites:** `convolution`
- **Practice:** new problem idea: `conv-output-shape` (output height and width from layer settings)
- **Labs:** `convolution-explorer` (stride and padding controls, receptive-field overlay)
- **Notation:** $H_{\text{out}} = \left\lfloor\frac{H + 2p - d(k - 1) - 1}{s}\right\rfloor + 1$
- **Length:** 20 min

#### 4.3 `cnn-architectures` — A history of CNN architectures
- **Objective:** Trace the design ideas behind landmark architectures, from early digit recognisers through deep stacks of small kernels, multi-branch modules and residual networks to efficient mobile designs.
- **Concepts:** early convolutional digit recognisers; deep plain stacks; multi-branch (inception-style) modules; residual networks; bottleneck blocks; compound scaling; mobile and efficient architectures; what each change bought.
- **Prerequisites:** `cnn-building-blocks`, `residual-connections`
- **Practice:** none
- **Labs:** `shape-tracer` (CNN presets)
- **Notation:** none new
- **Length:** 25 min

#### 4.4 `image-classification-project` — Training an image classifier
- **Objective:** Train a convolutional classifier on a small colour-image dataset end to end, with augmentation, a learning-rate schedule and evaluation, and analyse its errors.
- **Concepts:** dataset preparation and normalisation; augmentation for images; training recipe; per-class accuracy and confusion matrices; error analysis; ensembling several runs.
- **Prerequisites:** `cnn-architectures`, `machine-learning-fundamentals/classification-metrics`
- **Practice:** `accuracy-score`
- **Labs:** idea: a confusion matrix whose cells open the misclassified images
- **Notation:** none new
- **Length:** 35 min

#### 4.5 `transfer-learning` — Transfer learning and fine-tuning
- **Objective:** Reuse a network pretrained on a large dataset by feature extraction or fine-tuning, choose which layers to unfreeze and with what learning rates, and recognise when transfer helps.
- **Concepts:** pretrained features; linear probing; full and partial fine-tuning; discriminative learning rates; catastrophic forgetting; domain gap; small-data regimes.
- **Prerequisites:** `image-classification-project`
- **Practice:** none
- **Labs:** idea: a layer stack with freeze toggles showing trainable parameter counts and expected accuracy from precomputed runs
- **Notation:** none new
- **Length:** 25 min

#### 4.6 `seeing-inside-networks` — Visualising what networks learn
- **Objective:** Inspect trained vision models with filter and activation visualisations, saliency and class-activation maps, and activation maximisation, and use feature statistics for neural style transfer and dream-like image synthesis.
- **Concepts:** first-layer filters; activation maps; gradient saliency; class activation maps; activation maximisation with regularisation; dream-like amplification of features; style as Gram matrices of features; content and style losses; limits of visual explanations.
- **Prerequisites:** `transfer-learning`
- **Practice:** none
- **Labs:** `convolution-explorer` (feature-map viewer)
- **Notation:** $\mathbf{G}^{(l)} = \mathbf{F}^{(l)}\mathbf{F}^{(l)\top}$, $\nabla_\mathbf{x}y_c$
- **Length:** 30 min

#### 4.7 `adversarial-examples` — Fooling networks on purpose
- **Objective:** Craft adversarial perturbations with fast gradient sign and iterative methods, explain why tiny perturbations fool networks, and evaluate adversarial training and other defences.
- **Concepts:** adversarial perturbations and norm budgets; fast gradient sign method; projected gradient descent attacks; targeted versus untargeted; transferability; adversarial training; physical-world attacks; robustness evaluation pitfalls.
- **Prerequisites:** `seeing-inside-networks`
- **Practice:** new problem idea: `fgsm-perturb` (fast gradient sign perturbation with clipping to valid range)
- **Labs:** idea: an image with an epsilon slider showing the perturbation, the predicted class and its confidence
- **Notation:** $\mathbf{x}' = \mathbf{x} + \epsilon\operatorname{sign}(\nabla_\mathbf{x}\mathcal{L})$, $\|\boldsymbol{\delta}\|_\infty \le \epsilon$
- **Length:** 25 min

#### 4.8 `dense-prediction-and-video` — Detection, segmentation and video
- **Objective:** Extend classifiers to predict boxes, masks and per-frame outputs, and understand the core ideas behind object detection, semantic and instance segmentation, and video models.
- **Concepts:** bounding boxes and intersection over union; anchor-based and anchor-free detectors; non-maximum suppression; encoder-decoder segmentation with skip connections; instance segmentation; video as space-time tensors; 3D convolutions and frame sampling.
- **Prerequisites:** `transfer-learning`
- **Practice:** new problem idea: `box-iou` (pairwise IoU between two sets of boxes)
- **Labs:** idea: drag two boxes and watch IoU and non-maximum suppression decisions update
- **Notation:** $\operatorname{IoU} = \frac{|A \cap B|}{|A \cup B|}$, mAP
- **Length:** 30 min

---

## Module 5: Sequence models

Module slug: `sequence-models`. Goal: model sequences with embeddings and recurrent networks, the direct ancestors of transformers.

#### 5.1 `word-embeddings` — Word embeddings
- **Objective:** Represent tokens as dense vectors learned from co-occurrence, understand skip-gram style training with negative sampling, and explore similarity and analogy structure in embedding space.
- **Concepts:** one-hot versus dense representations; distributional hypothesis; embedding lookup as matrix indexing; skip-gram and continuous bag of words; negative sampling; cosine similarity; analogies and their limits; bias in embeddings.
- **Prerequisites:** `debugging-training`, `mathematics-for-machine-learning/dot-product`
- **Practice:** `cosine-similarity-matrix`
- **Labs:** idea: a 2D projection of word vectors with nearest-neighbour search and vector arithmetic
- **Notation:** $\mathbf{E} \in \mathbb{R}^{|V| \times d}$, $\mathbf{e}_w$
- **Length:** 25 min

#### 5.2 `recurrent-networks` — Recurrent neural networks
- **Objective:** Process sequences with a recurrent hidden state, unroll the network through time, train it with backpropagation through time, and see why long-range dependencies are hard.
- **Concepts:** recurrence and hidden state; parameter sharing across time; unrolling; backpropagation through time and truncation; vanishing and exploding gradients over time; many-to-one, many-to-many and sequence labelling setups.
- **Prerequisites:** `word-embeddings`, `residual-connections`
- **Practice:** new problem idea: `rnn-forward` (forward pass of a tanh RNN over a sequence)
- **Labs:** idea: an unrolled RNN showing gradient magnitude shrinking back through time as the recurrent weight scale changes
- **Notation:** $\mathbf{h}_t = \tanh(\mathbf{W}_h\mathbf{h}_{t-1} + \mathbf{W}_x\mathbf{x}_t + \mathbf{b})$
- **Length:** 25 min

#### 5.3 `lstm-and-gru` — Gated recurrent units and LSTMs
- **Objective:** Explain how gates and an additive cell state let LSTMs and GRUs carry information over long spans, and implement one LSTM step.
- **Concepts:** forget, input and output gates; cell state as an additive memory; GRU update and reset gates; gating with sigmoids and element-wise products; bidirectional and stacked RNNs.
- **Prerequisites:** `recurrent-networks`, `mathematics-for-machine-learning/elementwise-and-outer-products`
- **Practice:** `sigmoid`; new problem idea: `lstm-cell` (one LSTM step from given weights)
- **Labs:** idea: an LSTM cell diagram with gate values as sliders, showing what is kept and written
- **Notation:** $\mathbf{f}_t, \mathbf{i}_t, \mathbf{o}_t$, $\mathbf{c}_t = \mathbf{f}_t \odot \mathbf{c}_{t-1} + \mathbf{i}_t \odot \tilde{\mathbf{c}}_t$
- **Length:** 25 min

#### 5.4 `sequence-to-sequence` — Encoder-decoder models and the origin of attention
- **Objective:** Map input sequences to output sequences with an encoder-decoder, identify the fixed-vector bottleneck, and add an attention mechanism over encoder states. Apply the pattern to translation and image captioning.
- **Concepts:** encoder and decoder; teacher forcing; the bottleneck problem; additive attention over encoder states; alignment weights; beam search preview; translation; image captioning with a CNN encoder; exposure bias.
- **Prerequisites:** `lstm-and-gru`, `cnn-architectures`
- **Practice:** `stable-softmax`
- **Labs:** `attention-heatmap` (source-target alignment mode)
- **Notation:** $\alpha_{tj} = \operatorname{softmax}_j(e_{tj})$, $\mathbf{c}_t = \sum_j\alpha_{tj}\mathbf{h}_j$
- **Length:** 30 min

#### 5.5 `nlp-tasks` — Classic language tasks and pipelines
- **Objective:** Frame common language tasks (classification, sequence labelling, retrieval, generation) as learning problems, build text preprocessing pipelines, and evaluate each with the right metric.
- **Concepts:** text normalisation; word, subword and character units; bag-of-words and TF-IDF baselines; sentiment and topic classification; named-entity recognition as sequence labelling; generation metrics (BLEU, ROUGE) and their limits.
- **Prerequisites:** `sequence-to-sequence`, `machine-learning-fundamentals/naive-bayes`
- **Practice:** `accuracy-score`
- **Labs:** idea: a sentence tagged token by token with a toggle between label schemes
- **Notation:** BIO tags, BLEU
- **Length:** 25 min

---

## Module 6: Generative models

Module slug: `generative-models`. Goal: understand how models learn to generate data, from autoencoders to diffusion.

#### 6.1 `generative-modelling-overview` — What it means to model a distribution
- **Objective:** Distinguish explicit-density, implicit and score-based generative models, and compare their training objectives, sampling cost and evaluation methods.
- **Concepts:** density estimation versus sampling; likelihood-based models; latent-variable models; implicit models; autoregressive factorisation; evaluation (likelihood, sample-quality metrics, human judgement); trade-offs between quality, diversity and speed.
- **Prerequisites:** `debugging-training`, `mathematics-for-machine-learning/divergences-between-distributions`
- **Practice:** none
- **Labs:** idea: a 2D target distribution and samples from several model families of increasing quality
- **Notation:** $p_\theta(\mathbf{x})$, $p_{\text{data}}$, $\mathbf{z} \sim p(\mathbf{z})$
- **Length:** 20 min

#### 6.2 `autoencoders` — Autoencoders
- **Objective:** Learn compressed representations by reconstructing inputs through a bottleneck, and use denoising and sparse variants. See why plain autoencoders are poor generators.
- **Concepts:** encoder and decoder; bottleneck; reconstruction loss; undercomplete versus overcomplete; denoising autoencoders; sparse autoencoders (used in interpretability); latent spaces with holes.
- **Prerequisites:** `generative-modelling-overview`
- **Practice:** none
- **Labs:** idea: a 2D latent grid decoded into images, showing regions that decode to nonsense
- **Notation:** $\mathbf{z} = f_\phi(\mathbf{x})$, $\hat{\mathbf{x}} = g_\theta(\mathbf{z})$
- **Length:** 20 min

#### 6.3 `variational-autoencoders` — Variational autoencoders
- **Objective:** Derive the evidence lower bound, train a VAE with the reparameterisation trick, and interpret the reconstruction and KL terms and their trade-off.
- **Concepts:** latent-variable likelihood; approximate posterior; ELBO derivation via Jensen's inequality; reparameterisation trick; closed-form Gaussian KL; posterior collapse; beta-VAE; sampling and interpolation.
- **Prerequisites:** `autoencoders`, `mathematics-for-machine-learning/kl-divergence`, `mathematics-for-machine-learning/transforming-random-variables`
- **Practice:** new problem idea: `gaussian-kl` (KL between diagonal Gaussians and a standard normal)
- **Labs:** idea: a 2D latent space with encoder ellipses that shrink or spread as the KL weight changes
- **Notation:** $q_\phi(\mathbf{z} \mid \mathbf{x})$, $\operatorname{ELBO} = \mathbb{E}_q[\log p_\theta(\mathbf{x} \mid \mathbf{z})] - D_{\text{KL}}(q_\phi \| p)$, $\mathbf{z} = \boldsymbol{\mu} + \boldsymbol{\sigma} \odot \boldsymbol{\epsilon}$
- **Length:** 35 min

#### 6.4 `generative-adversarial-networks` — Generative adversarial networks
- **Objective:** Train a generator against a discriminator in a minimax game, relate the objective to the Jensen-Shannon divergence, and recognise mode collapse and the fixes for unstable training.
- **Concepts:** generator and discriminator; minimax objective; optimal discriminator; non-saturating generator loss; mode collapse; Wasserstein objective and gradient penalty in outline; conditional generation; evaluation with feature-based distances.
- **Prerequisites:** `generative-modelling-overview`, `mathematics-for-machine-learning/divergences-between-distributions`
- **Practice:** `binary-cross-entropy`
- **Labs:** idea: a 1D GAN where generator and discriminator curves update step by step, including a collapse scenario
- **Notation:** $\min_G\max_D\,\mathbb{E}[\log D(\mathbf{x})] + \mathbb{E}[\log(1 - D(G(\mathbf{z})))]$
- **Length:** 30 min

#### 6.5 `normalising-flows` — Normalising flows
- **Objective:** Build exact-likelihood generative models from invertible transformations, using the change-of-variables formula and architectures with tractable Jacobian determinants.
- **Concepts:** change of variables for densities; log-determinant of the Jacobian; coupling layers; autoregressive flows; invertibility constraints; continuous flows in outline; flows versus VAEs and GANs.
- **Prerequisites:** `variational-autoencoders`, `mathematics-for-machine-learning/multiple-integrals`
- **Practice:** none
- **Labs:** idea: a 2D Gaussian pushed through a sequence of coupling layers into a target shape, with density shown at each stage
- **Notation:** $\log p_X(\mathbf{x}) = \log p_Z(f(\mathbf{x})) + \log|\det\mathbf{J}_f(\mathbf{x})|$
- **Length:** 25 min

#### 6.6 `diffusion-forward-process` — Diffusion models: adding noise
- **Objective:** Define the forward diffusion process that gradually turns data into Gaussian noise, derive the closed-form marginal at any step, and compare noise schedules.
- **Concepts:** Markov noising chain; variance schedule; closed-form $q(\mathbf{x}_t \mid \mathbf{x}_0)$; signal-to-noise ratio; linear and cosine schedules; why the endpoint is a standard normal.
- **Prerequisites:** `variational-autoencoders`, `mathematics-for-machine-learning/multivariate-gaussian`, `mathematics-for-machine-learning/markov-chains`
- **Practice:** new problem idea: `diffusion-noise-sample` (noisy sample at step t from given noise and schedule)
- **Labs:** `diffusion-noising`
- **Notation:** $\beta_t$, $\alpha_t = 1 - \beta_t$, $\bar{\alpha}_t = \prod_{s \le t}\alpha_s$, $\mathbf{x}_t = \sqrt{\bar{\alpha}_t}\mathbf{x}_0 + \sqrt{1 - \bar{\alpha}_t}\boldsymbol{\epsilon}$
- **Length:** 25 min

#### 6.7 `diffusion-training-and-sampling` — Diffusion models: learning to denoise
- **Objective:** Train a network to predict the added noise, connect noise prediction to score matching, and generate samples with ancestral and deterministic samplers that trade steps for quality.
- **Concepts:** noise-prediction objective; simplified loss; equivalence to denoising score matching; score function; ancestral sampling; deterministic implicit samplers with fewer steps; stochastic differential equation view in outline; network architectures (U-Nets, transformers) for denoising.
- **Prerequisites:** `diffusion-forward-process`, `mathematics-for-machine-learning/markov-chain-monte-carlo`
- **Practice:** `mean-squared-error`
- **Labs:** `diffusion-noising` (reverse sampling mode)
- **Notation:** $\boldsymbol{\epsilon}_\theta(\mathbf{x}_t, t)$, $\nabla_\mathbf{x}\log p(\mathbf{x})$, $\mathcal{L} = \mathbb{E}\|\boldsymbol{\epsilon} - \boldsymbol{\epsilon}_\theta(\mathbf{x}_t, t)\|^2$
- **Length:** 35 min

#### 6.8 `guided-and-latent-diffusion` — Guidance, latent diffusion and flow matching
- **Objective:** Condition diffusion models on text or classes with classifier and classifier-free guidance, run diffusion in a learned latent space for efficiency, and understand flow matching as a related, simpler objective.
- **Concepts:** conditional diffusion; classifier guidance; classifier-free guidance and the guidance scale; latent diffusion with an autoencoder; text conditioning via cross-attention; flow matching and rectified flows; distillation for few-step sampling.
- **Prerequisites:** `diffusion-training-and-sampling`
- **Practice:** none
- **Labs:** `diffusion-noising` (guidance-scale slider on a conditional 2D toy)
- **Notation:** $\tilde{\boldsymbol{\epsilon}} = \boldsymbol{\epsilon}_\theta(\mathbf{x}_t, \varnothing) + w(\boldsymbol{\epsilon}_\theta(\mathbf{x}_t, c) - \boldsymbol{\epsilon}_\theta(\mathbf{x}_t, \varnothing))$, $\mathbf{v}_\theta(\mathbf{x}_t, t)$
- **Length:** 30 min

---

## Module 7: Representation learning beyond supervision

Module slug: `representation-learning`. Goal: learn useful representations without labels and on graph-structured data.

#### 7.1 `self-supervised-learning` — Self-supervised and contrastive learning
- **Objective:** Learn representations from unlabelled data with pretext tasks, contrastive objectives and masked prediction, and evaluate them with linear probes. Understand joint image-text embedding models.
- **Concepts:** pretext tasks; positive and negative pairs; InfoNCE loss and temperature; augmentations as the source of invariance; non-contrastive methods in outline; masked autoencoding; joint image-text contrastive training; linear probing.
- **Prerequisites:** `transfer-learning`, `autoencoders`, `mathematics-for-machine-learning/mutual-information`
- **Practice:** `cosine-similarity-matrix`; `stable-softmax`
- **Labs:** idea: a batch similarity matrix where the learner sees the InfoNCE loss fall as positives align on the diagonal
- **Notation:** $\mathcal{L}_{\text{InfoNCE}} = -\log\frac{\exp(s_{ii}/\tau)}{\sum_j\exp(s_{ij}/\tau)}$, $\tau$
- **Length:** 30 min

#### 7.2 `graph-neural-networks` — Graph neural networks
- **Objective:** Represent graphs with adjacency matrices and node features, build message-passing layers, and apply graph networks to node classification and molecule-style property prediction.
- **Concepts:** graphs, adjacency and degree matrices; message passing and aggregation; graph convolution with normalised adjacency; attention over neighbours; over-smoothing; permutation invariance; node, edge and graph-level tasks.
- **Prerequisites:** `self-supervised-learning`, `mathematics-for-machine-learning/markov-chains`
- **Practice:** new problem idea: `gcn-layer` (one normalised graph-convolution layer)
- **Labs:** idea: a small graph where node colours spread as message-passing layers are added
- **Notation:** $\mathbf{A}$, $\mathbf{D}$, $\mathbf{H}^{(l+1)} = \sigma(\tilde{\mathbf{D}}^{-1/2}\tilde{\mathbf{A}}\tilde{\mathbf{D}}^{-1/2}\mathbf{H}^{(l)}\mathbf{W}^{(l)})$
- **Length:** 25 min

<!-- prettier-ignore-end -->
