"""local-unsafe cleanup: nothing user code starts may outlive the run."""

from __future__ import annotations

import os
import time

from judge.executor import execute
from judge.models import FunctionExecuteRequest

SPAWN_AND_RETURN = """
import subprocess, sys
def f():
    child = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])
    return child.pid
"""


def _alive(pid: int) -> bool:
    if os.name == "nt":
        import ctypes

        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel32.OpenProcess.restype = ctypes.c_void_p
        handle = kernel32.OpenProcess(0x00100000, False, pid)  # SYNCHRONIZE
        if not handle:
            return False
        try:
            return kernel32.WaitForSingleObject(ctypes.c_void_p(handle), 0) != 0  # WAIT_OBJECT_0: exited
        finally:
            kernel32.CloseHandle(ctypes.c_void_p(handle))
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    return True


def test_processes_started_by_user_code_die_with_the_run(local_sandbox, settings):
    # Catches: a grandchild that outlives a normally finishing harness, which
    # keeps running on the developer's machine and holds the output pipe open
    # so the request blocks for the drain timeout.
    request = FunctionExecuteRequest.model_validate({"language": "python", "code": SPAWN_AND_RETURN, "function_name": "f",
                                             "cases": [{"id": "c1", "inputs": {}, "expected": 0}]})
    start = time.monotonic()
    response = execute(request, local_sandbox, settings)
    elapsed = time.monotonic() - start
    pid = response.cases[0].actual
    assert isinstance(pid, int), response
    deadline = time.monotonic() + 5
    while _alive(pid) and time.monotonic() < deadline:
        time.sleep(0.05)
    assert not _alive(pid)
    assert elapsed < 10
