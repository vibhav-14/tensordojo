import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { LessonDto } from "@tensordojo/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { CompleteToggle } from "./complete-toggle";
import { lessonQuery } from "./queries";

const LESSON: LessonDto = {
  courseSlug: "maths",
  courseTitle: "Maths",
  moduleSlug: "sets",
  moduleTitle: "Sets",
  slug: "reading",
  title: "Reading",
  summary: "Read sets.",
  bodyMd: "Text.",
  estimatedMinutes: 10,
  prerequisites: [],
  problems: [],
  labs: [],
  notation: [],
  readings: [],
  completed: false,
  prev: null,
  next: null,
};

/** The toggle reading the lesson from the cache, as the lesson reader does. */
function Harness({ viewerId }: { viewerId: string | null }) {
  const { data } = useQuery(lessonQuery(LESSON.courseSlug, LESSON.slug, viewerId));
  return data ? <CompleteToggle lesson={data} viewerId={viewerId} /> : null;
}

function renderToggle(viewerId: string | null) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(lessonQuery(LESSON.courseSlug, LESSON.slug, viewerId).queryKey, LESSON);
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <Harness viewerId={viewerId} />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

const envelope = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CompleteToggle", () => {
  // Catches: a failed save leaving the box ticked (the reader believes it was saved) or no
  // error shown.
  it("ticks at once and rolls back with a message when the save fails", async () => {
    let fail: (res: Response) => void = () => {};
    // The PUT waits until the test fails it; the refetch after it answers with the saved state.
    const fetchMock = vi
      .fn(() => Promise.resolve(envelope(200, { status: "success", data: LESSON })))
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            fail = resolve;
          }),
      );
    vi.stubGlobal("fetch", fetchMock);
    renderToggle("alice");
    const box = screen.getByRole("checkbox", { name: "Mark as complete" });

    await userEvent.click(box);
    expect(box).toBeChecked();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/courses\/maths\/lessons\/reading\/progress$/),
      expect.objectContaining({ method: "PUT" }),
    );

    fail(envelope(500, { status: "error", code: "INTERNAL", message: "boom" }));
    await waitFor(() => expect(box).not.toBeChecked());
    expect(await screen.findByText("Couldn't save your progress")).toBeInTheDocument();
  });

  // Catches: a visitor offered a toggle that can only fail with 401.
  it("asks a visitor to sign in instead", () => {
    renderToggle(null);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      `/auth?redirect=${encodeURIComponent("/learn/maths/reading")}`,
    );
  });
});
