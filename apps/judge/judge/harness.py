"""Sandbox harness for function problems: runs inside the runner container, never in the service.

Reads one JSON payload from stdin, checks that the user's code compiles, then runs it in a
worker: a child process that loads the code once and calls the named function once per case
with keyword arguments, one case at a time. Writes a single result document to the real stdout
between nonce-framed markers, followed by the body's HMAC (program_harness.frame_mac).

User code never runs in this process. The worker gets the code, then one case's inputs at a
time, on its stdin, and answers each on a pipe; it never holds the nonce, the MAC key, the
other cases' inputs or this process's stdout. This process keeps the time budget with its own
clock, measures every runtime, and checks, caps and re-encodes everything the worker sends,
which is the user's word (only the returned value's conversion to JSON happens in the worker,
the one place the value exists). A worker that crashes or sends a malformed reply is
discarded and the next case gets a fresh one, so nothing a failed case did reaches later
cases. A case that spends the rest of the time budget, or an output cap, ends the run.
Between cases that end normally the worker stays warm: module state, threads and processes
it started carry over, as they did when cases ran in one process.

In the Docker sandbox this harness is the container's PID 1 (TENSORDOJO_SANDBOX_INIT=1, set
only by DockerSandbox) and takes the program harness's measures: it is non-dumpable, handles
no signals, has a backstop timer, kills and reaps every other process (kill(-1)) whenever it
discards a worker and before it writes its report, and fails closed when it is not PID 1.
Outside Docker (the local-unsafe development backend) none of that applies.

The service still validates and caps every field of the report; expected values never reach
the sandbox and comparison happens in the service.

Standard library plus numpy only: the runner image installs nothing else. The worker half
never imports program_harness, so user code sees no extra path on sys.path.
"""

from __future__ import annotations

import builtins
import io
import linecache
import math
import os
import queue
import signal
import subprocess
import sys
import threading
import time
import traceback
from json import dumps as _json_dumps
from json import loads as _json_loads
from typing import Any

SOLUTION_FILENAME = "<solution>"
CASE_OUTPUT_LIMIT = 10 * 1024
TOTAL_OUTPUT_LIMIT = 1024 * 1024
ERROR_TEXT_LIMIT = 10 * 1024
TRUNCATION_NOTE = "\n[output truncated]"
TIME_LIMIT_ERROR = "TimeLimitExceeded"
OUTPUT_LIMIT_ERROR = "OutputLimitExceeded"
MEMORY_ERROR = "MemoryError"
RUNTIME_ERROR = "RuntimeError"
WORKER_FLAG = "--worker"
# Longest a worker may take to start its interpreter (no user code yet); not charged to the run.
WORKER_START_TIMEOUT_S = 10
# Largest reply line read from a worker: one case result past TOTAL_OUTPUT_LIMIT ends the run anyway.
REPLY_LIMIT = 2 * TOTAL_OUTPUT_LIMIT
# What the reply reader queues when the worker's reply pipe closes or a reply is too long.
_CLOSED, _OVERFLOW = "closed", "overflow"


def begin_marker(nonce: str) -> str:
    return f"<<<TENSORDOJO-RESULT {nonce}>>>"


def end_marker(nonce: str) -> str:
    return f"<<<TENSORDOJO-END {nonce}>>>"


class CappedWriter(io.TextIOBase):
    """A text stream that keeps the first `limit` characters and counts the rest."""

    def __init__(self, limit: int = CASE_OUTPUT_LIMIT) -> None:
        super().__init__()
        self._parts: list[str] = []
        self._size = 0
        self._limit = limit
        self.truncated = False

    def writable(self) -> bool:
        return True

    def write(self, text: str) -> int:
        if not isinstance(text, str):
            raise TypeError(f"write() argument must be str, not {type(text).__name__}")
        room = self._limit - self._size
        if room > 0:
            kept = text[:room]
            self._parts.append(kept)
            self._size += len(kept)
        if len(text) > max(room, 0):
            self.truncated = True
        return len(text)

    def getvalue(self) -> str:
        text = "".join(self._parts)
        text = text.encode("utf-8", "replace")[: self._limit].decode("utf-8", "ignore")
        return text + TRUNCATION_NOTE if self.truncated else text


