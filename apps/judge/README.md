# TensorDojo judge

An internal HTTP service that grades submissions. The API sends it either a user's Python function and a list of test cases (a _function_ request), or a whole program in Python or C++ and a list of stdin/stdout cases (a _program_ request, see [Program requests](#program-requests)). The judge runs the code against every case in a sandbox, compares results outside the sandbox, and returns a verdict.

It runs untrusted code by design. Read the threat model before you deploy it.

## How a submission is judged

1. The API calls `POST /execute` with the user's code, the function name, the cases and limits.
2. Cases without an `expected` value are first run against the trusted `reference_code`, in a separate sandbox run, to compute it.
3. The user's code runs in a fresh sandbox. A harness inside it starts a worker process that loads the code and calls the function once per case with the inputs as keyword arguments, and writes a single result document framed by a per-run random nonce and signed with a per-run key (see [The function harness](#the-function-harness)).
4. The service compares each result with the expected value (numpy `allclose` for numbers) and decides the verdict.

`expected` values and `reference_code` never enter the sandbox that runs user code. Comparison always happens in the service, so nothing user code does can make a wrong value pass. In Docker, user code cannot reach the harness, its report or the inputs of cases it has not been given yet, but it still chooses what each case returns, raises (`MemoryError` reads as a memory limit) or prints, and it can remember the inputs of the cases it has run and crash or exit at will. On `local-unsafe` it can also read the harness's memory and forge the whole document. The service bounds or checks every field either way (below), and a caller that hides some inputs must never show anything from a run that held them except what it has decided to accept as a channel.

## Threat model

### What the Docker sandbox defends against

Each run gets a new container from `tensordojo-runner:py312` (Python 3.12, numpy, g++, the two harnesses, a non-root user, nothing else), launched with:

| Flag                                                     | Stops                                                                    |
| -------------------------------------------------------- | ------------------------------------------------------------------------ |
| `--network none`, `--ipc none`                           | network access: exfiltration, calling internal services, downloads       |
| `--read-only`, `--tmpfs /tmp:...,noexec,size=16m`        | changing the image, filling the disk, running dropped binaries           |
| `--memory N --memory-swap N`                             | exhausting host memory (the container is OOM-killed instead)             |
| `--pids-limit 64`, `--cpus 1`                            | fork and thread bombs, hogging every CPU                                 |
| `--cap-drop ALL`, `no-new-privileges`, `--user`          | root inside the container, setuid escalation                             |
| `--ulimit nofile=256`, `--log-driver none`               | file-descriptor exhaustion, container logs filling the host disk         |
| no mounts, no `-e`, `--pull never`                       | reading host files or service secrets, pulling an unexpected image       |
| service deadline + `docker kill`, the harness's backstop | runaway code; the harness's own timer still stops it if the service dies |

A C++ program run also gets `--tmpfs /work:rw,exec,nosuid,size=64m,uid=10001,gid=10001,mode=0700` and `--env TMPDIR=/work`, the only place its compiled binary can execute from; `/tmp` stays `noexec` and Python runs get neither.

Every container has a unique `tensordojo-run-<instance>-*` name and is always removed with `docker rm -f`, also on timeouts, OOM kills and request cancellation. The service reads at most 2 MB from a container and treats everything it reads as hostile. In Docker user code cannot forge a result document, but on `local-unsafe` it can, so every field is validated and the caps (10 KB per case stdout and error, 256 KB per return value, 10 KB stderr) are applied again in the service. A corrupt document is that user's `runtime_error`, and so is one whose case statuses the harness cannot produce (a `not_run` case before a case that ran, a run that stops after a case that did not fail, or a compile/load failure that also reports case results). Comparison never happens in the container, and expected values never enter it.

### What it does not defend against

