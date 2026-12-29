---
slug: devices-and-checkpoints
title: "Devices, checkpoints and reproducibility"
summary: "Measure completed CPU and GPU work, then save enough training state to reproduce the next update after a restart."
estimated_minutes: 16
prerequisites: [data-input-pipelines]
notation: [momentum-coefficient, learning-rate]
---

A run stops after a day of training. You restore the saved weights, feed in the last validation batch and get the expected predictions. On the next training batch the model takes a different step. A prediction depends on the model as it stands. An update can also depend on its history, the order of the examples and the random choices made along the way.

## Put the work on one device

A CPU is a useful starting point for small experiments. A GPU can apply similar arithmetic to many elements at once, making it attractive for large matrix products. Sending work to the GPU has a cost, and so does moving data between host and device. A tiny model may finish on the CPU before a GPU run has finished copying its inputs.

In PyTorch, select a CUDA device when one is available with `device = torch.device("cuda" if torch.cuda.is_available() else "cpu")`. Move a module with `model.to(device)` **before** constructing the optimiser, so it receives the parameters on which it will operate. The module moves its registered parameters and buffers. A tensor stored as an ordinary attribute can stay behind. Register persistent non-trainable state, such as a fixed scaling vector, as a buffer with `register_buffer`.

Assign the result of a tensor move back to a variable, as in `x = x.to(device)`. Move the targets as well. Within the forward computation, `torch.zeros_like(x)` creates a tensor matching both the device and the data type of `x`. This avoids a surprise CPU allocation on a code path that ran successfully during development.

## Measure completed work

CUDA calls often return control to Python while work is still queued. A clock around the call alone may measure the time to submit the operation. Reading a scalar with `.item()` can then appear expensive because the host finally has to wait for the result. A fair timing experiment chooses a boundary and waits for completion there.

This script warms up each device and measures repeated products with the inputs already in place. It runs on CPU alone if CUDA is unavailable.

```python
import time
import torch

def milliseconds(device, size, repeats=20):
    a = torch.randn(size, size, device=device)
    b = torch.randn_like(a)
    for _ in range(5):
        result = a @ b
    if device.type == "cuda":
        torch.cuda.synchronize(device)
    start = time.perf_counter()
    for _ in range(repeats):
        result = a @ b
    if device.type == "cuda":
        torch.cuda.synchronize(device)
    return 1000 * (time.perf_counter() - start) / repeats

devices = [torch.device("cpu")]
if torch.cuda.is_available():
    devices.append(torch.device("cuda"))
for device in devices:
    for size in (32, 256, 768):
        print(device, size, milliseconds(device, size))
```

Repeat the measurements and compare medians at each size. Record the device, data type, matrix precision settings and CPU thread count. The experiment includes the cost of producing each output tensor. It excludes the time to supply new inputs. Measure a second run with the real loader and transfers included before deciding which device to use.

For example, suppose a CPU takes 8 ms per batch and the GPU computation takes 3 ms. A separate 6 ms copy on the critical path brings the GPU route to 9 ms. Over 200 batches that gives 1.8 seconds against 1.6 seconds on the CPU. Overlapping copies with computation would change that calculation. Measure the complete run to see how much overlap actually occurs.

## Reconstruct the next step

A **state dictionary** maps names to values needed to restore an object. The model's dictionary includes parameters and persistent buffers. The optimiser's includes its settings and any per-parameter history. A learning rate **scheduler** changes the learning rate over time, so its place in the schedule matters too.

Consider SGD with a momentum coefficient $\mu=0.75$. Its buffer stores a running update direction. At each step multiply the previous buffer by $\mu$ and add the current gradient. Then subtract the new buffer times the learning rate $\eta$ from the weight.

For a weight of 2, a saved buffer of 4, a new gradient of $-1$ and $\eta=0.1$, the next buffer is $0.75\cdot4-1=2$. The weight becomes $2-0.1\cdot2=1.8$. Starting with an empty history instead gives a first buffer of $-1$ and a weight of $2.1$. The two runs move in opposite directions even though their gradients agree.

A convenient checkpoint boundary is the end of an epoch, after the scheduled update to the learning rate and before requesting a new batch. Record the number of completed epochs, the step count, configuration, data version and any metric used by early stopping. For a mid-epoch restart also account for the sampler position, queued examples and any accumulated gradients. Capturing a live pipeline exactly can be hard. A restart from a known epoch boundary is often easier to test.

## Control random choices

Seed the random generators used by the run, including Python and NumPy when they supply augmentations. `torch.manual_seed(37)` gives PyTorch a repeatable starting point. To resume partway through a sequence, save the **current** generator states. Include CUDA generator states if CUDA draws random values, and any independent generator passed to the loader. Recreate objects first, then restore generator states before the next random operation. Constructing a fresh layer itself consumes random numbers.

For repeatable debugging, `torch.use_deterministic_algorithms(True)` requests deterministic implementations and can raise an error when one is unavailable. This may slow training. Keep software versions, hardware and inputs fixed when checking an exact restart. Identical seeds alone cannot guarantee identical results across devices or releases.

A model intended for prediction has different requirements. Save its fitted parameters and buffers along with the architecture and preprocessing settings. Put it in evaluation mode before comparing predictions. Exporting a computation graph with `torch.export.export` also requires example inputs that describe the intended invocation. Test the exported model on representative shapes and compare outputs with the original. Keep the full training checkpoint separately.

## Experiment with a restart on CPU

The script below saves a checkpoint in memory immediately after the first epoch. Each epoch uses one random batch and ends with a scheduler step. The uninterrupted run supplies a reference for the second epoch.

```python
import io
import torch
from torch import nn

def build():
    model = nn.Linear(1, 1)
    opt = torch.optim.SGD(model.parameters(), lr=0.1, momentum=0.75)
    schedule = torch.optim.lr_scheduler.StepLR(opt, step_size=1, gamma=0.5)
    return model, opt, schedule

def epoch(model, opt, schedule):
    x = torch.randn(6, 1)
    opt.zero_grad(set_to_none=True)
    loss = (model(x) - (2 * x + 1)).square().mean()
    loss.backward()
    opt.step()
    schedule.step()

torch.manual_seed(37)
model, opt, schedule = build()
epoch(model, opt, schedule)
file = io.BytesIO()
torch.save({
    "completed": 1, "model": model.state_dict(), "opt": opt.state_dict(),
    "schedule": schedule.state_dict(), "rng": torch.get_rng_state()
}, file)
epoch(model, opt, schedule)

file.seek(0)
saved = torch.load(file, map_location="cpu", weights_only=True)
copy, opt2, schedule2 = build()
copy.load_state_dict(saved["model"])
schedule2.load_state_dict(saved["schedule"])
opt2.load_state_dict(saved["opt"])
torch.set_rng_state(saved["rng"])
for _ in range(saved["completed"], 2):
    epoch(copy, opt2, schedule2)

for key, value in model.state_dict().items():
    torch.testing.assert_close(value, copy.state_dict()[key], rtol=0, atol=0)
print(schedule2.get_last_lr())
```

The restored optimiser uses 0.05 for the second update and the scheduler then sets 0.025 for the next one. Both parameters match exactly. The scheduler exists before the optimiser loads its state, so scheduler construction cannot overwrite the restored learning rate. For a longer run, replacing the in-memory stream with a trusted checkpoint file lets the same test span separate processes.
