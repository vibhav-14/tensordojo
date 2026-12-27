import numpy as np


def posterior_belief(activity: list[float], likelihoods: list[float]) -> dict:
    """Return the posterior over the sources and the likelihood of the data point."""
    prior = np.asarray(activity, dtype=float) / np.sum(activity)
    joint = prior * np.asarray(likelihoods, dtype=float)
    likelihood = joint.sum()
    return {"posterior": joint / likelihood, "likelihood": likelihood}
