import numpy as np


def graph_attention(
    nodes: list[list[float]],
    senders: list[int],
    receivers: list[int],
    w: list[list[float]],
    a: list[float],
    negative_slope: float,
) -> list[list[float]]:
    """Return the new features of every node after one graph attention layer."""
    count = len(nodes)
    # Each node also sends a message to itself.
    senders = np.concatenate([np.asarray(senders, dtype=int), np.arange(count)])
    receivers = np.concatenate([np.asarray(receivers, dtype=int), np.arange(count)])
    h = np.asarray(nodes, dtype=float) @ np.asarray(w, dtype=float).T

    logits = np.concatenate([h[receivers], h[senders]], axis=1) @ np.asarray(a, dtype=float)
    logits = np.where(logits >= 0, logits, negative_slope * logits)

    # Softmax over the edges that arrive at the same node.
    largest = np.full(count, -np.inf)
    np.maximum.at(largest, receivers, logits)
    scores = np.exp(logits - largest[receivers])
    total = np.bincount(receivers, weights=scores, minlength=count)
    weights = scores / total[receivers]

    new_nodes = np.zeros_like(h)
    np.add.at(new_nodes, receivers, weights[:, None] * h[senders])
    return new_nodes
