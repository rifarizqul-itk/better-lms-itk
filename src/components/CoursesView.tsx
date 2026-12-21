import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BookPlus, ChevronRight, Search, Star } from "lucide-react";
import { EASE_ORGANIC, SPRING_POP } from "@/components/MotionPrimitives";
import { useSmartCache } from "@/hooks/useSmartCache";
import { getEnrolledCourses } from "@/lib/moodle";
import type { Course, Session } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CourseCatalogModal } from "./CourseCatalogModal";

type FilterTab = "inprogress" | "favourites" | "past" | "all";

interface CoursesViewProps {
  session: Session;
  defaultTab?: FilterTab;
  onOpenCourse: (course: Course) => void;
  onToggleFavourite: (course: Course) => Promise<boolean>;
  onToast?: (msg: string) => void;
  onCoursesChanged?: () => void;
}

const TABS: Array<{ id: FilterTab; label: string; shortLabel?: string }> = [
  { id: "inprogress", label: "Semester Aktif", shortLabel: "Aktif" },
  { id: "favourites", label: "Favorit" },
  { id: "past", label: "Lampau" },
  { id: "all", label: "Semua" },
];

function getCourseInitials(fullname: string): string {
  return fullname
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

function groupAndFilterCourses(
  courses: Course[] | null,
  query: string
): Array<[string, Course[]]> {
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
}

function CourseRowItem({
  course,
  onOpenCourse,
  onStarClick,
}: {
  course: Course;
  onOpenCourse: (course: Course) => void;
  onStarClick: (course: Course) => void;
}) {
  const progress = Math.round(course.progress ?? 0);
  const initials = getCourseInitials(course.fullname);

  return (
    <div
      onClick={() => onOpenCourse(course)}
      className="fb-row-interactive flex cursor-pointer items-center justify-between gap-3 px-4 py-3"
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
        <motion.button
          type="button"
          whileTap={{ scale: 0.8 }}
          onClick={(e) => {
            e.stopPropagation();
            onStarClick(course);
          }}
          className="p-1 text-[#9aa8c2] transition-colors hover:text-amber-500"
        >
          <motion.span
            key={String(course.isfavourite)}
            initial={false}
            animate={{ scale: [0.85, 1.18, 1] }}
            transition={SPRING_POP}
            className="inline-flex"
          >
            <Star
              className={cn(
                "h-4 w-4",
                course.isfavourite && "fill-amber-400 text-amber-400"
              )}
            />
          </motion.span>
        </motion.button>
        <ChevronRight className="fb-chevron-nudge h-4 w-4 text-[#8b9dc3]" />
      </div>
    </div>
  );
}

function CourseGroupList({
  loading,
  courses,
  grouped,
  onOpenCourse,
  onStarClick,
}: {
  loading: boolean;
  courses: Course[] | null;
  grouped: Array<[string, Course[]]>;
  onOpenCourse: (course: Course) => void;
  onStarClick: (course: Course) => void;
}) {
  if (loading && !courses) {
    return (
      <div className="space-y-2 p-3.5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="fb-skeleton h-14 rounded" />
        ))}
      </div>
    );
  }
  if (grouped.length === 0) {
    return (
      <div className="p-10 text-center text-xs text-[#475569]">
        Tidak ditemukan.
      </div>
    );
  }
  return (
    <>
      {grouped.map(([semester, list]) => (
        <div key={semester}>
          <div className="fb-section-header px-4 py-1.5 text-xs">
            {semester} ({list.length})
          </div>
          <div className="divide-y divide-[#d8dfea]">
            {list.map((course) => (
              <CourseRowItem
                key={course.id}
                course={course}
                onOpenCourse={onOpenCourse}
                onStarClick={onStarClick}
              />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

function updateCourseFavouriteList(
  prev: Course[] | null,
  spec: { courseId: number; isFavourite: boolean; removeUnfavoured: boolean }
): Course[] | null {
  if (!prev) return prev;
  if (spec.removeUnfavoured && !spec.isFavourite) {
    return prev.filter((c) => c.id !== spec.courseId);
  }
  return prev.map((c) =>
    c.id === spec.courseId ? { ...c, isfavourite: spec.isFavourite } : c
  );
}

function CoursesSearchBar({
  query,
  onChangeQuery,
  onOpenCatalog,
}: {
  query: string;
  onChangeQuery: (v: string) => void;
  onOpenCatalog: () => void;
}) {
  return (
    <div className="fb-search-strip-silver flex items-center gap-2 px-3.5 py-2.5">
      <div className="fb-search-pill flex flex-1 items-center gap-2 px-3 py-1.5">
        <Search className="h-4 w-4 shrink-0 text-[#8995a8]" />
        <input
          type="text"
          value={query}
          onChange={(e) => onChangeQuery(e.target.value)}
          placeholder="Cari mata kuliah..."
          className="w-full bg-transparent text-xs text-[#1c1e21] placeholder-[#5a677d] outline-none"
        />
      </div>
      <button
        type="button"
        onClick={onOpenCatalog}
        className="fb-blue-btn inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1.5 text-xs"
      >
        <BookPlus className="h-3.5 w-3.5" />
        <span>Katalog</span>
      </button>
    </div>
  );
}

function CoursesFilterTabs({
  tab,
  onSelectTab,
}: {
  tab: FilterTab;
  onSelectTab: (t: FilterTab) => void;
}) {
  return (
    <div className="fb-silver-bar grid grid-cols-4 gap-1.5 px-3 py-2">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onSelectTab(t.id)}
          className={cn(
            "fb-silver-btn truncate px-1.5 py-1.5 text-center",
            tab === t.id && "fb-silver-btn-active"
          )}
        >
          {t.shortLabel ? (
            <>
              <span className="sm:hidden">{t.shortLabel}</span>
              <span className="hidden sm:inline">{t.label}</span>
            </>
          ) : (
            t.label
          )}
        </button>
      ))}
    </div>
  );
}

export function CoursesView({
  session,
  defaultTab = "inprogress",
  onOpenCourse,
  onToggleFavourite,
  onToast,
  onCoursesChanged,
}: CoursesViewProps) {
  const [tab, setTab] = useState<FilterTab>(defaultTab);
  const [query, setQuery] = useState("");
  const [showCatalog, setShowCatalog] = useState(false);

  const {
    data: courses,
    loading,
    refresh,
    setLocalData,
  } = useSmartCache<Course[]>(
    `courses:${session.userid}:${tab}`,
    () => getEnrolledCourses(session, tab),
    [session.userid, tab]
  );

  async function handleStarClick(course: Course) {
    const optimistic = !course.isfavourite;
    setLocalData((prev) =>
      updateCourseFavouriteList(prev, {
        courseId: course.id,
        isFavourite: optimistic,
        removeUnfavoured: tab === "favourites",
      })
    );
    const actual = await onToggleFavourite(course);
    if (actual !== optimistic) {
      setLocalData((prev) =>
        updateCourseFavouriteList(prev, {
          courseId: course.id,
          isFavourite: actual,
          removeUnfavoured: false,
        })
      );
    }
  }

  const grouped = useMemo(
    () => groupAndFilterCourses(courses, query),
    [courses, query]
  );

  return (
    <div className="fb-panel overflow-hidden">
      <CoursesSearchBar
        query={query}
        onChangeQuery={setQuery}
        onOpenCatalog={() => setShowCatalog(true)}
      />
      <CoursesFilterTabs tab={tab} onSelectTab={setTab} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: EASE_ORGANIC }}
        >
          <CourseGroupList
            loading={loading}
            courses={courses}
            grouped={grouped}
            onOpenCourse={onOpenCourse}
            onStarClick={(c) => void handleStarClick(c)}
          />
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>
        {showCatalog && (
          <CourseCatalogModal
            key="course-catalog-modal"
            session={session}
            onClose={() => setShowCatalog(false)}
            onEnrolled={() => {
              void refresh();
              onCoursesChanged?.();
            }}
            onToast={(msg) => onToast?.(msg)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
