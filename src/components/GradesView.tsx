// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Award, ChevronDown, ExternalLink } from "lucide-react";
import { SmoothCollapse, SPRING_SNAPPY } from "@/components/MotionPrimitives";
import { useSmartCache } from "@/hooks/useSmartCache";
import {
  getCourseGradeItems,
  getEnrolledCourses,
  getGradeOverview,
} from "@/lib/moodle";
import type { Course, GradeItem, GradeOverviewItem, Session } from "@/lib/types";
import { cn, stripHtml } from "@/lib/utils";
import { MoodleHtml } from "./MoodleHtml";

interface GradesViewProps {
  session: Session;
  onOpenWeb?: (url: string) => void;
}

function formatWeightLabel(item: GradeItem): string | null {
  if (!item.weightformatted || item.weightformatted === "-") return null;
  return `Bobot: ${item.weightformatted}`;
}

function formatRangeLabel(item: GradeItem): string | null {
  if (item.grademin !== undefined && item.grademax !== undefined) {
    return `Rentang: ${item.grademin}-${item.grademax}`;
  }
  if (item.rangeformatted && item.rangeformatted !== "-") {
    const cleanRange = stripHtml(item.rangeformatted).replace(/[\u2013\u2014]/g, "-");
    return `Rentang: ${cleanRange}`;
  }
  return null;
}

function formatRankLabel(item: GradeItem): string | null {
  if (typeof item.rank !== "number" || item.rank <= 0) return null;
  const suffix = item.numusers ? `/${item.numusers}` : "";
  return `Peringkat: #${item.rank}${suffix}`;
}

function buildGradeMetaLabels(item: GradeItem): string[] {
  return [formatWeightLabel(item), formatRangeLabel(item), formatRankLabel(item)].filter(
    (label): label is string => label !== null
  );
}

const GRADE_ITEM_TYPE_LABELS: Record<string, string> = {
  course: "Total Mata Kuliah",
  category: "Total Kategori",
  mod: "Aktivitas",
  manual: "Nilai Manual",
};

function resolveGradeItemTitle(item: GradeItem): string {
  if (item.itemname) return item.itemname;
  return GRADE_ITEM_TYPE_LABELS[item.itemtype] ?? "Item Nilai";
}