- **Kernel exploits.** Containers share the host kernel. A kernel or container-runtime escape gives the attacker the host. For untrusted users in production, run with gVisor: install `runsc` and set `JUDGE_DOCKER_RUNTIME=runsc`, or put the judge on a dedicated VM.
- **The Docker daemon is root-equivalent.** Whoever can call `/execute` with the secret can make the judge start containers. Treat `JUDGE_SECRET` like a database password and keep the port private (it binds `127.0.0.1` by default).
- **Do not share a host with the database or other services.** If the sandbox is ever escaped, everything on that host (database files, `.env` secrets, other containers) is exposed. Run the judge on its own machine or VM with nothing worth stealing and no credentials beyond its own secret.
- **Side channels and resource timing.** Users can measure CPU time and see other load on the host. Results are not constant-time.
- **CPU-heavy denial of service** is bounded per run (one CPU, time limit) and per service (`JUDGE_MAX_CONCURRENT`, `JUDGE_MAX_QUEUE`), not per user. Rate limiting belongs in the API.
- **Hard crashes of the service.** If the judge process is SIGKILLed mid-run, the harness's backstop timer stops the workload, but the stopped container stays until the next start of the same instance sweeps it, which needs a stable `JUDGE_INSTANCE_ID`. Otherwise clean up with `docker ps -a --filter name=tensordojo-run- -q | xargs docker rm -f`.
- **Fork bombs under memory pressure.** 64 forked interpreters overrun a 256 MB limit and the kernel's reclaim thrash slows the container's kill: measured 25 to 42 s on Docker Desktop before the request returned (5.7 s at 512 MB). The bomb stays contained; only the request is slow. Two such calls can pass the API's own deadline, which then stores nothing, so such a submission carries no contest penalty. A seccomp profile that denies process creation would fix it.

### The function harness

User code never runs in the function harness's own process (`judge/harness.py`). The harness starts a worker: a child process (`harness.py --worker`) that compiles and loads the code once, in two steps so that user code cannot answer for the first, and gets one case's inputs at a time on its stdin, answering each with one JSON line on a pipe. The worker never holds the nonce, the MAC key, the inputs of later cases or the container's stdout. The harness:

- keeps the run's time budget (`limits.time_ms`, shared by compiling and loading the code and every case) with its own clock, read after every wait: an answer it only gets to see once the budget is spent is a timeout, so slowing the harness down gains nothing. It kills the worker when it is spent, so code that blocks `SIGALRM`, ignores signals or patches `time` is stopped at the limit, not at the service's deadline, and it measures every runtime itself. Only the harness reports a time or output limit: an exception of the user's own with that name is an ordinary error;
- treats every reply as untrusted: requests are numbered, at most one unread reply is kept, and an extra, early or misnumbered one counts as corrupt, so it can neither answer a later case nor fill the harness's memory. It parses a reply with a size cap and rejects non-finite numbers, rebuilds the case result from checked fields, caps stdout and error text again and re-encodes the value under the output budget (only the conversion of the returned value to JSON, numpy included, happens in the worker, the one place the value exists). A value the response cannot carry (nested more than 64 levels, or text that is not valid Unicode) is that case's error;
- discards a worker that crashes (`os._exit`, a signal, the OOM killer, which reads as a memory limit; it watches the process itself, since a child left behind can keep the reply pipe open) or sends a corrupt reply: that case is an error, and the next case gets a fresh worker. No process or memory of a discarded worker survives in Docker, but files it wrote to `/tmp` do. Starting a new worker is not charged to the time budget, but compiling and loading the code in it again is, and if that fails the run ends. So the whole run also has a deadline (the time limit plus half of `JUDGE_STARTUP_GRACE_MS`) at which the harness reports the results it has, before the service would kill it. Only the run's first worker failing to start is an infrastructure error; later ones are that case's error, because user code can cause them. A case that spends the rest of the time budget, or the output cap, ends the run as before;
- keeps the worker warm between cases that end normally, so numpy is imported once per run, and module state, threads and processes a case starts carry over to later cases, as they did when every case ran in one process.

