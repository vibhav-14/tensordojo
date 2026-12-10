---
slug: naive-bayes
title: "Naive Bayes"
summary: "Combine class priors and feature likelihoods, smooth rare counts and compute posteriors in log space."
estimated_minutes: 20
prerequisites: [softmax-regression, mathematics-for-machine-learning/bayes-rule]
problems: [multinomial-naive-bayes]
notation: [bayes-rule, conditionally-independent, posterior-proportional, ml-naive-bayes-score]
---

A marina wants to route maintenance notes to either its dock crew or its engine crew. Words such as cleat and seal offer clues. A generative classifier models how likely each kind of note is and how each kind tends to generate words. It uses those models to infer who should receive a new note. Logistic and softmax regression instead learn class probabilities directly from the input features. These approaches answer the same routing question by fitting different quantities.

## Combine the prior and evidence

Let $y$ be a class and let $\mathbf x$ describe the observed input. Bayes' rule gives

$$
p(y\mid\mathbf x)=\frac{p(y)\,p(\mathbf x\mid y)}{p(\mathbf x)}.
$$

The prior $p(y)$ describes how often the class occurs before seeing the input. The likelihood $p(\mathbf x\mid y)$ describes how probable the observation is in that class, using a density for continuous observations. The denominator is the same across candidate classes. It normalises their individual scores so they sum to one.

The naive assumption is independence **conditional on the class**. For distinct features $j$ and $k$, this gives $x_j \perp x_k \mid y$. The model assumes joint independence within each class, so $p(\mathbf x\mid y)=\prod_j p(x_j\mid y)$, where $x_j$ is one observed feature or token draw. Thus $p(y\mid\mathbf x)\propto p(y)\prod_j p(x_j\mid y)$. Features can still be associated in the overall population. For example, the words mooring and tide could both be frequent in dock notes and rare in engine notes, producing an association when the class is hidden.

The independence assumption can fail within a class. The phrase fuel pump makes fuel and pump likely to occur together even among engine notes. Counting them as independent may overstate the evidence. The model can still rank classes well in some settings, but inspect held-out probabilities before using them as confidence estimates. One simple check is to gather notes scored near ninety percent for engine and measure how often the engine team actually owns them.

```check
question: 'The words slip and tide often occur together when you mix notes from both crews. Does that fact alone violate the model assumption?'
choices: ['Yes, because the independence must hold across all notes.', 'No, because the assumption concerns notes from a fixed class.', 'Yes, because the prior must give both classes equal weight.']
answer: 1
explanation: 'The relevant check is dependence among notes from the same crew. Mixing classes can make the words associated, and unequal class priors are allowed.'
```

## Match the likelihood to an observation

Bernoulli naive Bayes models whether a feature is present or absent. Repeating a word leaves that word's feature set to one, and the absence of a word can itself carry evidence. Multinomial naive Bayes models token draws, using the count of each word. Repeated words contribute repeatedly. A word with count zero supplies no token evidence. Gaussian naive Bayes uses one normal density per continuous feature per class, usually with each fitted variance bounded away from zero.

For the marina's word counts, let $V$ be the number of words in a fixed vocabulary and let $N_{yj}$ count training uses of word $j$ in class $y$. Write $N_y=\sum_{j=1}^V N_{yj}$ for the total number of counted tokens in class $y$. With additive smoothing $\alpha>0$, the token probability is

$$
\theta_{yj}=\frac{N_{yj}+\alpha}{N_y+V\alpha}.
$$

Laplace smoothing is the choice $\alpha=1$. It adds one to every word count and adds $V$ to the denominator, preserving a distribution over words. The class prior here is the proportion of training **documents** in a class. Counting tokens for the prior would give long notes more influence over class prevalence. Fix the vocabulary using the training split and decide in advance whether to discard unseen words or map them to a designated unknown word.

## Score a note with repeated and unseen words

Assume the vocabulary is cleat, seal and belt. Three training notes are dock notes and two are engine notes. The pooled token counts are below.

