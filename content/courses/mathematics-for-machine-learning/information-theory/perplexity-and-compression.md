---
slug: perplexity-and-compression
title: "Perplexity, coding and compression"
summary: "Relate entropy to the shortest average code length, read perplexity as an effective branching factor, and convert between loss, perplexity and bits per byte when comparing language models."
estimated_minutes: 20
prerequisites: [cross-entropy]
problems: []
labs: []
notation: [kl-divergence, perplexity, bits-per-byte, entropy, cross-entropy]
---

Entropy was introduced as a number of yes/no questions. This lesson makes that precise through data compression, and then uses it to explain the evaluation numbers language models report: loss, perplexity and bits per byte.

## Codes and code length

A **code** assigns each symbol a string of bits. A **prefix code** is a code in which no codeword is the start of another, so a stream of concatenated codewords can be decoded left to right with no separators. Take five symbols with probabilities $\left(\tfrac14, \tfrac14, \tfrac14, \tfrac18, \tfrac18\right)$ and the code

| Symbol | Probability | Codeword | Length |
|---|---|---|---|
| a | $\tfrac14$ | `00` | $2$ |
| b | $\tfrac14$ | `01` | $2$ |
| c | $\tfrac14$ | `10` | $2$ |
| d | $\tfrac18$ | `110` | $3$ |
| e | $\tfrac18$ | `111` | $3$ |

The average length is $3\cdot\tfrac14\cdot 2 + 2\cdot\tfrac18\cdot 3 = 2.25$ bits per symbol. This equals the entropy $H = 2.25$ bits of the same distribution from the first lesson. The reason is that each codeword length equals the surprisal $-\log_2 p$: likely symbols get short words.

Two constraints govern which length lists are possible. A prefix code with lengths $\ell_1, \dots, \ell_K$ exists exactly when the **Kraft inequality** holds,

$$\sum_{i=1}^{K} 2^{-\ell_i} \le 1$$

(here $3\cdot\tfrac14 + 2\cdot\tfrac18 = 1$). And since codeword lengths are whole numbers, they cannot always equal $-\log_2 p$ exactly.

## The source coding theorem, in outline

For symbols drawn independently from a distribution $p$, the shortest possible average length $L$ of a prefix code satisfies

$$H(p) \le L < H(p) + 1 \qquad \text{(bits per symbol)}$$

So entropy is a floor: no lossless code can do better on average. The $+1$ is the loss from rounding lengths up to whole bits, and it shrinks when you code blocks of several symbols together, so the cost per symbol approaches $H(p)$.

**Huffman coding** builds an optimal prefix code by repeatedly merging the two least likely items. For $p = (0.4, 0.3, 0.2, 0.1)$:

1. Merge $0.1$ and $0.2$ into a node of probability $0.3$.
2. Merge the two $0.3$ nodes into a node of $0.6$.
3. Merge $0.4$ and $0.6$.

Reading codes off the tree gives lengths $(1, 2, 3, 3)$, such as `0`, `10`, `110`, `111`. The average length is $0.4 + 0.6 + 0.6 + 0.3 = 1.9$ bits, against an entropy of $H = 1.846$ bits, within the guaranteed margin of $1$. **Arithmetic coding** removes the whole-bit rounding by encoding an entire message as one number in an interval, so its total length is close to the total surprisal $-\sum_t \log_2 p(x_t)$, plus a couple of bits.

```check
question: 'A source has symbol probabilities $\left(\tfrac12, \tfrac18, \tfrac18, \tfrac18, \tfrac18\right)$ and uses the prefix code `0`, `100`, `101`, `110`, `111`. What is the average code length in bits?'
answer: "2"
accept: ["2.0", "2.00", "2 bits"]
explanation: 'The lengths are $1, 3, 3, 3, 3$, so the average is $\tfrac12\cdot 1 + 4\cdot\tfrac18\cdot 3 = 0.5 + 1.5 = 2$ bits, equal to the entropy because each length equals $-\log_2 p$.'
```

## Cross-entropy is code length under a model

Now suppose the real source is $p$ but we build the code from a model $q$, giving each symbol a codeword of about $-\log_2 q(x)$ bits. The average length is

$$-\sum_x p(x)\log_2 q(x) = H(p, q)$$

so cross-entropy in bits is the average code length when $q$ is used in place of $p$, and the extra over the floor $H(p)$ is $D_{\mathrm{KL}}(p \,\|\, q)$. Example: the source above, $p = \left(\tfrac14, \tfrac14, \tfrac14, \tfrac18, \tfrac18\right)$, coded with a uniform model $q = \left(\tfrac15, \dots, \tfrac15\right)$ spends an ideal $\log_2 5 \approx 2.3219$ bits on every symbol. That is $0.0719$ bits more than $H(p) = 2.25$, and indeed $H(p, q) = \log_2 5 \approx 2.3219$ and $D_{\mathrm{KL}}(p \,\|\, q) \approx 0.0719$ bits.

This gives **prediction as compression**: a model that assigns higher probability to what actually occurs can be turned into a shorter code for it. The lower a language model's cross-entropy on a text, the fewer bits an arithmetic coder needs to store that text. The model's loss on that text (not its training loss) and the compressed size are two views of the same number, up to a few bits of coder overhead.

## Perplexity

