"""The /execute request and response contract (mirrored in packages/shared/src/judge.ts).

A request is one of two kinds, told apart by `kind`: a function problem (the default when
`kind` is absent, so older callers keep working) calls the user's Python function with JSON
inputs; a program problem runs the user's whole program once per case, stdin in, stdout out.
"""

from __future__ import annotations

import keyword
import math
from typing import Annotated, Any, Literal, Union

from pydantic import AfterValidator, BaseModel, ConfigDict, Discriminator, Field, JsonValue, Tag, TypeAdapter, model_validator

MAX_CODE_BYTES = 64 * 1024
MAX_CASES = 100
MAX_BODY_BYTES = 2 * 1024 * 1024
IDENTIFIER_PATTERN = r"^[A-Za-z_][A-Za-z0-9_]*$"
# A program case's stdin and expected stdout; the 2 MB body cap bounds a whole request anyway.
MAX_STREAM_BYTES = 256 * 1024

Verdict = Literal["accepted", "wrong_answer", "runtime_error", "time_limit_exceeded",
                  "memory_limit_exceeded", "compile_error", "internal_error"]
CaseStatus = Literal["passed", "failed", "error", "not_run"]


def _code_size(code: str) -> str:
    if len(code.encode("utf-8")) > MAX_CODE_BYTES:
        raise ValueError(f"code must be at most {MAX_CODE_BYTES} bytes")
    return code


def _identifier(name: str) -> str:
    if not name.isidentifier() or not name.isascii() or keyword.iskeyword(name):
        raise ValueError(f"{name!r} is not a valid Python identifier")
    return name


def _finite(value: Any) -> Any:
    # JSON has no NaN/Infinity; rejecting them keeps every response valid JSON.
    stack = [value]
    while stack:
        item = stack.pop()
        if isinstance(item, float) and not math.isfinite(item):
            raise ValueError("NaN and Infinity are not allowed")
        if isinstance(item, list):
            stack.extend(item)
        elif isinstance(item, dict):
            stack.extend(item.values())
    return value


SourceCode = Annotated[str, AfterValidator(_code_size)]
Identifier = Annotated[str, Field(max_length=64), AfterValidator(_identifier)]
FiniteJson = Annotated[JsonValue, AfterValidator(_finite)]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Case(_Strict):
    id: str = Field(min_length=1, max_length=128)
    inputs: dict[Identifier, FiniteJson]
    expected: FiniteJson = None

    @property
    def has_expected(self) -> bool:
        # `"expected": null` is a real expected value (the function returns None).
        return "expected" in self.model_fields_set


class Tolerance(_Strict):
    rtol: float = Field(default=1e-6, ge=0, allow_inf_nan=False)
    atol: float = Field(default=1e-8, ge=0, allow_inf_nan=False)


class Limits(_Strict):
    time_ms: int = Field(default=10_000, ge=1)
    memory_mb: int = Field(default=256, ge=1)


class FunctionExecuteRequest(_Strict):
    kind: Literal["function"] = "function"
    language: Literal["python"]
    code: SourceCode
    function_name: Identifier
    cases: list[Case] = Field(min_length=1, max_length=MAX_CASES)
    reference_code: SourceCode | None = None
    tolerance: Tolerance = Tolerance()
    limits: Limits = Limits()

    @model_validator(mode="after")
    def _check_cases(self) -> FunctionExecuteRequest:
        ids = [case.id for case in self.cases]
        if len(set(ids)) != len(ids):
            raise ValueError("case ids must be unique")
        if self.reference_code is None and not all(case.has_expected for case in self.cases):
            raise ValueError("every case needs `expected` unless `reference_code` is given")
        return self


def _stream_size(text: str) -> str:
    if len(text.encode("utf-8")) > MAX_STREAM_BYTES:
        raise ValueError(f"must be at most {MAX_STREAM_BYTES} bytes")
    return text


Stream = Annotated[str, AfterValidator(_stream_size)]
ProgramLanguage = Literal["python", "cpp"]
Checker = Literal["exact", "tokens", "float"]


class ProgramCase(_Strict):
    id: str = Field(min_length=1, max_length=128)
    stdin: Stream
    expected_stdout: Stream


class ProgramLimits(_Strict):
    """Per case: each run of the program gets this much wall time and memory."""
    time_ms: int = Field(default=2_000, ge=1)
    memory_mb: int = Field(default=256, ge=1)


class ProgramExecuteRequest(_Strict):
    kind: Literal["program"]
    language: ProgramLanguage
    code: SourceCode
    cases: list[ProgramCase] = Field(min_length=1, max_length=MAX_CASES)
    checker: Checker
    tolerance: Tolerance = Tolerance()
    limits: ProgramLimits = ProgramLimits()

    @model_validator(mode="after")
    def _check_cases(self) -> ProgramExecuteRequest:
        ids = [case.id for case in self.cases]
        if len(set(ids)) != len(ids):
            raise ValueError("case ids must be unique")
        return self


def _request_kind(value: Any) -> str | None:
    """The request's tag; None (a 422) for a `kind` that is not a string, such as a list."""
    kind = value.get("kind", "function") if isinstance(value, dict) else getattr(value, "kind", "function")
    return kind if isinstance(kind, str) else None


ExecuteRequest = Annotated[
    Union[Annotated[FunctionExecuteRequest, Tag("function")], Annotated[ProgramExecuteRequest, Tag("program")]],
    Discriminator(_request_kind),
]
EXECUTE_REQUEST = TypeAdapter(ExecuteRequest)


class CaseResult(BaseModel):
    """One case's outcome. For a program case `actual` is the captured stdout text, `expected`
    the expected stdout text and `stdout` the program's stderr."""
    id: str
    status: CaseStatus
    actual: JsonValue = None
    expected: JsonValue = None
    stdout: str = ""
    error: str | None = None
    runtime_ms: int = 0


class ExecuteResponse(BaseModel):
    verdict: Verdict
    passed: int
    total: int
    runtime_ms: int
    cases: list[CaseResult]
    stderr: str = ""
