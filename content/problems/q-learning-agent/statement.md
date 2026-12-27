One of the simplest forms of value-based learning is [Q-learning](https://en.wikipedia.org/wiki/Q-learning). The agent keeps a table with a value $Q(s, a)$ for every state and action: the reward it expects in the long run after taking action $a$ in state $s$. After each step it looks at what really happened and moves one value a little.

Write the agent's learning step and apply it to a list of transitions.

## Formula

After taking action $a$ in state $s$, the agent receives a reward $R$ and sees the next state $s'$. The measure of error, the **TD error** $\delta$, is

$$\delta = R + \gamma\, \max_{a'} Q(s', a') - Q(s, a)$$

and the update rule is

$$Q(s, a) \gets Q(s, a) + \alpha\, \delta$$

The size of the (usually small) step size $\alpha$ influences how quickly the Q values are updated given new observations.

## Input

- `q_values`: the table before learning, with one row per state and one column per action.
- `transitions`: rows of `[state, action, reward, discount, next_state]`. States and actions are indices from 0. The discount $\gamma$ belongs to the transition: the environment sends 0 when the episode ends.
- `step_size`: $\alpha$.

## Output

The table after learning.

## Rules

1. Learn from the transitions one at a time, in order. Each one uses the table as the earlier ones left it.
2. Do not change the input table.

## Examples

```text
q_values = [[0, 0], [0, 1]]
transitions = [[0, 1, 0, 0.9, 1]]
step_size = 0.5
Output: [[0.0, 0.45], [0.0, 1.0]]
```

The next state is worth 1, so $\delta = 0 + 0.9 \cdot 1 - 0 = 0.9$ and $Q(0, 1)$ becomes $0.5 \cdot 0.9 = 0.45$.

```text
q_values = [[0, 0], [0, 0]]
transitions = [[1, 0, 1, 0, 0], [0, 1, 0, 0.9, 1]]
step_size = 0.5
Output: [[0.0, 0.225], [0.5, 0.0]]
```

The first transition ends an episode with reward 1, which sets $Q(1, 0) = 0.5$. The second already sees that value: $Q(0, 1) = 0.5 \cdot 0.9 \cdot 0.5 = 0.225$.

## Constraints

- Up to 1,000 states, 50 actions and 5,000 transitions.
- Discounts and the step size are between 0 and 1.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google DeepMind · [Introduction to Reinforcement Learning](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/colabs/summer_schools/intro_to_reinforcement_learning.ipynb) · [Apache License 2.0](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/LICENSE)

Copyright 2022 DeepMind Technologies Limited. The explanation, formulas and update come from the notebook's `QlearningAgent`. TensorDojo replaces the game with a list of transitions that name their states directly. The examples and tests are new.
