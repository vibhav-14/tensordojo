---
slug: tensor-library-basics
title: "Creating and inspecting tensors"
summary: "Build a batch from measurements, choose how to store its numbers and control which edits reach the original data."
estimated_minutes: 12
prerequisites: [mathematics-for-machine-learning/tensors-and-shapes]
problems: [matrix-transpose]
notation: [tensor-in-rbtd]
---

A field recorder saves two numbers at regular intervals, the sound levels from its left and right microphones. A colleague loads a recording, subtracts a background level and finds that the original data has changed too. The arrays have different names. They even belong to different Python libraries. They share the same memory.

To understand how this happens, follow a pair of recordings into PyTorch. Each tensor carries information about how to interpret its numbers. We will inspect that information before changing any values. The examples run on a CPU with PyTorch and NumPy installed.

## Give each axis a job

Suppose a batch contains $B$ clips, each with $T$ time steps and $D$ measurements at each step. In mathematical notation the batch is a real tensor $\mathcal{T} \in \mathbb{R}^{B \times T \times D}$. Its shape is $(B, T, D)$. The innermost pair in the list below holds the left and right levels in that order.

```python
import torch

levels = torch.tensor([
    [[12, 17], [18, 11], [16, 19]],
    [[22, 20], [15, 13], [21, 24]],
], dtype=torch.float32, device="cpu")

print(tuple(levels.shape), levels.dtype, levels.device)
print(levels[1, 0, 1].item())
print(levels.numel(), levels.element_size())
```

The first line prints `(2, 3, 2) torch.float32 cpu`. The second gives `20.0`, the right microphone at the first step of the second clip. Python counts from zero, and `.item()` extracts the number from a one-element tensor. The last line gives `12 4`. Twelve entries at four bytes each occupy 48 bytes of numeric data, excluding the Python object and other overhead.

Here both the batch and channel axes have length two. Interchanging them leaves the shape unchanged. To confirm the order, follow a distinctive reading such as 20 from the raw record to its intended coordinates. This catches a mistake that printing dimensions alone would miss.

The same distinction between an array and the meaning of its axes applies to images. A colour image can store a red, green and blue intensity at each pixel.

Self-check from [Microsoft AI for Beginners, lesson 6](https://github.com/microsoft/AI-For-Beginners/blob/46ee499a1a394a39e0dede586361d477fa982d25/etc/quiz-app/src/assets/translations/en/lesson-6.json) (MIT).

```check
question: "Images cannot be represented as NumPy arrays in Python"
choices: ["true", "False"]
answer: 1
explanation: "A NumPy array with axes for height, width and three colour channels holds those intensities directly. A greyscale image needs only a height and a width."
```

## Build a grid and allocate companions

A tensor constructor can take a list of measurements, a pattern or a rule for creating values. The shape of a companion tensor often follows directly from the data. For this batch, `torch.zeros_like(levels)` gives a blank array for corrections, with the same shape, dtype and device. A gain of one leaves an input unchanged, so `torch.ones(2)` makes a useful starting pair of channel gains. For a mixing matrix, `torch.eye(2)` gives ones on the diagonal and zeros elsewhere. Each output then receives its own channel at full strength and none of the other.

Suppose the recorder samples every 40 milliseconds. With integer arguments, `torch.arange(0, 120, 40)` takes steps of 40 while staying below 120. The result is `[0, 40, 80]`. If the same measurements span a known interval and you know how many points to place, `torch.linspace(0, 80, steps=3)` puts three points across it, including both endpoints. It returns floating-point values here. Giving `linspace` the stop value 120 instead would shift the middle and last timestamps to 60 and 120.

Both constructors can produce the same times here, but they behave differently as the recording grows. Extend the clip to five readings at the original rate. Keeping the step fixed gives times 0, 40, 80, 120 and 160. Keeping the endpoints fixed and requesting five points gives 0, 20, 40, 60 and 80 instead. Store the sampling interval alongside the readings so that rebuilding a time axis after loading a longer clip preserves its physical meaning.

## Choose a representation for each quantity

The **dtype** determines how each entry is encoded. In a fresh PyTorch session, a list of ordinary integers gives an `int64` tensor. That suits clip IDs and index lists. For levels that will receive fractional corrections, choose `float32` explicitly. With integer storage, an in-place subtraction of a floating-point offset can raise an error because PyTorch cannot write that result back into the integer tensor.

The narrower `bfloat16` format uses two bytes per entry. Its exponent has the same width as the exponent in `float32`, so it covers a similar range of magnitudes. It has fewer bits for the significant digits. Near a reading of 256, adjacent representable values at and above 256 are two units apart until the next power of two. A quarter-unit correction can disappear.

```python
import torch

reading = torch.tensor([256.25], dtype=torch.float32)
compact = reading.to(torch.bfloat16)
print(reading.item(), compact.float().item())
print((reading - compact.float()).item())
```

The two readings are 256.25 and 256.0, leaving a difference of 0.25. Converting back to a wider format preserves the rounded value. If those small differences are the training signal, keep the measurements in sufficient precision through the subtraction.

The **device** tells you where a tensor lives. A CPU and a graphics processor have separate device names. To make a correction on the same device as `levels`, use `levels.new_full((2,), 0.25)`. This also inherits its dtype. Converting to another device with `.to(...)` can require a copy. When the requested dtype and device already match, the method can return the very same tensor. Use `clone()` when you need independent storage.

## Reproduce a random perturbation

A small amount of artificial noise can help test a preprocessing routine. `torch.rand` draws uniform values from zero up to, but excluding, one. `torch.randn` draws from a normal distribution with mean zero and standard deviation one. Multiplying the latter by 0.05 gives noise with standard deviation 0.05 in the units of the recording.

A **generator** carries the state used to make successive draws. A seed sets a starting state. Passing a private generator to the noise routine keeps unrelated draws from the default generator from changing the sequence. In the same environment, restoring the seed and repeating the same calls reproduces the perturbations. Reinitialising it for every clip could give every clip the same noise. Different devices and software versions can produce different sequences.

## Experiment with a shared recording

Run the following program as a single script. It makes a writable NumPy array, a PyTorch tensor sharing its storage and a separate snapshot. Follow the first reading through two different ways of subtracting the background.

```python
import numpy as np
import torch

raw = np.array([[12, 17], [18, 11], [16, 19]], dtype=np.float32)
live = torch.from_numpy(raw)
snapshot = live.clone()
clean = live - 0.25
print(raw[0, 0], clean[0, 0].item())

live.sub_(0.25)
print(raw[0, 0], snapshot[0, 0].item())
exported = live.numpy()
exported[0, 0] = 9
print(live[0, 0].item(), clean[0, 0].item())

rng = torch.Generator().manual_seed(73)
noise = torch.randn(snapshot.shape, generator=rng) * 0.05
rng.manual_seed(73)
replay = torch.randn(snapshot.shape, generator=rng) * 0.05
print(torch.equal(noise, replay))
```

The first pair is `12.0 11.75`. Subtraction created a new tensor. The trailing underscore in `sub_` marks an **in-place** operation that writes into existing storage. The second pair becomes `11.75 12.0` because the NumPy array sees that write and the snapshot keeps its original value.

Sharing also works in the other direction. This CPU tensor has a NumPy-compatible dtype and layout and does not track gradients, so `live.numpy()` provides another view of the same data. The third pair is `9.0 11.75`. The noise comparison prints `True`. To preserve an untouched input across repeated runs, replace `torch.from_numpy(raw)` with `torch.tensor(raw)` and run the script again. The second pair now reads `12.0 12.0`. The copy at creation isolated the original recording from all subsequent edits.