In Docker it is the container's PID 1 with the same measures as the program harness (below): started with `--env TENSORDOJO_SANDBOX_INIT=1`, `--init=false` and no `timeout` wrapper, non-dumpable, no signal handlers, a backstop timer, `kill(-1, SIGKILL)` and a reap whenever it discards a worker and before it writes its report, the system-call filter, and an infrastructure error if it is not PID 1 or one of these cannot be set up. Its report carries an HMAC-SHA256 under a per-run key, and the service rejects a report without it. The container gets 64 MB on top of the memory limit for the harness, as program runs do: measured on Windows it peaks at 19 MB for a small run and 38 MB with a 2 MB request. Memory the harness spends on a hostile reply beyond that comes out of the user's own limit.

Known costs: a case stopped at the time limit loses the output it printed (the worker is killed before it can send it), and each run starts one more interpreter (the worker), about 0.7 s through a Windows virtualenv launcher (not yet measured in the runner image).

### `local-unsafe` backend: development only

`JUDGE_SANDBOX=local-unsafe` runs the same harness, payload, deadline, output caps and nonce framing in a plain subprocess (the function harness with its worker child), with **no isolation at all**: no PID 1, no `kill(-1)` sweep, and user code can read the harness's memory. Submissions can read and write any file, use the network and start processes as the user running the judge. There is no memory limit. The child gets an empty working directory and a minimal environment, but same-user code can still read the judge's own environment (for example `/proc/<ppid>/environ` on Linux), so any secret the judge holds is readable. Everything the run starts is killed when it ends (a Job Object on Windows, a process group on POSIX, which `setsid` escapes, as does a program case still running when the service has to kill the program harness itself). It only exists so the service can be developed and tested on a machine without Docker.

It refuses to start unless `JUDGE_ENV=development` and `JUDGE_ALLOW_UNSAFE_LOCAL=1` are set, only binds a loopback address, logs a warning on every start, and reports `"sandbox": "local-unsafe"` from `/health`. Never expose it to untrusted users, never use it in production.

## Configuration

All configuration is through environment variables. The judge does not read `.env` itself.

| Variable                   | Default                   | Meaning                                                                                                                                                                                            |
| -------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `JUDGE_ENV`                | `production`              | `production` or `development`. In production the service refuses to start without a strong `JUDGE_SECRET`.                                                                                         |
| `JUDGE_SECRET`             | none                      | Shared secret the API sends in `X-Judge-Secret`, at least 16 characters. In development it falls back to `dev-only-judge-secret` with a warning, and then only a loopback `JUDGE_HOST` is allowed. |
| `JUDGE_HOST`               | `127.0.0.1`               | Bind address.                                                                                                                                                                                      |
| `JUDGE_ALLOWED_HOSTS`      | `localhost,127.0.0.1,::1` | Host header names accepted (comma-separated); blocks DNS rebinding. Add the name the API uses, e.g. `judge`.                                                                                       |
| `JUDGE_INSTANCE_ID`        | random per process        | 1-32 lowercase letters/digits in container names. Set it stable per deployment so a restart removes this instance's leftovers.                                                                     |
| `JUDGE_PORT`               | `4100`                    | Bind port.                                                                                                                                                                                         |
| `JUDGE_SANDBOX`            | `docker`                  | `docker` or `local-unsafe` (see above).                                                                                                                                                            |
| `JUDGE_ALLOW_UNSAFE_LOCAL` | unset                     | Must be `1` for `JUDGE_SANDBOX=local-unsafe`.                                                                                                                                                      |
| `JUDGE_DOCKER_RUNTIME`     | unset                     | Passed as `docker run --runtime`, for example `runsc` for gVisor.                                                                                                                                  |
| `JUDGE_RUNNER_IMAGE`       | `tensordojo-runner:py312` | Runner image; pin a digest in production.                                                                                                                                                          |
| `JUDGE_MAX_TIME_MS`        | `30000`                   | Upper clamp for `limits.time_ms`.                                                                                                                                                                  |
| `JUDGE_MAX_MEMORY_MB`      | `512`                     | Upper clamp for `limits.memory_mb` (lower clamp is 64).                                                                                                                                            |
| `JUDGE_MAX_CONCURRENT`     | `4`                       | Sandbox runs at once.                                                                                                                                                                              |
| `JUDGE_MAX_QUEUE`          | `16`                      | Requests allowed to wait for a slot; more get `503 {"error":"busy"}` at once.                                                                                                                      |
| `JUDGE_STARTUP_GRACE_MS`   | `3000`                    | Added to the time limit for container start before the service kills a run. The function harness gives itself half of it for starting workers. Raise it under gVisor or on a loaded machine.       |

