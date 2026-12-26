"""Sandbox harness for program problems: runs inside the runner container, never in the service.

Reads one JSON payload from stdin, writes the user's source to a fresh work directory,
compiles it once (Python: checks its syntax) in a child process, then runs the program once per case as a child process: the case's
stdin in, stdout captured up to a cap, under the case's wall-time and memory limits. Writes
a single result document to the real stdout between nonce-framed markers, in the same shape
the function harness uses.

User code never runs in this process; each case is a child process that gets only its own
three pipes (no inherited descriptors, no nonce, no MAC key). In the Docker sandbox this
harness is the container's PID 1 (TENSORDOJO_SANDBOX_INIT=1, set only by DockerSandbox):

- it is the only process holding the container's stdout, and it is non-dumpable, so a child
  running as the same user cannot open /proc/1/fd or /proc/1/mem;
- the kernel drops every signal sent to PID 1 from inside its namespace unless PID 1 handles
  it, and this harness handles none (SIGINT is ignored, its backstop is a timer thread), so a
  child cannot stop or kill it with a signal;
- a system-call filter it installs on itself, which every child inherits, refuses the calls that
  would let a child of the same user slow it down (scheduling class, priority, affinity) or
  break it (prlimit). The time limits do not rest on that: a harness that runs late still
  decides by its own clock. A child can always compete with it for the container's one CPU;
- after every case, and again before it writes its report, it kills every other process in
  the container (kill(-1, SIGKILL)) and reaps them, so nothing a case started (a setsid
  grandchild included) outlives it or runs while the report is written.

The report is framed by the nonce and carries an HMAC-SHA256 over its body with a key that
arrives only on stdin and is never written anywhere, so a stolen nonce cannot forge one. The
service still validates and caps every field of it; expected outputs never reach the sandbox.

Outside Docker (the local-unsafe development backend) there is no isolation: none of the
above holds there, and the PID 1 measures are never taken. If the flag is set but the harness
is not PID 1 (a daemon whose default adds an init process), it fails closed: it runs nothing and
reports a SandboxInitError, which the service treats as an infrastructure failure.

Standard library only: it must run in the runner image and on a development machine alike.
"""

from __future__ import annotations

import errno
import hashlib
import hmac
import os
import platform
import re
import shutil
import signal
import struct
import subprocess
import sys
import tempfile
import threading
import time
import traceback
from json import dumps as _json_dumps
from json import loads as _json_loads
from typing import IO, Any

POSIX = os.name == "posix"
if POSIX:
    import resource

