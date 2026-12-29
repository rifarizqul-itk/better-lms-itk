// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useMemo, useState } from "react";
import { AnimatePresence } from "motion/react";
import {
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  RefreshCw,
} from "lucide-react";
import { AssignmentModal } from "@/components/AssignmentModal";
import { SkeuoSegmentedControl } from "@/components/SkeuoControls";
import { useSmartCache } from "@/hooks/useSmartCache";
import { getTrackedAssignments } from "@/lib/moodleAcademic";
import type {
  Course,
  Session,
  TrackedAssignmentItem,
  TrackedAssignmentState,
} from "@/lib/types";
import { cn, formatDateTime, formatRelativeDeadline } from "@/lib/utils";

interface AssignmentTrackerPanelProps {
  session: Session;
  courses: Course[];
  onOpenWeb: (url: string) => void;
  onToast: (msg: string) => void;
}

type TrackerFilter = "todo" | "done" | "all";

const FILTER_OPTIONS = [
  { id: "todo", label: "Belum" },
  { id: "done", label: "Selesai" },
  { id: "all", label: "Semua" },
] as const;

const EMPTY_LABELS: Record<TrackerFilter, string> = {
  todo: "Semua tugas mata kuliah aktif sudah dikumpulkan.",
  done: "Belum ada tugas yang dikumpulkan.",
  all: "Tidak ada tugas di mata kuliah aktif.",
};

const STATE_BADGE_MAP: Record<
  TrackedAssignmentState,
  { label: string; className: string }
> = {
  graded: {
    label: "Dinilai",
    className: "border-emerald-300 bg-emerald-50 text-emerald-800",
  },
  submitted: {
    label: "Terkumpul",
    className: "border-[#9fd4a3] bg-[#e9f8eb] text-[#1f6b28]",
  },
  draft: {
    label: "Draft",
    className: "border-[#e6c67c] bg-[#fff8e1] text-[#8a5a00]",
  },
  overdue: {
    label: "Terlambat",
    className: "border-[#e0a8a8] bg-[#fff5f5] text-[#b52626]",
  },
  pending: {
    label: "Belum",
    className: "border-[#cfdcf0] bg-[#edf2fb] text-[#2d477e]",
  },
};

function isDoneState(state: TrackedAssignmentState): boolean {
  return state === "submitted" || state === "graded";
}

function filterTrackedItems(
  items: TrackedAssignmentItem[],
  filter: TrackerFilter
): TrackedAssignmentItem[] {
  if (filter === "todo") return items.filter((i) => !isDoneState(i.state));
  if (filter === "done") return items.filter((i) => isDoneState(i.state));
  return items;
}

function TrackedAssignmentRow({
  item,
  onOpen,
}: {
  item: TrackedAssignmentItem;
  onOpen: () => void;
}) {
  const badge = STATE_BADGE_MAP[item.state];
  const dueText =
    item.effectiveDueDate > 0
      ? `${formatDateTime(item.effectiveDueDate)} (${formatRelativeDeadline(item.effectiveDueDate)})`
      : "Tanpa batas waktu";

  return (
    <button
      type="button"
      onClick={onOpen}
      className="fb-row-interactive flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
    >
      <div className="min-w-0 flex-1">
        <p className="fb-link truncate text-sm font-bold hover:underline">
          {item.assignment.name}
        </p>
        <p className="mt-0.5 truncate text-xs text-[#475569]">
          {item.courseName}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.625rem] font-bold",
              badge.className
            )}
          >
            {isDoneState(item.state) ? (
              <CheckCircle2 className="h-3 w-3 shrink-0" />
            ) : (
              <Clock className="h-3 w-3 shrink-0" />
            )}
            {item.gradeDisplay ? `${badge.label}: ${item.gradeDisplay}` : badge.label}
          </span>
          <span className="text-[0.6875rem] text-[#475569]">{dueText}</span>
        </div>
      </div>
      <ChevronRight className="fb-chevron-nudge h-4 w-4 shrink-0 text-[#8b9dc3]" />
    </button>
  );
}

function AssignmentTrackerBody({
  loading,
  items,
  emptyLabel,
  onSelect,
}: {
  loading: boolean;
  items: TrackedAssignmentItem[];
  emptyLabel: string;
  onSelect: (item: TrackedAssignmentItem) => void;
}) {
  if (loading) {
    return (
      <div className="space-y-2.5 p-3.5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="fb-skeleton h-16 rounded" />
        ))}
      </div>
    );
  }
  if (items.length === 0) {
    return <p className="p-8 text-center text-xs text-[#475569]">{emptyLabel}</p>;
  }
  return (
    <div className="divide-y divide-[#d8dfea]">
      {items.map((item) => (
        <TrackedAssignmentRow
          key={`${item.courseId}-${item.assignment.id}`}
          item={item}
          onOpen={() => onSelect(item)}
        />
      ))}
    </div>
  );
}

export function AssignmentTrackerPanel({
  session,
  courses,
  onOpenWeb,
  onToast,
}: AssignmentTrackerPanelProps) {
  const [filter, setFilter] = useState<TrackerFilter>("todo");
  const [activeItem, setActiveItem] = useState<TrackedAssignmentItem | null>(null);

  const courseKey = courses.map((c) => c.id).join(",");
  const trackerCache = useSmartCache<TrackedAssignmentItem[]>(
    courses.length > 0 ? `assignments_tracker:${session.userid}:${courseKey}` : null,
    () => getTrackedAssignments(session, courses),
    [session.userid, courseKey]
  );

  const items = trackerCache.data ?? [];
  const filtered = useMemo(() => filterTrackedItems(items, filter), [items, filter]);

  return (
    <>
      <div>
        <div className="fb-section-header flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs">
          <span className="flex items-center gap-1.5">
            <ClipboardCheck className="h-4 w-4 shrink-0 text-[#3b5998]" />
            Daftar Tugas ({items.length})
          </span>
          <button
            type="button"
            disabled={trackerCache.syncing}
            onClick={() => void trackerCache.refresh()}
            title="Muat ulang status tugas"
            aria-label="Muat ulang status tugas"
            className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1 disabled:opacity-50"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5 shrink-0 text-[#3b5998]",
                trackerCache.syncing && "animate-spin"
              )}
            />
          </button>
        </div>

        <div className="fb-search-strip-silver flex items-center justify-between gap-2 border-b border-[#cfd7e6] px-3.5 py-2">
          <SkeuoSegmentedControl
            options={FILTER_OPTIONS}
            value={filter}
            onChange={setFilter}
          />
          <span className="text-[0.6875rem] font-bold text-[#475569]">
            {filtered.length} tugas
          </span>
        </div>

        <AssignmentTrackerBody
          loading={trackerCache.loading && items.length === 0}
          items={filtered}
          emptyLabel={EMPTY_LABELS[filter]}
          onSelect={setActiveItem}
        />
      </div>

      <AnimatePresence>
        {activeItem && (
          <AssignmentModal
            key={`tracker-assign-${activeItem.assignment.id}`}
            session={session}
            assignment={activeItem.assignment}
            onClose={() => {
              setActiveItem(null);
              void trackerCache.refresh();
            }}
            onOpenWeb={onOpenWeb}
            onToast={onToast}
          />
        )}
      </AnimatePresence>
    </>
  );
}
