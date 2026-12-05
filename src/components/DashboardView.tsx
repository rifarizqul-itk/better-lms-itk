import {
  AlertTriangle,
  ChevronRight,
  SlidersHorizontal,
  Star,
} from "lucide-react";
import {
  ClassicCalendarIcon,
  ClassicCoursesIcon,
} from "@/components/ClassicIcons";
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

  function renderWidget(id: DashboardWidgetId) {
    switch (id) {
      case "urgent": {
        if (urgentEvents.length === 0) return null;
        return (
          <section
            key={id}
            className="overflow-hidden rounded-md border border-[#c97e7e] bg-[#fff5f5] shadow-xs"
          >
            <div
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white"
              style={{
                background: "linear-gradient(180deg, #dc5252 0%, #b52626 100%)",
                textShadow: "0 -1px 0 rgba(0,0,0,0.4)",
              }}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Deadline Urgent (&lt; {settings.urgentThresholdHours} Jam) &mdash;{" "}
                {urgentEvents.length} Tugas
              </span>
            </div>
            <div className="divide-y divide-[#f0d0d0]">
              {urgentEvents.map((ev) => {
                const matchedCourse = courses.find((c) => c.id === ev.course?.id);
                return (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#8a1c1c]">
                        {ev.name}
                      </p>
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
                        onClick={() => {
                          if (matchedCourse) onOpenCourse(matchedCourse);
                          else if (ev.action?.url || ev.url) {
                            onOpenWeb(ev.action?.url || ev.url!);
                          }
                        }}
                        className="fb-blue-btn px-2.5 py-1 text-xs"
                      >
                        Buka
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      }

      case "upcoming": {
        return (
          <section key={id} className="fb-panel overflow-hidden">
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
                    <div key={i} className="h-14 animate-pulse rounded bg-[#edeff4]" />
                  ))}
                </div>
              ) : upcomingEvents.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#475569]">
                  {urgentWidgetOn && urgentEvents.length > 0
                    ? "Semua deadline saat ini sudah tampil di bagian Urgent di atas."
                    : "Tidak ada deadline dalam waktu dekat. Santai dulu!"}
                </div>
              ) : (
                upcomingEvents.map((ev) => {
                  const matchedCourse = courses.find((c) => c.id === ev.course?.id);
                  const overdue = ev.timesort < Math.floor(Date.now() / 1000);
                  return (
                    <div
                      key={ev.id}
                      onClick={() => {
                        if (matchedCourse) onOpenCourse(matchedCourse);
                        else if (ev.action?.url || ev.url) {
                          onOpenWeb(ev.action?.url || ev.url!);
                        }
                      }}
                      className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3 transition hover:bg-[#f7f9fc]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="fb-link truncate text-sm font-bold hover:underline">
                          {ev.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#556075]">
                          {ev.course?.fullname ?? "Mata Kuliah"} &middot;{" "}
                          <span className="text-[#475569]">
                            {formatDateTime(ev.timesort)}
                          </span>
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
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (matchedCourse) onOpenCourse(matchedCourse);
                          else if (ev.action?.url || ev.url) {
                            onOpenWeb(ev.action?.url || ev.url!);
                          }
                        }}
                        className="fb-silver-btn shrink-0 px-3 py-1.5 text-xs"
                      >
                        Buka
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        );
      }

      case "progress": {
        return (
          <section key={id} className="fb-panel overflow-hidden">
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
                Semua Matkul ({courses.length})
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="p-4">
              <div className="mb-1 flex items-center justify-between text-xs text-[#556075]">
                <span>Rata-rata progres {courses.length} mata kuliah aktif</span>
                <span className="font-bold text-[#3b5998]">{avgProgress}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full border border-[#b4bcc8] bg-[#e5eaf1]">
                <div
                  className="h-full bg-gradient-to-b from-[#6f87b7] to-[#3b5998] transition-all"
                  style={{ width: `${avgProgress}%` }}
                />
              </div>
            </div>
          </section>
        );
      }

      case "pinnedCourses": {
        return (
          <section key={id} className="fb-panel overflow-hidden">
            <div className="fb-section-header flex items-center gap-1.5 px-3.5 py-2 text-xs">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-600" />
              Matkul Favorit ({pinnedCourses.length})
            </div>
            <div className="p-3.5">
              {pinnedCourses.length === 0 ? (
                <p className="text-xs text-[#475569]">
                  Belum ada matkul favorit. Klik ikon bintang di menu Mata Kuliah untuk menambahkan.
                </p>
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

      case "activeCourses": {
        return (
          <section key={id} className="fb-panel overflow-hidden">
            <div className="fb-section-header flex items-center gap-2 px-3.5 py-2 text-xs">
              <ClassicCoursesIcon className="h-5 w-5" />
              Mata Kuliah Semester Aktif ({courses.length})
            </div>
            <div className="grid gap-3 p-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((course) => {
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
                    className="group cursor-pointer rounded-md border border-[#cfd7e6] bg-[#fafbfd] p-3 transition hover:border-[#6d84b4] hover:bg-white"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] border border-[#2f477a] bg-gradient-to-b from-[#6d84b4] to-[#3b5998] text-[10px] font-extrabold text-white">
                          {initials || "MK"}
                        </div>
                        <span className="rounded border border-[#d0d8e8] bg-[#edeff4] px-1.5 py-0.5 text-[10px] font-bold text-[#3b5998]">
                          {course.coursecategory || course.shortname}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onToggleFavourite(course);
                        }}
                        className="p-0.5 text-[#9aa8c2] hover:text-amber-500"
                      >
                        <Star
                          className={cn(
                            "h-4 w-4",
                            course.isfavourite && "fill-amber-400 text-amber-400"
                          )}
                        />
                      </button>
                    </div>
                    <h3 className="fb-link mt-2 line-clamp-2 text-xs font-bold group-hover:underline">
                      {course.fullname}
                    </h3>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full border border-[#b4bcc8] bg-[#e5eaf1]">
                      <div
                        className="h-full bg-gradient-to-b from-[#6f87b7] to-[#3b5998]"
                        style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      }

      case "quickLinks": {
        return (
          <div key={id}>
            <QuickLinksPanel
              quickLinks={quickLinks}
              variant="card"
              onOpenWeb={onOpenWeb}
              onAdd={onAddQuickLink}
              onRemove={onRemoveQuickLink}
            />
          </div>
        );
      }
    }
  }

  return (
    <div className="space-y-4">
      {/* Compact Top Control to customize modular widgets */}
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={onOpenSettings}
          className="fb-silver-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px]"
        >
          <SlidersHorizontal className="h-3 w-3 text-[#3b5998]" />
          Atur Widget Dashboard
        </button>
      </div>

      {enabledWidgets.length === 0 ? (
        <div className="fb-panel p-8 text-center">
          <p className="text-sm font-bold text-[#1d3566]">
            Semua widget Dashboard sedang disembunyikan.
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Aktifkan kembali widget yang kamu butuhkan lewat menu Settings.
          </p>
          <button
            type="button"
            onClick={onOpenSettings}
            className="fb-blue-btn mt-3 px-4 py-1.5 text-xs"
          >
            Buka Pengaturan Dashboard
          </button>
        </div>
      ) : (
        enabledWidgets.map((w) => renderWidget(w.id))
      )}
    </div>
  );
}
