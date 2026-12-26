---
slug: observing-gpu-resources
title: "GPU telemetry during inference"
summary: "Watch memory, utilisation, clocks and power while a model runs, and learn what each number proves and what it only suggests."
estimated_minutes: 20
prerequisites: [generate-and-stream]
---

A colleague shows you a dashboard: the GPU is at 100 percent utilisation, so the machine must be working at its limit. You know from the arithmetic in the first module that a single request can leave about 99 percent of the arithmetic units with nothing to do. Both statements are true at once, and this lesson explains how.

Telemetry is cheap to collect and easy to misread. We go through the main numbers one at a time, and ask of each: what exactly was measured?

## Collecting it

On NVIDIA cards, `nvidia-smi` reads the driver's counters. Without options it prints one snapshot. For a run you want a log:

```bash
nvidia-smi --query-gpu=timestamp,utilization.gpu,utilization.memory,memory.used,power.draw,temperature.gpu,clocks.sm --format=csv -l 1 > gpu.csv
```

This writes one line a second until you stop it, and replaces the file if it exists. The same counters are available from Python through NVIDIA's management library, and other vendors have tools of their own. Start the log before you load the model, and let it run for a few seconds after the last request. The quiet parts are what you compare against.

## Memory: three different numbers

Ask three tools how much memory is in use and you get three answers, because they count different things.

- **Allocated** memory is held by live tensors: weights, KV cache and intermediate results. In PyTorch, `torch.cuda.memory_allocated()` reports it.
- **Reserved** memory is what the framework has taken from the driver and keeps for reuse, `torch.cuda.memory_reserved()`. Asking the driver for memory is slow, so frameworks hold on to freed blocks.
- **Used** memory in `nvidia-smi` covers the whole card: everything reserved, plus the space each process needs for its own GPU context, plus every other process.

So used is normally larger than reserved, and reserved is at least as large as allocated. If allocated keeps climbing from request to request, something is holding on to tensors. Unless that is a cache that is meant to grow, it is a leak. If allocated returns to the same level while reserved stays high, nothing is wrong: the framework is keeping blocks for the next request.

Peaks matter more than averages, because one moment without room fails the request, and often the whole process. Reset the peak counter, run your longest realistic request, then read it:

```python
torch.cuda.reset_peak_memory_stats()
run_longest_request()
print(torch.cuda.max_memory_allocated() / 1e9, "GB allocated at the peak")
print(torch.cuda.max_memory_reserved() / 1e9, "GB reserved at the peak")
```

The second number is the one that has to fit on the card.

A request can also fail while plenty of reserved memory is free, because the free blocks are scattered and none of them is large enough. This is called *fragmentation*.

```check
question: "After every request, allocated memory returns to 16.1 GB, while `nvidia-smi` shows 21 GB used throughout. No other process uses the card. What is going on?"
choices:
  - "The model leaks about 5 GB."
  - "The framework is keeping freed blocks for reuse, and the process has some memory of its own."
  - "`nvidia-smi` counts in different units, so the two numbers are the same."
answer: 1
explanation: "A leak would raise allocated memory from request to request, and it returns to the same level. The gap is reserved but unallocated memory plus the process's context. Units (GB or GiB) explain about 7 percent, not 30."
```

## Utilisation: was anything running?

`utilization.gpu` is the share of the last sampling period in which **at least one kernel was running**. A kernel is one program running on the GPU. The number says nothing about how much of the chip the kernel used.

Return to the example accelerator generating for one user. A decode step takes at least 16 ms, because that is how long it takes to read 16 GB of weights, and the arithmetic needs 0.16 ms of that at full rate. A kernel is running almost all the time, so utilisation reads close to 100 percent, while the arithmetic units do about 1 percent of what they could. Serve eight requests together and utilisation reads the same, with several times the tokens.

`utilization.memory` has a trap in its name. It is the share of time in which memory was being read or written. It is not how full the memory is.

What can you conclude, then?

- **Low utilisation while requests are waiting** is a real finding. The GPU sits idle while something else, such as tokenising, Python code or the network, holds it up.
- **High utilisation** means only that the GPU is not idle. It does not mean that it is efficient, or that you need a second one.

To judge efficiency, compare tokens a second with the bound you computed from the bandwidth.

```check
question: "A server handles one request at a time and shows 100 percent GPU utilisation. A manager concludes that it cannot serve more users without another GPU. What is the best reply?"
choices:
  - "Correct, 100 percent means that no capacity is left."
  - "The metric shows only that some kernel was always running. Batching could serve several requests in nearly the same time."
  - "The metric must be wrong, since one request cannot use a whole GPU."
answer: 1
explanation: "One decode step at a time keeps a kernel running while most of the arithmetic units wait for memory. A batch shares each read of the weights between its requests. The metric is right; the conclusion drawn from it is not."
```

## Power, temperature and clocks

