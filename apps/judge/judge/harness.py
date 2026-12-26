"""Sandbox harness for function problems: runs inside the runner container, never in the service.

Reads one JSON payload from stdin and runs the user's code in a worker: a child process that
compiles and loads the code once, then calls the named function once per case with keyword
arguments, one case at a time. Writes a single result document to the real stdout
between nonce-framed markers, followed by the body's HMAC (program_harness.frame_mac).

User code never runs in this process. The worker gets the code, then one case's inputs at a
time, on its stdin, and answers each on a pipe; it never holds the nonce, the MAC key, the
other cases' inputs or this process's stdout. This process keeps the time budget with its own
clock, measures every runtime, and checks, caps and re-encodes everything the worker sends,
which is the user's word (only the returned value's conversion to JSON happens in the worker,
the one place the value exists). A worker that crashes or sends a malformed, extra or early
reply is discarded and the next case gets a fresh one: no process or memory of a failed case
reaches later ones, but files it left in /tmp do. A case that spends the rest of the time
budget, or an output cap, ends the run. Between cases that end normally the worker stays
warm: module state, threads and processes it started carry over, as they did when cases ran
in one process.

In the Docker sandbox this harness is the container's PID 1 (TENSORDOJO_SANDBOX_INIT=1, set
only by DockerSandbox) and takes the program harness's measures, whose docstring says what they
do and do not stop: it is non-dumpable, handles no signals, has a backstop timer, kills and
reaps every other process (kill(-1)) whenever it discards a worker and before it writes its
report, refuses system calls aimed at it, and fails closed when any of that cannot be set up.
Outside Docker (the local-unsafe development backend) none of that applies.

The service still validates and caps every field of the report; expected values never reach
the sandbox and comparison happens in the service.

Standard library plus numpy only: the runner image installs nothing else. The worker half
never imports program_harness, so user code sees no extra path on sys.path.
"""

from __future__ import annotations

import builtins
import contextlib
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
import warnings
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
# Limits only the supervisor may report, from what it measured itself.
SUPERVISOR_ERRORS = (TIME_LIMIT_ERROR, OUTPUT_LIMIT_ERROR)
WORKER_FLAG = "--worker"
# Deepest nesting a returned value may have; pydantic refuses to serialize far deeper ones.
MAX_JSON_DEPTH = 64
# Largest reply line read from a worker: one case result past TOTAL_OUTPUT_LIMIT ends the run anyway.
REPLY_LIMIT = 2 * TOTAL_OUTPUT_LIMIT
# How long to wait for a dead worker's pipe to end when something else may hold it open. Only
# outside the sandbox: inside, the sweep has killed whatever held it.
DRAIN_TIMEOUT_S = 0.5
# Why the reply reader stopped: the reply pipe closed, a reply was too long, or one came unasked.
_CLOSED, _OVERFLOW, _UNASKED = "exited", "overflow", "corrupt"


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


def is_text(value: str) -> bool:
    """Encodable as UTF-8: a lone surrogate survives JSON but would fail the response."""
    try:
        value.encode("utf-8")
    except UnicodeEncodeError:
        return False
    return True


def is_sendable_json(value: Any) -> bool:
    """JSON-native and safe to send back: finite floats, encodable strings and dict keys, and at
    most MAX_JSON_DEPTH levels of nesting (far deeper trips pydantic's recursion guard).
    Iterative, so any depth is safe to check."""
    stack: list[tuple[Any, int]] = [(value, 0)]
    while stack:
        item, depth = stack.pop()
        if isinstance(item, float):
            if not math.isfinite(item):
                return False
        elif isinstance(item, str):
            if not is_text(item):
                return False
        elif isinstance(item, (list, dict)):
            if depth >= MAX_JSON_DEPTH:
                return False
            if isinstance(item, dict):
                if not all(isinstance(k, str) and is_text(k) for k in item):
                    return False
                stack.extend((v, depth + 1) for v in item.values())
            else:
                stack.extend((v, depth + 1) for v in item)
        elif not (item is None or isinstance(item, (bool, int))):
            return False
    return True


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


