import numpy as np


def graph_convolution(
    nodes: list[list[float]],
    senders: list[int],
    receivers: list[int],
    add_self_edges: bool,
    symmetric_normalization: bool,
) -> list[list[float]]:
    """Return the new features of every node after one graph convolution."""
    nodes = np.asarray(nodes, dtype=float)
    count = len(nodes)
    senders, receivers = np.asarray(senders, dtype=int), np.asarray(receivers, dtype=int)
    if add_self_edges:
        senders = np.concatenate([senders, np.arange(count)])
        receivers = np.concatenate([receivers, np.arange(count)])

    messages = nodes[senders]
    if symmetric_normalization:
        sent = np.bincount(senders, minlength=count)
        received = np.bincount(receivers, minlength=count)
        messages = messages / np.sqrt(sent[senders] * received[receivers])[:, None]
    new_nodes = np.zeros_like(nodes)
    np.add.at(new_nodes, receivers, messages)
    return new_nodes