def to_jsonable(value: Any) -> Any:
    """Convert a return value to plain JSON; raise TypeError if it has no JSON form.

    Non-finite floats become {"$float": "nan" | "inf" | "-inf"} so the document
    stays valid JSON and the service can treat them as never matching.
    """
    if value is None or isinstance(value, (bool, str)):
        return value
    if isinstance(value, int):
        return int(value)
    if isinstance(value, float):
        if math.isfinite(value):
            return float(value)
        return {"$float": "nan" if math.isnan(value) else ("inf" if value > 0 else "-inf")}
    if isinstance(value, (list, tuple)):
        return [to_jsonable(item) for item in value]
    if isinstance(value, dict):
        out = {}
        for key, item in value.items():
            if not isinstance(key, str):
                raise TypeError(f"dict keys must be strings, got {type(key).__name__}")
            out[key] = to_jsonable(item)
        return out
    numpy = sys.modules.get("numpy")
    if numpy is not None:
        if isinstance(value, numpy.ndarray):
            if value.dtype.kind not in "biuf":
                raise TypeError(f"numpy arrays of dtype {value.dtype} are not supported")
            return to_jsonable(value.tolist())
        if isinstance(value, numpy.generic) and value.dtype.kind in "biuf":
            return to_jsonable(value.item())
    raise TypeError(f"return value of type {type(value).__name__} is not JSON-serializable")


def format_error(exc: BaseException) -> str:
    """Exception type and message plus only the traceback frames from user code."""
    frames = [f for f in traceback.extract_tb(exc.__traceback__) if f.filename == SOLUTION_FILENAME]
    head = "Traceback (most recent call last):\n" + "".join(traceback.format_list(frames)) if frames else ""
    text = head + "".join(traceback.format_exception_only(type(exc), exc))
    # A message can hold lone surrogates, which the service refuses; replace them, keep the rest.
    return clean_text(text, ERROR_TEXT_LIMIT)


def clean_text(text: str, limit: int) -> str:
    """At most `limit` UTF-8 bytes of `text`, lone surrogates replaced."""
    return text.encode("utf-8", "replace")[:limit].decode("utf-8", "ignore")


def _case_result(case_id: str, status: str, **fields: Any) -> dict[str, Any]:
    result = {"id": case_id, "status": status, "actual": None, "stdout": "",
              "error": None, "error_type": None, "runtime_ms": 0}
    result.update(fields)
    return result


def _error(error_type: str, message: str) -> dict[str, str]:
    return {"error_type": error_type, "error": f"{error_type}: {message}"}


def _error_fields(exc: BaseException) -> dict[str, Any]:
    return {"error": format_error(exc), "error_type": type(exc).__name__}


def encode(value: Any) -> str:
    """JSON text exactly as framed, so the output budget counts what is sent.

    "<" only occurs inside JSON strings, so escaping it keeps the text valid
    JSON and guarantees no marker text (e.g. echoed user stdout) appears in it.
    Bound json functions are used, so user code replacing json.dumps cannot
    break a worker's replies.
    """
    return _json_dumps(value, allow_nan=False).replace("<", "\\u003c")


def frame(doc: dict[str, Any], nonce: str, key: str) -> bytes:
    """The report: nonce markers around the JSON body and, on its own line, the body's MAC."""
    body = encode(doc)
    mac = _program_harness().frame_mac(body, key)
    return f"\n{begin_marker(nonce)}\n{body}\n{mac}\n{end_marker(nonce)}\n".encode()


# --- The worker: the only process that runs user code ----------------------------------------


def _load(compiled: Any, code: str) -> dict[str, Any]:
    """Execute the compiled user module and return its namespace."""
    linecache.cache[SOLUTION_FILENAME] = (len(code), None, code.splitlines(True), SOLUTION_FILENAME)
    namespace: dict[str, Any] = {"__name__": "solution", "__builtins__": builtins}
    exec(compiled, namespace)
    return namespace


