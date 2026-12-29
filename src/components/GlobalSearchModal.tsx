// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CalendarClock,
  ChevronRight,
  Compass,
  FileText,
  Megaphone,
  Search,
  X,
} from "lucide-react";
import { ModalShell } from "@/components/MotionPrimitives";
import {
  buildDeepLinkFromCalendarEvent,
  type CourseDeepLinkTarget,
} from "@/lib/moodleDeepLink";
import { formatModuleLabel } from "@/lib/moodleLabels";
import { readCachedCourseModules } from "@/lib/storage";
import type {
  CachedCourseModuleEntry,
  CalendarEvent,
  Course,
  CourseAnnouncement,
  Session,
} from "@/lib/types";
import { cn, formatDateTime, formatRelativeDeadline, stripHtml } from "@/lib/utils";

interface GlobalSearchModalProps {
  session: Session;
  courses: Course[];
  events: CalendarEvent[];
  announcements: CourseAnnouncement[];
  onClose: () => void;
  onOpenCourse: (course: Course) => void;
  onOpenDeepLink: (target: CourseDeepLinkTarget) => void;
  onOpenCatalog: () => void;
}

type SearchResultKind = "course" | "event" | "announcement" | "module";

interface SearchResultItem {
  id: string;
  kind: SearchResultKind;
  title: string;
  subtitle: string;
  badge: string;
  onSelect: () => void;
}

const KIND_ICON_MAP: Record<SearchResultKind, typeof BookOpen> = {
  course: BookOpen,
  event: CalendarClock,
  announcement: Megaphone,
  module: FileText,
};

const MAX_RESULTS_PER_GROUP = 12;
const MAX_TOTAL_RESULTS = 30;

function matchesQuery(fields: Array<string | undefined>, q: string): boolean {
  return fields.some((f) => Boolean(f && f.toLowerCase().includes(q)));
}

function buildCourseResults(spec: {
  courses: Course[];
  q: string;
  onOpenCourse: (course: Course) => void;
}): SearchResultItem[] {
  const matched = spec.q
    ? spec.courses.filter((c) =>
        matchesQuery([c.fullname, c.shortname, c.coursecategory], spec.q)
      )
    : spec.courses.slice(0, 6);

  return matched.slice(0, MAX_RESULTS_PER_GROUP).map((c) => ({
    id: `course-${c.id}`,
    kind: "course",
    title: c.fullname,
    subtitle: `${c.shortname} · ${Math.round(c.progress ?? 0)}% selesai`,
    badge: "Matkul",
    onSelect: () => spec.onOpenCourse(c),
  }));
}

function buildEventResults(spec: {
  events: CalendarEvent[];
  q: string;
  onOpenDeepLink: (target: CourseDeepLinkTarget) => void;
}): SearchResultItem[] {
  return spec.events
    .filter((ev) => matchesQuery([ev.name, ev.course?.fullname, ev.modulename], spec.q))
    .slice(0, MAX_RESULTS_PER_GROUP)
    .map((ev) => {
      const target = buildDeepLinkFromCalendarEvent(ev);
      return {
        id: `event-${ev.id}`,
        kind: "event",
        title: ev.name,
        subtitle: `${ev.course?.fullname ?? "Agenda"} · ${formatRelativeDeadline(ev.timesort)}`,
        badge: formatModuleLabel(ev.modulename, "Deadline"),
        onSelect: () => {
          if (target) spec.onOpenDeepLink(target);
        },
      };
    });
}

function buildAnnouncementResults(spec: {
  announcements: CourseAnnouncement[];
  q: string;
  onOpenDeepLink: (target: CourseDeepLinkTarget) => void;
}): SearchResultItem[] {
  return spec.announcements
    .filter((a) => matchesQuery([a.subject, a.preview, a.courseName, a.authorName], spec.q))
    .slice(0, MAX_RESULTS_PER_GROUP)
    .map((a) => ({
      id: `ann-${a.discussionId}`,
      kind: "announcement",
      title: a.subject,
      subtitle: `${a.courseName} · ${formatDateTime(a.timestamp)}`,
      badge: "Pengumuman",
      onSelect: () =>
        spec.onOpenDeepLink({
          courseId: a.courseId,
          cmid: a.cmid,
          modname: "forum",
          discussionId: a.discussionId,
        }),
    }));
}

