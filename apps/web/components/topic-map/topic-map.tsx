"use client";

import { useQuery } from "@tanstack/react-query";
import type { TopicMapDto } from "@tensordojo/shared";
import { useCallback, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AlertIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useViewerId } from "@/lib/use-viewer-id";
import { courseInitials, neighbours, reachable } from "./graph";
import { focusNodeIn, GraphView, type Highlight } from "./graph-view";
import { layoutGraph } from "./layout";
import { LessonList } from "./lesson-list";
import { LessonPanel } from "./lesson-panel";
import { courseColours, topicMapQuery } from "./queries";

const ALL_COURSES = "all";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Legend({
  courses,
  colours,
}: {
  courses: { slug: string; title: string; count: number }[];
  colours: ReadonlyMap<string, string>;
}) {
  return (
    <ul aria-label="Courses" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-fg-muted">
      {courses.map((c) => (
        <li key={c.slug} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-bold"
            style={{ background: colours.get(c.slug), color: "var(--bg)" }}
          >
            {courseInitials(c.slug)}
          </span>
          <span>
            {c.title} <span className="text-fg-subtle">({c.count})</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function TopicMapBody({ map }: { map: TopicMapDto }) {
  const [course, setCourse] = useState(ALL_COURSES);
  const [listView, setListView] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const nodesById = useMemo(() => new Map(map.nodes.map((n) => [n.id, n])), [map]);
  const all = useMemo(() => neighbours(map), [map]);
  const colours = useMemo(() => courseColours(map.nodes.map((n) => n.courseSlug)), [map]);
  const courses = useMemo(() => {
    const bySlug = new Map<string, { slug: string; title: string; count: number }>();
    for (const n of map.nodes) {
      const entry = bySlug.get(n.courseSlug);
      if (entry) entry.count += 1;
      else bySlug.set(n.courseSlug, { slug: n.courseSlug, title: n.courseTitle, count: 1 });
    }
    return [...bySlug.values()];
  }, [map]);

  const visible = useMemo(() => {
    const lessons =
      course === ALL_COURSES ? map.nodes : map.nodes.filter((n) => n.courseSlug === course);
    const ids = new Set(lessons.map((n) => n.id));
    const edges = map.edges.filter((e) => ids.has(e.from) && ids.has(e.to));
    return { lessons, edges, ids };
  }, [map, course]);
  const shown = useMemo(
    () => neighbours({ nodes: visible.lessons, edges: visible.edges }),
    [visible],
  );
  const layout = useMemo(
    () => layoutGraph({ nodes: visible.lessons.map((n) => n.id), edges: visible.edges }),
    [visible],
  );

  const selected = selectedId && visible.ids.has(selectedId) ? nodesById.get(selectedId)! : null;
  const highlight = useMemo<Highlight | null>(
    () =>
      selected
        ? {
            selected: selected.id,
            ancestors: reachable(selected.id, shown.preds),
            descendants: reachable(selected.id, shown.succs),
          }
        : null,
    [selected, shown],
  );
  const tabStop = activeId && visible.ids.has(activeId) ? activeId : (layout.nodes[0]?.id ?? null);

  const focusNode = (id: string) => focusNodeIn(root.current, id);

  const select = useCallback((id: string) => {
    setSelectedId((current) => (current === id ? null : id));
    setActiveId(id);
  }, []);

  /** From the panel: shows another lesson, widening the filter if it is in another course. */
  const pick = (id: string) => {
    if (!visible.ids.has(id)) setCourse(ALL_COURSES);
    setSelectedId(id);
    setActiveId(id);
    // After the render that draws the node (a filter change re-lays the graph out).
    requestAnimationFrame(() => focusNode(id));
  };

  const close = () => {
    if (!selectedId) return;
    const id = selectedId;
    setSelectedId(null);
    requestAnimationFrame(() => focusNode(id));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && selectedId) {
      event.preventDefault();
      close();
    }
  };

  const lessonsOf = (ids: readonly string[]) => ids.map((id) => nodesById.get(id)!);
  const completed = map.nodes.filter((n) => n.completed).length;

  return (
    <div ref={root} className="flex flex-col gap-5" onKeyDown={onKeyDown}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="topic-course" className="text-sm font-medium text-fg">
            Course
          </label>
          <select
            id="topic-course"
            value={course}
            onChange={(e) => {
              setCourse(e.target.value);
              setSelectedId(null);
            }}
            className="h-9 rounded-md border border-border-strong bg-surface px-3 text-sm text-fg hover:border-fg-subtle"
          >
            <option value={ALL_COURSES}>All courses</option>
            {courses.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
        <Button variant="secondary" onClick={() => setListView((v) => !v)} aria-pressed={listView}>
          View as list
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm text-fg-muted tabular-nums">
          {plural(visible.lessons.length, "lesson", "lessons")} ·{" "}
          {plural(visible.edges.length, "prerequisite link", "prerequisite links")}
          {completed > 0 ? ` · ${completed} completed` : null}
        </p>
        <Legend courses={courses} colours={colours} />
      </div>

      <p role="status" className="sr-only">
        {selected ? `${selected.title}: details shown after the map.` : ""}
      </p>

      <LessonList
        lessons={visible.lessons}
        nodes={nodesById}
        preds={all.preds}
        visible={listView}
      />

      {listView ? null : (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <GraphView
            layout={layout}
            nodes={nodesById}
            edges={visible.edges}
            preds={all.preds}
            colours={colours}
            highlight={highlight}
            activeId={tabStop}
            onActiveChange={setActiveId}
            onSelect={select}
            label={`Prerequisite graph of ${plural(visible.lessons.length, "lesson", "lessons")}. Each arrow points from a lesson to one that needs it. The list of lessons before the graph has the same content.`}
          />
          {selected ? (
            <LessonPanel
              lesson={selected}
              colour={colours.get(selected.courseSlug)!}
              prerequisites={lessonsOf(all.preds.get(selected.id) ?? [])}
              dependants={lessonsOf(all.succs.get(selected.id) ?? [])}
              onPick={pick}
              onClose={close}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}

function TopicMapSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Loading the topic map</span>
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-[420px] w-full" />
    </div>
  );
}

/** The topic map with the viewer's progress, hydrated from the server's copy. */
export function TopicMap({ serverViewerId }: { serverViewerId: string | null }) {
  const viewerId = useViewerId(serverViewerId);
  // No placeholder from the previous key: that would show another viewer's completions.
  const query = useQuery(topicMapQuery(viewerId));

  if (query.data) {
    if (query.data.nodes.length === 0) {
      return (
        <EmptyState
          title="No lessons on the map yet"
          description="Lessons appear here as the courses are written."
        />
      );
    }
    return <TopicMapBody map={query.data} />;
  }
  if (query.isError) {
    return (
      <div role="alert">
        <EmptyState
          icon={<AlertIcon width={28} height={28} />}
          title="The topic map did not load"
          description={query.error.message}
          action={
            <Button loading={query.isFetching} onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }
  return <TopicMapSkeleton />;
}
