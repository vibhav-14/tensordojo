# TensorDojo judge

An internal HTTP service that grades submissions. The API sends it a user's Python function and a list of test cases. The judge runs the function against every case in a sandbox, compares results outside the sandbox, and returns a verdict.

It runs untrusted code by design. Read the threat model before you deploy it.

## How a submission is judged

1. The API calls `POST /execute` with the user's code, the function name, the cases and limits.
2. Cases without an `expected` value are first run against the trusted `reference_code`, in a separate sandbox run, to compute it.
3. The user's code runs in a fresh sandbox. A harness inside it calls the function once per case with the inputs as keyword arguments and writes a single result document framed by a per-run random nonce.
4. The service compares each result with the expected value (numpy `allclose` for numbers) and decides the verdict.

`expected` values and `reference_code` never enter the sandbox that runs user code. Comparison always happens in the service, so tampering with the harness from inside cannot make a wrong value pass. Everything else the harness reports is the user's word: code can read every case's inputs and the nonce from memory, patch the harness or forge its whole result document, choosing per-case runtimes, statuses, error types and the document status. The service bounds or checks each of those (below), and a caller that hides some inputs must never show anything from a run that held them except what it has decided to accept as a channel.

## Threat model

### What the Docker sandbox defends against

Each run gets a new container from `tensordojo-runner:py312` (Python 3.12, numpy, the harness, a non-root user, nothing else), launched with:

| Flag                                                     | Stops                                                                       |
| -------------------------------------------------------- | --------------------------------------------------------------------------- |
| `--network none`, `--ipc none`                           | network access: exfiltration, calling internal services, downloads          |
| `--read-only`, `--tmpfs /tmp:...,noexec,size=16m`        | changing the image, filling the disk, running dropped binaries              |
| `--memory N --memory-swap N`                             | exhausting host memory (the container is OOM-killed instead)                |
| `--pids-limit 64`, `--cpus 1`                            | fork and thread bombs, hogging every CPU                                    |
| `--cap-drop ALL`, `no-new-privileges`, `--user`          | root inside the container, setuid escalation                                |
| `--ulimit nofile=256`, `--log-driver none`               | file-descriptor exhaustion, container logs filling the host disk            |
| no mounts, no `-e`, `--pull never`                       | reading host files or service secrets, pulling an unexpected image          |
| service deadline + `docker kill`, `timeout` in-container | runaway code; the in-container `timeout` still stops it if the service dies |

Every container has a unique `tensordojo-run-<instance>-*` name and is always removed with `docker rm -f`, also on timeouts, OOM kills and request cancellation. The service reads at most 2 MB from a container and treats everything it reads as hostile: user code can write a forged result document, so every field is validated and the caps (10 KB per case stdout and error, 256 KB per return value, 10 KB stderr) are applied again in the service. A corrupt document from user code is that user's `runtime_error`, and so is one whose case statuses the harness cannot produce (a `not_run` case before a case that ran, a run that stops after a case that did not fail, or a compile/load failure that also reports case results). Comparison never happens in the container, and expected values never enter it.

### What it does not defend against

- **Kernel exploits.** Containers share the host kernel. A kernel or container-runtime escape gives the attacker the host. For untrusted users in production, run with gVisor: install `runsc` and set `JUDGE_DOCKER_RUNTIME=runsc`, or put the judge on a dedicated VM.
- **The Docker daemon is root-equivalent.** Whoever can call `/execute` with the secret can make the judge start containers. Treat `JUDGE_SECRET` like a database password and keep the port private (it binds `127.0.0.1` by default).
- **Do not share a host with the database or other services.** If the sandbox is ever escaped, everything on that host (database files, `.env` secrets, other containers) is exposed. Run the judge on its own machine or VM with nothing worth stealing and no credentials beyond its own secret.
- **Side channels and resource timing.** Users can measure CPU time and see other load on the host. Results are not constant-time.
- **CPU-heavy denial of service** is bounded per run (one CPU, time limit) and per service (`JUDGE_MAX_CONCURRENT`, `JUDGE_MAX_QUEUE`), not per user. Rate limiting belongs in the API.
- **Hard crashes of the service.** If the judge process is SIGKILLed mid-run, the in-container `timeout` stops the workload, but the stopped container stays until the next start of the same instance sweeps it, which needs a stable `JUDGE_INSTANCE_ID`. Otherwise clean up with `docker ps -a --filter name=tensordojo-run- -q | xargs docker rm -f`.
- **Fork bombs under memory pressure.** 64 forked interpreters overrun a 256 MB limit and the kernel's reclaim thrash slows the container's kill: measured 25 to 42 s on Docker Desktop before the request returned (5.7 s at 512 MB). The bomb stays contained; only the request is slow. A seccomp profile that denies process creation would fix it.