def _compile(code: str) -> tuple[Any, dict[str, Any] | None]:
    """The compiled user module, or the reply that says why it does not compile.

    Compiling only parses and builds bytecode: it runs none of the user's code.
    """
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", SyntaxWarning)  # not something the user's code printed
            return compile(code, SOLUTION_FILENAME, "exec"), None
    except (SyntaxError, ValueError) as exc:
        return None, {"kind": "compile_error", **_error_fields(exc)}
    except (RecursionError, MemoryError) as exc:
        return None, {"kind": "compile_error", "error": "the program is too deeply nested to compile",
                      "error_type": type(exc).__name__}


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
    """Compile and load the user's code, then answer each request (one JSON line on stdin) with one
    line that repeats the request's number.

    Compiling and loading are separate requests, so the answer to the first is this file's own
    word. From loading on, everything here is reachable by user code, which may patch or replace
    any of it; the supervising harness treats every reply as untrusted.
    """
    # Both pipes move to private descriptors: user code that reads fd 0 finds it empty, and writes
    # that bypass sys.stdout (os.write, C extensions) go to stderr, not into the replies.
    requests, replies = os.fdopen(os.dup(0), "rb"), os.dup(1)
    with open(os.devnull, "rb") as empty:
        os.dup2(empty.fileno(), 0)
    os.dup2(2, 1)
    pid = os.getpid()

    def reply(number: int, message: dict[str, Any]) -> None:
        if os.getpid() != pid:
            os._exit(0)  # a fork() child of user code must never answer
        _write_all(replies, (encode({**message, "number": number}) + "\n").encode())

    reply(0, {"kind": "ready"})
    source = _json_loads(requests.readline())
    number, code = source["number"], source["code"]
    compiled, problem = _compile(code)
    if problem is not None:
        reply(number, problem)
        os._exit(0)
    reply(number, {"kind": "compiled"})
    target = _json_loads(requests.readline())
    number = target["number"]
    output = CappedWriter()  # what loading prints is shown with the first case this worker runs
    sys.stdin = io.StringIO("")
    sys.stdout = sys.stderr = output
    try:
        namespace = _load(compiled, code)
    except BaseException as exc:  # noqa: BLE001 - user code may raise anything
        reply(number, {"kind": "load_error", **_error_fields(exc)})
        os._exit(0)
    function = namespace.get(target["function_name"])
    if function is None or not callable(function):
        reply(number, {"kind": "missing", "defined": function is not None})
        os._exit(0)
    reply(number, {"kind": "loaded"})

    while line := requests.readline():
        request = _json_loads(line)
        number, inputs = request["number"], request["inputs"]
        sys.stdout = sys.stderr = output
        try:
            actual = to_jsonable(function(**inputs))
            encode(actual)  # e.g. ints past the digit limit fail here, as this case's error
            result = {"status": "ok", "actual": actual, "error": None, "error_type": None}
        except BaseException as exc:  # noqa: BLE001 - user code may raise anything
            result = {"status": "error", "actual": None, **_error_fields(exc)}
        reply(number, {"kind": "result", **result, "stdout": output.getvalue()})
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
    """A worker could not be started.

    The run's first one failing is the sandbox's fault: no user code has run yet. Later ones are
    not, since code that ran before may have used up the processes or memory they need.
    """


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
    """One worker process, the threads that serve its two pipes and wait for its end, and how to
    end it.

    At most one unread reply is kept, and only one that was asked for: the reader stops at the
    first line beyond that, so a worker cannot fill this process's memory. Replies repeat their
    request's number, so an extra line is never taken for a later case's answer.
    """

    def __init__(self, cpu_s: int, start_timeout_s: float) -> None:
        shared = _program_harness()
        self._shared = shared
        kwargs: dict[str, Any] = {}
        if shared.POSIX:
            # Its own session only in the sandbox: elsewhere it stays in this process's group,
            # which the service kills as a whole. A CPU-time backstop behind this process's clock.
            kwargs = {"start_new_session": shared.in_sandbox_init(), "preexec_fn": shared.child_limits(None, cpu_s)}
        env = {name: value for name, value in os.environ.items() if name != shared.SANDBOX_INIT_ENV}
        try:
            self._proc = subprocess.Popen([sys.executable, "-I", "-B", os.path.abspath(__file__), WORKER_FLAG],
                                          stdin=subprocess.PIPE, stdout=subprocess.PIPE, close_fds=True, env=env,
                                          **kwargs)
        except (OSError, subprocess.SubprocessError) as exc:
            raise WorkerFailure(f"could not start a worker: {exc}") from exc
        self._arrived = threading.Condition()  # guards the five fields below
        self._reply: bytes | None = None
        self._end: str | None = None
        self._exited = False
        self._awaiting = True  # the first reply, "ready", needs no request
        self._number = 0
        # Requests go through one long-lived thread: a worker that stops reading cannot block this
        # process, and no thread is started per case (that costs about 20 ms on Windows).
        self._requests: queue.Queue[bytes | None] = queue.Queue()
        self._threads: list[threading.Thread] = []
        try:
            for target in (self._read, self._send, self._watch):
                thread = threading.Thread(target=target, daemon=True)
                thread.start()
                self._threads.append(thread)
        except RuntimeError as exc:
            self.close()
            raise WorkerFailure(f"could not start a worker's threads: {exc}") from exc
        outcome, reply, _ = self.ask(None, start_timeout_s)
        if outcome != "reply" or reply.get("kind") != "ready":
            self.close()
            raise WorkerFailure(f"a worker did not start ({outcome})")

    def _read(self) -> None:
        assert self._proc.stdout
        end = None
        while end is None:
            line = self._proc.stdout.readline(REPLY_LIMIT + 1)
            if len(line) > REPLY_LIMIT:
                end = _OVERFLOW
            elif not line.endswith(b"\n"):
                end = _CLOSED
            with self._arrived:
                if end is None and not self._awaiting:
                    end = _UNASKED
                if end is None:
                    self._reply, self._awaiting = line, False
                self._end = end
                self._arrived.notify()

    def _send(self) -> None:
        assert self._proc.stdin
        while (data := self._requests.get()) is not None:
            try:
                self._proc.stdin.write(data)
                self._proc.stdin.flush()
            except (OSError, ValueError):
                return  # the worker is gone; _watch reports it

    def _watch(self) -> None:
        """Report the worker's end. Its reply pipe may not: a process it forked can hold that open."""
        self._proc.wait()
        with self._arrived:
            self._exited = True
            self._arrived.notify()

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
            self._number += 1
            with self._arrived:
                self._awaiting = True
            self._requests.put((encode({**message, "number": self._number}) + "\n").encode())
        outcome, line = self._next_event(start + timeout_s)
        seconds = time.perf_counter() - start
        if outcome == "timeout" or seconds > timeout_s:
            return "timeout", {}, seconds
        if outcome != "reply":
            return outcome, {}, seconds
        reply = parse_reply(line)
        if reply is None or reply.get("number") != self._number:
            return "corrupt", {}, seconds
        return "reply", reply, seconds

    def _next_event(self, deadline: float) -> tuple[str, bytes]:
        """Wait for a reply line, the worker's end or the deadline; the caller checks the clock."""
        with self._arrived:
            # A closed pipe alone decides nothing: the worker can close its own end and run on.
            self._arrived.wait_for(lambda: self._reply is not None or self._exited
                                   or self._end not in (None, _CLOSED), timeout=max(deadline - time.perf_counter(), 0))
            undrained = self._exited and self._reply is None and self._end is None
        if undrained:
            # The worker is gone, but its last reply may still be in the pipe, and a process it
            # started may hold the pipe open. Nothing else may run now: end that, then read on.
            self._shared.sweep()
            left = max(deadline - time.perf_counter(), 0)
            with self._arrived:
                self._arrived.wait_for(lambda: self._reply is not None or self._end is not None,
                                       timeout=left if self._shared.in_sandbox_init() else min(left, DRAIN_TIMEOUT_S))
        with self._arrived:
            line, self._reply = self._reply, None
            end, exited = self._end, self._exited
        if line is not None:
            return "reply", line
        if end not in (None, _CLOSED):
            return end, b""
        return "exited" if exited else "timeout", b""

    def death(self) -> dict[str, str]:
        """The error fields for a worker that ended on its own (call after "exited")."""
        code = self._proc.wait()
        if self._shared.POSIX and code == -signal.SIGKILL:
            # The kernel's OOM killer (user code can also send it, as it can raise MemoryError).
            return _error(MEMORY_ERROR, "memory limit exceeded")
        if self._shared.POSIX and code < 0:
            return _error(RUNTIME_ERROR, f"the process running the solution was killed by signal "
                                         f"{self._shared.signal_name(-code)}")
        return _error(RUNTIME_ERROR, f"the process running the solution exited with code {code}")

    def close(self) -> None:
        """Kill the worker (in the sandbox: every other process) and end its threads and pipes.

        The threads end first because the next worker is forked from this process. Outside the
        sandbox a process the worker started can hold a pipe open, so that wait has a limit.
        """
        self._requests.put(None)
        self._proc.kill()
        self._shared.kill_others()  # before the wait, which a process tracing the worker could block
        self._proc.wait()
        self._shared.sweep()
        for thread in self._threads:
            thread.join(None if self._shared.in_sandbox_init() else DRAIN_TIMEOUT_S)
        for i, pipe in enumerate((self._proc.stdout, self._proc.stdin)):  # in the order of _threads
            if i >= len(self._threads) or not self._threads[i].is_alive():  # else closing would block
                with contextlib.suppress(OSError):  # an unsent request
                    pipe.close()  # type: ignore[union-attr]


