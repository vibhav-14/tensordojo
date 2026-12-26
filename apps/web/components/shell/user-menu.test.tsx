import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import type { SessionUser } from "@/lib/session";
import { UserMenu } from "./user-menu";

const navigation = vi.hoisted(() => ({ pathname: "/", refresh: vi.fn() }));
// better-auth's client keeps the fetch it finds at import, so route it through a stub
// installed before any module loads; each test sets `api.fetch`.
const api = vi.hoisted(() => {
  const state = { fetch: (() => Promise.reject(new Error("no fake API"))) as typeof fetch };
  globalThis.fetch = (...args) => state.fetch(...args);
  return state;
});
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ refresh: navigation.refresh }),
}));

const ADA: SessionUser = {
  id: "u1",
  email: "ada@example.com",
  name: "Ada Learner",
  username: null,
  plan: "free",
};

/** A stand-in for the API: answers the session probe and sign-out like the real routes. */
function fakeApi(initial: SessionUser | null) {
  let current = initial;
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = init?.method ?? (input instanceof Request ? input.method : "GET");
    if (url.pathname === "/api/session") {
      return Response.json({ status: "success", data: current });
    }
    if (url.pathname === "/api/auth/sign-out" && method === "POST") {
      current = null;
      return Response.json({ success: true });
    }
    return Response.json(
      { status: "error", code: "NOT_FOUND", message: "Not found" },
      { status: 404 },
    );
  });
  api.fetch = fetchMock;
  return fetchMock;
}

function renderMenu() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <UserMenu />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  navigation.pathname = "/";
});

describe("UserMenu", () => {
  // Catches: visitors losing their place, i.e. signing in from a problem and landing elsewhere.
  it.each([
    { pathname: "/problems/softmax", href: "/auth?redirect=%2Fproblems%2Fsoftmax" },
    { pathname: "/", href: "/auth" },
    { pathname: "/auth", href: "/auth" },
  ])("links a visitor on $pathname to $href", async ({ pathname, href }) => {
    navigation.pathname = pathname;
    fakeApi(null);

    renderMenu();

    expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute("href", href);
  });

  // Catches: the header staying in a loading state, or blank, when the API is down.
  it("shows the sign-in link when the API cannot be reached", async () => {
    api.fetch = async () => {
      throw new TypeError("Failed to fetch");
    };

    renderMenu();

    expect(await screen.findByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });

  // Catches: sign-out leaving the header (and every other session consumer) signed in.
  it("shows the signed-in user and signs out in place", async () => {
    const user = userEvent.setup();
    const fetchMock = fakeApi(ADA);
    renderMenu();

    await user.click(await screen.findByRole("button", { name: "Account menu for Ada Learner" }));
    expect(screen.getByText("ada@example.com")).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));

    expect(await screen.findByRole("link", { name: "Sign in" })).toBeInTheDocument();
    const signOutCall = fetchMock.mock.calls.find(([input]) =>
      String(input instanceof Request ? input.url : input).endsWith("/api/auth/sign-out"),
    );
    expect(signOutCall).toBeDefined();
  });

  // Catches: the next person at a shared computer seeing the previous user's data (solved ticks,
  // submissions) after they signed out, whether the browser cached it or the server rendered it.
  it("drops every cached query and server-rendered part on sign-out", async () => {
    const user = userEvent.setup();
    fakeApi(ADA);
    const client = renderMenu();
    client.setQueryData(["problems", "list", ""], { items: [{ slug: "softmax", solved: true }] });

    await user.click(await screen.findByRole("button", { name: "Account menu for Ada Learner" }));
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));

    expect(await screen.findByRole("link", { name: "Sign in" })).toBeInTheDocument();
    expect(client.getQueryData(["problems", "list", ""])).toBeUndefined();
    expect(navigation.refresh).toHaveBeenCalled();
  });

  // Catches: a failed sign-out (network down) silently leaving the visitor signed in.
  it("tells the visitor when sign-out cannot reach the server", async () => {
    const user = userEvent.setup();
    fakeApi(ADA);
    const reachable = api.fetch;
    api.fetch = async (input, init) => {
      if (String(input instanceof Request ? input.url : input).includes("/sign-out")) {
        throw new TypeError("Failed to fetch");
      }
      return reachable(input, init);
    };
    renderMenu();

    await user.click(await screen.findByRole("button", { name: "Account menu for Ada Learner" }));
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));

    expect(await screen.findByText("Could not sign out")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Account menu for Ada Learner" }),
    ).toBeInTheDocument();
  });
});
