import { motion } from "motion/react";
import {
  AlertTriangle,
  ChevronRight,
  SlidersHorizontal,
  Star,
} from "lucide-react";
import { BrandMascot } from "@/components/BrandMascot";
import {
  ClassicCalendarIcon,
  ClassicCoursesIcon,
} from "@/components/ClassicIcons";
import {
  AnimatedProgressBar,
  SPRING_POP,
  StaggerItem,
} from "@/components/MotionPrimitives";
import { QuickLinksPanel } from "@/components/QuickLinksPanel";
import type {
  AppSettings,
  CalendarEvent,
  Course,
  DashboardWidgetId,
  QuickLink,
} from "@/lib/types";
import {
  cn,
  formatDateTime,
  formatRelativeDeadline,
  isUrgentDeadline,
} from "@/lib/utils";

interface DashboardViewProps {
  courses: Course[];
  events: CalendarEvent[];
  quickLinks: QuickLink[];
  settings: AppSettings;
  loading: boolean;
  onOpenCourse: (course: Course) => void;
  onToggleFavourite: (course: Course) => Promise<boolean>;
  onGoToCourses: () => void;
  onOpenSettings: () => void;
  onOpenWeb: (url: string) => void;
  onAddQuickLink: (link: Omit<QuickLink, "id">) => void;
  onRemoveQuickLink: (id: string) => void;
}

function openEventTarget(
  ev: CalendarEvent,
  courses: Course[],
  onOpenCourse: (course: Course) => void,
  onOpenWeb: (url: string) => void
) {
  const matchedCourse = courses.find((c) => c.id === ev.course?.id);
  if (matchedCourse) {
    onOpenCourse(matchedCourse);
    return;
  }
  const url = ev.action?.url || ev.url;
  if (url) onOpenWeb(url);
}

function getCourseInitials(fullname: string): string {
  const initials = fullname
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return initials || "MK";
}