## Setup

```sh
cd apps/judge
python -m venv .venv
.venv/Scripts/python -m pip install -e ".[dev]"   # Windows
# .venv/bin/python -m pip install -e ".[dev]"     # Linux/macOS

pnpm --filter @tensordojo/judge build:runner      # builds tensordojo-runner:py312 (needs Docker and sh)
pnpm --filter @tensordojo/judge dev               # starts on 127.0.0.1:4100, JUDGE_ENV=development
```

`build:runner` runs `scripts/build-runner`, which works from Git Bash and Linux. Without Docker, develop against the unsafe backend:

```sh
JUDGE_SANDBOX=local-unsafe JUDGE_ALLOW_UNSAFE_LOCAL=1 pnpm --filter @tensordojo/judge dev
```

## Tests

```sh
pnpm --filter @tensordojo/judge test     # or: cd apps/judge && .venv/Scripts/python -m pytest
```

- Unit tests need no Docker: comparator, harness, request validation, auth, the busy queue, and the check that expected values never reach the user's sandbox. `tests/test_function_worker.py` covers the function harness's worker: the time budget against code that tampers with signals and clocks, crashed and corrupt workers, and what a case can reach in memory.
- `tests/test_service_integration.py` runs the real service on both backends. The Docker half, and all of `tests/test_docker_integration.py` (network, filesystem, memory, pids, non-root), skip with the reason when the daemon or the runner image is missing. Build the image first to run them. Set `JUDGE_REQUIRE_DOCKER=1` (CI does) to make them fail instead of skip. They use `JUDGE_RUNNER_IMAGE` when it is set, as `build:runner` does, so a branch can build and test its own image without replacing the shared tag.
- `tests/test_docker_sandbox.py` drives `DockerSandbox` through a fake `docker` on PATH: every isolation flag, user input only on stdin, kill on deadline, OOM, inspect failure, always removing the container.

## API

`GET /health` returns `{"ok": true, "docker": bool, "runner_image": bool, "sandbox": "docker" | "local-unsafe"}`.

`POST /execute` needs the header `X-Judge-Secret`. Body (max 2 MB; code and reference code max 64 KB each; 1 to 100 cases):

```json
{
  "language": "python",
  "code": "import numpy as np\ndef sigmoid(x):\n    return 1 / (1 + np.exp(-np.asarray(x)))\n",
  "function_name": "sigmoid",
  "cases": [{ "id": "test-1", "inputs": { "x": [0, 2] }, "expected": [0.5, 0.8808] }],
  "reference_code": "optional trusted solution, used for cases without expected",
  "tolerance": { "rtol": 1e-6, "atol": 1e-8 },
  "limits": { "time_ms": 10000, "memory_mb": 256 }
}
```

Response (always 200 once the request is valid, including `internal_error`):

```json
{
  "verdict": "accepted",
  "passed": 1,
  "total": 1,
  "runtime_ms": 3,
  "cases": [
    {
      "id": "test-1",
      "status": "passed",
      "actual": [0.5, 0.8808],
      "expected": [0.5, 0.8808],
      "stdout": "",
      "error": null,
      "runtime_ms": 3
    }
  ],
  "stderr": ""
}
```

