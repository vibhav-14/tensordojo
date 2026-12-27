In a mixture-of-experts model, each token is sent to only a few of many small networks, called experts. Some experts are far more popular than others. If every GPU holds a few experts, the GPU with the popular ones is overloaded while the rest wait. DeepSeek's open-source load balancer, EPLB, fixes this in two steps: it makes extra copies of the busiest experts, which share the work, and then packs all copies onto the GPUs as evenly as it can.

Plan the placement for one layer of a model.

## Formula

An expert's copies share its load equally. Each copy carries

$$\text{share} = \frac{\text{load}}{\text{number of copies}}$$

## Input

- `loads`: the work of each expert. Experts are numbered from 0.
- `copies_total`: the number of copies to place in total, counting one original per expert.
- `gpus`: the number of GPUs. Each one holds exactly `copies_total / gpus` copies.

## Output

A dictionary with two lists, both in GPU order:

- `experts`: for each GPU, the expert numbers of its copies, in the order they were placed.
- `loads`: for each GPU, the sum of the shares it carries.

## Rules

**Copy**

1. Start with a list of one copy of each expert, in number order.
2. Until the list has `copies_total` entries, find the expert with the largest share so far, give it one more copy and add that copy to the end of the list. On a tie, take the lowest expert number.

**Place**

3. Work out every expert's final share. Sort the list of copies by share, largest first. Copies with equal shares keep their order from the list.
4. Take the copies in that order. Put each one on the GPU with the smallest load that still has room. On a tie, take the lowest GPU number.

Two copies of one expert may end up on the same GPU.

## Examples

```text
loads = [90, 30, 20, 20]
copies_total = 6
gpus = 2
Output: {"experts": [[0, 0, 2], [1, 0, 3]], "loads": [80.0, 80.0]}
```

Expert 0 has the largest share twice in a row: 90, then 45. It ends with 3 copies of 30 each, equal to expert 1. The sorted order is 0, 1, 0, 0, 2, 3, because the extra copies are at the end of the list. Both GPUs end up with a load of 80.

```text
loads = [12, 6, 40, 2]
copies_total = 6
gpus = 3
Output: {"experts": [[2, 0], [2, 1], [2, 3]], "loads": [25.333333333333336, 19.333333333333336, 15.333333333333334]}
```

Expert 2 gets the two extra copies and each of its three copies carries $40 / 3$. They go to three different GPUs, because an empty GPU always has the smallest load. Then experts 0, 1 and 3 follow in order of load.

## Constraints

- 1 to 64 experts. Loads are integers from 0 to $10^6$.
- `copies_total` is at least the number of experts, at most 256, and a multiple of `gpus`.
- Loads are compared with a relative tolerance of $10^{-6}$; expert numbers must match exactly. The tests do not depend on how sums of shares are rounded.

## Source

DeepSeek · [`replicate_experts` and `balanced_packing` in EPLB](https://github.com/deepseek-ai/EPLB/blob/d52c72d5b2f2fb4c41afbf8eb21366820239913d/eplb.py) · [MIT License](https://github.com/deepseek-ai/EPLB/blob/d52c72d5b2f2fb4c41afbf8eb21366820239913d/LICENSE)

Copyright (c) 2025 DeepSeek. TensorDojo handles one layer and one group of GPUs, fixes the order of ties, leaves out the shortcut for GPUs that hold a single copy, calculates in double precision, and returns a list per GPU. The statement, examples and tests are new.
