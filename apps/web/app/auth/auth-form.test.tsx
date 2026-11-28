import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthForm } from "./auth-form";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

// better-auth's client keeps the fetch it finds at import, so route it through a stub
// installed before any module loads; each test sets `api.fetch`.
const api = vi.hoisted(() => {
  const state = { fetch: (() => Promise.reject(new Error("no fake API"))) as typeof fetch };
  globalThis.fetch = (...args) => state.fetch(...args);
  return state;
});

type Handler = (body: Record<string, unknown>) => Response;

/** Answers like the API: auth-config, the session probe, and the given auth endpoints. */
function fakeApi(
  routes: Record<string, Handler>,
  { google = false, session = null as Record<string, unknown> | null } = {},
) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const { pathname } = new URL(request.url);
    if (pathname === "/api/auth-config")
      return Response.json({ status: "success", data: { google } });
    if (pathname === "/api/session") return Response.json({ status: "success", data: session });
    const handler = routes[pathname];
    if (handler) return handler(request.method === "POST" ? await request.json() : {});
    return Response.json({ message: "Not found" }, { status: 404 });
  });
  api.fetch = fetchMock;
  return fetchMock;
}

function authCalls(fetchMock: ReturnType<typeof fakeApi>) {
  return fetchMock.mock.calls.filter(([input]) => new Request(input).url.includes("/api/auth/"));
}

function renderForm(mode: "signin" | "signup", redirectTo = "/problems") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AuthForm mode={mode} redirectTo={redirectTo} />
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  router.replace.mockReset();
});

describe("AuthForm", () => {
  // Catches: an invalid form being sent anyway, errors only shown in colour, or screen
  // reader users not being told what went wrong.
  it("flags every invalid field, focuses the summary and sends nothing", async () => {
    const user = userEvent.setup();
    const fetchMock = fakeApi({});
    renderForm("signup");

    await user.type(screen.getByLabelText("Email"), "not-an-email");
    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByRole("group", { name: "Check the highlighted fields" })).toHaveFocus();
    for (const label of ["Name", "Email", "Password"]) {
      const input = screen.getByLabelText(label);
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAccessibleDescription(/./);
    }
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      "Use at least 8 characters.",
    );
    expect(authCalls(fetchMock)).toEqual([]);
  });

  // Catches: a failed sign-in failing silently, or exposing better-auth's raw wording.
  it("shows a wrong-password error from the server in the focused summary", async () => {
    const user = userEvent.setup();
    fakeApi({
      "/api/auth/sign-in/email": () =>
        Response.json(
          { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" },
          { status: 401 },
        ),
    });
    renderForm("signin");

    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("group", {
        name: "That email and password do not match an account.",
      }),
    ).toHaveFocus();
    expect(router.replace).not.toHaveBeenCalled();
  });

  // Catches: sign-up not sending the name, or not landing on the page the visitor came from.
  it("creates the account and goes to the redirect target", async () => {
    const user = userEvent.setup();
    const signUp = vi.fn(() => Response.json({ token: "t", user: { id: "u1" } }));
    fakeApi({ "/api/auth/sign-up/email": signUp });
    renderForm("signup", "/problems/softmax");

    await user.type(screen.getByLabelText("Name"), "Ada Learner");
    await user.type(screen.getByLabelText("Email"), " ada@example.com ");
    await user.type(screen.getByLabelText("Password"), "correct horse battery");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith("/problems/softmax"));
    expect(signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Ada Learner",
        email: "ada@example.com",
        password: "correct horse battery",
      }),
    );
  });

  // Catches: a signed-in visitor (e.g. following an old "sign in" link) being asked to sign
  // in again instead of continuing to where the link was going.
  it("sends a visitor who is already signed in to the redirect target", async () => {
    fakeApi({}, { session: { id: "u1", email: "ada@example.com", name: "Ada" } });

    renderForm("signin", "/problems/softmax");

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith("/problems/softmax"));
  });

  // Catches: an offline visitor seeing a spinner forever, or a misleading "wrong password".
  it("says the server cannot be reached when the request fails", async () => {
    const user = userEvent.setup();
    fakeApi({});
    const reachable = api.fetch;
    api.fetch = async (input, init) => {
      if (new Request(input, init).url.includes("/api/auth/"))
        throw new TypeError("Failed to fetch");
      return reachable(input, init);
    };
    renderForm("signin");

    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse battery");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("group", { name: /can.t reach the server/i })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  // Catches: lists fetched while signed out (no solved ticks) being shown after signing in.
  it("marks cached problem lists stale after signing in", async () => {
    const user = userEvent.setup();
    fakeApi({ "/api/auth/sign-in/email": () => Response.json({ token: "t", user: { id: "u1" } }) });
    const client = renderForm("signin");
    client.setQueryData(["problems", "list", ""], { items: [] });

    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse battery");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(client.getQueryState(["problems", "list", ""])?.isInvalidated).toBe(true);
  });

  // Catches: a Google button that cannot work being offered, or a configured one hidden.
  it.each([true, false])("shows Continue with Google only when configured (%s)", async (google) => {
    fakeApi({}, { google });
    const client = renderForm("signin");

    await vi.waitFor(() => expect(client.getQueryState(["auth-config"])?.status).toBe("success"));
    const button = screen.queryByRole("button", { name: "Continue with Google" });
    expect(button !== null).toBe(google);
  });
});
