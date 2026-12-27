Services that talk to each other over gRPC usually send their messages in the protobuf binary encoding. Build a parser for it. Don't worry, it's simpler than it seems!

Fully parsing a protobuf message requires knowing the types of the fields, indexed by their field numbers. That is typically provided in a `proto` file. Yours decodes this one:

```proto
message PhoneNumber {
  optional string number = 1;
  optional string type = 2;
}

message Person {
  optional string name = 1;
  optional int32 id = 2;
  repeated PhoneNumber phones = 3;
}
```

## Input

- `message`: the bytes of one `Person` message as hexadecimal text, two digits per byte. It can be empty.

## Output

A dictionary with

- `name`: the name, or `""` if the message has none.
- `id`: the ID, or 0 if the message has none.
- `phones`: one dictionary per phone number, in the order of the message. Each has a `number` and a `type`, which are `""` if missing.

## Rules

- **Messages.** A message is a series of fields, one after the next. Each is a tag followed by a value. The tag is a single integer: its lowest 3 bits are the wire type, and the bits above them are the field number.
- **Varint.** Integers, including the tag, have a variable length. Every byte carries 7 bits of the number, and the **lowest** 7 bits come first. The highest bit of a byte is 1 if another byte follows, and 0 in the last one.
- **Wire types.** The wire type says how long the value is:

| Wire type | Name | Value |
| --- | --- | --- |
| 0 | Varint | one varint |
| 1 | I64 | exactly 8 bytes |
| 2 | Len | a varint with a length, then that many bytes |
| 5 | I32 | exactly 4 bytes |

The types 3 and 4 are obsolete and do not appear.

- An `int32` such as `Person.id` is sent as a Varint. A `string` is sent as Len with its UTF-8 bytes. A `PhoneNumber` is sent as Len too, and its bytes are the encoding of the inner message.
- Fields can come in any order. If a field that is not repeated appears more than once, the last one counts.
- A newer version of the sender may know fields that this `proto` file does not. Skip every field with an unknown number, in both messages.

## Examples

```text
message = "0a044576616e1016"
Output: {"name": "Evan", "id": 22, "phones": []}
```

The first tag is `0a`, which is 1 · 8 + 2: field 1 with a length. The length is 4, and `4576616e` is "Evan". The next tag, `10`, is 2 · 8 + 0: field 2 as a varint, and `16` is 22.

```text
message = "0a0010001a160a0e2b313233342d3737372d393039301204686f6d65"
Output: {"name": "", "id": 0, "phones": [{"number": "+1234-777-9090", "type": "home"}]}
```

The name is empty and the ID is 0. The tag `1a` is field 3 with a length of `16`, which is 22 bytes. They are a message of their own, with a number of 14 bytes and a type of 4 bytes.

## Constraints

- At most 5,000 bytes. The message is always complete and valid, and known fields have the wire type described above.
- IDs are between 0 and $2^{31} - 1$. Varints have at most 10 bytes.
- The answer must match exactly.

## Source

Google · Comprehensive Rust · [Exercise: Protobuf Parsing](https://github.com/google/comprehensive-rust/blob/b1e42e52ed99a07801b5b53327cabadace10ce7f/src/lifetimes/exercise.md) · [CC BY 4.0](https://github.com/google/comprehensive-rust/blob/b1e42e52ed99a07801b5b53327cabadace10ce7f/LICENSE-CC-BY)

Copyright 2023 and 2024 Google LLC. The introduction, the `proto` file and the explanation of the encoding are adapted from the exercise, and its code and tests are licensed under the [Apache License 2.0](https://github.com/google/comprehensive-rust/blob/b1e42e52ed99a07801b5b53327cabadace10ce7f/LICENSE). In Google's Rust course you complete a parser that works on slices. TensorDojo asks for the whole parser in Python, passes the bytes as hexadecimal text, spells out the varint format and allows its full 10 bytes (the course stops at 7), and adds the two wire types with a fixed size, which can appear in fields to skip. Both examples and some of the tests use the course's messages, and the other tests are new.