def _write_all(fd: int, data: bytes) -> None:
    view = memoryview(data)
    while view:
        written = os.write(fd, view)
        view = view[written:]


def worker_main() -> None:
    """Load the user's code, then answer each case request (one JSON line on stdin) with one line.

    Everything here is reachable by user code, which may patch or replace any of it; the
    supervising harness treats every reply as untrusted.
    """
    requests = sys.stdin.buffer
    replies = os.dup(1)
    # Writes that bypass sys.stdout (os.write, C extensions) go to stderr, not into the replies.
    os.dup2(2, 1)
    pid = os.getpid()

    def reply(message: dict[str, Any]) -> None:
        if os.getpid() != pid:
            os._exit(0)  # a fork() child of user code must never answer
        _write_all(replies, (encode(message) + "\n").encode())

    reply({"kind": "ready"})
    init = _json_loads(requests.readline())
    output = CappedWriter()  # what loading prints is shown with the first case this worker runs
    sys.stdin = io.StringIO("")
    sys.stdout = sys.stderr = output
    try:
        namespace = _load(compile(init["code"], SOLUTION_FILENAME, "exec"), init["code"])
    except BaseException as exc:  # noqa: BLE001 - user code may raise anything
        reply({"kind": "load_error", **_error_fields(exc)})
        os._exit(0)
    function = namespace.get(init["function_name"])
    if function is None or not callable(function):
        reply({"kind": "missing", "defined": function is not None})
        os._exit(0)
    reply({"kind": "loaded"})

    while line := requests.readline():
        inputs = _json_loads(line)["inputs"]
        sys.stdout = sys.stderr = output
        try:
            actual = to_jsonable(function(**inputs))
            encode(actual)  # e.g. ints past the digit limit fail here, as this case's error
            result = {"status": "ok", "actual": actual, "error": None, "error_type": None}
        except BaseException as exc:  # noqa: BLE001 - user code may raise anything
            result = {"status": "error", "actual": None, **_error_fields(exc)}
        reply({"kind": "result", **result, "stdout": output.getvalue()})
        output = CappedWriter()
    os._exit(0)  # skip atexit hooks and stop any threads user code left running


# --- The supervisor: holds the payload, the nonce and the key; runs no user code --------------


def _program_harness() -> Any:
    """The program harness module, whose sandbox (PID 1) measures this harness shares.

    Imported only by the supervisor: run as a script (the runner image, local-unsafe) it sits
    beside this file, which goes on sys.path here and never in a worker.
    """
    if __package__:
        from judge import program_harness
    else:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import program_harness  # type: ignore[no-redef]
    return program_harness


class WorkerFailure(Exception):
    """A worker could not be started; not the user's doing (no user code has run in it)."""


def _reject_constant(name: str) -> Any:
    raise ValueError(f"non-standard JSON constant {name}")


def _finite_float(text: str) -> float:
    value = float(text)
    if not math.isfinite(value):
        raise ValueError("non-finite number")
    return value


def parse_reply(line: bytes) -> dict[str, Any] | None:
    """A worker's reply as a dict with a string `kind`, or None if it is not one."""
    try:
        reply = _json_loads(line, parse_constant=_reject_constant, parse_float=_finite_float)
    except (ValueError, RecursionError):  # JSONDecodeError, UnicodeDecodeError, digit limit, depth
        return None
    return reply if isinstance(reply, dict) and isinstance(reply.get("kind"), str) else None


