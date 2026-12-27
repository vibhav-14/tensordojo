In a convolutional neural network (CNN), a convolutional filter is applied repeatedly to different parts of a larger input by striding across the input. In a graph convolutional network (GCN), a convolution filter is applied to the neighbourhoods around a node in a graph. The neighbourhoods can be of different sizes, there is no ordering of inputs, and each neighbor contributes equally.

Build its core building block: for each node, calculate a new feature vector from the features of the nodes in its neighborhood.

## Formula

Edge $i$ goes from `senders[i]` to `receivers[i]`. In a directed graph, only nodes from incoming edges are counted as neighbors. Without normalization, the new features of node $n$ are the sum over its incoming edges:

$$\vec h'_n = \sum_{s \to n} \vec h_s$$

Nodes may have different numbers of neighbors, which could lead to instabilities during training, e.g. exploding or vanishing gradients. **Symmetric normalization** takes both the in and out degrees into account:

$$\vec h'_n = \sum_{s \to n} \frac{\vec h_s}{\sqrt{d^{out}_s\, d^{in}_n}}$$

where $d^{out}_s$ is the number of edges that leave $s$ and $d^{in}_n$ the number that arrive at $n$.

## Input

- `nodes`: one row of features per node.
- `senders`, `receivers`: the edges, as two aligned lists of node indices.
- `add_self_edges`: if true, first add an edge of every node onto itself. This way, nodes will include themselves in the aggregation step.
- `symmetric_normalization`: if true, normalize as above.

## Output

The new features, with the same shape as `nodes`.

## Rules

1. Self edges are added before the degrees are counted, so they count too.
2. A node without incoming edges gets a row of zeros.
3. Edges can repeat. Each copy counts.

## Examples

```text
nodes = [[0], [2], [4], [6]]
senders = [0, 1, 2, 3, 0]
receivers = [1, 2, 0, 0, 3]
add_self_edges = False
symmetric_normalization = False
Output: [[10.0], [0.0], [2.0], [0.0]]
```

Node 0 receives the sum of nodes 2 and 3, which is 10. Node 1 receives node 0, node 2 receives node 1, and node 3 receives node 0.

```text
nodes = [[0], [2], [4], [6]]
senders = [0, 1, 2, 3, 0]
receivers = [1, 2, 0, 0, 3]
add_self_edges = True
symmetric_normalization = True
Output: [[4.08248290463863], [1.0], [3.0], [3.0]]
```

With self edges, node 0 has 3 outgoing and 3 incoming edges. Nodes 2 and 3 have 2 outgoing edges each, so node 0 gets $0 + 4/\sqrt{6} + 6/\sqrt{6} \approx 4.082$.

## Constraints

- 1 to 1,000 nodes with 1 to 50 features each, and up to 5,000 edges.
- The edges given never connect a node to itself.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google DeepMind · [Introduction to Graph Neural Nets with JAX/jraph](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/colabs/summer_schools/intro_to_graph_nets_tutorial_with_jraph.ipynb) · [Apache License 2.0](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/LICENSE)

Copyright 2022 by the Authors (Lisa Wang, DeepMind, and Nikola Jovanović, ETH Zurich). The explanation, the graph of the examples and the answer of the first example are DeepMind's, and the layer follows its `GraphConvolution`. TensorDojo leaves out the trainable update of the nodes. The other tests are new. The method comes from [Kipf and Welling](https://arxiv.org/abs/1609.02907).
