---
slug: generate-and-stream
title: "Generating and streaming tokens"
summary: "Run the generation loop, show text as it is produced without broken characters, and get chat templates, sampling settings and stop conditions right."
estimated_minutes: 20
prerequisites: [loading-an-open-model]
readings:
  - kind: paper
    title: "The Curious Case of Neural Text Degeneration"
    authors: ["Ari Holtzman", "Jan Buys", "Li Du", "Maxwell Forbes", "Yejin Choi"]
    year: 2019
    where: "arXiv:1904.09751"
    url: "https://arxiv.org/abs/1904.09751"
    level: core
    why: "Shows why always taking the likeliest token gives dull, repetitive text, and introduces nucleus (top-p) sampling."
---

A language model does one thing: given some tokens, it scores every possible next token. Everything a user sees, from a streamed answer to a tidy ending, is built around that step. This lesson writes the loop by hand once, so that the options of any generation library make sense.

## The loop

Generation has two phases. **Prefill** runs the whole prompt through the model at once and stores the attention keys and values in the KV cache. **Decode** then produces one token per step, feeding each new token back in.

```python
def generate(model, prompt_ids, max_new_tokens, eos_ids, choose):
    tokens, cache = prompt_ids, None
    for _ in range(max_new_tokens):
        # The first pass is prefill. Every later one is a decode step with a single token.
        logits, cache = model(tokens, cache)
        token = choose(logits)
        if token in eos_ids:
            return
        yield token
        tokens = [token]
```

This is a sketch with a simplified `model`. It returns the scores for the next token, called *logits*, together with the updated cache, and `choose` picks a token from them. Because `generate` yields each token as soon as it exists, the caller can stream.

One detail is worth noticing. The first token comes straight out of prefill, before any decode step has run, so $N$ tokens need one prefill and $N - 1$ decode steps. That is why the wait for the first token depends on the prompt's length, while the later gaps depend mostly on the model and the hardware.

## Chat templates

An instruction-tuned model expects a conversation in the exact layout it was trained on. A template turns a list of messages into that layout. With invented markers, the messages

```json
[
  {"role": "system", "content": "Answer briefly."},
  {"role": "user", "content": "What is a GPU?"}
]
```

might become

```
[BOS][SYSTEM]Answer briefly.[END][USER]What is a GPU?[END][ASSISTANT]
```

The markers are single special tokens, not ordinary text. The last one, `[ASSISTANT]`, is the *generation prompt*: it tells the model that its turn begins. Three mistakes are common, and none of them raises an error:

- **Leaving out the generation prompt.** The model may continue the user's message or invent the next user turn.
- **Adding the start token twice.** Many templates already write `[BOS]`. If you render the template to a string and then tokenise it with special tokens switched on, a second one appears.
- **Using another model's template.** The markers are then plain text to this model, and quality drops in ways that look like a weak model.

To check, print the final token ids and decode them with special tokens shown. Do this once for every model you deploy.

User text also needs care. If a message contains the literal characters `[END]`, the tokenizer must encode them as ordinary text and not as the special token. Otherwise a user can close their own turn and write one that looks like the system's.

```check
question: "You ask an instruction-tuned model a question. Instead of answering, it writes another question in the user's voice. Which mistake fits best?"
choices:
  - "The temperature is too low."
  - "The prompt lacks the marker that starts the assistant's turn."
  - "The KV cache is too small."
answer: 1
explanation: "Without the generation prompt, nothing says that the assistant's turn has begun, so another user message is a plausible continuation. A low temperature makes output more predictable, and a full cache stops or fails generation; neither changes who is speaking."
```

## Choosing a token

`choose` turns logits into a decision. **Greedy** decoding takes the highest score. **Sampling** draws at random from the probabilities, usually after reshaping them:

- **Temperature** $T$ divides the logits before the softmax. Below 1 it sharpens the distribution; above 1 it flattens it.
- **Top-k** keeps only the $k$ most likely tokens.
- **Top-p** keeps the smallest set of the most likely tokens whose probabilities add up to at least $p$.

After a cut, the remaining probabilities are rescaled to add up to 1.

Suppose four tokens have probabilities 0.5, 0.3, 0.15 and 0.05. With top-p at 0.7, the first token alone gives 0.5, which is not enough. The first two give 0.8, so both stay, with new probabilities $0.5/0.8 = 0.625$ and $0.3/0.8 = 0.375$.

Now apply a temperature of 0.5 instead. Dividing logits by 0.5 squares the probabilities, up to rescaling: 0.25, 0.09, 0.0225 and 0.0025, which add up to 0.365. The first token rises to about 0.68 and the last falls below 0.01.

Libraries differ in the order in which they apply these steps, and in their defaults. A model may also ship with its own suggested settings. So record all of them with your results, along with the random seed. Even then, the same seed on different hardware or in a different batch may give different text, because tiny rounding differences can flip a close choice.

```check
question: "Three tokens have probabilities 0.6, 0.3 and 0.1. After top-p with $p = 0.8$, what is the probability of the first token? Round to two decimal places."
answer: "0.67"
accept: ["0.667", "2/3", ".67"]
explanation: "The first token gives 0.6, which is below 0.8, so the second is added to reach 0.9. The kept tokens are rescaled by $1/0.9$, and $0.6/0.9$ is about 0.67."
```

## Turning tokens into text as they arrive

It is tempting to decode each token on its own and print it. This breaks for two reasons.