function UrgentEventsWidget({
  urgentEvents,
  thresholdHours,
  courses,
  onOpenCourse,
  onOpenWeb,
}: {
  urgentEvents: CalendarEvent[];
  thresholdHours: number;
  courses: Course[];
  onOpenCourse: (course: Course) => void;
  onOpenWeb: (url: string) => void;
}) {
  if (urgentEvents.length === 0) return null;

  return (
    <section className="overflow-hidden rounded-md border border-[#c97e7e] bg-[#fff5f5] shadow-xs">
      <div
        className="flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white"
        style={{
          background: "linear-gradient(180deg, #dc5252 0%, #b52626 100%)",
          textShadow: "0 -1px 0 rgba(0,0,0,0.4)",
        }}
      >
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>
          Deadline Urgent (&lt; {thresholdHours} Jam) &mdash; {urgentEvents.length} Tugas
        </span>
      </div>
      <div className="divide-y divide-[#f0d0d0]">
        {urgentEvents.map((ev) => (
          <div
            key={ev.id}
            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#8a1c1c]">{ev.name}</p>
              <p className="truncate text-xs text-[#734a4a]">
                {ev.course?.fullname ?? "Mata Kuliah"} &middot;{" "}
                {formatDateTime(ev.timesort)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded border border-[#e0a8a8] bg-white px-2 py-0.5 text-[11px] font-bold text-[#b52626]">
                {formatRelativeDeadline(ev.timesort)}
              </span>
              <button
                type="button"
                onClick={() => openEventTarget(ev, courses, onOpenCourse, onOpenWeb)}
                className="fb-blue-btn px-2.5 py-1 text-xs"
              >
                Buka
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function UpcomingEventRow({
  ev,
  courses,
  onOpenCourse,
  onOpenWeb,
}: {
  ev: CalendarEvent;
  courses: Course[];
  onOpenCourse: (course: Course) => void;
  onOpenWeb: (url: string) => void;
}) {
  const overdue = ev.timesort < Math.floor(Date.now() / 1000);
  return (
    <div
      onClick={() => openEventTarget(ev, courses, onOpenCourse, onOpenWeb)}
      className="fb-row-interactive flex cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3"
    >
      <div className="min-w-0 flex-1">
        <p className="fb-link truncate text-sm font-bold hover:underline">
          {ev.name}
        </p>
        <p className="mt-0.5 truncate text-xs text-[#556075]">
          {ev.course?.fullname ?? "Mata Kuliah"} &middot;{" "}
          <span className="text-[#475569]">{formatDateTime(ev.timesort)}</span>
        </p>
        <div className="mt-2">
          <span className="fb-caret-box inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-bold">
            <span className={cn(overdue ? "text-[#b81d1d]" : "fb-link")}>
              {formatRelativeDeadline(ev.timesort)}
            </span>
            <span className="text-[#475569]">
              &middot; {ev.modulename || "tugas"}
            </span>
          </span>
        </div>
      </div>
      <ChevronRight className="fb-chevron-nudge h-4 w-4 shrink-0 text-[#8b9dc3]" />
    </div>
  );
}

function UpcomingEventsWidget({
  upcomingEvents,
  loading,
  urgentShown,
  courses,
  onOpenCourse,
  onOpenWeb,
}: {
  upcomingEvents: CalendarEvent[];
  loading: boolean;
  urgentShown: boolean;
  courses: Course[];
  onOpenCourse: (course: Course) => void;
  onOpenWeb: (url: string) => void;
}) {
  const emptyMessage = urgentShown
    ? "Semua deadline masuk kategori Urgent."
    : "Tidak ada deadline mendatang.";

  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center justify-between px-3.5 py-2 text-xs">
        <span className="flex items-center gap-2">
          <ClassicCalendarIcon className="h-5 w-5" />
          Deadline Mendatang ({upcomingEvents.length})
        </span>
      </div>

      <div className="divide-y divide-[#d8dfea]">
        {loading && upcomingEvents.length === 0 ? (
          <div className="space-y-2.5 p-3.5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="fb-skeleton h-14 rounded" />
            ))}
          </div>
        ) : upcomingEvents.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#475569]">
            <BrandMascot variant="badge" className="mx-auto mb-2 h-11 w-11" />
            <p>{emptyMessage}</p>
          </div>
        ) : (
          upcomingEvents.map((ev) => (
            <UpcomingEventRow
              key={ev.id}
              ev={ev}
              courses={courses}
              onOpenCourse={onOpenCourse}
              onOpenWeb={onOpenWeb}
            />
          ))
        )}
      </div>
    </section>
  );
}

function SemesterProgressWidget({
  courseCount,
  avgProgress,
  onGoToCourses,
}: {
  courseCount: number;
  avgProgress: number;
  onGoToCourses: () => void;
}) {
  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center justify-between px-3.5 py-2 text-xs">
        <span className="flex items-center gap-2">
          <ClassicCoursesIcon className="h-5 w-5" />
          Ringkasan Semester Aktif
        </span>
        <button
          type="button"
          onClick={onGoToCourses}
          className="fb-header-chip-btn inline-flex items-center gap-0.5 px-2 py-0.5 text-[11px]"
        >
          Semua Matkul ({courseCount})
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="p-4">
        <div className="mb-1 flex items-center justify-between text-xs text-[#556075]">
          <span>Rata-rata progres {courseCount} mata kuliah aktif</span>
          <span className="font-bold text-[#3b5998]">{avgProgress}%</span>
        </div>
        <AnimatedProgressBar value={avgProgress} trackClassName="h-2.5" />
      </div>
    </section>
  );
}

function PinnedCoursesWidget({
  pinnedCourses,
  onOpenCourse,
  onGoToCourses,
}: {
  pinnedCourses: Course[];
  onOpenCourse: (course: Course) => void;
  onGoToCourses: () => void;
}) {
  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center gap-1.5 px-3.5 py-2 text-xs">
        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-600" />
        Matkul Favorit ({pinnedCourses.length})
      </div>
      <div className="p-3.5">
        {pinnedCourses.length === 0 ? (
          <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
            <span>Belum ada matkul favorit.</span>
            <button
              type="button"
              onClick={onGoToCourses}
              className="fb-silver-btn shrink-0 px-2.5 py-1 text-[11px]"
            >
              Pilih Matkul
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {pinnedCourses.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpenCourse(c)}
                className="fb-silver-btn px-3 py-1.5 text-xs"
              >
                {c.fullname.replace(/\s*-\s*A\d+$/, "")}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function ActiveCoursesWidget({
  courses,
  onOpenCourse,
  onToggleFavourite,
}: {
  courses: Course[];
  onOpenCourse: (course: Course) => void;
  onToggleFavourite: (course: Course) => Promise<boolean>;
}) {
  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center gap-2 px-3.5 py-2 text-xs">
        <ClassicCoursesIcon className="h-5 w-5" />
        Mata Kuliah Semester Aktif ({courses.length})
      </div>
      <div className="grid gap-3 p-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((course) => {
          const progress = Math.min(100, Math.max(0, Math.round(course.progress ?? 0)));
          return (
            <div
              key={course.id}
              onClick={() => onOpenCourse(course)}
              className="fb-card-interactive group cursor-pointer rounded-md border border-[#cfd7e6] bg-[#fafbfd] p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] border border-[#2f477a] bg-gradient-to-b from-[#6d84b4] to-[#3b5998] text-[10px] font-extrabold text-white">
                    {getCourseInitials(course.fullname)}
                  </div>
                  <span className="rounded border border-[#d0d8e8] bg-[#edeff4] px-1.5 py-0.5 text-[10px] font-bold text-[#3b5998]">
                    {course.coursecategory || course.shortname}
                  </span>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.8 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    void onToggleFavourite(course);
                  }}
                  className="p-0.5 text-[#9aa8c2] transition-colors hover:text-amber-500"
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
              </div>
              <h3 className="fb-link mt-2 line-clamp-2 text-xs font-bold group-hover:underline">
                {course.fullname}
              </h3>
              <AnimatedProgressBar value={progress} trackClassName="mt-2.5 h-1.5" />
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function DashboardView({
  courses,
  events,
  quickLinks,
  settings,
  loading,
  onOpenCourse,
  onToggleFavourite,
  onGoToCourses,
  onOpenSettings,
  onOpenWeb,
  onAddQuickLink,
  onRemoveQuickLink,
}: DashboardViewProps) {
  const enabledWidgets = settings.dashboardWidgets.filter((w) => w.enabled);
  const urgentWidgetOn = enabledWidgets.some((w) => w.id === "urgent");

  const urgentEvents = events.filter((ev) =>
    isUrgentDeadline(ev.timesort, settings.urgentThresholdHours)
  );
  const urgentIds = new Set(urgentEvents.map((e) => e.id));
  const upcomingEvents = (
    urgentWidgetOn ? events.filter((ev) => !urgentIds.has(ev.id)) : events
  ).slice(0, 8);

  const avgProgress =
    courses.length > 0
      ? Math.round(
          courses.reduce((sum, c) => sum + (c.progress ?? 0), 0) / courses.length
        )
      : 0;
  const pinnedCourses = courses.filter((c) => c.isfavourite);

  const widgetRenderers: Record<DashboardWidgetId, () => React.ReactNode> = {
    urgent: () => (
      <UrgentEventsWidget
        key="urgent"
        urgentEvents={urgentEvents}
        thresholdHours={settings.urgentThresholdHours}
        courses={courses}
        onOpenCourse={onOpenCourse}
        onOpenWeb={onOpenWeb}
      />
    ),
    upcoming: () => (
      <UpcomingEventsWidget
        key="upcoming"
        upcomingEvents={upcomingEvents}
        loading={loading}
        urgentShown={urgentWidgetOn && urgentEvents.length > 0}
        courses={courses}
        onOpenCourse={onOpenCourse}
        onOpenWeb={onOpenWeb}
      />
    ),
    progress: () => (
      <SemesterProgressWidget
        key="progress"
        courseCount={courses.length}
        avgProgress={avgProgress}
        onGoToCourses={onGoToCourses}
      />
    ),
    pinnedCourses: () => (
      <PinnedCoursesWidget
        key="pinnedCourses"
        pinnedCourses={pinnedCourses}
        onOpenCourse={onOpenCourse}
        onGoToCourses={onGoToCourses}
      />
    ),
    activeCourses: () => (
      <ActiveCoursesWidget
        key="activeCourses"
        courses={courses}
        onOpenCourse={onOpenCourse}
        onToggleFavourite={onToggleFavourite}
      />
    ),
    quickLinks: () => (
      <div key="quickLinks">
        <QuickLinksPanel
          quickLinks={quickLinks}
          variant="card"
          onOpenWeb={onOpenWeb}
          onAdd={onAddQuickLink}
          onRemove={onRemoveQuickLink}
        />
      </div>
    ),
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={onOpenSettings}
          className="fb-silver-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px]"
        >
          <SlidersHorizontal className="h-3 w-3 text-[#3b5998]" />
          Atur Widget
        </button>
      </div>

      {enabledWidgets.length === 0 ? (
        <div className="fb-panel p-8 text-center">
          <p className="text-sm font-bold text-[#1d3566]">
            Semua widget disembunyikan
          </p>
          <button
            type="button"
            onClick={onOpenSettings}
            className="fb-blue-btn mt-3 px-4 py-1.5 text-xs"
          >
            Atur Widget
          </button>
        </div>
      ) : (
        enabledWidgets.map((w, idx) => (
          <StaggerItem key={w.id} index={idx}>
            {widgetRenderers[w.id]()}
          </StaggerItem>
        ))
      )}
    </div>
  );
}
