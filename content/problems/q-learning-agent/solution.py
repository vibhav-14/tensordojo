import numpy as np


def q_learning_agent(
    q_values: list[list[float]],
    transitions: list[list[float]],
    step_size: float,
) -> list[list[float]]:
    """Return the table of Q values after learning from each transition in turn."""
    q = np.array(q_values, dtype=float)
    for state, action, reward, discount, next_state in transitions:
        td_error = reward + discount * q[next_state].max() - q[state, action]
        q[state, action] += step_size * td_error
    return q
