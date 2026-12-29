import { describe, expect, it, vi } from "vitest";
import { type Env, handle, MAX_BODY_BYTES, visitorKey } from "./handle.js";

const SITE = "https://dojo.example";
const VISITOR = "203.0.113.7";

function edge(answer: () => Response | Promise<Response> = () => Response.json({ ok: true })) {
  const keys: string[] = [];
  const state = { allowed: true };
  const env: Env = {
    API_ORIGIN: "https://api.internal.example",
    ORIGIN_SECRET: "the-secret",
    RATE_LIMIT: {
      limit: async ({ key }) => {
        keys.push(key);
        return { success: state.allowed };
      },
    },
  };
  const send = vi.fn<typeof fetch>(async () => answer());
  const ask = (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set("cf-connecting-ip", VISITOR);
    return handle(new Request(SITE + path, { ...init, headers }), env, send);
  };
  return { ask, send, keys, state };
}

describe("the edge Worker", () => {
  // Catches: a query, body, cookie or answer lost on the way.
  it("passes a request on and the answer back", async () => {
    const { ask, send } = edge(
      () =>
        new Response("{}", {
          status: 201,
          headers: [
            ["Set-Cookie", "session=new"],
            ["Set-Cookie", "signed_in=1"],
          ],
        }),
    );
    const res = await ask("/api/problems/a%2Fb?tag=x&tag=y", {
      method: "POST",
      body: '{"code":1}',
      headers: { Cookie: "session=old", Origin: SITE },
      duplex: "half",
    } as RequestInit);
    expect(res.status).toBe(201);
    expect(res.headers.getSetCookie()).toEqual(["session=new", "signed_in=1"]);

    const [url, init] = send.mock.calls[0]!;
    expect(String(url)).toBe("https://api.internal.example/api/problems/a%2Fb?tag=x&tag=y");
    expect(init).toMatchObject({ method: "POST", redirect: "manual" });
    expect(await new Response(init!.body).text()).toBe('{"code":1}');
    const headers = new Headers(init!.headers);
    expect(headers.get("cookie")).toBe("session=old");
    expect(headers.get("origin")).toBe(SITE);
  });

  // Catches: a visitor choosing the address that sign-in limits count, or guessing at the secret.
  it("says itself who is asking and that it came this way", async () => {
    const { ask, send, keys } = edge();
    await ask("/api/session", {
      headers: {
        "x-client-ip": "10.0.0.1",
        "x-forwarded-for": "10.0.0.1",
        "x-real-ip": "10.0.0.1",
        "x-origin-secret": "guess",
      },
    });
    const headers = new Headers(send.mock.calls[0]![1]!.headers);
    expect(headers.get("x-client-ip")).toBe(VISITOR);
    expect(headers.get("x-origin-secret")).toBe("the-secret");
    expect(headers.has("x-forwarded-for")).toBe(false);
    expect(headers.has("x-real-ip")).toBe(false);
    expect(keys).toEqual([VISITOR]);
  });

  // Catches: one home connection counting as many visitors, or two networks as one.
  it.each([
    ["203.0.113.7", "203.0.113.7"],
    ["2001:db8:1:2:aaaa:bbbb:cccc:dddd", "2001:db8:1:2::/64"],
    ["2001:db8:1:2::1", "2001:db8:1:2::/64"],
    ["2001:db8::1", "2001:db8:0:0::/64"],
    ["::1", "0:0:0:0::/64"],
  ])("counts %s as %s", (ip, key) => {
    expect(visitorKey(ip)).toBe(key);
  });

  // Catches: a flood reaching the API and the database.
  it("refuses too many and too large requests by itself", async () => {
    const { ask, send, state } = edge();
    const large = await ask("/api/x", {
      method: "POST",
      body: "x",
      headers: { "content-length": String(MAX_BODY_BYTES + 1) },
    });
    expect(large.status).toBe(413);
    state.allowed = false;
    const limited = await ask("/api/x");
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("30");
    expect(await limited.json()).toMatchObject({ status: "error", code: "RATE_LIMITED" });
    expect(send).not.toHaveBeenCalled();
  });

  // Catches: the site getting a host's HTML page, or nothing, where it expects JSON.
  it.each([
    ["does not answer", () => Promise.reject(new Error("connection refused"))],
    ["has no copy running", () => new Response("<h1>Service Unavailable</h1>", { status: 503 })],
    ["has only busy copies", () => new Response("Rate exceeded.", { status: 429 })],
  ])("answers 'try again shortly' when the API %s", async (_, answer) => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await edge(answer).ask("/api/session");
    logged.mockRestore();
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("30");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ status: "error", code: "UNAVAILABLE" });
  });

  // Catches: following a sign-in redirect here, with the secret, instead of in the browser.
  it("hands a redirect to the browser", async () => {
    const to = "https://accounts.example/";
    const res = await edge(
      () => new Response(null, { status: 302, headers: { Location: to } }),
    ).ask("/api/auth/callback/google");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(to);
  });

  it("leaves the API's own errors as they are", async () => {
    const error = { status: "error", code: "INTERNAL", message: "x" };
    const res = await edge(() => Response.json(error, { status: 500 })).ask("/api/x");
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual(error);
  });

  it("serves nothing but the API", async () => {
    const { ask, send } = edge();
    expect((await ask("/problems")).status).toBe(404);
    expect((await ask("/api")).status).toBe(404);
    expect(send).not.toHaveBeenCalled();
  });
});