MB = 1024 * 1024
# Raw stdout kept per case: room for the largest expected output plus trailing whitespace.
CASE_OUTPUT_LIMIT = 320 * 1024
# Encoded size of all case results together; the sandbox keeps at most 2 MB of stdout.
TOTAL_OUTPUT_LIMIT = 1 * MB
STDERR_LIMIT = 10 * 1024
COMPILE_OUTPUT_LIMIT = 10 * 1024
COMPILE_TIMEOUT_S = 10
# Parsing a Python program, interpreter start included. Normal code takes well under a second.
SYNTAX_TIMEOUT_S = 5
SYNTAX_FLAG = "--check-syntax"
MAX_BINARY_BYTES = 16 * MB
# Largest file a child may write (the scratch filesystem is small anyway).
FILE_SIZE_LIMIT = 16 * MB
# Share of the memory limit a failed run must have reached to count as out of memory.
MEMORY_LIMIT_SHARE = 0.9
JOIN_TIMEOUT_S = 5
# Address space for g++, so a template explosion is a compile error and not a container OOM kill,
# and for the Python syntax check. A Python container can be smaller than this: then the kernel
# kills the check, its largest process, which is a compile error too.
COMPILE_ADDRESS_SPACE_MB = 448
# Set only by DockerSandbox, where either harness is the container's PID 1.
SANDBOX_INIT_ENV = "TENSORDOJO_SANDBOX_INIT"
# A program's stack: a quarter of its memory limit, at most this much.
STACK_SHARE = 4
MAX_STACK_MB = 256
TIME_LIMIT_ERROR = "TimeLimitExceeded"
OUTPUT_LIMIT_ERROR = "OutputLimitExceeded"
MEMORY_ERROR = "MemoryError"
RUNTIME_ERROR = "RuntimeError"
COMPILE_ERROR = "CompileError"
# The flag is set but this process is not PID 1 (e.g. Docker's --init put tini there): the PID 1
# measures cannot hold, so the harness refuses to run anything and reports it.
SANDBOX_INIT_ERROR = "SandboxInitError"
# What an allocation failure prints: Python's MemoryError, libstdc++'s std::bad_alloc.
OUT_OF_MEMORY_MARKERS = (b"MemoryError", b"std::bad_alloc")
PR_SET_DUMPABLE = 4
PR_SET_SECCOMP = 22
SECCOMP_MODE_FILTER = 2
PR_SET_NO_NEW_PRIVS = 38
# System calls that change another process the same user owns, as {number: the arguments that
# must be 0, meaning "the caller"}, after the machine's AUDIT_ARCH value. setpriority's first is
# which kind of target: 0 is one process, and the others could name this harness.
GUARDED_SYSCALLS = {
    "x86_64": (0xC000003E, {302: (0,),  # prlimit64
                            141: (0, 1),  # setpriority
                            142: (0,), 144: (0,), 203: (0,), 314: (0,)}),  # sched_set{param,scheduler,affinity,attr}
    "aarch64": (0xC00000B7, {261: (0,), 140: (0, 1), 118: (0,), 119: (0,), 122: (0,), 274: (0,)}),  # the same six
}
CXX_FLAGS = ["-O2", "-std=c++17", "-pipe", "-fdiagnostics-color=never"]
_UNPRINTABLE = re.compile(r"[^\t\n\x20-\x7e\u00a0-\uffff]")


def begin_marker(nonce: str) -> str:
    return f"<<<TENSORDOJO-RESULT {nonce}>>>"


def end_marker(nonce: str) -> str:
    return f"<<<TENSORDOJO-END {nonce}>>>"


def encode(value: Any) -> str:
    """JSON text exactly as framed: UTF-8 kept as is, "<" escaped so no marker text can appear
    inside it. The content validators measure expected output the same way (json_bytes)."""
    return _json_dumps(value, allow_nan=False, ensure_ascii=False).replace("<", "\\u003c")


def frame_mac(body: str, key: str) -> str:
    """HMAC-SHA256 of a report body under the run's key, as hex."""
    return hmac.new(key.encode(), body.encode(), hashlib.sha256).hexdigest()


def frame(doc: dict[str, Any], nonce: str, key: str) -> bytes:
    """The report: nonce markers around the JSON body and, on its own line, the body's MAC."""
    body = encode(doc)
    return f"\n{begin_marker(nonce)}\n{body}\n{frame_mac(body, key)}\n{end_marker(nonce)}\n".encode()


def in_sandbox_init() -> bool:
    """True only as PID 1 of a Docker sandbox: the one place kill(-1) is confined to user code."""
    return POSIX and os.environ.get(SANDBOX_INIT_ENV) == "1" and os.getpid() == 1


def take_init_measures() -> str | None:
    """Protect this process from the code it will run; call before starting a thread or a child.

    Returns why that failed although DockerSandbox set the flag: the harness must then fail
    closed and run nothing. Outside the sandbox it is best effort and never a problem.

    Not limited to POSIX: the flag is never set outside Docker, and a test sets it locally."""
    undumpable = make_undumpable()
    if os.environ.get(SANDBOX_INIT_ENV) != "1":
        return None
    if os.getpid() != 1:
        return f"the harness is pid {os.getpid()}, not the container's PID 1"
    if not undumpable:
        return "the harness could not make itself non-dumpable"
    return None if install_syscall_filter() else "the harness could not install its system-call filter"