function buildModuleResults(spec: {
  cachedModules: CachedCourseModuleEntry[];
  courseMap: Map<number, Course>;
  q: string;
  onOpenDeepLink: (target: CourseDeepLinkTarget) => void;
}): SearchResultItem[] {
  return spec.cachedModules
    .filter((entry) =>
      matchesQuery(
        [
          entry.mod.name,
          entry.sectionName,
          stripHtml(entry.mod.description),
          spec.courseMap.get(entry.courseId)?.fullname,
        ],
        spec.q
      )
    )
    .slice(0, MAX_RESULTS_PER_GROUP)
    .map((entry) => ({
      id: `mod-${entry.courseId}-${entry.mod.id}`,
      kind: "module",
      title: entry.mod.name,
      subtitle: `${spec.courseMap.get(entry.courseId)?.fullname ?? "Mata Kuliah"} · ${entry.sectionName}`,
      badge: formatModuleLabel(entry.mod.modname),
      onSelect: () =>
        spec.onOpenDeepLink({
          courseId: entry.courseId,
          cmid: entry.mod.id,
          modname: entry.mod.modname,
          instance: entry.mod.instance,
        }),
    }));
}

function buildSearchResults(spec: {
  query: string;
  courses: Course[];
  events: CalendarEvent[];
  announcements: CourseAnnouncement[];
  cachedModules: CachedCourseModuleEntry[];
  onOpenCourse: (course: Course) => void;
  onOpenDeepLink: (target: CourseDeepLinkTarget) => void;
}): SearchResultItem[] {
  const q = spec.query.trim().toLowerCase();
  const base = buildCourseResults({
    courses: spec.courses,
    q,
    onOpenCourse: spec.onOpenCourse,
  });
  if (!q) return base;

  const courseMap = new Map(spec.courses.map((c) => [c.id, c]));
  return [
    ...base,
    ...buildEventResults({ events: spec.events, q, onOpenDeepLink: spec.onOpenDeepLink }),
    ...buildAnnouncementResults({
      announcements: spec.announcements,
      q,
      onOpenDeepLink: spec.onOpenDeepLink,
    }),
    ...buildModuleResults({
      cachedModules: spec.cachedModules,
      courseMap,
      q,
      onOpenDeepLink: spec.onOpenDeepLink,
    }),
  ].slice(0, MAX_TOTAL_RESULTS);
}

