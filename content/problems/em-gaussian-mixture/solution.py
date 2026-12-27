import numpy as np


def em_gaussian_mixture(
    x: list[float],
    mu: list[float],
    sigma_2: list[float],
    pi: list[float],
    num_steps: int,
) -> dict:
    """Return the mixture parameters after `num_steps` rounds of EM, and their loss."""
    x = np.asarray(x, dtype=float)[:, None]
    mu, sigma_2, pi = (np.asarray(p, dtype=float) for p in (mu, sigma_2, pi))

    def posterior(mu, sigma_2, pi):
        # Work with logarithms: far from every cluster all densities round to 0.
        log_joint = np.log(pi) - ((x - mu) ** 2 / sigma_2 + np.log(2 * np.pi * sigma_2)) / 2
        largest = log_joint.max(axis=1, keepdims=True)
        scaled = np.exp(log_joint - largest)
        total = scaled.sum(axis=1, keepdims=True)
        return scaled / total, -np.sum(largest + np.log(total))

    for _ in range(num_steps):
        r, _ = posterior(mu, sigma_2, pi)
        n_k = r.sum(axis=0)
        mu = (r * x).sum(axis=0) / n_k
        sigma_2 = (r * (x - mu) ** 2).sum(axis=0) / n_k
        pi = n_k / len(x)
    _, loss = posterior(mu, sigma_2, pi)
    return {"mu": mu, "sigma_2": sigma_2, "pi": pi, "loss": loss}
