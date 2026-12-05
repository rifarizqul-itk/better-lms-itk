import { useMemo, useState } from "react";
import { ChevronRight, Search, Star } from "lucide-react";
import { useSmartCache } from "@/hooks/useSmartCache";
import { getEnrolledCourses } from "@/lib/moodle";
import type { Course, Session } from "@/lib/types";
import { cn } from "@/lib/utils";

type FilterTab = "inprogress" | "favourites" | "past" | "all";

interface CoursesViewProps {
  session: Session;
  defaultTab?: FilterTab;
  onOpenCourse: (course: Course) => void;
  onToggleFavourite: (course: Course) => Promise<boolean>;
}

const TABS: Array<{ id: FilterTab; label: string }> = [
  { id: "inprogress", label: "Semester Aktif" },
  { id: "favourites", label: "Favorit" },
  { id: "past", label: "Lampau" },
  { id: "all", label: "Semua" },
];

export function CoursesView({
  session,
  defaultTab = "inprogress",
  onOpenCourse,
  onToggleFavourite,
}: CoursesViewProps) {
  const [tab, setTab] = useState<FilterTab>(defaultTab);
  const [query, setQuery] = useState("");

  const {
    data: courses,
    loading,
    setLocalData,
  } = useSmartCache<Course[]>(
    `courses:${session.userid}:${tab}`,
    () => getEnrolledCourses(session, tab),
    [session.userid, tab]
  );

  async function handleStarClick(course: Course) {
    const optimistic = !course.isfavourite;
    setLocalData((prev) => {
      if (!prev) return prev;
      if (tab === "favourites" && !optimistic) {
        return prev.filter((c) => c.id !== course.id);
      }
      return prev.map((c) =>
        c.id === course.id ? { ...c, isfavourite: optimistic } : c
      );
    });
    const actual = await onToggleFavourite(course);
    if (actual !== optimistic) {
      setLocalData((prev) =>
        prev
          ? prev.map((c) =>
              c.id === course.id ? { ...c, isfavourite: actual } : c
            )
          : prev
      );
    }
  }

  const grouped = useMemo(() => {
    const list = courses ?? [];
    const q = query.trim().toLowerCase();
    const filtered = q
      ? list.filter(
          (c) =>
            c.fullname.toLowerCase().includes(q) ||
            c.shortname.toLowerCase().includes(q) ||
            (c.coursecategory ?? "").toLowerCase().includes(q)
        )
      : list;

    const map = new Map<string, Course[]>();
    for (const c of filtered) {
      const cat = c.coursecategory || "Lainnya";
      const arr = map.get(cat) ?? [];
      arr.push(c);
      map.set(cat, arr);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [courses, query]);

  return (
    <div className="fb-panel overflow-hidden">
      {/* Silver Search Bar */}
      <div className="fb-search-strip-silver px-3.5 py-2.5">
        <div className="fb-search-pill flex items-center gap-2 px-3 py-1.5">
          <Search className="h-4 w-4 shrink-0 text-[#8995a8]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari mata kuliah atau kode semester..."
            className="w-full bg-transparent text-xs text-[#1c1e21] placeholder-[#5a677d] outline-none"
          />
        </div>
      </div>

      {/* Silver Filter Action Bar */}
      <div className="fb-silver-bar grid grid-cols-4 gap-1.5 px-3 py-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "fb-silver-btn py-1.5 text-center",
              tab === t.id && "fb-silver-btn-active"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Grouped Course Rows */}
      {loading && !courses ? (
        <div className="space-y-2 p-3.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded bg-[#edeff4]" />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <div className="p-10 text-center text-xs text-[#475569]">
          Tidak ada mata kuliah yang cocok.
        </div>
      ) : (
        grouped.map(([semester, list]) => (
          <div key={semester}>
            <div className="fb-section-header px-4 py-1.5 text-xs">
              {semester} ({list.length})
            </div>
            <div className="divide-y divide-[#d8dfea]">
              {list.map((course) => {
                const progress = Math.round(course.progress ?? 0);
                const initials = course.fullname
                  .split(/\s+/)
                  .filter((w) => w.length > 2)
                  .slice(0, 2)
                  .map((w) => w[0]?.toUpperCase())
                  .join("");

                return (
                  <div
                    key={course.id}
                    onClick={() => onOpenCourse(course)}
                    className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition hover:bg-[#f7f9fc]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] border border-[#2f477a] bg-gradient-to-b from-[#6d84b4] to-[#3b5998] text-xs font-extrabold text-white shadow-xs">
                        {initials || "MK"}
                      </div>
                      <div className="min-w-0">
                        <p className="fb-link truncate text-sm font-bold hover:underline">
                          {course.fullname}
                        </p>
                        <p className="text-[11px] text-[#475569]">
                          {course.shortname} &middot; {progress}% selesai
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleStarClick(course);
                        }}
                        className="p-1 text-[#9aa8c2] hover:text-amber-500"
                      >
                        <Star
                          className={cn(
                            "h-4 w-4",
                            course.isfavourite && "fill-amber-400 text-amber-400"
                          )}
                        />
                      </button>
                      <ChevronRight className="h-4 w-4 text-[#8b9dc3]" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