class _Run:
    """One payload's cases, the time left, and the worker that runs them.

    Two clocks: `budget_s` is the user's time limit, charged with compiling, loading and running
    their code; `_deadline` ends the whole run, worker restarts included, before the service would
    kill it and lose the results of the cases that did run.
    """

    def __init__(self, payload: dict[str, Any]) -> None:
        self.code: str = payload["code"]
        self.function_name: str = payload["function_name"]
        self.budget_s = payload["time_limit_ms"] / 1000
        self._deadline = time.perf_counter() + payload["deadline_ms"] / 1000
        # The worker's CPU-time backstop; this process's clock ends the run well before it.
        self.cpu_s = int(self.budget_s) + 2
        self.worker: _Worker | None = None

    def charge(self, seconds: float) -> None:
        self.budget_s -= seconds

    def run_left_s(self) -> float:
        return self._deadline - time.perf_counter()

    def case_left_s(self) -> float:
        return min(self.budget_s, self.run_left_s())

    def discard_worker(self) -> None:
        if self.worker is not None:
            self.worker.close()
            self.worker = None

    def start_worker(self) -> dict[str, Any] | None:
        """Start a worker, then compile and load the code in it, charging both to the budget.

        Returns None once the function is ready, else how loading failed: the "status" a
        document would carry ("load_error" or "compile_error") and its error fields. Raises
        WorkerFailure if the worker itself did not start.
        """
        self.worker = _Worker(self.cpu_s, self.run_left_s())
        outcome, reply, seconds = self.worker.ask({"code": self.code}, self.case_left_s())
        self.charge(seconds)
        compiled = outcome == "reply" and reply.get("kind") == "compiled"
        if compiled:
            outcome, reply, seconds = self.worker.ask({"function_name": self.function_name}, self.case_left_s())
            self.charge(seconds)
        kind = reply.get("kind")
        if compiled and outcome == "reply" and kind == "loaded":
            return None
        failure: dict[str, Any]
        if outcome == "timeout":
            failure = {"status": "load_error", **_error(TIME_LIMIT_ERROR, "time limit exceeded")}
        elif outcome == "reply" and kind == "compile_error" and not compiled and (claimed := _claimed_error(reply)):
            failure = {"status": "compile_error", **claimed}
        elif outcome == "reply" and kind == "load_error" and (claimed := _claimed_error(reply)):
            failure = {"status": "load_error", **claimed}
        elif outcome == "reply" and kind == "missing" and isinstance(reply.get("defined"), bool):
            problem = "is not callable" if reply["defined"] else "is not defined"
            failure = {"status": "compile_error", "error_type": "NameError",
                       "error": f"NameError: function '{self.function_name}' {problem}"}
        elif outcome == "exited":
            failure = {"status": "load_error", **self.worker.death()}
        else:
            failure = {"status": "load_error", **_corrupt_reply("corrupt" if outcome == "reply" else outcome)}
        self.discard_worker()
        return failure

    def run_case(self, case: dict[str, Any]) -> tuple[dict[str, Any], bool]:
        """Run one case; returns its result and whether the run must stop after it."""
        case_id = case["id"]
        if self.case_left_s() <= 0:
            return _case_result(case_id, "error", **_error(TIME_LIMIT_ERROR, "time limit exceeded")), True
        if self.worker is None:
            try:
                failure = self.start_worker()
            except WorkerFailure as exc:
                print(exc, file=sys.stderr)  # for the service's log; the user sees no details
                return _case_result(case_id, "error", **_error(
                    RUNTIME_ERROR, "an earlier case ended the process running the solution, "
                                   "and it could not be started again")), False
            if failure is not None:
                failure.pop("status")
                return _case_result(case_id, "error", **failure), True
        assert self.worker is not None
        outcome, reply, seconds = self.worker.ask({"inputs": case["inputs"]}, self.case_left_s())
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


