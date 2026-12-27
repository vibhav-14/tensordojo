// @vitest-environment node
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch } from "./api";

// A real HTTP server, so these tests exercise real fetch, real JSON parsing and real aborts.
type Handler = (req: IncomingMessage, res: ServerResponse) => void;
const routes: Record<string, Handler> = {
  "/ok": (_req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "success", data: { ok: true } }));
  },
  "/echo": (req, res) => {
    let body = "";
    req.on("data", (chunk: Buffer) => (body += chunk.toString()));
    req.on("end", () => {
      res.writeHead(201, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          status: "success",
          data: {
            method: req.method,
            contentType: req.headers["content-type"],
            body: JSON.parse(body),
          },
        }),
      );
    });
  },
  "/rate-limited": (_req, res) => {
    res.writeHead(429, { "Content-Type": "application/json", "Retry-After": "12" });
    res.end(JSON.stringify({ status: "error", code: "RATE_LIMITED", message: "Slow down" }));
  },
  "/crash": (_req, res) => {
    res.writeHead(500, { "Content-Type": "text/html" });
    res.end("<h1>Internal Server Error</h1>");
  },
  "/not-envelope": (_req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ hello: "world" }));
  },
  "/hang": () => {
    // Never responds; the client timeout must fire.
  },
  "/no-content": (_req, res) => {
    res.writeHead(204);
    res.end();
  },
  "/no-data": (_req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "success" }));
  },
};

let server: Server;
let hits: string[] = [];

beforeAll(async () => {
  delete process.env.API_URL;
  server = createServer((req, res) => {
    hits.push(req.url ?? "");
    routes[req.url ?? ""]?.(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  process.env.NEXT_PUBLIC_API_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

describe("apiFetch", () => {
  it("returns the data of a success envelope, not the envelope", async () => {
    await expect(apiFetch("/ok")).resolves.toEqual({ ok: true });
  });

  it("sends cookies cross-origin so the session reaches the API", async () => {
    const spy = vi.spyOn(globalThis, "fetch");
    try {
      await apiFetch("/ok");
      expect(spy.mock.calls[0]?.[1]).toMatchObject({ credentials: "include" });
    } finally {
      spy.mockRestore();
    }
  });

  it("sends the body as JSON with the method given", async () => {
    await expect(apiFetch("/echo", { method: "POST", body: { code: "x = 1" } })).resolves.toEqual({
      method: "POST",
      contentType: "application/json",
      body: { code: "x = 1" },
    });
  });

  it("turns an error envelope into ApiError with the server's status, code and message", async () => {
    const error = await caught(apiFetch("/rate-limited"));
    expect(error).toMatchObject({ status: 429, code: "RATE_LIMITED", message: "Slow down" });
  });

  // Catches: a 429 losing its Retry-After, so the workspace can only say "try again later".
  it("carries the Retry-After seconds on the ApiError", async () => {
    const error = await caught(apiFetch("/rate-limited"));
    expect(error).toMatchObject({ retryAfterSeconds: 12 });
    const other = await caught(apiFetch("/crash"));
    expect(other).toMatchObject({ retryAfterSeconds: null });
  });

  it("reports a non-JSON 500 as BAD_RESPONSE instead of a JSON parse crash", async () => {
    const error = await caught(apiFetch("/crash"));
    expect(error).toMatchObject({ status: 500, code: "BAD_RESPONSE" });
  });

  it("rejects JSON that is not an envelope", async () => {
    const error = await caught(apiFetch("/not-envelope"));
    expect(error).toMatchObject({ status: 200, code: "BAD_RESPONSE" });
  });

  it("aborts a hung request after the per-call timeout", async () => {
    const error = await caught(apiFetch("/hang", { timeoutMs: 100 }));
    expect(error).toMatchObject({ status: 0, code: "TIMEOUT" });
  });

  it("reports an unreachable API as NETWORK", async () => {
    const saved = process.env.NEXT_PUBLIC_API_URL;
    process.env.NEXT_PUBLIC_API_URL = "http://127.0.0.1:1";
    try {
      const error = await caught(apiFetch("/ok"));
      expect(error).toMatchObject({ status: 0, code: "NETWORK" });
    } finally {
      process.env.NEXT_PUBLIC_API_URL = saved;
    }
  });

  it.each([
    ["204 No Content", "/no-content"],
    ["a success envelope without data", "/no-data"],
  ])("returns undefined for %s", async (_name, path) => {
    await expect(apiFetch(path)).resolves.toBeUndefined();
  });

  it("does not send a request when the caller has already cancelled", async () => {
    hits = [];
    const controller = new AbortController();
    controller.abort(new DOMException("navigated away", "AbortError"));
    await expect(apiFetch("/ok", { signal: controller.signal })).rejects.toMatchObject({
      name: "AbortError",
    });
    expect(hits).toEqual([]);
  });

  it("rethrows a caller abort during the body read instead of calling it a bad response", async () => {
    // A response whose body only ends when the request is aborted, so the abort lands mid-read.
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      const signal = init?.signal;
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"status":"succ'));
          signal?.addEventListener("abort", () => controller.error(signal.reason));
        },
      });
      return new Response(stream, { status: 200 });
    });
    try {
      const controller = new AbortController();
      const pending = apiFetch("/ok", { signal: controller.signal });
      await new Promise((resolve) => setTimeout(resolve, 0));
      controller.abort(new DOMException("user cancelled", "AbortError"));
      await expect(pending).rejects.toMatchObject({
        name: "AbortError",
        message: "user cancelled",
      });
    } finally {
      spy.mockRestore();
    }
  });

  // Catches: a page that Next.js refuses to write as a file because its data is "no-store".
  it("passes fetch options through, but no cache setting while the site is built", async () => {
    const spy = vi.spyOn(globalThis, "fetch");
    try {
      await apiFetch("/ok", { cache: "no-store", keepalive: true });
      expect(spy.mock.calls[0]?.[1]).toMatchObject({ keepalive: true });
      expect(spy.mock.calls[0]?.[1]).not.toHaveProperty("cache");
      vi.stubGlobal("window", {});
      await apiFetch("/ok", { cache: "no-store" });
      expect(spy.mock.calls[1]?.[1]).toMatchObject({ cache: "no-store" });
    } finally {
      vi.unstubAllGlobals();
      spy.mockRestore();
    }
  });

  it("uses the server-side API_URL when running outside the browser", async () => {
    const savedPublic = process.env.NEXT_PUBLIC_API_URL;
    process.env.API_URL = savedPublic;
    process.env.NEXT_PUBLIC_API_URL = "http://127.0.0.1:1";
    try {
      await expect(apiFetch("/ok")).resolves.toEqual({ ok: true });
    } finally {
      process.env.NEXT_PUBLIC_API_URL = savedPublic;
      delete process.env.API_URL;
    }
  });
});