class _Worker:
    """One worker process, a thread that queues its reply lines, and how to end it."""

    def __init__(self, cpu_s: int) -> None:
        shared = _program_harness()
        self._shared = shared
        kwargs: dict[str, Any] = {}
        if shared.POSIX:
            # Its own session, so killing it reaches what it started (outside the sandbox, where
            # setsid still escapes); a CPU-time backstop behind this process's own clock.
            kwargs = {"start_new_session": True, "preexec_fn": shared.child_limits(None, cpu_s)}
        env = {name: value for name, value in os.environ.items() if name != shared.SANDBOX_INIT_ENV}
        try:
            self._proc = subprocess.Popen([sys.executable, "-I", "-B", os.path.abspath(__file__), WORKER_FLAG],
                                          stdin=subprocess.PIPE, stdout=subprocess.PIPE, close_fds=True, env=env,
                                          **kwargs)
        except OSError as exc:
            raise WorkerFailure(f"could not start a worker: {exc}") from exc
        self._replies: queue.Queue[bytes | str] = queue.Queue()
        # Requests go through one long-lived thread: a worker that stops reading cannot block this
        # process, and no thread is started per case (that costs about 20 ms on Windows).
        self._requests: queue.Queue[bytes | None] = queue.Queue()
        threading.Thread(target=self._read, daemon=True).start()
        threading.Thread(target=self._send, daemon=True).start()
        outcome, reply, _ = self.ask(None, WORKER_START_TIMEOUT_S)
        if outcome != "reply" or reply.get("kind") != "ready":
            self.close()
            raise WorkerFailure(f"a worker did not start ({outcome})")

    def _read(self) -> None:
        assert self._proc.stdout
        while True:
            line = self._proc.stdout.readline(REPLY_LIMIT + 1)
            if len(line) > REPLY_LIMIT:
                self._replies.put(_OVERFLOW)
                return
            if not line.endswith(b"\n"):
                self._replies.put(_CLOSED)
                return
            self._replies.put(line)

    def _send(self) -> None:
        assert self._proc.stdin
        while (data := self._requests.get()) is not None:
            try:
                self._proc.stdin.write(data)
                self._proc.stdin.flush()
            except (OSError, ValueError):
                return  # the worker is gone; its reply pipe says so

    def ask(self, message: dict[str, Any] | None, timeout_s: float) -> tuple[str, dict[str, Any], float]:
        """Send one request (or none) and wait up to `timeout_s` for one reply.

        Returns the outcome ("reply", "timeout", "exited", "overflow" or "corrupt"), the reply
        ({} unless "reply") and the seconds this took by this process's clock.

        The clock decides, not the wait: this process may wake up long after the deadline (user
        code runs as the same user and can try to slow it down) and find an answer waiting. Read
        after the wait, a clock past the deadline is a timeout whatever arrived.
        """
        start = time.perf_counter()
        if message is not None:
            self._requests.put((encode(message) + "\n").encode())
        outcome, line = self._next_event(start + timeout_s)
        seconds = time.perf_counter() - start
        if outcome == "timeout" or seconds > timeout_s:
            return "timeout", {}, seconds
        if outcome != "reply":
            return outcome, {}, seconds
        reply = parse_reply(line)
        return ("reply", reply, seconds) if reply is not None else ("corrupt", {}, seconds)

    def _next_event(self, deadline: float) -> tuple[str, bytes]:
        """Wait for a reply line, the worker's end or the deadline; the caller checks the clock."""
        try:
            item = self._replies.get(timeout=max(deadline - time.perf_counter(), 0))
            if item == _CLOSED:
                # The pipe closed; the worker may still be running (it can close its own end).
                self._proc.wait(timeout=max(deadline - time.perf_counter(), 0))
                return "exited", b""
        except (queue.Empty, subprocess.TimeoutExpired):
            return "timeout", b""
        return ("overflow", b"") if item == _OVERFLOW else ("reply", item)  # type: ignore[return-value]

    def death(self) -> dict[str, str]:
        """The error fields for a worker that ended on its own (call after "exited")."""
        code = self._proc.wait()
        if self._shared.POSIX and code == -signal.SIGKILL:
            # The kernel's OOM killer (user code can also send it, as it can raise MemoryError).
            return _error(MEMORY_ERROR, "memory limit exceeded")
        if self._shared.POSIX and code < 0:
            return _error(RUNTIME_ERROR, f"the process running the solution was killed by signal "
                                         f"{signal.Signals(-code).name}")
        return _error(RUNTIME_ERROR, f"the process running the solution exited with code {code}")

    def close(self) -> None:
        """Kill the worker and what it started (in the sandbox: every other process)."""
        self._requests.put(None)
        self._shared.kill_group(self._proc)
        self._proc.wait()
        self._shared.sweep()


