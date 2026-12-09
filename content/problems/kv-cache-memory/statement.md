A transformer serving a chat request stores key and value vectors for tokens already in context. Estimate only the bytes needed for these vectors, excluding model weights, allocation overhead, and temporary tensors.

## Input

- `layers` is the number of transformer layers storing key/value entries.
- `kv_heads` is the number of key/value heads per layer. Use this supplied count even in architectures that have more query heads.
- `head_size` is the number of scalars in each head vector.
- `dtype_bytes` is the bytes per stored scalar in either vector.
- `context_length` is the number of cached tokens for this request.

## Output

Return a dictionary with integer fields `bytes_per_token` and `bytes_per_request`.

## Rules

1. For one cached token, every key/value head in every layer stores one key vector and one value vector.
2. Multiply the number of stored scalars by `dtype_bytes` to get the bytes for one token.
3. Multiply the per-token result by `context_length` to get the bytes for the request.

## Examples

```text
layers = 9, kv_heads = 3, head_size = 40, dtype_bytes = 2, context_length = 13
Output: {"bytes_per_token": 4320, "bytes_per_request": 56160}
```

Each token stores two vectors for each layer-head pair. Its 4,320 bytes are multiplied by 13 cached tokens.

```text
layers = 7, kv_heads = 2, head_size = 32, dtype_bytes = 1, context_length = 0
Output: {"bytes_per_token": 896, "bytes_per_request": 0}
```

The unit cost is still 896 bytes. An empty context allocates no vector storage in this model.

## Constraints

- All inputs are integers. `layers` is 1–256, `kv_heads` is 1–128, `head_size` is 1–512, and `dtype_bytes` is 1–32.
- `context_length` is 0–1,000,000. The counts describe one request without batching or padding.
- Return bytes as integers without unit conversion. Results are compared exactly.
