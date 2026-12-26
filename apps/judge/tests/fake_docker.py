"""A stand-in `docker` CLI for exercising DockerSandbox without a daemon.

Records every invocation in $FAKE_DOCKER_DIR/calls.jsonl. $FAKE_DOCKER_MODE
picks how `docker run` behaves: ok, hang (until `docker kill`), oom,
inspect_fail (the daemon answers with an error), hang_inspect_fail (both), hang_uncreated (hangs
before the container exists). Container state lives in <name>.state files.
"""

import hashlib
import hmac
import json
import os
import sys
import time
from pathlib import Path

STATE_DIR = Path(os.environ["FAKE_DOCKER_DIR"])
MODE = os.environ.get("FAKE_DOCKER_MODE", "ok")
STARTED = "2026-01-01T00:00:00Z"


def record(args, stdin=b""):
    with open(STATE_DIR / "calls.jsonl", "a", encoding="utf-8") as fh:
        fh.write(json.dumps({"argv": args, "stdin": stdin.decode("utf-8", "replace")}) + "\n")


def write_state(name, **state):
    (STATE_DIR / f"{name}.state").write_text(json.dumps({"StartedAt": STARTED, "Error": "", "ExitCode": 0,
                                                         "OOMKilled": False, **state}))


def run(args):
    name = args[args.index("--name") + 1]
    payload = sys.stdin.buffer.read()
    record(args, payload)
    if MODE.startswith("hang"):
        if MODE != "hang_uncreated":
            write_state(name, ExitCode=137)
        while not (STATE_DIR / f"{name}.killed").exists():
            time.sleep(0.05)
        return 137
    if MODE == "oom":
        write_state(name, ExitCode=137, OOMKilled=True)
        return 137
    request = json.loads(payload)
    cases = [{"id": c["id"], "status": "ok", "actual": 1, "stdout": "", "error": None, "error_type": None,
              "runtime_ms": 1} for c in request["cases"]]
    doc = json.dumps({"status": "ok", "error": None, "error_type": None, "cases": cases})
    nonce = request["nonce"]
    # Signed as the harnesses sign their reports (program_harness.frame_mac).
    mac = hmac.new(request["key"].encode(), doc.encode(), hashlib.sha256).hexdigest()
    # Bytes, so Windows does not turn the newlines around the MAC into CRLF.
    sys.stdout.buffer.write(f"\n<<<TENSORDOJO-RESULT {nonce}>>>\n{doc}\n{mac}\n<<<TENSORDOJO-END {nonce}>>>\n".encode())
    write_state(name)
    return 0


def main():
    args = sys.argv[1:]
    if args[0] == "run":
        return run(args)
    record(args)
    if args[0] == "kill":
        (STATE_DIR / f"{args[-1]}.killed").touch()
        return 0
    if args[0] == "inspect":
        if MODE.endswith("inspect_fail"):
            sys.stderr.write("Error response from daemon: context deadline exceeded\n")
            return 1
        state = STATE_DIR / f"{args[-1]}.state"
        if not state.exists():
            sys.stderr.write(f"Error: No such container: {args[-1]}\n")
            return 1
        sys.stdout.write(state.read_text())
        return 0
    if args[0] == "ps":
        listing = STATE_DIR / "ps.txt"
        sys.stdout.write(listing.read_text() if listing.exists() else "")
        return 0
    if args[0] == "version":
        sys.stdout.write("29.0.0\n")
        return 0
    return 0  # rm, image inspect


if __name__ == "__main__":
    sys.exit(main())