class _Run:
    """One payload's cases, the time budget left, and the worker that runs them."""

    def __init__(self, payload: dict[str, Any]) -> None:
        self.code: str = payload["code"]
        self.function_name: str = payload["function_name"]
        self.budget_s = payload["time_limit_ms"] / 1000
        # The worker's CPU-time backstop; this process's clock ends the run well before it.
        self.cpu_s = int(self.budget_s) + 2
        self.worker: _Worker | None = None

    def charge(self, seconds: float) -> None:
        self.budget_s -= seconds

    def discard_worker(self) -> None:
        if self.worker is not None:
            self.worker.close()
            self.worker = None

    def start_worker(self) -> dict[str, Any] | None:
        """Start a worker and load the code in it, charging the load to the budget.

        Returns None once the function is ready, else how loading failed: the "status" a
        document would carry ("load_error" or "compile_error") and its error fields.
        """
        self.worker = _Worker(self.cpu_s)
        outcome, reply, seconds = self.worker.ask({"code": self.code, "function_name": self.function_name},
                                                  self.budget_s)
        self.charge(seconds)
        kind = reply.get("kind")
        if outcome == "reply" and kind == "loaded":
            return None
        failure: dict[str, Any]
        if outcome == "timeout":
            failure = {"status": "load_error", **_error(TIME_LIMIT_ERROR, "time limit exceeded")}
        elif outcome == "reply" and kind == "load_error" and _is_error_pair(reply):
            failure = {"status": "load_error", "error": clean_text(reply["error"], ERROR_TEXT_LIMIT),
                       "error_type": clean_text(reply["error_type"], ERROR_TEXT_LIMIT)}
        elif outcome == "reply" and kind == "missing" and isinstance(reply.get("defined"), bool):
            problem = "is not callable" if reply["defined"] else "is not defined"
            failure = {"status": "compile_error", "error_type": "NameError",
                       "error": f"NameError: function '{self.function_name}' {problem}"}
        elif outcome == "exited":
            failure = {"status": "load_error", **self.worker.death()}
        else:
            failure = {"status": "load_error", **_corrupt_reply(outcome)}
        self.discard_worker()
        return failure

    def run_case(self, case: dict[str, Any]) -> tuple[dict[str, Any], bool]:
        """Run one case; returns its result and whether the run must stop after it."""
        case_id = case["id"]
        if self.budget_s <= 0:
            return _case_result(case_id, "error", **_error(TIME_LIMIT_ERROR, "time limit exceeded")), True
        if self.worker is None:
            failure = self.start_worker()
            if failure is not None:
                failure.pop("status")
                return _case_result(case_id, "error", **failure), True
        assert self.worker is not None
        outcome, reply, seconds = self.worker.ask({"inputs": case["inputs"]}, self.budget_s)
        self.charge(seconds)
        runtime_ms = int(seconds * 1000)
        if outcome == "reply":
            result = _checked_result(case_id, reply, runtime_ms)
            if result is not None:
                return result, False
            outcome = "corrupt"
        if outcome == "timeout":
            return _case_result(case_id, "error", runtime_ms=runtime_ms,
                                **_error(TIME_LIMIT_ERROR, "time limit exceeded")), True
        if outcome == "overflow":
            return _case_result(case_id, "error", runtime_ms=runtime_ms, **_total_output_error()), True
        fields = self.worker.death() if outcome == "exited" else _corrupt_reply(outcome)
        self.discard_worker()  # the next case gets a fresh worker
        return _case_result(case_id, "error", runtime_ms=runtime_ms, **fields), False


def _total_output_error() -> dict[str, str]:
    return _error(OUTPUT_LIMIT_ERROR, f"results exceed {TOTAL_OUTPUT_LIMIT} bytes")