Power is a more honest hint about how hard the chip works, because arithmetic units use energy when they compute. Prefill, which is limited by arithmetic, usually draws more than decoding a single request, which mostly waits for memory. The same 100 percent utilisation can come with clearly different power.

Each card has a **power limit** and a temperature it should not pass. When it reaches either, it lowers its clock speed. This is *throttling*, and it is normal protection rather than a fault. It does make measurements drift: a benchmark that runs for ten seconds on a cool card can look better than the same benchmark after ten minutes.

To notice it, log the clock along with the rest. If throughput falls, the clock falls with it and power sits at the limit, you have your explanation. `nvidia-smi -q -d PERFORMANCE` lists the reasons for the current clock speed. An idle card also lowers its clocks, so a low clock with nothing running means nothing.

Power also gives a cost. **Energy per token** is average power divided by tokens a second. At 300 W and 50 tokens a second this is 6 joules per token. A million tokens then take 6 million joules, about 1.67 kWh, counting only the GPU.

```check
question: "A card draws 250 W while producing 25 tokens a second. How many joules does each token take?"
answer: "10"
accept: ["10 J", "10J", "10 joules", "10 J/token", "10 J per token", "10 joules per token"]
explanation: "A watt is one joule a second, so $250 / 25 = 10$ joules per token. If batching raised the rate to 100 tokens a second at 300 W, a token would take only 3."
```

## Reading a trace

Here is an invented log with a sample every half second: loading a model, a pause, then one request that produced 100 tokens. The program finds the busy samples and adds up their energy.

```python
import csv, io

LOG = """\
t,util,mem_gb,power_w
0.0,0,0.6,60
0.5,0,0.6,60
1.0,4,9.1,75
1.5,6,17.0,80
2.0,0,17.0,78
2.5,100,18.1,390
3.0,100,18.1,285
3.5,100,18.1,282
4.0,100,18.1,280
4.5,100,18.1,281
5.0,0,18.1,95
5.5,0,18.1,80
"""
STEP_S, TOKENS = 0.5, 100

rows = [{k: float(v) for k, v in row.items()} for row in csv.DictReader(io.StringIO(LOG))]
busy = [row for row in rows if row["util"] >= 50]
energy = sum(row["power_w"] * STEP_S for row in busy)
print(f"busy for {len(busy) * STEP_S} s at {energy / (len(busy) * STEP_S):.0f} W on average")
print(f"{energy:.0f} J, {energy / TOKENS:.1f} J per token")
```

It prints `busy for 2.5 s at 304 W on average` and `759 J, 7.6 J per token`. Now read the log line by line:

- **0 to 0.5 s:** idle. The 0.6 GB is there before the model is, so subtract it from any claim about the model.
- **1.0 to 1.5 s:** loading. Memory climbs to 17 GB while utilisation stays low, because copying data into place is not running a kernel.
- **2.0 s:** loaded and idle. Memory stays full, and power is a little above where it started.
- **2.5 s:** prefill, with the highest power of the run. Memory rises by about 1 GB, for the KV cache and for intermediate results.
- **3.0 to 4.5 s:** decode. Utilisation is the same and power is about a quarter lower. Memory looks flat, because 100 tokens add only about 0.013 GB to the KV cache.
- **5.0 s onwards:** idle again. Memory does not fall, because the framework keeps what it reserved.

Notice that the utilisation column alone cannot separate prefill from decode. Power can, here.

## What sampling hides

A log with one line a second cannot show an event that lasts 160 ms. Some counters are also averaged by the driver over their own period, which can be as long as a second, so asking more often does not always show more. A short prefill then appears as a slightly higher average, or not at all.

Telemetry is right for the slow questions: is memory growing, is the card throttling, is the GPU idle while users wait? For the fast ones, such as which operation inside a step takes the time, you need a profiler, which comes two modules from now.

To connect the two, write your own markers. Log the time at which each request starts, gets its first token and ends, using the same clock as the telemetry. A dip in utilisation means little by itself. A dip that always comes between two requests points at the code that runs there.

```check
question: "You sample once a second. Users report a pause of about 200 ms at the start of each request, and the log shows nothing. What should you do?"
choices:
  - "Conclude that the pause is not on the GPU, since the log is clean."
  - "Record timestamps for the steps of each request, and use a profiler for the GPU part."
  - "Average the log over a longer period to remove noise."
answer: 1
explanation: "An event five times shorter than the sampling interval can fall between samples, so a clean log proves nothing about it. Averaging over a longer period hides it even better. Request timestamps show where the 200 ms goes, and a profiler shows what the GPU does in it."
```

## Summary

- Allocated, reserved and used memory answer different questions. Watch the peak, and look for allocated memory that keeps growing.
- Utilisation tells you whether anything ran, not how much of the chip it used.
- Power and clocks reveal how hard the chip works and when it is throttling.
- Energy per token is average power divided by tokens a second.
- Sampling misses short events, so mark your requests and leave the details to a profiler.

Next: putting the model behind an HTTP server, and seeing these numbers under several users.
