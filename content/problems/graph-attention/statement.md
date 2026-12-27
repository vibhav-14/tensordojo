In a graph convolution layer, the messages from all neighbours and the node itself are equally weighted. The **graph attention** (GAT) mechanism allows the network to learn how to weigh the node features from the neighbourhood when computing the new node features. This is very similar to the idea of using attention in Transformers.

Write the layer with a single attention head.

## Formula

A weight matrix $\mathbf W$ first transforms the features of every node. An attention coefficient says how much node $j$ matters to node $i$. It comes from the transformed features of both, joined into one vector ($||$):

$$e_{ij} = \text{LeakyReLU}\left(\vec{\mathbf a} \cdot (\mathbf W \vec h_i \,||\, \mathbf W \vec h_j)\right)$$

A softmax over the neighbourhood $\mathcal N(i)$ gives the attention weights, and the new features are the weighted sum of the messages:

$$\alpha_{ij} = \frac{\exp(e_{ij})}{\sum_{k \in \mathcal N(i)} \exp(e_{ik})} \qquad \vec h'_i = \sum_{j \in \mathcal N(i)} \alpha_{ij} \mathbf W \vec h_j$$

LeakyReLU returns $x$ for $x \ge 0$ and `negative_slope` times $x$ otherwise.

## Input

- `nodes`: one row of $F$ features per node.
- `senders`, `receivers`: edge number $n$ goes from node `senders[n]` to node `receivers[n]`.
- `w`: the matrix $\mathbf W$ with $F'$ rows and $F$ columns.
- `a`: the vector $\vec{\mathbf a}$ with $2F'$ numbers.
- `negative_slope`: the slope of LeakyReLU.

## Output

One row $\vec h'_i$ of $F'$ numbers per node.

## Rules

1. $\mathcal N(i)$ holds the senders of the edges that arrive at $i$, and $i$ itself.
2. In the joined vector the receiver $i$ comes first, then the sender $j$.
3. Coefficients can be large, such as 1,000. Subtract the largest one in each neighbourhood before exponentiating.
4. Return the weighted sums as they are, without another activation.

## Examples

```text
nodes = [[0], [2], [4], [6]]
senders = [0, 1, 2, 3, 0]
receivers = [1, 2, 0, 0, 3]
w = [[1]]
a = [0, 0]
negative_slope = 0.2
Output: [[3.333333333333333], [1.0], [3.0], [3.0]]
```

With $\vec{\mathbf a} = 0$ every coefficient is 0, so each node gets the plain mean of its neighbourhood. For node 0 that is $(4 + 6 + 0) / 3$.

```text
nodes = [[0], [2], [4], [6]]
senders = [0, 1, 2, 3, 0]
receivers = [1, 2, 0, 0, 3]
w = [[1]]
a = [0, 0.5]
negative_slope = 0.2
Output: [[5.270292917559123], [1.4621171572600098], [3.4621171572600096], [5.7154447609346]]
```

Now a sender with larger features gets more attention. For node 0 the coefficients are 2 (node 2), 3 (node 3) and 0 (itself).

## Constraints

- 1 to 500 nodes and up to 3,000 edges. $F$ and $F'$ are between 1 and 30.
- The edges given never repeat and never connect a node to itself.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google DeepMind · [Introduction to Graph Neural Nets with JAX/jraph](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/colabs/summer_schools/intro_to_graph_nets_tutorial_with_jraph.ipynb) · [Apache License 2.0](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/LICENSE)

Copyright 2022 by the Authors (Lisa Wang, DeepMind, and Nikola Jovanović, ETH Zurich). The explanation, formulas and the graph of the examples are DeepMind's, and the layer follows its `GAT`. The notebook's `attention_logit_fn` puts the sender first and leaves out LeakyReLU; this problem follows its formula. TensorDojo passes in the weights, uses one head and returns the features without a final activation. The parameters, answers and tests are new. The method comes from [Veličković et al.](https://arxiv.org/abs/1710.10903).
