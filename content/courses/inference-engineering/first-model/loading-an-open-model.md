---
slug: loading-an-open-model
title: "Choosing, downloading and loading an open model"
summary: "Pick an open-weight model that fits your task, licence and hardware, read its files before you run them, and load it in the precision you meant."
estimated_minutes: 20
prerequisites: [gpu-machine-setup]
readings:
  - kind: paper
    title: "Neural Machine Translation of Rare Words with Subword Units"
    authors: ["Rico Sennrich", "Barry Haddow", "Alexandra Birch"]
    year: 2015
    where: "arXiv:1508.07909"
    url: "https://arxiv.org/abs/1508.07909"
    level: core
    why: "The paper that brought byte-pair encoding to language models, with a short implementation."
  - kind: paper
    title: "SentencePiece: A simple and language independent subword tokenizer and detokenizer for Neural Text Processing"
    authors: ["Taku Kudo", "John Richardson"]
    year: 2018
    where: "arXiv:1808.06226"
    url: "https://arxiv.org/abs/1808.06226"
    level: core
    why: "How one tokenizer can turn text into pieces and back without losing spaces, in any language."
---

You have a working GPU machine. The next step sounds trivial: download a model and load it. Yet this is where many projects go wrong quietly. The licence forbids the use you had in mind, the weights load in a format twice the size you expected, or next month's download is not the model you tested.

This lesson goes through the choice, the files and the load, in that order. We keep the invented example accelerator from the last module, with 24 GB of memory.

## Choosing a model

Start from the task and the hardware, not from a leaderboard. Four questions remove most candidates.

**Does it fit?** Weights memory is parameters times bytes per parameter. The KV cache and working memory come on top, so weights that fill 95 percent of the card do not fit in any useful sense.

**Does the licence allow your use?** *Open-weight* means that you can download the weights. It does not mean open source. Some licences are permissive. Others limit commercial use, company size, fields of use or training other models on the output, and some ask for attribution. Read the licence of the exact model, because a fine-tuned version also inherits the terms of the model it came from.

**Is it the right kind of model?** A *base* model continues text. An *instruction-tuned* model has been trained further to answer requests in a conversation. Asking a base model a question often gets you more questions, because that is a plausible continuation.

**Is it good at your task?** Published scores narrow the list. Then try the finalists on 20 to 50 examples of your own. Check the context length and languages you need as well.

```check
question: "A model's weights can be downloaded by anyone, and its licence forbids commercial use. Your company wants to put it in a paid product. What follows?"
choices:
  - "It is fine, because downloadable weights are open source."
  - "It is fine if you fine-tune the model first, because the result is yours."
  - "You need a different model, or permission from the licensor."
answer: 2
explanation: "Being able to download weights says nothing about what you may do with them; the licence does. Fine-tuning creates a derived model, and the original terms usually still apply to it."
```

## What is in the download

A model repository is a folder of files. The names vary a little, but the parts are the same:

| Part | What it holds |
| --- | --- |
| Configuration | layer count, sizes, number of heads, maximum context |
| Weights | the parameters, often split into several *shards* with an index that says which tensor is in which file |
| Tokenizer | the vocabulary and the rules that split text into tokens |
| Chat template | how a conversation is written out as one string |
| Generation defaults | suggested sampling settings and end-of-text tokens |
| Model card and licence | intended use, known limits, terms |

### Weight file formats

Older checkpoints were saved with Python's `pickle`. Loading a pickle can run arbitrary code, so a downloaded pickle is a program you have chosen to trust. Recent PyTorch versions accept only plain data by default, but older versions and other tools do not. Prefer a format that holds only data.

**safetensors** is the common choice for GPU inference. A file begins with 8 bytes giving the header's length, then a JSON header with each tensor's name, type, shape and position, then the raw numbers. Nothing in it can execute, and a loader can map the file into memory and read only the tensors it needs. **GGUF** packs weights, tokenizer and settings into one file. It is common where models run on CPUs and laptops, usually in compressed formats.

The header is simple enough to read yourself. This program writes a tiny file and then reads its header without touching the tensor data:

```python
import json, struct

header = {"layer.weight": {"dtype": "F16", "shape": [2, 3], "data_offsets": [0, 12]}}
blob = json.dumps(header).encode()
with open("tiny.safetensors", "wb") as f:
    f.write(struct.pack("<Q", len(blob)) + blob + bytes(12))

with open("tiny.safetensors", "rb") as f:
    (length,) = struct.unpack("<Q", f.read(8))
    tensors = json.loads(f.read(length))

for name, info in tensors.items():
    if name == "__metadata__":
        continue
    start, end = info["data_offsets"]
    print(name, info["dtype"], info["shape"], end - start, "bytes")
```

It prints `layer.weight F16 [2, 3] 12 bytes`: six numbers at 2 bytes each. Run the second half on a real shard and you know the stored precision before you load anything.

A separate risk is custom model code. Some repositories need Python files of their own, and loading libraries ask you to allow that explicitly. Say yes only after reading the code, and pin the version you read.

## Reading the configuration

The configuration tells you what you are about to load. Here is an invented one, with sizes typical of models with 8 billion parameters:

```json
{
  "hidden_size": 4096,
  "num_hidden_layers": 32,
  "num_attention_heads": 32,
  "num_key_value_heads": 8,
  "intermediate_size": 14336,
  "vocab_size": 128000,
  "max_position_embeddings": 8192,
  "dtype": "bfloat16",
  "tie_word_embeddings": false
}
```

The model handles up to 8,192 tokens of prompt and answer together, and its weights are stored in bfloat16, a 16-bit format explained below.

You can count its parameters by hand. Assume a gated feed-forward block, which has three matrices, and no bias terms. The head size is $4096 / 32 = 128$, so the 8 key-value heads produce $8 \times 128 = 1024$ numbers.

- Attention, per layer: queries and output take $4096 \times 4096$ each, keys and values take $4096 \times 1024$ each. Together that is 41,943,040.
- Feed-forward, per layer: $3 \times 4096 \times 14336 = 176{,}160{,}768$.
- Two normalisation layers, per layer: $2 \times 4096 = 8{,}192$.
- Embedding table and output matrix: $4096 \times 128000$ each, 1,048,576,000 for both, because they are not tied, that is, not shared.

The 32 layers hold 6,979,584,000 parameters. With the embedding, the output matrix and one last normalisation of 4,096, the total is 8,028,164,096. In a 16-bit format that is about 16.06 GB, which a tool that counts in GiB shows as 14.95.

The feed-forward blocks hold about 70 percent of the parameters. When someone proposes to shrink a model by changing only its attention, this is the number to remember.

```check
question: "In the same configuration, `tie_word_embeddings` is changed to true, so that one table serves as both the embedding and the output matrix. How many fewer GB do the 16-bit weights take, to two decimal places?"
answer: "1.05"
accept: ["1.05 GB", "1.05GB"]
explanation: "One matrix of $4096 \\times 128000 = 524{,}288{,}000$ parameters disappears. At 2 bytes each that is 1,048,576,000 bytes, about 1.05 GB."
```

## Choosing the precision

Two 16-bit formats are common. **float16** spends 5 bits on the exponent and 10 on the fraction, and its largest finite value is 65,504. **bfloat16** spends 8 and 7. It has the range of 32-bit floats with less precision. Weights are usually published in the format the model was trained in, so load them in that one unless you have a reason not to. Converting bfloat16 to float16 can overflow large values, mostly in intermediate results rather than in the weights themselves.

Be explicit about precision. Depending on the library and its version, a load without a stated type may use the stored type or 32-bit floats. For the example model, 32-bit means 32 GB, which does not fit on the card at all. The `transformers` library loads most open models. Install it with `pip install transformers accelerate`, next to PyTorch; the second package places the weights on the GPU. A careful load has two steps. First download, so that a slow network does not count as loading:

```python
from huggingface_hub import snapshot_download

folder = snapshot_download(
    "some-org/some-model", revision="COMMIT_HASH", ignore_patterns=["*.bin", "*.pth"]
)
print(folder)
```

The patterns skip pickle copies of the weights, which some repositories keep beside the safetensors files. The `revision` matters. A model name points to whatever its owner uploaded last, and a commit hash points to one exact set of files. They land in a cache under your home directory, and the `HF_HOME` environment variable moves it to a bigger disk. A second call finds them there and downloads nothing.

