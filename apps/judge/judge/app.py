"""HTTP surface: GET /health and POST /execute."""

from __future__ import annotations

import asyncio
import hmac
import logging
from collections.abc import AsyncIterator, Callable
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from typing import TypeVar

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware
from pydantic import ValidationError

from judge import executor
from judge.config import Settings
from judge.models import MAX_BODY_BYTES, ExecuteRequest
from judge.sandbox import Sandbox, make_sandbox

log = logging.getLogger(__name__)

T = TypeVar("T")


class Busy(Exception):
    """More requests are waiting for a sandbox slot than the queue allows."""


class Gate:
    """Runs at most `max_concurrent` jobs in worker threads, with a bounded wait queue.

    A slot is released only when its worker thread finishes, not when the
    awaiting request is cancelled, so a disconnected client can never push the
    number of live sandboxes above the limit.
    """

    def __init__(self, max_concurrent: int, max_queue: int) -> None:
        self._slots = asyncio.Semaphore(max_concurrent)
        self._max_queue = max_queue
        self._waiting = 0
        self._pool = ThreadPoolExecutor(max_workers=max_concurrent, thread_name_prefix="judge-run")

    async def run(self, job: Callable[[], T]) -> T:
        if self._slots.locked() and self._waiting >= self._max_queue:
            raise Busy()
        self._waiting += 1
        try:
            await self._slots.acquire()
        finally:
            self._waiting -= 1
        loop = asyncio.get_running_loop()
        future = self._pool.submit(job)
        def release(_: object) -> None:
            try:
                loop.call_soon_threadsafe(self._slots.release)
            except RuntimeError:
                pass  # the loop already closed during shutdown

        future.add_done_callback(release)
        return await asyncio.wrap_future(future)

    def shutdown(self) -> None:
        # Waits for running jobs, so their containers are removed before exit.
        self._pool.shutdown(wait=True, cancel_futures=True)


def _error(status: int, error: str, **extra: object) -> JSONResponse:
    return JSONResponse({"error": error, **extra}, status_code=status)


async def _read_body(request: Request) -> bytes | None:
    """The request body, or None if it is larger than MAX_BODY_BYTES."""
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > MAX_BODY_BYTES:
        return None
    body = bytearray()
    async for chunk in request.stream():
        body += chunk
        if len(body) > MAX_BODY_BYTES:
            return None
    return bytes(body)


def create_app(settings: Settings, sandbox: Sandbox | None = None) -> FastAPI:
    sandbox = sandbox or make_sandbox(settings)
    gate = Gate(settings.max_concurrent, settings.max_queue)
    secret = settings.secret.encode()

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        await asyncio.to_thread(sandbox.sweep)
        yield
        gate.shutdown()

    app = FastAPI(title="TensorDojo judge", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    # Rejects DNS-rebinding requests: a browser page whose name resolves to 127.0.0.1.
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=list(settings.allowed_hosts))

    @app.get("/health")
    async def health() -> dict[str, bool | str]:
        docker_ok, image_ok = await asyncio.to_thread(sandbox.health)
        return {"ok": True, "docker": docker_ok, "runner_image": image_ok, "sandbox": settings.sandbox}

    @app.post("/execute")
    async def execute(request: Request) -> JSONResponse:
        given = request.headers.get("x-judge-secret", "").encode()
        if not hmac.compare_digest(given, secret):
            return _error(401, "unauthorized")
        body = await _read_body(request)
        if body is None:
            return _error(413, "body_too_large", limit_bytes=MAX_BODY_BYTES)
        try:
            parsed = ExecuteRequest.model_validate_json(body)
        except ValidationError as exc:
            return _error(422, "invalid_request",
                          detail=exc.errors(include_url=False, include_input=False, include_context=False))
        try:
            response = await gate.run(lambda: executor.execute(parsed, sandbox, settings))
        except Busy:
            return _error(503, "busy")
        return JSONResponse(response.model_dump(mode="json"))

    return app