Other statuses: `401 {"error":"unauthorized"}`, `413 {"error":"body_too_large"}`, `422 {"error":"invalid_request","detail":[...]}`, `503 {"error":"busy"}`. TypeScript types are in [`packages/shared/src/judge.ts`](../../packages/shared/src/judge.ts).

### Program requests

A program request carries `"kind": "program"` (a request without `kind` is a function request), the language, the code, cases of `stdin` and `expected_stdout`, a checker and per-case limits:

```json
{
  "kind": "program",
  "language": "cpp",
  "code": "#include <iostream>\nint main() { long long a, b; std::cin >> a >> b; std::cout << a + b << '\\n'; }\n",
  "cases": [{ "id": "test-1", "stdin": "1 2\n", "expected_stdout": "3\n" }],
  "checker": "tokens",
  "tolerance": { "rtol": 1e-6, "atol": 1e-8 },
  "limits": { "time_ms": 2000, "memory_mb": 256 }
}
```

The program harness (`judge/program_harness.py`) writes the code to a fresh directory, compiles C++ once with `g++ -O2 -std=c++17` (10 s, 448 MB of address space, at most a 16 MB binary; diagnostics capped at 10 KB with the work directory's path and unprintable characters removed) or checks Python's syntax with `compile()` in a child process (5 s, the same address space), then runs the program once per case as a child process: `python -I -B -X utf8 main.py` or the binary, the case's stdin on its stdin. Each run has the case's wall-time limit, an address-space limit of the case's memory (`RLIMIT_AS`), a stack limit of a quarter of it, at most 256 MB (deep recursion works, and threads still get their stacks), a CPU-time backstop, a 16 MB file-size limit and no core dumps; stdout is kept up to 320 KB (more kills the program), stderr up to 10 KB. A run stops after a case that hits its time or output limit. All cases share one time budget, charged with the programs' own run times and capped at `JUDGE_MAX_TIME_MS` and at 20 s (a submit makes two calls, which must both fit in the API's deadline).

User code never runs inside the program harness's process. Each child gets only its three pipes (no inherited descriptors, no nonce, no key). In Docker the harness is the container's PID 1, started directly with `--env TENSORDOJO_SANDBOX_INIT=1` and no `timeout` wrapper, because then:

- nothing else holds the container's stdout, and the harness is non-dumpable, so a child running as the same user cannot open `/proc/1/fd/1` or `/proc/1/mem`;
- the kernel drops SIGKILL and SIGSTOP sent to PID 1 from inside its namespace, so a child cannot freeze or kill the harness with a signal;
- the harness installs a small seccomp filter on itself, which every child inherits on top of Docker's profile. Running as the same user would otherwise be enough to set limits (`prlimit64`: a CPU limit can kill PID 1), a scheduling class, a priority or a CPU affinity on it. The filter refuses `prlimit64`, `sched_setscheduler`, `sched_setparam`, `sched_setattr`, `sched_setaffinity` and `setpriority` unless they name the caller as 0, so ordinary programs are unaffected; naming one's own pid or thread id is refused too. It knows x86_64 and arm64; on another machine the harness refuses to run. The time limits do not rest on it;
- after every case, and again before writing its report, it runs `kill(-1, SIGKILL)` and reaps everything, so a `setsid` grandchild cannot outlive its case, run during later cases or the report, or fill the pids limit with zombies. A timer thread stops it if the service dies mid-run; it installs no signal handler (SIGINT is ignored), so the kernel drops every signal sent to it from inside. It refuses to run, as an infrastructure error, if the flag is set but it is not PID 1, cannot make itself non-dumpable or cannot install the filter, and the service passes `--init=false` so a daemon default cannot insert an init.

The `kill(-1)` sweep needs both the flag and PID 1, so it never runs under `local-unsafe`. The report also carries an HMAC-SHA256 of its body, keyed with a random key the service sends on stdin and the harness never writes out; the service rejects a report without the right MAC, so a stolen nonce cannot forge one. Alternatives considered: `docker run --init` puts tini at PID 1, which runs as the same user and is dumpable, so it would hold the stdout pipe where a child could reach it. The service still treats the document exactly as it treats the function harness's: every field is validated and capped again, the per-case runtime is capped at the case's limit, `time_limit_exceeded` needs the measured wall time to reach the case's limit, an `ok` case must carry its stdout text and any other case none, and `expected_stdout` never enters the sandbox. Each case's `actual` is the program's stdout, `expected` the expected stdout, and `stdout` the program's stderr; top-level `stderr` carries only the compile error or the judge's notes.

**Timeouts in front of the API.** A program submit makes two judge calls whose budgets the API adds up (`submitBudgetMs`): each is up to 20 s of test time, 0.25 s of start-up per case, 12 s to compile C++ or 5.5 s to check Python syntax, and about 8 s of container and network slack. A C++ submit can therefore take up to about 100 s before it answers. Any reverse proxy, load balancer or client in front of the API must allow an idle request at least that long, or users will see a gateway timeout for a submission that is still being judged.

Program verdicts: `compile_error` (C++ diagnostics, or a Python syntax error), `time_limit_exceeded` (a case passed its limit), `memory_limit_exceeded` (a failed case reached 90% of its memory limit, or printed `MemoryError` or `std::bad_alloc`; or the container was OOM-killed), `runtime_error` (a non-zero exit or a signal, more than 320 KB of output, a corrupt report), then `wrong_answer` or `accepted` from the comparisons. Checkers: `exact` (equal after normalising line endings and trailing ASCII whitespace), `tokens` (equal tokens separated by ASCII whitespace), `float` (tokens; two numeric tokens match when `|a - e| <= atol + rtol * |e|`; two integers compare exactly as text, whatever their length, so `007` equals `7`; `nan` and `inf` are words). On `local-unsafe` there is no memory limit on Windows, and C++ needs `g++` on the PATH.

### Verdicts

| Verdict                 | When                                                                                                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `compile_error`         | syntax error, or the function is missing or not callable (message in `stderr`)                                                                                                     |
| `time_limit_exceeded`   | the run's total time budget was spent, or restarts used up the run's deadline: the service killed the run, or the harness reported it and the measured wall time reached the limit |
| `memory_limit_exceeded` | the container or the worker was OOM-killed (a worker killed by `SIGKILL`), or the code raised `MemoryError`                                                                        |
| `runtime_error`         | any case raised (including `SystemExit`), import-time failure, the worker exited or crashed, or a reply or the result report was corrupt                                           |
| `accepted`              | every case passed                                                                                                                                                                  |
| `wrong_answer`          | otherwise                                                                                                                                                                          |
| `internal_error`        | Docker or the image missing, a failing or non-finite `reference_code` result, a service bug. `stderr` is a generic message; details are only logged                                |

### Comparison

Same nesting required (ragged values like `[[0.8, 0.1], 1.2]` are compared item by item); numbers via `np.allclose(rtol, atol)`, ints and floats mix and `-0.0 == 0`, two ints compare exactly; bools and strings exact (`true` is not `1`); dicts need the same keys; `null` matches only `null`. Non-finite returns are encoded as `{"$float": "nan" | "inf" | "-inf"}` and never match. Numpy arrays and scalars become lists and numbers, tuples become lists, and a value with no JSON form (or a dict with non-string keys) is a case error.

Top-level `stderr` carries raw process output only for `compile_error` and load failures, when no case ran. Once any case has run it holds only the judge's own notes; whatever user code wrote to the process streams (for example via `sys.__stderr__` or `os.write`) is logged, never returned, because user code can copy into them the inputs it was given. Each case's `stdout` holds its stdout and stderr interleaved. Per-case `runtime_ms` is measured by the harness outside user code (forgeable only on `local-unsafe`) and capped at the time limit; the top-level `runtime_ms` is their sum capped at the measured wall time, or the wall time itself whenever there is no complete `ok` document (killed, exited, corrupt, compile or load failure).