def _corrupt_reply(outcome: str) -> dict[str, str]:
    return _error(RUNTIME_ERROR, f"the process running the solution sent a corrupt reply ({outcome})")


def _is_error_pair(reply: dict[str, Any]) -> bool:
    return isinstance(reply.get("error"), str) and isinstance(reply.get("error_type"), str)


def _checked_result(case_id: str, reply: dict[str, Any], runtime_ms: int) -> dict[str, Any] | None:
    """The case result a worker's reply stands for, rebuilt from checked fields; None if malformed.

    The runtime is this process's measurement, never the worker's.
    """
    status, stdout = reply.get("status"), reply.get("stdout")
    if reply.get("kind") != "result" or not isinstance(stdout, str):
        return None
    stdout = clean_text(stdout, CASE_OUTPUT_LIMIT + len(TRUNCATION_NOTE))
    if status == "ok" and "actual" in reply:
        return _case_result(case_id, "ok", actual=reply["actual"], stdout=stdout, runtime_ms=runtime_ms)
    if status == "error" and _is_error_pair(reply):
        return _case_result(case_id, "error", stdout=stdout, runtime_ms=runtime_ms,
                            error=clean_text(reply["error"], ERROR_TEXT_LIMIT),
                            error_type=clean_text(reply["error_type"], ERROR_TEXT_LIMIT))
    return None


def run_payload(payload: dict[str, Any]) -> dict[str, Any]:
    """Run every case of one payload in workers and return the result document."""
    cases = payload["cases"]
    not_run = [_case_result(c["id"], "not_run") for c in cases]
    try:
        compile(payload["code"], SOLUTION_FILENAME, "exec")  # parses only: no user code runs here
    except (SyntaxError, ValueError) as exc:
        return {"status": "compile_error", "error": format_error(exc),
                "error_type": type(exc).__name__, "cases": not_run}

    run = _Run(payload)
    try:
        failure = run.start_worker()
        if failure is not None:
            return {**failure, "cases": not_run}
        results: list[dict[str, Any]] = []
        total_size = 0
        for case in cases:
            result, stop = run.run_case(case)
            total_size += len(encode(result))
            if total_size > TOTAL_OUTPUT_LIMIT:
                result = _case_result(case["id"], "error", stdout=result["stdout"][:CASE_OUTPUT_LIMIT],
                                      runtime_ms=result["runtime_ms"], **_total_output_error())
                stop = True
            results.append(result)
            if stop:
                break
    finally:
        run.discard_worker()
    done = {r["id"] for r in results}
    results.extend(r for r in not_run if r["id"] not in done)
    return {"status": "ok", "error": None, "error_type": None, "cases": results}


def main() -> None:
    if sys.argv[1:] == [WORKER_FLAG]:
        worker_main()
    shared = _program_harness()
    shared.make_undumpable()
    payload = _json_loads(sys.stdin.buffer.read())
    nonce, key = payload["nonce"], payload["key"]
    if shared.misplaced_sandbox_init():
        # No worker has started yet, so nothing but this process can see the report.
        doc = {"status": "harness_error", "error_type": shared.SANDBOX_INIT_ERROR, "cases": [],
               "error": f"{shared.SANDBOX_INIT_ERROR}: the function harness is pid {os.getpid()}, "
                        "not the container's PID 1"}
        shared.write_all(1, frame(doc, nonce, key))
        os._exit(0)
    shared.arm_backstop(payload["backstop_s"])
    # Keep the real stdout private; nothing but the framed document is written to it.
    result_fd = os.dup(1)
    os.dup2(2, 1)
    try:
        doc = run_payload(payload)
    except BaseException as exc:  # noqa: BLE001 - report harness faults, never hang
        doc = {"status": "harness_error", "error": repr(exc)[:ERROR_TEXT_LIMIT], "error_type": type(exc).__name__,
               "cases": []}
    finally:
        shared.sweep()  # nothing but this process runs while the report is written
    shared.write_all(result_fd, frame(doc, nonce, key))
    os._exit(0)


if __name__ == "__main__":
    main()