### `local-unsafe` backend: development only

`JUDGE_SANDBOX=local-unsafe` runs the same harness, payload, deadline, output caps and nonce framing in a plain subprocess, with **no isolation at all**. Submissions can read and write any file, use the network and start processes as the user running the judge. There is no memory limit. The child gets an empty working directory and a minimal environment, but same-user code can still read the judge's own environment (for example `/proc/<ppid>/environ` on Linux), so any secret the judge holds is readable. Everything the run starts is killed when it ends (a Job Object on Windows, a process group on POSIX, which `setsid` escapes). It only exists so the service can be developed and tested on a machine without Docker.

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
| `JUDGE_STARTUP_GRACE_MS`   | `3000`                    | Added to the time limit for container start before the service kills a run. Raise it under gVisor.                                                                                                 |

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

- Unit tests need no Docker: comparator, harness, request validation, auth, the busy queue, and the check that expected values never reach the user's sandbox.
- `tests/test_service_integration.py` runs the real service on both backends. The Docker half, and all of `tests/test_docker_integration.py` (network, filesystem, memory, pids, non-root), skip with the reason when the daemon or the runner image is missing. Build the image first to run them. Set `JUDGE_REQUIRE_DOCKER=1` (CI does) to make them fail instead of skip.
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

### Verdicts

| Verdict                 | When                                                                                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `compile_error`         | syntax error, or the function is missing or not callable (message in `stderr`)                                                                      |
| `time_limit_exceeded`   | the run's total time budget was spent: the service killed the run, or the harness reported it and the measured wall time reached the limit          |
| `memory_limit_exceeded` | the container was OOM-killed, or the code raised `MemoryError`                                                                                      |
| `runtime_error`         | any case raised (including `SystemExit`), import-time failure, the process exited early, or it corrupted its result report                          |
| `accepted`              | every case passed                                                                                                                                   |
| `wrong_answer`          | otherwise                                                                                                                                           |
| `internal_error`        | Docker or the image missing, a failing or non-finite `reference_code` result, a service bug. `stderr` is a generic message; details are only logged |

### Comparison

Same nesting required (ragged values like `[[0.8, 0.1], 1.2]` are compared item by item); numbers via `np.allclose(rtol, atol)`, ints and floats mix and `-0.0 == 0`, two ints compare exactly; bools and strings exact (`true` is not `1`); dicts need the same keys; `null` matches only `null`. Non-finite returns are encoded as `{"$float": "nan" | "inf" | "-inf"}` and never match. Numpy arrays and scalars become lists and numbers, tuples become lists, and a value with no JSON form (or a dict with non-string keys) is a case error.

Top-level `stderr` carries raw process output only for `compile_error` and load failures, when no case ran. Once any case has run it holds only the judge's own notes; whatever user code wrote to the process streams (for example via `sys.__stderr__` or `os.write`) is logged, never returned, because user code can read every case's inputs from memory. Each case's `stdout` holds its stdout and stderr interleaved. Per-case `runtime_ms` is reported by the harness (so forgeable) and capped at the time limit; the top-level `runtime_ms` is their sum capped at the measured wall time, or the wall time itself whenever there is no complete `ok` document (killed, exited, corrupt, compile or load failure).