def kill_others() -> None:
    """In the sandbox, kill every process but this one; a no-op anywhere else.

    Do this before waiting for a killed child: a process tracing it (ptrace, which a child can
    allow) hides its end from this process for as long as that tracer lives.
    """
    if not in_sandbox_init():
        return
    try:
        os.kill(-1, signal.SIGKILL)
    except ProcessLookupError:
        pass  # nothing else is running


def sweep() -> None:
    """In the sandbox, kill and reap every process but this one; a no-op anywhere else."""
    if not in_sandbox_init():
        return
    kill_others()
    while True:
        try:
            os.waitpid(-1, 0)
        except ChildProcessError:
            return


def _case_result(case_id: str, status: str, **fields: Any) -> dict[str, Any]:
    result = {"id": case_id, "status": status, "actual": None, "stdout": "",
              "error": None, "error_type": None, "runtime_ms": 0}
    result.update(fields)
    return result


def _error(error_type: str, message: str) -> dict[str, str]:
    return {"error_type": error_type, "error": f"{error_type}: {message}"}


def _text(data: bytes) -> str:
    return data.decode("utf-8", "replace")


class _Reader(threading.Thread):
    """Reads a pipe to EOF, keeping the first `keep` bytes; calls `on_overflow` once past it."""

    def __init__(self, pipe: IO[bytes], keep: int, on_overflow: Any = None) -> None:
        super().__init__(daemon=True)
        self._pipe, self._keep, self._on_overflow = pipe, keep, on_overflow
        self.data = bytearray()
        self.overflowed = False

    def run(self) -> None:
        while chunk := self._pipe.read(65536):
            room = self._keep - len(self.data)
            self.data += chunk[: max(room, 0)]
            if len(chunk) > room and not self.overflowed:
                self.overflowed = True
                if self._on_overflow:
                    self._on_overflow()


def _feed(pipe: IO[bytes], data: bytes) -> None:
    try:
        pipe.write(data)
        pipe.close()
    except OSError:
        pass  # the program exited without reading all of its input


