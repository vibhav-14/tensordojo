import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";

const WEB_ORIGIN = "http://localhost:3000";
const app = createApp({ webOrigin: WEB_ORIGIN });

describe("GET /api/health", () => {
  // Catches: health checks failing or returning a shape monitors cannot parse.
  it("returns 200 with the success envelope", async () => {
    const res = await app.request("/api/health");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "success", data: { ok: true } });
  });

  // Catches: the browser blocking credentialed calls from the web app.
  it("allows the web origin with credentials", async () => {
    const res = await app.request("/api/health", { headers: { Origin: WEB_ORIGIN } });

    expect(res.headers.get("access-control-allow-origin")).toBe(WEB_ORIGIN);
    expect(res.headers.get("access-control-allow-credentials")).toBe("true");
  });

  // Catches: any site being able to make credentialed calls to the API.
  it("does not allow other origins", async () => {
    const res = await app.request("/api/health", { headers: { Origin: "https://evil.example" } });

    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });
});

describe("unknown route", () => {
  // Catches: Hono's plain-text 404 leaking out instead of the error envelope.
  it("returns 404 with the NOT_FOUND error envelope", async () => {
    const res = await app.request("/api/does-not-exist");

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      status: "error",
      code: "NOT_FOUND",
      message: "Not found",
    });
  });
});