Then load from that folder, and time it:

```python
import time

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

start = time.perf_counter()
tokenizer = AutoTokenizer.from_pretrained(folder)
model = AutoModelForCausalLM.from_pretrained(folder, dtype=torch.bfloat16, device_map="cuda")
model.eval()
print(f"loaded in {time.perf_counter() - start:.1f} s")
```

Older versions call the argument `torch_dtype`. Then check that you got what you asked for:

```python
count = sum(p.numel() for p in model.parameters())
size = sum(p.numel() * p.element_size() for p in model.parameters())
print(f"{count:,} parameters, {size / 1e9:.2f} GB")
print({p.dtype for p in model.parameters()}, {str(p.device) for p in model.parameters()})
```

With `device_map="cuda"`, a model that does not fit stops with an out-of-memory error. That is what you want on a server. The alternative, `device_map="auto"`, places as many layers as it can on the GPU and leaves the rest in CPU memory or even on disk. The model then runs, many times slower than you planned for. If you use it, print `model.hf_device_map`, which lists where each part went.

```check
question: "A model of 13 billion parameters is loaded in 16-bit with `device_map=\"auto\"` on the 24 GB accelerator. It loads without errors, but generation is extremely slow, and `model.hf_device_map` lists some layers under `cpu`. What is the most likely reason?"
choices:
  - "The weights need about 26 GB, so the loader left some layers in CPU memory."
  - "The tokenizer is running on the CPU."
  - "The model was loaded in evaluation mode."
answer: 0
explanation: "$13 \\times 10^9 \\times 2$ bytes is 26 GB, more than the card holds. The tokenizer always runs on the CPU and takes little time, and the map lists parts of the model only. Evaluation mode is what you want for inference."
```

## Tokenizer and chat template

The tokenizer belongs to the model. Token 1,000 means one thing to this model and something else to another, so a tokenizer from a different family produces fluent nonsense or plain garbage. Encode and decode a few sentences, including ones in the languages your users write, and look at how many tokens they take.

An instruction-tuned model was trained on conversations written in one particular layout, with special tokens marking who speaks. The chat template reproduces that layout. The next lesson uses it. For now, check that the tokenizer has one:

```python
for text in ["The cat sat.", "Où est la gare ?"]:
    ids = tokenizer.encode(text, add_special_tokens=False)
    back = tokenizer.decode(ids, clean_up_tokenization_spaces=False)
    print(len(ids), tokenizer.convert_ids_to_tokens(ids), back == text)

print("end of text:", tokenizer.eos_token, " has a template:", tokenizer.chat_template is not None)
```

The tokens may look odd, because many tokenizers write a space as a visible symbol such as `Ġ` or `▁`. What matters is that decoding gives your text back.

## How long loading takes

Loading moves bytes, so the slowest link sets the pace. For 16 GB of weights, with invented speeds:

| Path | Speed | Time |
| --- | --- | --- |
| Download at 1 Gbit/s | 0.125 GB/s | 128 s |
| Network disk | 0.5 GB/s | 32 s |
| Local solid-state disk | 2 GB/s | 8 s |

A second load is often faster because the operating system still has the file in memory. So say which of the two you measured. Loading time is easy to ignore on your own machine, and it decides how quickly a production service can add a replica when traffic jumps.

```check
question: "Your first load takes 40 seconds, and restarting the program loads the same model in 9 seconds. You changed nothing. What is the best explanation?"
choices:
  - "The GPU had not warmed up the first time."
  - "The second time, the operating system served the file from its memory cache instead of the disk."
  - "The second load silently used a smaller precision."
answer: 1
explanation: "File data that was read recently stays in RAM while there is room, so the second read skips the disk. The precision does not change by itself, and you can rule it out with the check above. A cold GPU does not add half a minute."
```

## Summary

- Choose by fit, licence, kind of model and your own examples, in that order of cost to check.
- Prefer weight files that hold only data, and never enable custom code that you have not read.
- The configuration is enough to compute parameters and memory before you download the weights.
- State the precision and pin the revision, then verify count, size, type and device.
- Use the model's own tokenizer and chat template.

Next: making the loaded model produce text, one token at a time.