A language model reports a loss: the average negative log-probability per token, $\frac1N\sum_t -\log p(x_t \mid x_{<t})$. **Perplexity** exponentiates it:

$$\mathrm{PPL} = \exp\!\left(-\frac1N\sum_{t=1}^{N}\ln p(x_t \mid x_{<t})\right) = 2^{\,-\frac1N\sum_t\log_2 p(x_t \mid x_{<t})}$$

Use $\exp$ with nats and $2^{(\cdot)}$ with bits; the two give the same number. Perplexity is the geometric mean of $\frac{1}{p(x_t \mid x_{<t})}$ over the tokens.

**Interpretation.** If a model spreads probability evenly over $K$ choices at every step, its loss is $\ln K$ and its perplexity is exactly $K$. So perplexity is an *effective branching factor*: a perplexity of $20$ means the model is, on average, as uncertain as if it were picking among $20$ equally likely tokens. Lower is better, and a perfect model gives $1$.

### Worked example

A model assigns these probabilities to four consecutive tokens that actually occurred: $0.5,\ 0.25,\ 0.1,\ 0.4$. The surprisals in nats are $0.693,\ 1.386,\ 2.303,\ 0.916$, so

$$\text{loss} = \frac{0.693 + 1.386 + 2.303 + 0.916}{4} \approx 1.3246 \text{ nats}, \qquad \mathrm{PPL} = e^{1.3246} \approx 3.76$$

In bits the loss is $1.3246 / 0.6931 \approx 1.911$ bits per token, and $2^{1.911} \approx 3.76$, the same perplexity. Note that one very unlikely token dominates the average: the single $0.1$ contributes $2.303$ of the total $5.298$ nats.

```check
question: 'A language model has an average loss of $3$ bits per token. What is its perplexity?'
answer: "8"
accept: ["8.0", "2^3"]
explanation: 'Perplexity is $2^{3} = 8$ when the loss is in bits, matching an effective choice among eight equally likely tokens. If the same loss had been written in nats ($3 \times 0.6931 \approx 2.079$), $e^{2.079}$ also gives $8$.'
```

```check
question: 'A model assigns probability $\frac{1}{50}$ to every token that occurs in a test text. What is its perplexity?'
choices:
  - '$50$'
  - '$\ln 50 \approx 3.91$'
  - '$\tfrac{1}{50}$'
  - '$2^{50}$'
answer: 0
explanation: 'The loss is $\ln 50 \approx 3.91$ nats at every token, and $\exp(\ln 50) = 50$. The value $\ln 50$ is the loss, not the perplexity; perplexity returns to the scale of the number of choices.'
```

## Comparing models: bits per byte

Perplexity is per *token*, and the tokenizer decides what a token is. A model with a bigger vocabulary uses fewer tokens for the same text, and a model with characters as tokens uses many, so their per-token losses and perplexities are not on the same scale. Compare instead the total code length divided by something both agree on, the number of bytes of raw text:

$$\mathrm{bpb} = \frac{\text{total negative log}_2\text{-probability of the text}}{\text{number of bytes}} = \frac{N \cdot \text{loss in nats}}{\ln 2 \cdot \text{bytes}}$$

for a text of $N$ tokens and a per-token loss in nats. Example: model A reads a text of $4200$ bytes as $1000$ tokens with a loss of $2.0$ nats per token. Its perplexity is $e^{2.0} \approx 7.39$, and its total is $2000$ nats, so

$$\mathrm{bpb}_A = \frac{1000 \times 2.0}{0.6931 \times 4200} \approx 0.687$$

Model B uses a different tokenizer and reads the same text as $1500$ tokens with a loss of $1.4$ nats. Its perplexity is $e^{1.4} \approx 4.06$, which looks much better than $7.39$, but its total is $2100$ nats, so

$$\mathrm{bpb}_B = \frac{1500 \times 1.4}{0.6931 \times 4200} \approx 0.721$$

Model A is better at predicting the text, even though B's per-token numbers look better. Per-token perplexity rewarded B for splitting the text into easier, smaller pieces. Bits per byte, or any total over the same text, avoids this trap.

Two cautions. The text must be identical for every model, since bpb on easy text and on hard text are different things. And a lower loss on one corpus does not by itself mean a model is better at a downstream task.

```check
question: 'Two language models are scored on the same text with different tokenizers. Model X has the lower per-token perplexity. What can you conclude about their quality on that text?'
choices:
  - 'Nothing yet: compare total bits (or bits per byte) over the same bytes'
  - 'Model X compresses the text better'
  - 'Model X has the lower bits per byte'
answer: 0
explanation: 'Different tokenizers cut the text into different numbers of tokens, so per-token perplexities are on different scales. Model X could even have a higher total code length. Only the total log-probability over the same bytes is comparable.'
```

## Summary

- A prefix code with lengths near $-\log_2 p$ has average length close to $H(p)$, and no lossless code beats $H(p)$.
- Using a code built for $q$ on data from $p$ costs $H(p, q)$ bits, which is $H(p) + D_{\mathrm{KL}}(p \,\|\, q)$.
- A model's probabilities give a compressor, so lower loss means smaller files.
- $\mathrm{PPL} = \exp(\text{loss in nats}) = 2^{\text{loss in bits}}$, an effective branching factor; uniform over $K$ gives $K$.
- Compare across tokenizers with bits per byte, not per-token loss or perplexity.