function SearchResultRow({
  item,
  active,
  onHover,
  onSelect,
}: {
  item: SearchResultItem;
  active: boolean;
  onHover: () => void;
  onSelect: () => void;
}) {
  const Icon = KIND_ICON_MAP[item.kind];
  return (
    <button
      type="button"
      onMouseEnter={onHover}
      onClick={onSelect}
      className={cn(
        "flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition-colors",
        active ? "bg-[#e7eef9]" : "hover:bg-[#f4f7fc]"
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#c3cde0] bg-white text-[#3b5998]">
          <Icon className="h-3.5 w-3.5 shrink-0" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold text-[#1a305e]">{item.title}</p>
          <p className="truncate text-[0.6875rem] text-[#475569]">{item.subtitle}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="rounded-full border border-[#d0d8e8] bg-[#edf2fa] px-2 py-0.5 text-[0.625rem] font-bold text-[#2d477e]">
          {item.badge}
        </span>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#8b9dc3]" />
      </div>
    </button>
  );
}

function GlobalSearchHeader({
  inputRef,
  query,
  onChangeQuery,
  onKeyDown,
  onClose,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  query: string;
  onChangeQuery: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onClose: () => void;
}) {
  return (
    <div className="fb-navbar flex items-center gap-2 px-3.5 py-2.5 text-white">
      <Search className="h-4 w-4 shrink-0 text-blue-100" />
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => onChangeQuery(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Cari matkul, materi, tugas, atau pengumuman..."
        className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-blue-100/80 outline-none"
      />
      {query && (
        <button
          type="button"
          onClick={() => onChangeQuery("")}
          aria-label="Hapus kata kunci"
          className="shrink-0 rounded px-1.5 py-0.5 text-[0.6875rem] font-bold text-blue-100/90 transition-colors hover:bg-white/15 hover:text-white"
        >
          Hapus
        </button>
      )}
      <button
        type="button"
        onClick={onClose}
        title="Tutup"
        aria-label="Tutup pencarian"
        className="fb-nav-btn inline-flex shrink-0 items-center justify-center p-1"
      >
        <X className="h-3.5 w-3.5 shrink-0" />
      </button>
    </div>
  );
}

function GlobalSearchBody({
  query,
  courseCount,
  indexedCount,
  results,
  activeIndex,
  onHoverIndex,
}: {
  query: string;
  courseCount: number;
  indexedCount: number;
  results: SearchResultItem[];
  activeIndex: number;
  onHoverIndex: (idx: number) => void;
}) {
  return (
    <div
      data-ptr-ignore="true"
      className="flex-1 divide-y divide-[#d8dfea] overflow-y-auto overscroll-y-contain"
    >
      {!query.trim() && (
        <div className="bg-[#f4f6fa] px-3.5 py-1.5 text-[0.6875rem] font-bold text-[#475569]">
          Mata Kuliah Aktif ({courseCount}) · {indexedCount} materi terindeks lokal
        </div>
      )}

      {results.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#475569]">
          Tidak ada hasil lokal untuk &ldquo;{query.trim()}&rdquo;.
        </div>
      ) : (
        results.map((item, idx) => (
          <SearchResultRow
            key={item.id}
            item={item}
            active={idx === activeIndex}
            onHover={() => onHoverIndex(idx)}
            onSelect={item.onSelect}
          />
        ))
      )}
    </div>
  );
}

function GlobalSearchFooter({
  resultCount,
  hasQuery,
  onOpenCatalog,
}: {
  resultCount: number;
  hasQuery: boolean;
  onOpenCatalog: () => void;
}) {
  return (
    <div className="fb-silver-bar flex items-center justify-between gap-2 border-t border-[#c5cedd] px-3.5 py-2 text-[0.6875rem] text-[#475569]">
      <span className="truncate font-semibold">
        {hasQuery ? `${resultCount} hasil` : ""}
      </span>
      <button
        type="button"
        onClick={onOpenCatalog}
        className="fb-silver-btn inline-flex shrink-0 items-center gap-1 px-2.5 py-1 text-[0.6875rem]"
      >
        <Compass className="h-3.5 w-3.5 shrink-0 text-[#3b5998]" />
        Katalog ITK
      </button>
    </div>
  );
}

function handleListKeyNavigation(spec: {
  e: React.KeyboardEvent<HTMLInputElement>;
  count: number;
  activeIndex: number;
  onChangeIndex: (next: number) => void;
  onActivate: () => void;
}) {
  if (spec.count === 0) return;
  if (spec.e.key === "ArrowDown") {
    spec.e.preventDefault();
    spec.onChangeIndex((spec.activeIndex + 1) % spec.count);
  } else if (spec.e.key === "ArrowUp") {
    spec.e.preventDefault();
    spec.onChangeIndex((spec.activeIndex - 1 + spec.count) % spec.count);
  } else if (spec.e.key === "Enter") {
    spec.e.preventDefault();
    spec.onActivate();
  }
}

export function GlobalSearchModal({
  session,
  courses,
  events,
  announcements,
  onClose,
  onOpenCourse,
  onOpenDeepLink,
  onOpenCatalog,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [cachedModules, setCachedModules] = useState<CachedCourseModuleEntry[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    let cancelled = false;
    void readCachedCourseModules(session.userid).then((list) => {
      if (!cancelled) setCachedModules(list);
    });
    return () => {
      cancelled = true;
    };
  }, [session.userid]);

  const results = useMemo(
    () =>
      buildSearchResults({
        query,
        courses,
        events,
        announcements,
        cachedModules,
        onOpenCourse: (c) => {
          onClose();
          onOpenCourse(c);
        },
        onOpenDeepLink: (t) => {
          onClose();
          onOpenDeepLink(t);
        },
      }),
    [query, courses, events, announcements, cachedModules, onClose, onOpenCourse, onOpenDeepLink]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-start sm:p-4 sm:pt-16"
      panelClassName="safe-bottom flex max-h-[85dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg"
    >
      <GlobalSearchHeader
        inputRef={inputRef}
        query={query}
        onChangeQuery={setQuery}
        onKeyDown={(e) =>
          handleListKeyNavigation({
            e,
            count: results.length,
            activeIndex,
            onChangeIndex: setActiveIndex,
            onActivate: () => results[activeIndex]?.onSelect(),
          })
        }
        onClose={onClose}
      />
      <GlobalSearchBody
        query={query}
        courseCount={courses.length}
        indexedCount={cachedModules.length}
        results={results}
        activeIndex={activeIndex}
        onHoverIndex={setActiveIndex}
      />
      <GlobalSearchFooter
        resultCount={results.length}
        hasQuery={Boolean(query.trim())}
        onOpenCatalog={() => {
          onClose();
          onOpenCatalog();
        }}
      />
    </ModalShell>
  );
}
