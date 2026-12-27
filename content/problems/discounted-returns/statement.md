An agent plays a game and receives a reward after every step. At the end of an episode we want one number that says how well it did: the **episode return**, the sum of the discounted rewards obtained during the episode.

The discount factor allows us to increase the importance of rewards received quickly and decrease the importance of rewards that take long to receive. It is especially important in environments that could have infinitely long episodes.

## Formula

If the reward for episode $i$ at time step $t$ is $r_{i,t}$, and the discount factor is $\gamma$, then

$$r(\tau_i) = \sum_{t=1}^{T_i} \gamma^t\, r_{i,t}$$

where $\tau_i$ is what happened in episode $i$ and $T_i$ is the episode length. Time steps count from 1, so the first reward is already multiplied by $\gamma$.

## Input

- `episodes`: one list of rewards per episode. Episodes can have different lengths.
- `discount`: the discount factor $\gamma$.

## Output

A list with the return of each episode.

## Examples

```text
episodes = [[0, 0, 1], [1, 1]]
discount = 0.5
Output: [0.125, 0.75]
```

The first agent waits two steps for its reward: $0.5^3 \cdot 1 = 0.125$. The second gets $0.5 + 0.5^2 = 0.75$.

```text
episodes = [[1, -2, 4], [0.5]]
discount = 1
Output: [3.0, 0.5]
```

With a discount of 1 the return is the plain sum of the rewards.

## Constraints

- Up to 1,000 episodes with up to 10,000 rewards each. An episode without rewards has a return of 0.
- $0 \le \gamma \le 1$. Rewards are at most $10^6$ in size.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google DeepMind · [Introduction to Reinforcement Learning](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/colabs/summer_schools/intro_to_reinforcement_learning.ipynb) · [Apache License 2.0](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/LICENSE)

Copyright 2022 DeepMind Technologies Limited. This is a coding task from the notebook: "Modify the code so that it computes discounts other than 1." The formula and the explanation of the discount factor are DeepMind's. TensorDojo takes the rewards as lists. The examples and tests are new.
