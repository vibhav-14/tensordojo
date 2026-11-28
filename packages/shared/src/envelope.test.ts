import { describe, expect, it } from "vitest";
import { ERROR_CODES, fail, ok } from "./index.js";

describe("ok", () => {
  // Catches: clients reading `data` get a different shape or a non-JSON body.
  it("returns a 200 JSON response with the success envelope", async () => {
    const res = ok({ ok: true });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/^application\/json/);
    expect(await res.json()).toEqual({ status: "success", data: { ok: true } });
  });

  // Catches: a created-resource handler silently answering 200.
  it("uses the given HTTP status", () => {
    expect(ok({ id: 1 }, 201).status).toBe(201);
  });
});

describe("fail", () => {
  // Catches: clients unable to branch on `code`, or errors sent with a 2xx status.
  it("returns the error envelope with the given code and HTTP status", async () => {
    const res = fail("Sign in first", "AUTH_REQUIRED", 401);

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({
      status: "error",
      code: "AUTH_REQUIRED",
      message: "Sign in first",
    });
  });
});

describe("ERROR_CODES", () => {
  // Catches: a code renamed or dropped on the server while clients still branch on it.
  it("lists the seven codes clients can branch on", () => {
    expect([...ERROR_CODES].sort()).toEqual([
      "AUTH_REQUIRED",
      "INTERNAL",
      "NOT_FOUND",
      "PRO_REQUIRED",
      "RATE_LIMITED",
      "UNAVAILABLE",
      "VALIDATION",
    ]);
  });
});
