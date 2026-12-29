---
slug: profiling
title: "Profiling GPU workloads"
summary: "Time GPU work without fooling yourself, read a timeline to find where a step loses time, and open a kernel profiler only when the timeline points at a kernel."
estimated_minutes: 30
prerequisites: [roofline-analysis]
readings:
  - kind: book
    title: "Systems Performance: Enterprise and the Cloud, 2nd Edition"
    authors: ["Brendan Gregg"]
    year: 2020
    where: "Chapter 2, Methodologies"
    url: "https://www.brendangregg.com/systems-performance-2nd-edition-book.html"
    level: core
    why: "Ways to investigate a slow system in order, and habits that waste your time, for any kind of machine."
  - kind: paper
    title: "XSP: Across-Stack Profiling and Analysis of Machine Learning Models on GPUs"
    authors: ["Cheng Li", "Abdul Dakkak", "Jinjun Xiong", "Wei Wei", "Lingjie Xu", "Wen-mei Hwu"]
    year: 2019
    where: "arXiv:1908.06869"
    url: "https://arxiv.org/abs/1908.06869"
    level: advanced
    why: "Joins model, layer and kernel profiles into one picture while keeping the profiler's own cost under control."
  - kind: paper
    title: "Coz: Finding Code that Counts with Causal Profiling"
    authors: ["Charlie Curtsinger", "Emery D. Berger"]
    year: 2016
    where: "arXiv:1608.03676, first published at SOSP 2015"
    url: "https://arxiv.org/abs/1608.03676"
    level: advanced
    why: "Asks what a speedup of one part would do to the whole program, which an ordinary profile cannot tell you."
---

You time one decode step of the example model on the example accelerator:

```python
start = time.perf_counter()
out = model(next_id, past_key_values=cache)
print(f"{(time.perf_counter() - start) * 1000:.1f} ms")
```

It prints 9.0 ms. That cannot be right. The step has to read 16 GB of weights at 1,000 GB/s, which takes at least 16 ms. No profiler was needed to catch this, only the lower bound that you have used since the first module.

(There is no real GPU behind the numbers in this lesson. All timings are constructed so that you can check the arithmetic.)

## What the clock measured

Calls that use the GPU are **asynchronous**. The CPU puts a kernel in a queue, which we call a **launch**, and goes on to the next line. The GPU works through the queue on its own time. Here is what really happened:

```text
ms   0         5         10        15        20
CPU  [ launch kernels ][ .item() waits        ]
GPU    [ kernels of the forward pass          ]
```

After 9 ms the CPU had launched everything, and the clock stopped. The GPU finished at 21 ms.

The missing 12 ms do not disappear. They land on the next line that needs a result from the GPU. That is usually `next_id.item()`, which copies one number to the CPU and must wait until the number exists. Time that line and it seems to cost 12 ms. It gets the blame, and it did almost nothing.

Waiting for the GPU is called **synchronisation**. To time GPU work, synchronise on both sides:

```python
torch.cuda.synchronize()  # finish earlier work, so that it is not counted
start = time.perf_counter()
out = model(next_id, past_key_values=cache)
torch.cuda.synchronize()  # finish this work, so that it is counted
print(f"{(time.perf_counter() - start) * 1000:.1f} ms")
```

This prints 21.0 ms. Code that ends with the finished text on the CPU has already waited, so the end-to-end times you took from a client are honest. The trap is in timing the parts.

```check
question: "Without any synchronisation, you time three lines: the forward pass takes 9 ms, choosing the token 0.2 ms, and `.item()` 12 ms. A colleague wants to replace `.item()` with something faster. What do you say?"
choices:
  - "Good idea, since it takes more than half of the step."
  - "The 12 ms are the forward pass still running on the GPU. Any other way to fetch the token would wait just as long."
  - "Copying a number from GPU to CPU takes 12 ms on every machine, so nothing can be done."
answer: 1
explanation: "The first two lines only launched work. `.item()` is the first line that needs a result, so it pays for everything still in the queue. The copy itself moves a few bytes and takes a tiny part of the 12 ms."
```

## The loop

Profiling is not collecting data and hoping that something stands out. It is a loop, and each round tests one guess.

1. **Measure** the thing you want to improve, with a plain clock and no profiler. Take the median of several runs, after a warm-up.
2. **Guess** which limit binds, and say what the timeline must look like if you are right.
3. **Look at the timeline.** It shows when the CPU and the GPU were busy.
4. **Go down to a kernel** only if the timeline says that a kernel is the problem.
5. **Change one thing**, after working out how much it can save at best.
6. **Measure again**, exactly as in step 1.

The last lesson gave you three possible guesses. Each predicts a different picture:

