---
slug: data-input-pipelines
title: "Efficient data input pipelines"
summary: "Organise a stream of records, divide it across workers and measure whether the model spends time waiting for the next batch."
estimated_minutes: 13
prerequisites: [training-loop-anatomy]
---

An audio classifier needs 11 milliseconds of GPU time to process a batch. The next batch arrives 18 milliseconds after the last one. Even with perfect overlap, the GPU has seven milliseconds of idle time per batch once any initial backlog runs out. To improve throughput, trace a clip from storage to the model.

## Decide how to read the data

A **map-style dataset** accepts a key and returns an example. A simple implementation defines `__len__` and `__getitem__` so a sampler can draw row numbers and request them in that order. This works well for a table in memory or a collection of files that are cheap to open independently.

Now imagine a month of field recordings split into millions of short clips on remote storage. Opening a file for every clip can take longer than reading the samples. Instead, group records into larger files called **shards**. Put the clip ID, label and compressed audio in each record. One possible binary format starts each record with a fixed-width header containing the payload length in bytes. A reader consumes the header, reads that many bytes, then moves to the next header. Keep a small manifest of shard names, counts and checksums so you can detect a missing or damaged file.

An **iterable dataset** defines `__iter__` and yields examples as it reads. It can start producing data while the rest of a shard is still in transit. To jump straight to clip 830, the reader would need an index of offsets or a scan through earlier records. This trade-off favours streaming when you plan to read a whole shard anyway. If individual access matters, store offsets and use a format that supports seeking to those positions.

For text, tokenising the same document on every epoch can become expensive. If the tokenizer is fixed, store a flat array of integer token IDs and a table of document boundaries. For example, offsets `[0, 5, 8, 14]` delimit three documents. The middle document occupies indices 5 through 7. Choose a storage type large enough for every ID, including special tokens. Record the vocabulary version and the policy for joining documents. A change to either can silently change the examples reaching the model.

## Share work without repeating rows

With `num_workers=0`, the training process loads examples itself. With multiple worker processes, a map-style loader can distribute requests from a central sampler. Each worker of an iterable loader receives its own copy of the dataset. If all copies walk the full manifest, a single epoch can contain several copies of every example.

For a manifest of seven shards and three workers, assign shards 0, 3 and 6 to worker 0, shards 1 and 4 to worker 1, and shards 2 and 5 to worker 2. Each worker starts at its own index and strides by three. This partitions the files even when the count is uneven. Balance bytes or estimated decoding time as well when the files vary widely in size.

All workers must agree on the manifest order before applying that rule. Independently shuffling the whole list in each worker and then partitioning it can produce overlaps and omissions. Generate one common permutation for the epoch, then partition it. When several training processes share the job, divide the work across those processes too.

## Preserve variety and the meaning of each label

Audio from one microphone might fill a whole shard. Even after shuffling files, a long sequence from that microphone can dominate successive updates. A **shuffle buffer** keeps a limited pool of decoded examples. Fill it, choose a random slot to emit, and replace that slot with the next incoming example. At the end, drain the remaining entries in random order.

With room for 40 examples, the first output must come from the first 40 inputs. A later clip cannot appear there. A larger buffer mixes a wider neighbourhood at the cost of memory and a longer initial fill. Inspect the label and microphone distribution within consecutive batches to see how much variety actually reaches the optimiser.

Apply **augmentation** to training clips as workers read them. A small gain change can preserve a label such as bird species. It would change a target measuring absolute sound level. A random crop could remove the only call that justified the label. Keep the event inside the crop or adjust the label from its timestamps. For validation, use a fixed procedure so the difference between two scores can be traced to the model.

## Locate the slow stage

Suppose reading and decoding one batch takes 18 ms on one worker, and the model takes 11 ms including transfer. A serial run takes 29 ms per batch. With an independent worker preparing the next batch, the ideal steady-state interval is the slower time, 18 ms. The model is busy for approximately $11/18$, or 61% of that interval. With two independent workers the ideal average supply interval becomes 9 ms, so the model sets the pace at 11 ms. A shared storage limit can prevent that improvement.

**Prefetching** lets workers prepare batches ahead of demand. With two workers and `prefetch_factor=3`, the loader can schedule up to six batches ahead. Six batches of 24 MiB each represent 144 MiB of payload alone. Some may still be in preparation, and decoded samples, temporary arrays and extra copies also consume memory. A deeper queue can cover a brief delay. If average production is too slow, every finite queue eventually empties under sustained demand.

When transferring to CUDA, `pin_memory=True` can put batches in page-locked host memory. A transfer using `batch.to(device, non_blocking=True)` can then let the host continue issuing work. Actual overlap with GPU computation depends on the transfer hardware and stream scheduling. Pinned pages reduce the memory available for other uses, so measure the effect before enabling this throughout a job.

Time a warmed-up run over many batches. Record time spent requesting the next batch and completed examples per second. On CUDA, synchronise before and after the timed region. Compare with a run that reuses a prepared device batch of the same shape. A large speedup implicates the input path, including transfers. Next reuse a prepared host batch to isolate transfer costs. A long wait inside `next` alone can be misleading if the GPU was still busy with earlier work.

## Experiment with a stream on CPU

This small program models seven shards of four clips each. The integer IDs make duplication visible even if two clips would have the same label. The loader uses one process, and the separate calculation checks the assignment that three workers would receive.

```python
from torch.utils.data import DataLoader, IterableDataset, get_worker_info

def clip_ids(worker, count):
    for shard in range(worker, 7, count):
        for row in range(4):
            yield 4 * shard + row

class Clips(IterableDataset):
    def __iter__(self):
        info = get_worker_info()
        if info is None:
            yield from clip_ids(0, 1)
        else:
            yield from clip_ids(info.id, info.num_workers)

if __name__ == "__main__":
    parts = [list(clip_ids(i, 3)) for i in range(3)]
    print([len(part) for part in parts])
    expected = list(range(28))
    assert sorted(x for part in parts for x in part) == expected
    loader = DataLoader(Clips(), batch_size=5, num_workers=0)
    seen = [int(x) for batch in loader for x in batch]
    assert sorted(seen) == expected
    print(len(seen), len(set(seen)))
```

The partitions contain 12, 8 and 8 clips. The loader prints `28 28`. Running the same file as a script with `num_workers=3` can change arrival order and the sizes of final batches because each worker finishes its own stream. The sorted IDs stay identical. That comparison detects an omission paired with a duplicate even when the total count looks right.
