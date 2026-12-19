import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Award, ChevronDown } from "lucide-react";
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

function buildGradeMetaLabels(item: GradeItem): string[] {
  const labels: string[] = [];
  if (item.weightformatted && item.weightformatted !== "-") {
    labels.push(`Bobot: ${item.weightformatted}`);
  }
  if (item.grademin !== undefined && item.grademax !== undefined) {
    labels.push(`Rentang: ${item.grademin}–${item.grademax}`);
  }
  if (typeof item.rank === "number" && item.rank > 0) {
    const suffix = item.numusers ? `/${item.numusers}` : "";
    labels.push(`Peringkat: #${item.rank}${suffix}`);
  }
  return labels;
}

function resolveGradeItemTitle(item: GradeItem): string {
  if (item.itemname) return item.itemname;
  return item.itemtype === "course" ? "Total Mata Kuliah" : item.itemtype;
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
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#475569]">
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
        <div className="mt-1.5 rounded border border-[#d8dfea] bg-white px-2.5 py-1.5 text-[11px]">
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
            "rounded border px-2.5 py-1 text-[11px] font-bold transition",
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

function GradeCourseAccordion({
  session,
  row,
  course,
  isOpen,
  isLoadingItems,
  items,
  onToggle,
  onOpenWeb,
}: {
  session: Session;
  row: GradeOverviewItem;
  course?: Course;
  isOpen: boolean;
  isLoadingItems: boolean;
  items: GradeItem[];
  onToggle: () => void;
  onOpenWeb?: (url: string) => void;
}) {
  return (
    <div>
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
              {course?.fullname ?? `Course #${row.courseid}`}
            </p>
            {course?.coursecategory && (
              <p className="text-[11px] text-[#475569]">{course.coursecategory}</p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded border border-[#c3cde0] bg-[#edeff4] px-2.5 py-0.5 text-xs font-bold text-[#3b5998]">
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

      <SmoothCollapse isOpen={isOpen}>
        <div className="bg-[#f5f7fa] px-4 py-3">
          <div className="fb-caret-box p-3">
            {isLoadingItems ? (
              <p className="text-xs text-[#475569]">Memuat rincian nilai...</p>
            ) : items.length === 0 ? (
              <p className="text-xs text-[#475569]">Belum ada rincian item nilai.</p>
            ) : (
              <div className="divide-y divide-[#d8dfea] text-xs">
                {items.map((it) => (
                  <GradeItemRow
                    key={it.id}
                    item={it}
                    session={session}
                    onOpenWeb={onOpenWeb}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </SmoothCollapse>
    </div>
  );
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
  const [loadingCourse, setLoadingCourse] = useState<number | null>(null);

  const courseById = useMemo(
    () => new Map((allCourses ?? []).map((c) => [c.id, c])),
    [allCourses]
  );

  const semesters = useMemo(() => {
    const set = new Set<string>();
    for (const row of overview ?? []) {
      const cat = courseById.get(row.courseid)?.coursecategory?.trim();
      if (cat) set.add(cat);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [overview, courseById]);

  const filteredOverview = useMemo(() => {
    const rows = overview ?? [];
    if (selectedSemester === "all") return rows;
    return rows.filter(
      (r) => (courseById.get(r.courseid)?.coursecategory?.trim() ?? "") === selectedSemester
    );
  }, [overview, selectedSemester, courseById]);

  async function toggleExpand(courseId: number) {
    if (expandedId === courseId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(courseId);
    if (itemsMap[courseId]) return;

    setLoadingCourse(courseId);
    try {
      const items = await getCourseGradeItems(session, courseId);
      setItemsMap((prev) => ({ ...prev, [courseId]: items }));
    } catch {
      setItemsMap((prev) => ({ ...prev, [courseId]: [] }));
    } finally {
      setLoadingCourse(null);
    }
  }

  return (
    <div className="fb-panel overflow-hidden">
      <div className="fb-section-header px-4 py-2 text-xs">
        Rekap Nilai Mata Kuliah ({filteredOverview.length})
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
              isOpen={expandedId === row.courseid}
              isLoadingItems={loadingCourse === row.courseid}
              items={itemsMap[row.courseid] ?? []}
              onToggle={() => void toggleExpand(row.courseid)}
              onOpenWeb={onOpenWeb}
            />
          ))}
        </div>
      )}
    </div>
  );
}
