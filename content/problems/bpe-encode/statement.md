A language model reads numbers, not letters. A tokenizer cuts text into pieces and gives each piece a number. Byte pair encoding starts with single bytes and joins them, following a list of merges learned from training text. OpenAI's `tiktoken` library does this for its models, and it includes a short teaching version of the algorithm that this problem follows.

Encode a text with a given list of merges.

## Input

- `text`: the text to encode.
- `merges`: the merged tokens, in the order they were learned.

## Output

A list of token IDs:

- A single byte has its own value as ID, from 0 to 255.
- The merged token at position $i$ of `merges` has ID $256 + i$.

## Rules

1. Turn the text into its UTF-8 bytes. Each byte is a part. Turn every entry of `merges` into UTF-8 bytes too, and compare bytes with bytes.
2. Look at every pair of neighbouring parts. Join the two and look the result up in `merges`.
3. Of all the pairs found, take the one that comes **earliest in `merges`**. If it occurs more than once, take the leftmost.
4. Replace those two parts with the joined part and go back to step 2.
5. When no pair is found, return the ID of each part.

## Examples

```text
text = "low lower"
merges = ["lo", "low", " low", "er"]
Output: [257, 258, 259]
```

`lo` is joined in both words, then `low`, then the space with the second `low`, and last `er`. The parts are `low`, ` low` and `er`.

```text
text = "abc"
merges = ["bc", "ab"]
Output: [97, 256]
```

Both `ab` and `bc` could be joined. `bc` was learned first, so it wins, and `a` is left alone with its byte value 97. Reading from the left and taking the first match would give `ab` and `c`, which is wrong.

## Constraints

- `text` has 0 to 1,000 characters. An empty text gives an empty list.
- `merges` has 0 to 200 different entries. Each has at least two bytes and is made by joining two parts that are single bytes or earlier merges.
- A character outside ASCII is several bytes. `é` is two, so it is two parts at the start.
- The answer must match exactly.

## Source

OpenAI · [`bpe_encode` in tiktoken](https://github.com/openai/tiktoken/blob/79dc2c0533685b893616c78160b5d9e40876e724/tiktoken/_educational.py#L83) · [MIT License](https://github.com/openai/tiktoken/blob/79dc2c0533685b893616c78160b5d9e40876e724/LICENSE)

Copyright (c) 2022 OpenAI, Shantanu Jain. TensorDojo takes the merges as an ordered list of text, numbers the tokens itself and encodes the whole text in one go, without first splitting it into words. The statement, examples and tests are new.
