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
    res.writeHead(429, { "Content-Type": "application/json" });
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
};

let server: Server;

beforeAll(async () => {
  server = createServer((req, res) => routes[req.url ?? ""]?.(req, res));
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
});