def _claimed_error(reply: dict[str, Any]) -> dict[str, str] | None:
    """The error fields a worker's reply claims, None if malformed.

    The user picks their exception's name, so one named like a limit is an ordinary error.
    """
    error, error_type = reply.get("error"), reply.get("error_type")
    if not isinstance(error, str) or not isinstance(error_type, str):
        return None
    error_type = clean_text(error_type, ERROR_TEXT_LIMIT)
    return {"error": clean_text(error, ERROR_TEXT_LIMIT),
            "error_type": RUNTIME_ERROR if error_type in SUPERVISOR_ERRORS else error_type}


def _checked_result(case_id: str, reply: dict[str, Any], runtime_ms: int) -> dict[str, Any] | None:
    """The case result a worker's reply stands for, rebuilt from checked fields; None if malformed.

    The runtime is this process's measurement, never the worker's.
    """
    status, stdout = reply.get("status"), reply.get("stdout")
    if reply.get("kind") != "result" or not isinstance(stdout, str):
        return None
    stdout = clean_text(stdout, CASE_OUTPUT_LIMIT + len(TRUNCATION_NOTE))
    if status == "ok" and "actual" in reply:
        if not is_sendable_json(reply["actual"]):
            return _case_result(case_id, "error", stdout=stdout, runtime_ms=runtime_ms, **_error(
                "ValueError", f"the return value is nested deeper than {MAX_JSON_DEPTH} levels "
                              "or holds text that is not valid Unicode"))
        return _case_result(case_id, "ok", actual=reply["actual"], stdout=stdout, runtime_ms=runtime_ms)
    if status == "error" and (claimed := _claimed_error(reply)):
        return _case_result(case_id, "error", stdout=stdout, runtime_ms=runtime_ms, **claimed)
    return None


def run_payload(payload: dict[str, Any]) -> dict[str, Any]:
    """Run every case of one payload in workers and return the result document."""
    cases = payload["cases"]
    not_run = [_case_result(c["id"], "not_run") for c in cases]
    run = _Run(payload)
    try:
        failure = run.start_worker()  # raises if this first worker does not start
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
    payload = _json_loads(sys.stdin.buffer.read())
    nonce, key = payload["nonce"], payload["key"]
    if problem := shared.take_init_measures():
        # No worker has started yet, so nothing but this process can see the report.
        doc = {"status": "harness_error", "error_type": shared.SANDBOX_INIT_ERROR, "cases": [],
               "error": f"{shared.SANDBOX_INIT_ERROR}: {problem}"}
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