First, many tokenizers work on bytes, and one character can take several. The letter é is 2 bytes in UTF-8 and most emoji are 4. If a token ends in the middle of a character, decoding it alone gives the replacement character `�`. An incremental decoder waits for the rest:

```python
import codecs

pieces = [b"caf", b"\xc3", b"\xa9 ", b"\xf0\x9f", b"\x98\x80"]

print([p.decode("utf-8", errors="replace") for p in pieces])

decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")
print([decoder.decode(p) for p in pieces] + [decoder.decode(b"", final=True)])
```

The first line shows replacement characters. The second prints `caf`, nothing, `é` with a space, nothing, and then the emoji. The last, empty entry comes from the final call, which flushes whatever is left. That matters when generation stops halfway through a character.

Second, some tokenizers decide about spaces from the neighbouring tokens, so a word decoded alone can lose its leading space. If your library gives you text and not bytes, decode a short window of recent tokens both with and without the newest one, and send the difference. Hold it back while it ends in a replacement character.

## The same with a library

Libraries wrap the loop, the sampling and the incremental decoding behind one call. This uses the `model` and `tokenizer` from the last lesson:

```python
from threading import Thread

from transformers import TextIteratorStreamer

messages = [
    {"role": "system", "content": "Answer briefly."},
    {"role": "user", "content": "What is a GPU?"},
]
inputs = tokenizer.apply_chat_template(
    messages, add_generation_prompt=True, return_tensors="pt", return_dict=True
).to(model.device)
print(tokenizer.decode(inputs["input_ids"][0]))  # look at the prompt once

streamer = TextIteratorStreamer(
    tokenizer, skip_prompt=True, skip_special_tokens=True, timeout=60
)
settings = dict(max_new_tokens=100, do_sample=True, temperature=0.7, top_p=0.9)
Thread(target=model.generate, kwargs={**inputs, **settings, "streamer": streamer}).start()
for text in streamer:
    print(text, end="", flush=True)
```

Generation runs in a second thread, and the streamer hands its text to the loop at the bottom. It holds text back until a word is complete, so words appear in small jumps. The `timeout` ends the loop with an error if nothing arrives for 60 seconds, for example because the other thread has failed. With `do_sample=False` the same call is greedy, and temperature and top-p have no effect.

## Knowing when to stop

Generation ends for one of three reasons, and you should report which:

1. The model produced an **end token**. Chat models often have more than one, such as end of turn and end of text. Miss one and the model runs on past its answer.
2. The **token limit** was reached. The text is cut off, perhaps in the middle of a sentence, and the caller needs to know.
3. A **stop string** appeared, such as a blank line or a closing tag that you chose.

Stop strings are harder than they look, because one can be spread over several tokens. If you stream `STO` and the next piece is `P`, you have already shown part of something that the user should not see. The fix is to hold back any ending that could still grow into the stop string:

```python
def stream_until(pieces, stop):
    held = ""
    for piece in pieces:
        held += piece
        found = held.find(stop)
        if found != -1:
            yield held[:found]
            return
        # The longest ending of `held` that could be the beginning of `stop`.
        keep = next((n for n in range(len(stop) - 1, 0, -1) if held.endswith(stop[:n])), 0)
        yield held[: len(held) - keep]
        held = held[len(held) - keep :]
    yield held

print("".join(stream_until(["Hel", "lo S", "TO", "P ignored"], "STOP")))
print("".join(stream_until(["one S", "TOne"], "STOP")))
```

The first call prints `Hello ` and drops the rest. The second prints `one STOne` in full, since the held text turned out to be harmless.

```check
question: "A stop string is 6 characters long. Without having found it yet, how many characters at most can the streamer be holding back?"
answer: "5"
accept: ["five", "5 characters", "five characters"]
explanation: "Holding 6 matching characters would mean that the whole stop string has arrived, so generation would end. The longest unfinished match is one character shorter."
```

## A first look at speed

Record a timestamp when you send the request and one for each token. Suppose the first of 50 tokens arrives after 0.42 s and the last after 1.89 s.

- **Time to first token** is 0.42 s. It covers prefill and anything that happened before it.
- **Time between tokens** is $(1.89 - 0.42) / 49 = 0.03$ s. There are 49 gaps between 50 tokens.
- The decode rate is about 33 tokens a second, while the whole request averages $50 / 1.89$, about 26.5.

Always say which of the last two you mean. For short answers they can differ by a factor of two or more.

Two traps catch almost everybody. The first request after loading is slow because memory is being reserved and kernels prepared, so send a few warm-up requests and leave them out. And GPU work is asynchronous: a call can return before the computation is finished. Moving the chosen token to the CPU forces the wait, so timestamps taken after that point are honest.

```check
question: "A request returns 101 tokens. The first arrives at 0.5 s and the last at 2.5 s. What is the average time between tokens, in milliseconds?"
answer: "20"
accept: ["20 ms", "20ms", "20 milliseconds"]
explanation: "There are 100 gaps between 101 tokens, and they span $2.5 - 0.5 = 2$ s, so each takes 20 ms. Dividing the full 2.5 s by 101 mixes the wait for the first token into the answer."
```

## Summary

- Prefill processes the prompt and yields the first token; each decode step adds one more.
- Render the model's own chat template, with the generation prompt, and look at the tokens once.
- Temperature reshapes the distribution; top-k and top-p cut it. Record every setting.
- Decode incrementally, and hold back text that could be half a character or half a stop string.
- Report time to first token and time between tokens separately, after a warm-up.

Next: watching what the GPU does while these tokens appear.
