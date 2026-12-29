"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { LessonDto } from "@tensordojo/shared";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/components/ui/toast";
import { LEARN_ROOT_KEY, lessonQuery, setLessonProgress } from "./queries";

/**
 * Marks or clears `lesson` for `viewerId`, optimistically: the lesson's cache flips at once and
 * is put back if the request fails. Toggles of one lesson run one after another, and the
 * course caches (counts, ticks, Continue) refetch once the last of them settles.
 */
function useToggleComplete(viewerId: string, lesson: LessonDto) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { queryKey } = lessonQuery(lesson.courseSlug, lesson.slug, viewerId);
  const mutationKey = ["lesson-progress", viewerId, lesson.courseSlug, lesson.slug];
  return useMutation({
    mutationKey,
    scope: { id: mutationKey.join(":") },
    mutationFn: (completed: boolean) =>
      setLessonProgress(lesson.courseSlug, lesson.slug, completed),
    onMutate: async (completed: boolean) => {
      await queryClient.cancelQueries({ queryKey });
      const before = queryClient.getQueryData<LessonDto>(queryKey);
      queryClient.setQueryData<LessonDto>(queryKey, (current) =>
        current ? { ...current, completed } : current,
      );
      return before;
    },
    onError: (_error, _completed, before) => {
      if (before) queryClient.setQueryData(queryKey, before);
      toast({
        title: "Couldn't save your progress",
        description: "Check your connection and try again.",
        tone: "danger",
      });
    },
    onSettled: () => {
      // This mutation still counts as running here; refetch only once no toggle is queued.
      if (queryClient.isMutating({ mutationKey }) > 1) return;
      // Not awaited: the mutation would stay pending (showing its optimistic state, even
      // after a rollback) until every course query had refetched.
      void queryClient.invalidateQueries({ queryKey: LEARN_ROOT_KEY });
    },
  });
}

/** "Mark as complete" for a signed-in reader; a sign-in link for a visitor. */
export function CompleteToggle({
  lesson,
  viewerId,
}: {
  lesson: LessonDto;
  /** Undefined while the reader's own progress is still on its way. */
  viewerId: string | null | undefined;
}) {
  const toggle = useToggleComplete(viewerId ?? "", lesson);
  if (viewerId === null) {
    const redirect = encodeURIComponent(`/learn/${lesson.courseSlug}/${lesson.slug}`);
    return (
      <p className="text-sm text-fg-muted">
        <Link
          href={`/auth?redirect=${redirect}`}
          className="rounded-sm font-medium text-accent underline underline-offset-3 hover:text-accent-hover"
        >
          Sign in
        </Link>{" "}
        to mark lessons complete and keep your place in the course.
      </p>
    );
  }
  // While a toggle is queued or in flight, show where it is heading.
  const shown = toggle.isPending ? toggle.variables : lesson.completed;
  return (
    <Checkbox
      label="Mark as complete"
      checked={shown}
      disabled={viewerId === undefined}
      onCheckedChange={(completed) => toggle.mutate(completed)}
      className="[&_label]:font-medium"
    />
  );
}
