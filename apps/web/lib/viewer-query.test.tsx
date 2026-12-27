import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider, queryOptions } from "@tanstack/react-query";
import { act, render, renderHook, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { SIGNED_IN_COOKIE } from "@tensordojo/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ForgetOnSignOut, SESSION_QUERY_KEY, useAfterSignIn, useSession } from "./session";
import { signedInMayHaveChanged } from "./signed-in";
import { useViewerQuery } from "./viewer-query";

const forget = () => {
  document.cookie = `${SIGNED_IN_COOKIE}=; path=/; max-age=0`;
};

/** What /api/session answers: a value, or a failure. */
let session: () => Promise<Response>;
const signedIn = (id: string | null) => async () =>
  Response.json({ status: "success", data: id === null ? null : { id } });
const down = () => Promise.reject(new TypeError("fetch failed"));

/** Every copy asked for, by its viewer, and how it answers. */
let asked: (string | null)[] = [];
let answer: (viewerId: string | null) => Promise<string>;
const greetingQuery = (viewerId: string | null) =>
  queryOptions({
    queryKey: ["greeting", viewerId],
    queryFn: () => {
      asked.push(viewerId);
      return answer(viewerId);
    },
  });

const fetchMock = vi.fn(() => session());

beforeEach(() => {
  asked = [];
  answer = async (viewerId) => `for ${viewerId}`;
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

/** On a page that may bring the visitors' copy, built long ago. */
function setup<T>(hook: () => T, { built = true } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (built) client.setQueryData(greetingQuery(null).queryKey, "for null", { updatedAt: 1 });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      {children}
      <ForgetOnSignOut />
    </QueryClientProvider>
  );
  return { client, ...renderHook(hook, { wrapper }) };
}
const useGreeting = () => {
  const { data, viewerId, isPending, isError } = useViewerQuery(greetingQuery);
  return { data, viewerId, isPending, isError };
};

describe("useViewerQuery", () => {
  // Catches: visitors, who are nearly everybody, costing a request to the API per page.
  it("shows a visitor what the page brought and asks for nothing", async () => {
    forget();
    const { result } = setup(useGreeting);
    await act(async () => {});
    expect(result.current).toMatchObject({ data: "for null", viewerId: null });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(asked).toEqual([]);
  });

  it("fetches the visitors' copy on a page that did not bring it", async () => {
    forget();
    const { result } = setup(useGreeting, { built: false });
    await waitFor(() => expect(result.current.data).toBe("for null"));
    expect(asked).toEqual([null]);
  });

  // Catches: the visitors' copy taken for the learner's own while that is loading.
  it("shows a learner the visitors' copy as such, then their own", async () => {
    session = signedIn("alice");
    let send: (text: string) => void = () => {};
    answer = () => new Promise((resolve) => (send = resolve));
    const { result } = setup(useGreeting);
    await waitFor(() => expect(asked).toEqual(["alice"]));
    expect(result.current).toMatchObject({ data: "for null", viewerId: undefined });
    await act(async () => send("for alice"));
    await waitFor(() =>
      expect(result.current).toMatchObject({ data: "for alice", viewerId: "alice" }),
    );
  });

  // Catches: a page going blank for learners when the API is down.
  it.each([
    ["the session", down, async () => "never"],
    ["their own copy", signedIn("alice"), () => Promise.reject(new Error("down"))],
  ])("keeps the page when %s cannot be loaded", async (_, sessionReply, ownReply) => {
    session = sessionReply;
    answer = ownReply;
    const { client, result } = setup(useGreeting);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(result.current).toMatchObject({ data: "for null", viewerId: undefined, isError: false });
  });

  // Catches: a filter that failed to load showing the list from before the filter for good.
  it("does not let a placeholder stand in for a copy that failed", async () => {
    session = signedIn("alice");
    answer = () => Promise.reject(new Error("down"));
    const { result } = setup(
      () =>
        useViewerQuery((viewerId) => ({
          ...greetingQuery(viewerId),
          placeholderData: "before the filter",
        })),
      { built: false },
    );
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
  });

  // Catches: a built page asking the API before it knows whether this is a learner, whose answer
  // would then be kept as the visitors'.
  it("asks for nothing while the page hydrates", async () => {
    session = signedIn("alice");
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const seen: (string | null | undefined)[] = [];
    const Page = () => {
      seen.push(useSession().viewerId);
      return <p>{useGreeting().data ?? "loading"}</p>;
    };
    const page = (
      <QueryClientProvider client={client}>
        <Page />
      </QueryClientProvider>
    );
    const container = document.createElement("div");
    container.innerHTML = renderToString(page);
    expect(container).toHaveTextContent("loading");
    render(page, { container, hydrate: true });
    await waitFor(() => expect(container).toHaveTextContent("for alice"));
    expect(seen).not.toContain(null);
    expect(asked).toEqual(["alice"]);
  });

  it("reports the failure when there is nothing to show", async () => {
    session = signedIn("alice");
    answer = () => Promise.reject(new Error("down"));
    const { result } = setup(useGreeting, { built: false });
    expect(result.current.isPending).toBe(true);
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe("signing in and out", () => {
  const useAll = () => ({
    greeting: useGreeting(),
    session: useSession(),
    afterSignIn: useAfterSignIn(),
  });

  // Catches: a page that keeps showing a visitor's view after a sign-in, or a learner's marks to
  // whoever uses the browser next.
  it("switches the page to the learner's copy and back", async () => {
    forget();
    const { client, result } = setup(useAll);
    expect(result.current.session).toMatchObject({ user: null, viewerId: null });

    document.cookie = `${SIGNED_IN_COOKIE}=1; path=/`;
    session = signedIn("alice");
    await act(() => result.current.afterSignIn());
    await waitFor(() => expect(result.current.greeting.data).toBe("for alice"));
    expect(result.current.session.viewerId).toBe("alice");

    forget();
    session = signedIn(null);
    await act(async () => signedInMayHaveChanged());
    expect(result.current.session).toMatchObject({ user: null, viewerId: null });
    await waitFor(() =>
      expect(result.current.greeting).toMatchObject({ data: "for null", viewerId: null }),
    );
    expect(client.getQueryData(SESSION_QUERY_KEY)).toBeUndefined();
    expect(client.getQueryData(greetingQuery("alice").queryKey)).toBeUndefined();
  });

  // Catches: the learner's name and marks left on screen, and handed to the next person who signs
  // in, when they signed out in another tab.
  it("forgets the learner once their sign-out elsewhere is noticed", async () => {
    session = signedIn("alice");
    const { client, result } = setup(useAll);
    await waitFor(() => expect(result.current.greeting.data).toBe("for alice"));

    forget();
    await act(async () => window.dispatchEvent(new Event("focus")));
    expect(client.getQueryData(greetingQuery("alice").queryKey)).toBeUndefined();
    await waitFor(() => expect(result.current.greeting.data).toBe("for null"));

    document.cookie = `${SIGNED_IN_COOKIE}=1; path=/`;
    session = down;
    await act(() => result.current.afterSignIn());
    expect(result.current.session).toMatchObject({ user: null, viewerId: undefined });
  });

  // Catches: React rendering between two listeners of one focus event, so that the cache is emptied
  // while the page still asks for the previous user's copies.
  it("tells everybody of a focus at once", async () => {
    const add = vi.spyOn(window, "addEventListener");
    session = signedIn("alice");
    const { result, unmount } = setup(useAll);
    await waitFor(() => expect(result.current.greeting.data).toBe("for alice"));
    expect(add.mock.calls.filter(([type]) => String(type) === "focus")).toHaveLength(1);
    unmount();
    add.mockRestore();
  });

  // Catches: a session that ended on the server, which no focus or sign-out reports, leaving what
  // it loaded for whoever signs in next in this tab.
  it("forgets a learner whose session ended, and one who was replaced", async () => {
    session = signedIn("alice");
    const { client, result } = setup(useAll);
    const refetchSession = () => client.refetchQueries({ queryKey: SESSION_QUERY_KEY });
    await waitFor(() => expect(result.current.greeting.data).toBe("for alice"));
    session = signedIn("bob");
    await act(refetchSession);
    await waitFor(() => expect(result.current.greeting.data).toBe("for bob"));
    expect(client.getQueryData(greetingQuery("alice").queryKey)).toBeUndefined();
    session = signedIn(null);
    await act(refetchSession);
    await waitFor(() => expect(result.current.greeting.data).toBe("for null"));
    expect(client.getQueryData(greetingQuery("bob").queryKey)).toBeUndefined();
  });

  it("never shows whoever was signed in before while the next person's lookup runs", async () => {
    session = signedIn("alice");
    const { result } = setup(useAll);
    await waitFor(() => expect(result.current.session.viewerId).toBe("alice"));
    session = () => new Promise(() => {});
    act(() => void result.current.afterSignIn());
    await waitFor(() => expect(result.current.session).toMatchObject({ user: null }));
  });

  // Catches: an API that cannot be reached taken for "signed out".
  it("does not call somebody a visitor because the lookup failed", async () => {
    session = down;
    const { result } = setup(useSession);
    expect(result.current).toMatchObject({ isLoading: true, viewerId: undefined });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.viewerId).toBeUndefined();
  });
});