| Crew | Document prior | Counts | Smoothed token probabilities |
| --- | ---: | --- | --- |
| Dock | $3/5$ | $(4,1,0)$ | $(5/8,2/8,1/8)$ |
| Engine | $2/5$ | $(0,2,3)$ | $(1/8,3/8,4/8)$ |

For a new note with counts $(2,0,1)$, dock has score $(3/5)(5/8)^2(1/8)=15/512$. Engine has score $(2/5)(1/8)^2(4/8)=8/2560$. The normalised probabilities are dock $75/83$ and engine $8/83$, about $0.904$ and $0.096$. Both classes can score the note because the smoothing supplies a positive probability for an unseen word. The absence of seal contributes a factor of one, and the two occurrences of cleat count twice.

Here the likelihood of an unordered count vector also has a multinomial coefficient. It counts the possible token sequences with these counts. The coefficient depends on the observed vector and is the same for every class, so it cancels when computing the class posterior. The token powers and prior contain all the class-dependent terms.

For a note with only one occurrence of belt, the unnormalised dock and engine scores are $3/40$ and $1/5$. Normalising gives $3/11$ and $8/11$. The engine evidence outweighs the dock crew's larger prior. For a note whose in-vocabulary counts are all zero, both token likelihood factors are one. The probabilities equal the priors.

### Vary the smoothing amount

Under the original Laplace settings, the token probability of belt is $1/8$ for dock and $4/8$ for engine. Change the additive amount to five per token. Each class now has a denominator of $5+3(5)=20$. The belt probabilities are $5/20$ for dock and $8/20$ for engine. For the note containing only belt, the unnormalised scores are $0.15$ and $0.16$. Engine still wins, but its probability falls to about $0.516$. The observed count difference is unchanged. Larger pseudocounts reduce its influence by pulling both class word distributions towards uniform.

This effect matters when the marina has little labelled data. A word seen once in a small sample can produce a sharp probability ratio by chance. More smoothing softens such ratios. Too much can erase genuine evidence from strongly associated words and leave the prior in charge. Choose the smoothing amount using held-out notes and a metric tied to the decision. If staff reviews uncertain routes, look at which probabilities trigger reviews and whether those reviews catch actual errors. An apparent gain in routing accuracy may still send too many confident mistakes directly to a crew.

```check
question: 'Under the worked model, a note contains no vocabulary words. What probability does it assign to engine?'
choices: ['$0$', '$1/2$', '$2/5$']
answer: 2
explanation: 'Every token count is zero, so the posterior reduces to the class prior. The likelihood multipliers are one and the observed class frequencies are unequal.'
```

## Work in log space

For a query vector with counts $x_j$, define the class log score

$$
s_y=\log p(y)+\sum_{j=1}^V x_j\log\theta_{yj}.
$$

Each additional occurrence adds the same log likelihood for that feature. To predict a label, find the largest score. To report log-posteriors, subtract $\log\sum_c e^{s_c}$ from each score, where $c$ runs over classes. Use the shifted form $s_y-m-\log\sum_c e^{s_c-m}$ with $m=\max_c s_c$. A product of hundreds of small probabilities can round to zero for every class, whereas the shifted exponentials include a one for the largest score and the logged result retains the gap.

Compare models on a held-out collection of notes, keeping all messages from one maintenance incident together if their wording overlaps. Check how smoothing affects rare vocabulary and compare the class probabilities with the proportions you actually observe. A word-count lab could expose this directly. Start from an empty note, add one occurrence of belt, then two occurrences of cleat. Track which changes alter the ordering and which alter only the confidence.

```check
question: 'What happens to the log-score difference between two classes when the count for one word increases by one?'
choices: ['It changes by the log ratio of the two classes’ token probabilities for that word.', 'It changes by the difference in the class priors.', 'It stays fixed if that word already occurred once.']
answer: 0
explanation: 'Each score gains that class’s log token probability. Their difference is the log of the ratio. The class priors stay fixed, and a repeated token contributes again in the multinomial model.'
```