function GradeItemRow({
  item,
  session,
  onOpenWeb,
}: {
  item: GradeItem;
  session: Session;
  onOpenWeb?: (url: string) => void;
}) {
  const metaLabels = buildGradeMetaLabels(item);
  const hasFeedback = Boolean(item.feedback && stripHtml(item.feedback));
  const showPercent = Boolean(
    item.percentageformatted && item.percentageformatted !== "-"
  );

  return (
    <div className="py-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-[#1c1e21]">
            {resolveGradeItemTitle(item)}
          </p>
          {metaLabels.length > 0 && (
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[0.6875rem] text-[#475569]">
              {metaLabels.map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
          )}
        </div>
        <div className="shrink-0 text-right">
          <span className="fb-link font-bold">
            {stripHtml(item.gradeformatted) || "-"}
          </span>
          {showPercent && (
            <span className="ml-1.5 text-[#475569]">({item.percentageformatted})</span>
          )}
        </div>
      </div>

      {hasFeedback && item.feedback && (
        <div className="mt-1.5 rounded border border-[#d8dfea] bg-white px-2.5 py-1.5 text-[0.6875rem]">
          <MoodleHtml
            html={item.feedback}
            baseUrl={session.baseUrl}
            token={session.token}
            onOpenWeb={onOpenWeb}
          />
        </div>
      )}
    </div>
  );
}

function SemesterFilterBar({
  semesters,
  selected,
  onSelect,
}: {
  semesters: string[];
  selected: string;
  onSelect: (sem: string) => void;
}) {
  if (semesters.length <= 1) return null;
  const options = ["all", ...semesters];

  return (
    <div className="fb-search-strip-silver flex flex-wrap items-center gap-1.5 border-b border-[#cfd7e6] px-4 py-2">
      {options.map((sem) => (
        <button
          key={sem}
          type="button"
          onClick={() => onSelect(sem)}
          className={cn(
            "rounded border px-2.5 py-1 text-[0.6875rem] font-bold transition",
            selected === sem
              ? "border-[#29447e] bg-[#3b5998] text-white"
              : "border-[#b4bcc8] bg-white text-[#1d3566] hover:bg-[#edeff4]"
          )}
        >
          {sem === "all" ? "Semua" : sem}
        </button>
      ))}
    </div>
  );
}

interface GradeDetailState {
  loading: boolean;
  error?: string;
  items: GradeItem[];
}

function GradeDetailBody({
  detail,
  session,
  onOpenWeb,
}: {
  detail: GradeDetailState;
  session: Session;
  onOpenWeb?: (url: string) => void;
}) {
  if (detail.loading) {
    return <p className="text-xs text-[#475569]">Memuat rincian nilai...</p>;
  }
  if (detail.error) {
    return (
      <div className="space-y-0.5 text-xs">
        <p className="font-bold text-[#a62424]">Gagal memuat rincian nilai.</p>
        <p className="text-[0.6875rem] text-[#475569]">{detail.error}</p>
      </div>
    );
  }
  if (detail.items.length === 0) {
    return <p className="text-xs text-[#475569]">Belum ada item nilai.</p>;
  }
  return (
    <div className="divide-y divide-[#d8dfea] text-xs">
      {detail.items.map((it) => (
        <GradeItemRow key={it.id} item={it} session={session} onOpenWeb={onOpenWeb} />
      ))}
    </div>
  );
}

function GradeDetailContent({
  detail,
  courseId,
  session,
  onOpenWeb,
}: {
  detail: GradeDetailState;
  courseId: number;
  session: Session;
  onOpenWeb?: (url: string) => void;
}) {
  const webUrl = `${session.baseUrl}/grade/report/user/index.php?id=${courseId}`;

  return (
    <div className="fb-caret-box p-3">
      <GradeDetailBody detail={detail} session={session} onOpenWeb={onOpenWeb} />
      {onOpenWeb && !detail.loading && (
        <div className="mt-2.5 flex justify-end border-t border-[#d8dfea] pt-2">
          <button
            type="button"
            onClick={() => onOpenWeb(webUrl)}
            className="fb-link inline-flex items-center gap-1 text-[0.6875rem] font-bold hover:underline"
          >
            <ExternalLink className="h-3 w-3" />
            Buka di Web
          </button>
        </div>
      )}
    </div>
  );
}

function getGradePillClass(grade?: string): string {
  const hasGrade = Boolean(grade && grade.trim() !== "-");
  return hasGrade
    ? "border-[#9ac9ad] bg-[#edf8f1] text-[#166534]"
    : "border-[#cbd5e1] bg-[#f1f5f9] text-[#475569]";
}

function GradeAccordionTrigger({
  row,
  course,
  showCategory,
  isOpen,
  onToggle,
}: {
  row: GradeOverviewItem;
  course?: Course;
  showCategory: boolean;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="fb-row-interactive flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] border border-[#b4bcc8] bg-gradient-to-b from-[#ffffff] to-[#e4e8ef] text-[#3b5998]">
          <Award className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="fb-link truncate text-sm font-bold">
            {course?.fullname ?? `Mata Kuliah #${row.courseid}`}
          </p>
          {showCategory && course?.coursecategory && (
            <p className="text-[0.6875rem] text-[#475569]">{course.coursecategory}</p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span
          className={cn(
            "rounded-full border px-2.5 py-0.5 text-xs font-bold",
            getGradePillClass(row.grade)
          )}
        >
          {row.grade || "-"}
        </span>
        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={SPRING_SNAPPY}
          className="inline-flex text-[#8b9dc3]"
        >
          <ChevronDown className="h-4 w-4" />
        </motion.span>
      </div>
    </button>
  );
}

function GradeCourseAccordion({
  session,
  row,
  course,
  showCategory,
  isOpen,
  detail,
  onToggle,
  onOpenWeb,
}: {
  session: Session;
  row: GradeOverviewItem;
  course?: Course;
  showCategory: boolean;
  isOpen: boolean;
  detail: GradeDetailState;
  onToggle: () => void;
  onOpenWeb?: (url: string) => void;
}) {
  return (
    <div>
      <GradeAccordionTrigger
        row={row}
        course={course}
        showCategory={showCategory}
        isOpen={isOpen}
        onToggle={onToggle}
      />
      <SmoothCollapse isOpen={isOpen}>
        <div className="bg-[#f5f7fa] px-4 py-3">
          <GradeDetailContent
            detail={detail}
            courseId={row.courseid}
            session={session}
            onOpenWeb={onOpenWeb}
          />
        </div>
      </SmoothCollapse>
    </div>
  );
}

function collectAvailableSemesters(
  overview: GradeOverviewItem[] | null,
  courseById: Map<number, Course>
): string[] {
  const set = new Set<string>();
  for (const row of overview ?? []) {
    const cat = courseById.get(row.courseid)?.coursecategory?.trim();
    if (cat) set.add(cat);
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

function filterOverviewBySemester(
  overview: GradeOverviewItem[] | null,
  selectedSemester: string,
  courseById: Map<number, Course>
): GradeOverviewItem[] {
  const rows = overview ?? [];
  if (selectedSemester === "all") return rows;
  return rows.filter(
    (r) => (courseById.get(r.courseid)?.coursecategory?.trim() ?? "") === selectedSemester
  );
}

function omitCourseKey(
  map: Record<number, string>,
  courseId: number
): Record<number, string> {
  const next = { ...map };
  delete next[courseId];
  return next;
}

export function GradesView({ session, onOpenWeb }: GradesViewProps) {
  const { data: overview, loading } = useSmartCache<GradeOverviewItem[]>(
    `grades_overview:${session.userid}`,
    () => getGradeOverview(session),
    [session.userid]
  );

  const { data: allCourses } = useSmartCache<Course[]>(
    `courses:${session.userid}:all`,
    () => getEnrolledCourses(session, "all"),
    [session.userid]
  );

  const [selectedSemester, setSelectedSemester] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [itemsMap, setItemsMap] = useState<Record<number, GradeItem[]>>({});
  const [errorMap, setErrorMap] = useState<Record<number, string>>({});
  const [loadingCourse, setLoadingCourse] = useState<number | null>(null);

  const courseById = useMemo(
    () => new Map((allCourses ?? []).map((c) => [c.id, c])),
    [allCourses]
  );

  const semesters = useMemo(
    () => collectAvailableSemesters(overview, courseById),
    [overview, courseById]
  );

  const filteredOverview = useMemo(
    () => filterOverviewBySemester(overview, selectedSemester, courseById),
    [overview, selectedSemester, courseById]
  );

  async function toggleExpand(courseId: number) {
    if (expandedId === courseId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(courseId);
    if (itemsMap[courseId]) return;

    setLoadingCourse(courseId);
    setErrorMap((prev) => omitCourseKey(prev, courseId));
    try {
      const items = await getCourseGradeItems(session, courseId);
      setItemsMap((prev) => ({ ...prev, [courseId]: items }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMap((prev) => ({ ...prev, [courseId]: msg }));
    } finally {
      setLoadingCourse(null);
    }
  }

  return (
    <div className="fb-panel overflow-hidden">
      <div className="fb-section-header px-4 py-2 text-xs">
        Nilai ({filteredOverview.length})
      </div>

      <SemesterFilterBar
        semesters={semesters}
        selected={selectedSemester}
        onSelect={setSelectedSemester}
      />

      {loading && !overview ? (
        <div className="space-y-2 p-3.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="fb-skeleton h-12 rounded" />
          ))}
        </div>
      ) : (
        <div className="divide-y divide-[#d8dfea]">
          {filteredOverview.map((row) => (
            <GradeCourseAccordion
              key={row.courseid}
              session={session}
              row={row}
              course={courseById.get(row.courseid)}
              showCategory={selectedSemester === "all"}
              isOpen={expandedId === row.courseid}
              detail={{
                loading: loadingCourse === row.courseid,
                error: errorMap[row.courseid],
                items: itemsMap[row.courseid] ?? [],
              }}
              onToggle={() => void toggleExpand(row.courseid)}
              onOpenWeb={onOpenWeb}
            />
          ))}
        </div>
      )}
    </div>
  );
}
