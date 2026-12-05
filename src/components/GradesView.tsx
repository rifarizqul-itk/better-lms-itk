import { useState } from "react";
import { Award, ChevronDown, ChevronUp } from "lucide-react";
import { useSmartCache } from "@/hooks/useSmartCache";
import {
  getCourseGradeItems,
  getEnrolledCourses,
  getGradeOverview,
} from "@/lib/moodle";
import type { Course, GradeItem, GradeOverviewItem, Session } from "@/lib/types";
import { stripHtml } from "@/lib/utils";

interface GradesViewProps {
  session: Session;
}

export function GradesView({ session }: GradesViewProps) {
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

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [itemsMap, setItemsMap] = useState<Record<number, GradeItem[]>>({});
  const [loadingCourse, setLoadingCourse] = useState<number | null>(null);

  const courseById = new Map((allCourses ?? []).map((c) => [c.id, c]));

  async function toggleExpand(courseId: number) {
    if (expandedId === courseId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(courseId);
    if (!itemsMap[courseId]) {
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
  }

  return (
    <div className="fb-panel overflow-hidden">
      <div className="fb-section-header px-4 py-2 text-xs">
        Rekap Nilai Mata Kuliah ({overview?.length ?? 0})
      </div>

      {loading && !overview ? (
        <div className="space-y-2 p-3.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded bg-[#edeff4]" />
          ))}
        </div>
      ) : (
        <div className="divide-y divide-[#d8dfea]">
          {(overview ?? []).map((row) => {
            const course = courseById.get(row.courseid);
            const isOpen = expandedId === row.courseid;
            const items = itemsMap[row.courseid] ?? [];

            return (
              <div key={row.courseid}>
                <button
                  type="button"
                  onClick={() => void toggleExpand(row.courseid)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#f7f9fc]"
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
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-[#8b9dc3]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#8b9dc3]" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="bg-[#f5f7fa] px-4 py-3">
                    <div className="fb-caret-box p-3">
                      {loadingCourse === row.courseid ? (
                        <p className="text-xs text-[#475569]">Memuat rincian nilai...</p>
                      ) : items.length === 0 ? (
                        <p className="text-xs text-[#475569]">Belum ada rincian item nilai.</p>
                      ) : (
                        <div className="divide-y divide-[#d8dfea] text-xs">
                          {items.map((it) => (
                            <div
                              key={it.id}
                              className="flex items-center justify-between gap-3 py-1.5"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-bold text-[#1c1e21]">
                                  {it.itemname ||
                                    (it.itemtype === "course"
                                      ? "Total Mata Kuliah"
                                      : it.itemtype)}
                                </p>
                                {it.feedback && stripHtml(it.feedback) && (
                                  <p className="mt-0.5 text-[11px] text-[#475569]">
                                    {stripHtml(it.feedback)}
                                  </p>
                                )}
                              </div>
                              <div className="shrink-0 text-right">
                                <span className="fb-link font-bold">
                                  {stripHtml(it.gradeformatted) || "-"}
                                </span>
                                {it.percentageformatted && it.percentageformatted !== "-" && (
                                  <span className="ml-1.5 text-[#475569]">
                                    ({it.percentageformatted})
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