def stack_limit_bytes(memory_mb: int) -> int:
    return min(memory_mb * MB // STACK_SHARE, MAX_STACK_MB * MB)


def cpu_limit_s(wall_s: int) -> int:
    """The CPU time a child can use in `wall_s` seconds. The sandbox has one CPU; elsewhere several
    threads (numpy's BLAS) use several seconds of it per second."""
    return wall_s if in_sandbox_init() else wall_s * (os.cpu_count() or 1)


def child_limits(memory_mb: int | None, cpu_s: int | None) -> Any:
    """A preexec function applying resource limits in the child (POSIX only).

    The stack may grow to a quarter of the memory limit, at most 256 MB, so a deep recursive
    DFS is a correct answer. Not the whole limit: a thread's default stack is sized from this
    limit and comes out of the same address space, so std::thread and Python threads would fail.
    """
    cpu_limit = None if cpu_s is None else cpu_limit_s(cpu_s)

    def apply() -> None:
        if memory_mb is not None:
            resource.setrlimit(resource.RLIMIT_AS, (memory_mb * MB, memory_mb * MB))
            stack = stack_limit_bytes(memory_mb)
            resource.setrlimit(resource.RLIMIT_STACK, (stack, stack))
        if cpu_limit is not None:
            resource.setrlimit(resource.RLIMIT_CPU, (cpu_limit, cpu_limit + 1))
        resource.setrlimit(resource.RLIMIT_FSIZE, (FILE_SIZE_LIMIT, FILE_SIZE_LIMIT))
        resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    return apply


class _Run:
    """How one child process ended."""

    def __init__(self) -> None:
        self.exit_code: int | None = None
        self.timed_out = False
        self.peak_kb = 0
        self.wall_ms = 0
        self.stdout = b""
        self.stdout_overflowed = False
        self.stderr = b""


def run_child(argv: list[str], workdir: str, stdin: bytes, timeout_s: float, stdout_limit: int,
              memory_mb: int | None = None, cpu_s: int | None = None) -> _Run:
    """Run one child to completion or kill: wall-clock deadline, capped pipes, resource limits.

    The clock starts before the child does and decides alone: past the deadline the run timed
    out, even if the child had already exited when this process (which user code, running as the
    same user, can try to slow down) got to look.

    Everything the child starts is killed when it ends: in the sandbox, every other process
    (see sweep); elsewhere its own session, which setsid escapes (development only; on Windows
    the sandbox's job object kills everything at the end).

    preexec_fn forks while this process has threads; in the sandbox every helper thread of
    the previous child has ended by then (its pipes closed when sweep killed their writers).
    """
    kwargs: dict[str, Any] = {}
    if POSIX:
        kwargs = {"start_new_session": True, "preexec_fn": child_limits(memory_mb, cpu_s)}
    run = _Run()
    start = time.perf_counter()
    proc = subprocess.Popen(argv, cwd=workdir, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, close_fds=True, **kwargs)

    def kill() -> None:
        kill_group(proc)

    assert proc.stdin and proc.stdout and proc.stderr
    out = _Reader(proc.stdout, stdout_limit, on_overflow=kill)
    err = _Reader(proc.stderr, STDERR_LIMIT)
    feeder = threading.Thread(target=_feed, args=(proc.stdin, stdin), daemon=True)
    for thread in (out, err, feeder):
        thread.start()
    status = _wait(proc, start + timeout_s, run)
    seconds = time.perf_counter() - start
    run.timed_out |= seconds > timeout_s
    run.wall_ms = int(seconds * 1000)
    kill()  # leftover children would hold the pipes open
    sweep()
    for thread in (out, err, feeder):
        # In the sandbox nothing else is alive, so every pipe is closed and the join ends.
        thread.join(None if in_sandbox_init() else JOIN_TIMEOUT_S)
    run.exit_code = status
    run.stdout, run.stdout_overflowed, run.stderr = bytes(out.data), out.overflowed, bytes(err.data)
    return run


def _wait(proc: subprocess.Popen[bytes], deadline: float, run: _Run) -> int:
    """Wait for the child, killing it at the deadline; returns its exit code (negative: signal).

    An exit found after the deadline is returned like any other: the caller checks the clock."""
    if not POSIX:
        try:
            return proc.wait(timeout=max(deadline - time.perf_counter(), 0))
        except subprocess.TimeoutExpired:
            run.timed_out = True
            proc.kill()
            return proc.wait()
    # wait4 reports the child's own peak memory, which Popen.wait cannot.
    ended = threading.Event()
    outcome: list[Any] = []

    def reap() -> None:
        _, status, usage = os.wait4(proc.pid, 0)
        outcome.extend((status, usage))
        ended.set()

    threading.Thread(target=reap, daemon=True).start()
    if not ended.wait(max(deadline - time.perf_counter(), 0)):
        run.timed_out = True
        kill_group(proc)
        kill_others()
        ended.wait()
    status, usage = outcome
    run.peak_kb = usage.ru_maxrss
    proc.returncode = os.waitstatus_to_exitcode(status)
    return proc.returncode


def kill_group(proc: subprocess.Popen[bytes]) -> None:
    if POSIX:
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            pass
    elif proc.poll() is None:
        proc.kill()


def sanitise_compiler_output(text: str, workdir: str) -> str:
    """Compiler diagnostics with the work directory's path removed, characters outside printable
    ASCII and the BMP's printable range dropped, and the result capped at COMPILE_OUTPUT_LIMIT.

    It does not hide anything else the diagnostics quote, such as the user's own source.
    """
    for prefix in (workdir + "/", workdir + os.sep):
        text = text.replace(prefix, "")
    text = text.replace(workdir, ".")
    text = _UNPRINTABLE.sub("", text)
    data = text.encode("utf-8")
    if len(data) > COMPILE_OUTPUT_LIMIT:
        text = data[:COMPILE_OUTPUT_LIMIT].decode("utf-8", "ignore") + "\n[output truncated]"
    return text


def compile_cpp(workdir: str) -> str | None:
    """Compile main.cpp into ./main; None on success, else the message for a compile error."""
    compiler = shutil.which("g++")
    if compiler is None:
        raise RuntimeError("no C++ compiler (g++) in this sandbox")
    run = run_child([compiler, *CXX_FLAGS, "-o", "main", "main.cpp"], workdir, b"", COMPILE_TIMEOUT_S,
                    COMPILE_OUTPUT_LIMIT, memory_mb=COMPILE_ADDRESS_SPACE_MB)
    if run.timed_out:
        return f"compilation took longer than {COMPILE_TIMEOUT_S} s"
    diagnostics = sanitise_compiler_output(_text(run.stdout + run.stderr), workdir)
    if run.exit_code != 0:
        return diagnostics or f"the compiler exited with code {run.exit_code}"
    if os.path.getsize(os.path.join(workdir, "main")) > MAX_BINARY_BYTES:
        return f"the compiled program is larger than {MAX_BINARY_BYTES // MB} MB"
    return None


def check_python(workdir: str) -> str | None:
    """Parse main.py in a child; None when it is sound, else the message for a compile error.

    Not in this process: source can be written to take minutes to compile, and compile() holds
    the interpreter lock, so neither a limit nor the backstop timer could stop it here.
    """
    argv = [sys.executable, "-I", "-B", "-X", "utf8", os.path.abspath(__file__), SYNTAX_FLAG]
    run = run_child(argv, workdir, b"", SYNTAX_TIMEOUT_S, COMPILE_OUTPUT_LIMIT, memory_mb=COMPILE_ADDRESS_SPACE_MB)
    if run.timed_out:
        return f"compilation took longer than {SYNTAX_TIMEOUT_S} s"
    if run.exit_code != 0:
        return "the program could not be compiled"
    return _text(run.stdout) or None


def syntax_main() -> None:
    """The child of check_python: prints the problem with main.py, or nothing."""
    with open("main.py", "rb") as fh:  # bytes, so that a BOM or a coding line counts as it will in the run
        problem = check_python_syntax(fh.read())
    write_all(1, (problem or "").encode("utf-8", "replace"))


def check_python_syntax(code: bytes) -> str | None:
    """None when the source parses, else the message for a compile error.

    compile() only parses and builds bytecode; it runs none of the user's code.
    """
    try:
        compile(code, "main.py", "exec", dont_inherit=True)
    except (SyntaxError, ValueError) as exc:
        return "".join(traceback.format_exception_only(type(exc), exc))[:COMPILE_OUTPUT_LIMIT]
    except (RecursionError, MemoryError):
        return "the program is too deeply nested to compile"
    return None


def signal_name(number: int) -> str:
    """A signal's name; Python has none for most real-time signals, which user code can send."""
    try:
        return signal.Signals(number).name
    except ValueError:
        return f"number {number}"


def _program_argv(language: str, workdir: str) -> list[str]:
    if language == "cpp":
        return [os.path.join(workdir, "main")]
    # -X utf8 keeps stdout UTF-8 on every platform; -I ignores PYTHON* variables.
    return [sys.executable, "-I", "-B", "-X", "utf8", "main.py"]


def _case_outcome(case_id: str, run: _Run, memory_mb: int) -> dict[str, Any]:
    stderr = _text(run.stderr)
    fields = {"stdout": stderr, "runtime_ms": run.wall_ms}
    if run.timed_out:
        return _case_result(case_id, "error", **fields, **_error(TIME_LIMIT_ERROR, "time limit exceeded"))
    if run.stdout_overflowed:
        return _case_result(case_id, "error", **fields,
                            **_error(OUTPUT_LIMIT_ERROR, f"output is larger than {CASE_OUTPUT_LIMIT} bytes"))
    if run.exit_code == 0:
        return _case_result(case_id, "ok", actual=_text(run.stdout), **fields)
    near_limit = run.peak_kb * 1024 >= MEMORY_LIMIT_SHARE * memory_mb * MB
    if near_limit or any(marker in run.stderr for marker in OUT_OF_MEMORY_MARKERS):
        return _case_result(case_id, "error", **fields, **_error(MEMORY_ERROR, "memory limit exceeded"))
    code = run.exit_code
    how = f"killed by signal {signal_name(-code)}" if code is not None and code < 0 and POSIX \
        else f"exited with code {code}"
    return _case_result(case_id, "error", **fields, **_error(RUNTIME_ERROR, how))


def run_payload(payload: dict[str, Any], workdir: str) -> dict[str, Any]:
    """Compile if needed, run every case, and return the result document."""
    cases = payload["cases"]
    language = payload["language"]
    not_run = [_case_result(c["id"], "not_run") for c in cases]
    source = "main.cpp" if language == "cpp" else "main.py"
    with open(os.path.join(workdir, source), "w", encoding="utf-8", newline="") as fh:
        fh.write(payload["code"])
    problem = compile_cpp(workdir) if language == "cpp" else check_python(workdir)
    if problem is not None:
        return {"status": "compile_error", "error": problem, "error_type": COMPILE_ERROR, "cases": not_run}

    argv = _program_argv(language, workdir)
    case_s = payload["case_time_ms"] / 1000
    memory_mb = payload["case_memory_mb"]
    cpu_s = int(case_s) + 1
    # The shared budget is charged with the programs' own run times only, not the harness's
    # work between cases (killing and reaping, which can be slow after a large allocation).
    budget_s = payload["total_time_ms"] / 1000
    results: list[dict[str, Any]] = []
    total_size = 0
    for case in cases:
        timeout_s = min(case_s, budget_s)
        if timeout_s <= 0:
            results.append(_case_result(case["id"], "error", **_error(TIME_LIMIT_ERROR, "time limit exceeded")))
            break
        run = run_child(argv, workdir, case["stdin"].encode("utf-8"), timeout_s, CASE_OUTPUT_LIMIT,
                        memory_mb=memory_mb, cpu_s=cpu_s)
        budget_s -= run.wall_ms / 1000
        result = _case_outcome(case["id"], run, memory_mb)
        total_size += len(encode(result))
        if total_size > TOTAL_OUTPUT_LIMIT:
            result = _case_result(case["id"], "error", runtime_ms=result["runtime_ms"],
                                  **_error(OUTPUT_LIMIT_ERROR, f"results exceed {TOTAL_OUTPUT_LIMIT} bytes"))
        results.append(result)
        # A case that hit a limit ends the run: the rest would only burn the time budget.
        if result["error_type"] in (TIME_LIMIT_ERROR, OUTPUT_LIMIT_ERROR):
            break
    done = {r["id"] for r in results}
    results.extend(r for r in not_run if r["id"] not in done)
    return {"status": "ok", "error": None, "error_type": None, "cases": results}


def make_undumpable() -> bool:
    """Stop same-user children reading this process through /proc (Linux); whether it worked."""
    if not sys.platform.startswith("linux"):
        return False
    try:
        import ctypes

        return ctypes.CDLL(None, use_errno=True).prctl(PR_SET_DUMPABLE, 0, 0, 0, 0) == 0
    except (ImportError, OSError, AttributeError):
        return False


def syscall_filter(machine: str) -> bytes:
    """A classic BPF program that refuses GUARDED_SYSCALLS aimed at another process.

    Other system-call tables (32-bit and x32 calls on x86_64) would get around the numbers here,
    so they look unimplemented. Docker's own seccomp profile still applies on top.
    """
    load, equal, at_least, give = 0x20, 0x15, 0x35, 0x06
    allow, refuse, unimplemented = 0x7FFF0000, 0x00050000 | errno.EPERM, 0x00050000 | errno.ENOSYS
    # Offsets into struct seccomp_data: the number at 0, the architecture at 4, arguments from 16.
    arch, guarded = GUARDED_SYSCALLS[machine]
    program = [(load, 0, 0, 4), (equal, 1, 0, arch), (give, 0, 0, unimplemented),
               (load, 0, 0, 0), (at_least, 0, 1, 0x40000000), (give, 0, 0, unimplemented)]
    for number, arguments in guarded.items():
        count = len(arguments)
        program.append((equal, 0, 2 * count + 2, number))  # else on to the next call's block
        for i, argument in enumerate(arguments):
            # The low half is all of it: these arguments are ints.
            program += [(load, 0, 0, 16 + 8 * argument), (equal, 0, 2 * (count - i) - 1, 0)]
        program += [(give, 0, 0, allow), (give, 0, 0, refuse)]
    program.append((give, 0, 0, allow))
    return b"".join(struct.pack("=HBBI", *instruction) for instruction in program)


def install_syscall_filter() -> bool:
    """Apply syscall_filter to this process and everything it starts (Linux); whether it worked."""
    if not sys.platform.startswith("linux") or platform.machine() not in GUARDED_SYSCALLS:
        return False
    import ctypes

    class Program(ctypes.Structure):
        _fields_ = [("length", ctypes.c_ushort), ("instructions", ctypes.c_char_p)]

    code = syscall_filter(platform.machine())
    program = Program(len(code) // 8, code)
    prctl = ctypes.CDLL(None, use_errno=True).prctl
    zero = ctypes.c_ulong(0)
    return (prctl(PR_SET_NO_NEW_PRIVS, ctypes.c_ulong(1), zero, zero, zero) == 0
            and prctl(PR_SET_SECCOMP, ctypes.c_ulong(SECCOMP_MODE_FILTER), ctypes.byref(program), zero, zero) == 0)


def write_all(fd: int, data: bytes) -> None:
    view = memoryview(data)
    while view:
        written = os.write(fd, view)
        view = view[written:]


def arm_backstop(seconds: float) -> None:
    """As PID 1, exit after `seconds` even if the service that should kill the run is gone.

    A timer thread, not SIGALRM, and SIGINT ignored (Python handles it by default): PID 1 then
    has no signal handler at all, so the kernel drops every signal sent from inside the sandbox.
    """
    if not in_sandbox_init():
        return
    signal.signal(signal.SIGINT, signal.SIG_IGN)
    timer = threading.Timer(seconds, os._exit, args=(1,))
    timer.daemon = True
    timer.start()


def main() -> None:
    payload = _json_loads(sys.stdin.buffer.read())
    nonce, key = payload["nonce"], payload["key"]
    if problem := take_init_measures():
        # No child has started yet, so nothing but this process can see the report.
        doc = {"status": "harness_error", "error_type": SANDBOX_INIT_ERROR, "cases": [],
               "error": f"{SANDBOX_INIT_ERROR}: {problem}"}
        write_all(1, frame(doc, nonce, key))
        os._exit(0)
    arm_backstop(payload["backstop_s"])
    # Keep the real stdout private; nothing but the framed document is written to it.
    result_fd = os.dup(1)
    os.dup2(2, 1)
    workdir = tempfile.mkdtemp(prefix="run-")
    try:
        doc = run_payload(payload, workdir)
    except BaseException as exc:  # noqa: BLE001 - report harness faults, never hang
        doc = {"status": "harness_error", "error": repr(exc)[:STDERR_LIMIT], "error_type": type(exc).__name__,
               "cases": []}
    finally:
        sweep()  # nothing but this process runs while the report is written
        shutil.rmtree(workdir, ignore_errors=True)
    write_all(result_fd, frame(doc, nonce, key))
    os._exit(0)


if __name__ == "__main__":
    if SYNTAX_FLAG in sys.argv[1:]:
        syntax_main()
    else:
        main()