| Guess | GPU row | Next step |
| --- | --- | --- |
| Overhead-bound | gaps between kernels | see what the CPU does during the gaps |
| Memory-bound | full | kernel profiler: is achieved bandwidth near the peak? |
| Compute-bound | full | kernel profiler: is achieved FLOP/s near the peak? |

So the first question is always the same: **is the GPU row full?** If it has large gaps, making kernels faster is the wrong job. If it is full, the timeline cannot tell you which of the other two you have.

## Recording a timeline

A **framework profiler** knows your model code. PyTorch has one built in, described in its [profiler documentation](https://docs.pytorch.org/docs/stable/profiler.html). This records three decode steps, using the `model` and `tokenizer` from earlier lessons:

```python
import torch
from torch.profiler import ProfilerActivity, profile, record_function, schedule


def save(prof):
    print(prof.key_averages().table(sort_by="self_cuda_time_total", row_limit=10))
    prof.export_chrome_trace("decode.json")


ids = torch.randint(0, model.config.vocab_size, (1, 500), device=model.device)
with torch.inference_mode():
    out = model(ids, use_cache=True, logits_to_keep=1)
    next_id = out.logits[:, -1].argmax(-1, keepdim=True)
    with profile(
        activities=[ProfilerActivity.CPU, ProfilerActivity.CUDA],
        schedule=schedule(wait=2, warmup=2, active=3, repeat=1),
        on_trace_ready=save,
    ) as prof:
        for _ in range(7):
            with record_function("forward"):
                out = model(next_id, past_key_values=out.past_key_values, logits_to_keep=1)
            with record_function("choose token"):
                next_id = out.logits[:, -1].argmax(-1, keepdim=True)
            with record_function("stop check"):
                finished = next_id.item() == tokenizer.eos_token_id
            prof.step()  # tell the profiler that one step is over
```

- `schedule` skips two steps, uses two to warm the profiler up, and records three. Recording everything gives a huge file, and the first steps are not typical.
- `record_function` names a stretch of code. These **annotation ranges** are what connects hundreds of kernels with cryptic names to lines that you wrote. Name the parts of your own loop, not only the model.
- `decode.json` opens in a trace viewer, such as `chrome://tracing` in Chrome or [Perfetto](https://ui.perfetto.dev). CPU threads are at the top, GPU streams below. A stream is one queue of GPU work.

Without a GPU, remove `ProfilerActivity.CUDA` and sort by `self_cpu_time_total`. You get a CPU row only, where each operation runs as it is called.

One trap from the start of this lesson comes back here. On the CPU row, the range `forward` ends when the last kernel has been *launched*. It would show 9 ms, not 21. For GPU time, look at the kernels in the GPU row, or at the CUDA columns of the printed table.

## Reading one step

Here is a constructed trace of the same model in a small server with one user. Times are in milliseconds from the start of a step.

| Row | Start | End | Event |
| --- | --- | --- | --- |
| CPU | 0.0 | 9.0 | launch the forward pass |
| CPU | 9.0 | 9.2 | launch the choice of a token |
| CPU | 9.2 | 21.2 | `.item()` |
| CPU | 21.2 | 29.2 | decode the answer to text, look for stop strings |
| CPU | 29.2 | 38.2 | next step: launch the forward pass |
| GPU | 1.0 | 21.0 | forward pass, many kernels with no visible gaps |
| GPU | 21.0 | 21.1 | choice of a token |
| GPU | 21.1 | 21.2 | copy the token to the CPU |
| GPU | 30.2 | 50.2 | next step: forward pass |

A step takes 29.2 ms, about 34 tokens a second. Before reading on, find the fault. Which line would you work on?

The longest CPU event is `.item()`, and you know by now to distrust it. While it waits, the GPU row is full, so the time belongs to the kernels. Look for the opposite: places where the GPU row is *empty*, and what the CPU does there. A few lines of Python do it for this trace:

```python
CPU = [
    (0.0, 9.0, "launch forward pass"),
    (9.0, 9.2, "launch token choice"),
    (9.2, 21.2, ".item()"),
    (21.2, 29.2, "text and stop strings"),
    (29.2, 38.2, "launch forward pass"),
]
GPU = [
    (1.0, 21.0, "forward pass"),
    (21.0, 21.1, "token choice"),
    (21.1, 21.2, "copy to CPU"),
    (30.2, 50.2, "forward pass"),
]

for (_, idle_from, _), (idle_to, _, _) in zip(GPU, GPU[1:]):
    if idle_to - idle_from < 0.5:
        continue
    print(f"GPU idle for {idle_to - idle_from:.1f} ms. Meanwhile, on the CPU:")
    for start, end, name in CPU:
        overlap = min(end, idle_to) - max(start, idle_from)
        if overlap > 0.05:
            print(f"  {overlap:.1f} ms  {name}")
```

It prints:

```text
GPU idle for 9.0 ms. Meanwhile, on the CPU:
  8.0 ms  text and stop strings
  1.0 ms  launch forward pass
```

The GPU works for 20.2 of every 29.2 ms, or 69 percent. It spends most of the rest waiting for text handling. In the last lesson you fitted a fixed cost $t_0$ from outside. A gap like this is what it looks like from inside, and now you can see what is in it. The code converts the *whole* answer back to text after every token, so the gap also grows as the answer gets longer. That is a prediction you can test: later steps should show a wider gap.

## What can each fix save?

Not every bar that gets shorter makes the step shorter. Compare four ideas:

| Change | Shortens | Saves per step, at best |
| --- | --- | --- |
| Convert only the last few tokens to text | the gap | 8.0 ms |
| Rewrite the kernels until they reach the bandwidth limit | GPU work, from 20 to 16 ms | 4.0 ms |
| Launch kernels in half the time | the wait for the first kernel, from 1.0 to 0.5 ms | 0.5 ms |
| Fetch the token by another call than `.item()` | nothing, the GPU is still busy | 0 ms |

The third row surprises people. Launching takes 9 ms of CPU time, but all except the first millisecond overlaps with a busy GPU. Work that is hidden behind other work is off the **critical path**, the chain of events that decides when the step ends. Speeding it up changes nothing.

Suppose the first fix brings text handling from 8.0 to 0.2 ms. The step should then take $29.2 - 7.8 = 21.4$ ms, or about 47 tokens a second. Write the prediction down, make the change, and measure without the profiler. If you get 21.4, you understood the step. If you get 26, something else moved into the gap. Record a new timeline before you touch anything else.

After the fix, the GPU row is 94 percent full ($20.2 / 21.4$). Now, and not before, the kernels are the next thing to look at.

## Shapes worth recognising

- **A small gap after every kernel**, with the CPU launching all the time. Kernels finish faster than the CPU can launch them. Give each kernel more work with larger batches, or launch fewer of them with fused or compiled operations.
- **One long gap in every step, with the CPU busy.** The GPU is waiting for the code above the gap, as in our trace.
- **A long gap with the CPU idle too.** Everyone waits: for a lock, the network, a disk or another process. The framework profiler shows nothing here. Use a system profiler.
- **Many short waits inside the forward pass.** Something synchronises in every layer: an `.item()`, a `.cpu()`, a `print` of a tensor, or an `if` on a GPU value. Each wait lets the queue run empty, and the GPU idles until the next launch arrives. This is when `.item()` really costs time: not for its own length, but for the gap that follows it.
- **A slow first step only.** Memory is being reserved and code is being loaded or compiled. Warm up, and leave that step out.

A healthy trace shows the CPU running *ahead*: each kernel starts well after its launch, because others are still in front of it. If kernels start the moment they are launched, the GPU has been waiting.

```check
question: "Each kernel in a trace runs for 10 µs, followed by a gap of 15 µs. The CPU launches kernels without a pause. What should you try first?"
choices:
  - "A kernel profiler, to make the 10 µs kernels faster."
  - "Fewer or larger kernels, by batching requests or fusing operations."
  - "A GPU with more memory bandwidth."
answer: 1
explanation: "The CPU needs 25 µs per launch and the GPU 10 µs per kernel, so the GPU is busy for 40 percent of the time. Faster kernels or more bandwidth only make the gaps longer. More work per launch fills them."
```

```check
question: "Someone adds a check for invalid numbers after each of the 32 layers, with `.item()`. Each check leaves the GPU idle for 0.3 ms. How many milliseconds do these gaps add to a step?"
answer: "9.6"
accept: ["9.6 ms", "9.6ms", "9.6 milliseconds"]
explanation: "There are 32 gaps of 0.3 ms, which makes $32 \\times 0.3 = 9.6$ ms. That is almost half as long as the 20 ms of kernels. One check at the end of the step would need one wait, and the loop already has one there."
```

## Three tools, three questions

| Tool | Question it answers | What it cannot tell you |
| --- | --- | --- |
| Framework profiler (`torch.profiler`) | Which part of my model or loop does this time belong to? | what happens outside the framework |
| System timeline profiler (NVIDIA Nsight Systems) | Who waits for whom, across threads, system calls, driver and GPU? | why one kernel is slow |
| Kernel profiler (NVIDIA Nsight Compute) | What limits this one kernel? | whether that kernel matters |

Go from top to bottom, and stop as soon as you have an answer. Other vendors have tools for the same three questions.

**The system timeline.** [Nsight Systems](https://docs.nvidia.com/nsight-systems/UserGuide/index.html) is run around your whole program:

```bash
nsys profile --trace=cuda,nvtx,osrt --output=decode python decode.py
```

`cuda` records launches, kernels and copies, `osrt` records calls into the operating system, such as waiting for a lock, and `nvtx` records your annotation ranges. In PyTorch you write those as `with torch.cuda.nvtx.range("forward"):`, in place of `record_function`.

**The kernel level.** [Nsight Compute](https://docs.nvidia.com/nsight-compute/ProfilingGuide/index.html) reads the hardware counters of single kernels. It is slow, so restrict it to a few. This takes the first 20 kernels launched inside the range `forward`:

```bash
ncu --nvtx --nvtx-include "forward/" --launch-count 20 --set full -o forward python decode.py
```

The slash after the name belongs there: it selects ranges opened and closed in the way that `torch.cuda.nvtx.range` does. To pick one kernel that stood out in the timeline, add `--kernel-name` with its name. Three kinds of numbers matter first:

- **Achieved throughput**, for memory and for arithmetic, as a share of the peak. Together they put the kernel on the roofline.
- **Pipeline use**, how busy each kind of arithmetic unit is, including the tensor cores. A matrix multiplication that hardly uses them is probably running in the wrong number format or with the wrong kernel.
- **Occupancy**, the number of active warps compared with the most that an SM can hold. Low occupancy means there are few other warps to switch to while one waits for memory. High occupancy is no goal in itself: a kernel can hold many warps that all wait.

The counters do not all fit into one run, so the tool may run each kernel several times, and by default it runs kernels one after another. Trust it about one kernel. Do not read gaps or the total time of a step from it.

## A kernel on the roofline

Take one matrix from the feed-forward block, $4096 \times 14336$ weights of 2 bytes, in a decode step for one user. It holds 117.4 MB and needs 117.4 MFLOP, since each weight takes part in two operations. Say the profiler reports 0.14 ms. Then:

- achieved bandwidth is $117.4 \text{ MB} / 0.14 \text{ ms} \approx 839$ GB/s, 84 percent of the peak;
- achieved arithmetic is $117.4 \text{ MFLOP} / 0.14 \text{ ms} \approx 0.84$ TFLOP/s, 0.8 percent of the peak.

The kernel is memory-bound and already close to its limit. At the full 1,000 GB/s it would take 0.117 ms, so even a perfect rewrite saves only 16 percent. The useful changes are elsewhere: fewer bytes per weight, or more requests per read of the weights.

If both shares were low, the kernel itself would be suspect. Occupancy, pipeline use and access patterns are then worth your time.

```check
question: "The GPU row is full. One kernel takes 60 percent of the step, reaches 90 percent of peak memory bandwidth and 1 percent of peak FLOP/s. What is the most promising change?"
choices:
  - "Store the weights in fewer bytes, so that each step reads less."
  - "Rewrite the kernel so that it uses more of the arithmetic units."
  - "Speed up the Python code that launches the kernel."
answer: 0
explanation: "The kernel is memory-bound and near the ceiling, so the only way to go much faster is to move fewer bytes, or to share each read among more requests. Arithmetic units cannot work on data that has not arrived. The full GPU row says that launching is not the limit."
```

## Usual mistakes

- **Blaming the line that waits.** A CPU profile adds up time where the CPU was, and a waiting CPU looks busy. Check what the GPU was doing at that moment.
- **Trusting 100 percent utilisation.** It says that some kernel was running, as you saw in the lesson on telemetry. A timeline can be full of kernels that use 1 percent of the chip.
- **Reporting numbers taken under the profiler.** Recording costs time for every event, so many small operations look worse than they are. Use the profiler to find the cause and a plain clock to state the result.
- **Leaving the brakes on.** `synchronize` calls and `CUDA_LAUNCH_BLOCKING=1`, a debugging switch that makes every launch wait, are easily forgotten. They stop the CPU from running ahead, and create the gaps that you then investigate.
- **Profiling a toy.** A short prompt and one user can be overhead-bound where the real load is not. Use the prompt lengths and batch sizes from your benchmark.
- **Changing two things at once.** If one helps and the other hurts, you see only the sum and keep both.

## Summary

- GPU calls return before the work is done. Synchronise before both clock readings, and compare the result with the bound.
- State a guess, then ask the timeline whether the GPU row is full. In every gap, look at what the CPU was doing.
- A long wait is a symptom. Only work on the critical path can shorten a step.
- Use a kernel profiler for a kernel that the timeline has singled out, and read achieved bandwidth and FLOP/s against the peak.
- Predict the saving, change one thing, and measure again without the profiler.

Next: turning benchmark results into a number of GPUs.
