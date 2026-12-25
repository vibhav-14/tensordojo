A team shares synthetic support logs for a search experiment. Implement `redact_emails` to replace two kinds of contact tokens. This exercise uses a small, explicit grammar. Real logs can contain many other forms of personal data.

## Formula

1. A separator is a space, tab, line break (`\n` or `\r`), comma, semicolon, colon, opening or closing round bracket, or exclamation mark. A token is a maximal run of all other characters. In particular, a full stop is part of a token.
2. Replace a whole matching email token with `[EMAIL]`. It must contain, in order, one or more ASCII letters, digits or characters from `_+-`, then `@`, one or more ASCII letters or digits, one literal dot, and two to six ASCII letters. Dots in the local part and subdomains are outside this grammar.
3. Replace a whole matching phone token with `[PHONE]`. It must contain three ASCII digits, a hyphen, three ASCII digits, a hyphen and four ASCII digits. Leading zeros are valid.
4. Copy all separators and other tokens exactly. Never match a substring of a longer token. Count occurrences, including repeats, and scan the original text only.

## Input

- `text` — Original log text, including whitespace and punctuation.

## Output

Return a dictionary with `text` for the redacted string, `emails` for the email count and `phones` for the phone count.

## Examples

### Example 1

**Input**

```json
{"text": "Send:ivy+3@R2.test, 000-555-0122!"}
```

**Output**

```json
{"text": "Send:[EMAIL], [PHONE]!", "emails": 1, "phones": 1}
```

The colon and comma separate the two matches. The final exclamation mark stays in place.

### Example 2

**Input**

```json
{"text": "note@site.test. x000-555-0122 (ok@mail.test)"}
```

**Output**

```json
{"text": "note@site.test. x000-555-0122 ([EMAIL])", "emails": 1, "phones": 0}
```

The first token ends with an extra dot, and the second has an extra letter. Only the token in parentheses matches.

## Constraints

- The string contains 0 to 20,000 characters. Only `A` through `Z`, `a` through `z` and `0` through `9` count as letters or digits for matching.
- Empty text yields an empty string and zero counts. The judge compares the string and counts exactly.
