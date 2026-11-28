import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchSessionUser } from "./session-shared";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubApi(data: unknown) {
  const fetchMock = vi.fn(async () => Response.json({ status: "success", data }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("fetchSessionUser", () => {
  // Catches: a server-side prefetch rendering every visitor as signed out because the cookie
  // was not forwarded, or a cached answer serving one visitor's identity to another.
  it("forwards the given cookie to /api/session without caching", async () => {
    const fetchMock = stubApi({ id: "u1" });

    const user = await fetchSessionUser({ cookie: "tensordojo.session_token=abc" });

    expect(user).toEqual({ id: "u1" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/api\/session$/);
    expect(init.cache).toBe("no-store");
    expect(new Headers(init.headers).get("cookie")).toBe("tensordojo.session_token=abc");
  });

  // Catches: visitors being reported as an error instead of simply signed out.
  it("returns null for a visitor", async () => {
    stubApi(null);

    expect(await fetchSessionUser()).toBeNull();
  });
});
