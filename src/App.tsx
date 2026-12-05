import { useCallback, useEffect, useState } from "react";
import { ExternalLink, RefreshCw, Settings, Star } from "lucide-react";
import {
  ClassicCoursesIcon,
  ClassicGradesIcon,
  ClassicMessagesIcon,
  ClassicNewsFeedIcon,
  ClassicProfileIcon,
} from "@/components/ClassicIcons";
import { CourseDetailView } from "@/components/CourseDetailView";
import { CoursesView } from "@/components/CoursesView";
import { DashboardView } from "@/components/DashboardView";
import { GradesView } from "@/components/GradesView";
import { LoginView } from "@/components/LoginView";
import { NotificationsView } from "@/components/NotificationsView";
import { QuickLinksPanel } from "@/components/QuickLinksPanel";
import { SettingsView } from "@/components/SettingsView";
import { useSmartCache } from "@/hooks/useSmartCache";
import {
  getEnrolledCourses,
  getNotifications,
  getUpcomingEvents,
  openInWebAutologin,
  setCourseFavourite,
} from "@/lib/moodle";
import { checkAndNotifyDeadlines } from "@/lib/notifications";
import {
  clearSession,
  DEFAULT_SETTINGS,
  loadQuickLinks,
  loadSession,
  loadSettings,
  saveQuickLinks,
  saveSession,
  saveSettings,
} from "@/lib/storage";
import type {
  AppSettings,
  CalendarEvent,
  Course,
  MoodleNotification,
  QuickLink,
  Session,
} from "@/lib/types";
import { cn, formatSyncTime } from "@/lib/utils";

type NavTab = "dashboard" | "courses" | "grades" | "notifications" | "settings";

export function App() {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [nav, setNav] = useState<NavTab>("dashboard");
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [quickLinks, setQuickLinks] = useState<QuickLink[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    Promise.all([loadSession(), loadQuickLinks(), loadSettings()])
      .then(([savedSession, savedLinks, savedSettings]) => {
        setSession(savedSession);
        setQuickLinks(savedLinks);
        setSettings(savedSettings);
      })
      .finally(() => setBooting(false));
  }, []);

  const activeCoursesCache = useSmartCache<Course[]>(
    session ? `courses:${session.userid}:inprogress` : null,
    () => getEnrolledCourses(session!, "inprogress"),
    [session?.userid]
  );

  const eventsCache = useSmartCache<CalendarEvent[]>(
    session ? `events:${session.userid}` : null,
    () => getUpcomingEvents(session!, 25),
    [session?.userid]
  );

  const notifsCache = useSmartCache<{
    notifications: MoodleNotification[];
    unreadcount: number;
  }>(
    session ? `notifs:${session.userid}` : null,
    () => getNotifications(session!, 25),
    [session?.userid]
  );

  // Local OS deadline notifications respecting user settings
  useEffect(() => {
    if (eventsCache.data && eventsCache.data.length > 0) {
      void checkAndNotifyDeadlines(eventsCache.data, settings);
    }
  }, [eventsCache.data, settings.notificationsEnabled, settings.reminderHours]);

  // Background auto-sync interval respecting user settings
  useEffect(() => {
    if (!session || settings.autoSyncMinutes <= 0) return;
    const ms = settings.autoSyncMinutes * 60 * 1000;
    const timer = setInterval(() => {
      void activeCoursesCache.refresh();
      void eventsCache.refresh();
      void notifsCache.refresh();
    }, ms);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.userid, settings.autoSyncMinutes]);

  async function handleUpdateSettings(next: AppSettings) {
    setSettings(next);
    await saveSettings(next);
  }

  async function handleLoginSuccess(newSession: Session) {
    await saveSession(newSession);
    setSession(newSession);
    setNav("dashboard");
    showToast(`Selamat datang, ${newSession.fullname}!`);
  }

  async function handleLogout() {
    await clearSession();
    setSession(null);
    setSelectedCourse(null);
    setNav("dashboard");
  }

  async function handleOpenWeb(url: string, title?: string) {
    if (!session) return;
    try {
      const res = await openInWebAutologin(session, url, {
        mode: settings.webOpenMode,
        useAutologin: settings.useAutologin,
        title,
      });
      if (res.note) showToast(res.note);
    } catch (err) {
      showToast(
        `Gagal membuka browser: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  async function handleToggleFavourite(course: Course): Promise<boolean> {
    if (!session) return Boolean(course.isfavourite);
    const nextFav = !course.isfavourite;
    activeCoursesCache.setLocalData((prev) =>
      prev
        ? prev.map((c) => (c.id === course.id ? { ...c, isfavourite: nextFav } : c))
        : prev
    );
    try {
      await setCourseFavourite(session, course.id, nextFav);
      showToast(nextFav ? "Ditambahkan ke Favorit" : "Dihapus dari Favorit");
      return nextFav;
    } catch {
      void activeCoursesCache.refresh();
      return Boolean(course.isfavourite);
    }
  }

  async function handleAddQuickLink(link: Omit<QuickLink, "id">) {
    const next = [...quickLinks, { ...link, id: crypto.randomUUID() }];
    setQuickLinks(next);
    await saveQuickLinks(next);
  }

  async function handleRemoveQuickLink(id: string) {
    const next = quickLinks.filter((q) => q.id !== id);
    setQuickLinks(next);
    await saveQuickLinks(next);
  }

  async function handleRefreshAll() {
    await Promise.all([
      activeCoursesCache.refresh(),
      eventsCache.refresh(),
      notifsCache.refresh(),
    ]);
    showToast("Data berhasil disinkronkan");
  }

  if (booting) {
    return (
      <div
        className="flex h-screen items-center justify-center"
        style={{ background: "linear-gradient(180deg, #5c76ab 0%, #3b5998 100%)" }}
      >
        <span className="fb-wordmark text-2xl">betterlms</span>
      </div>
    );
  }

  if (!session) {
    return <LoginView onSuccess={handleLoginSuccess} />;
  }

  const activeCourses = activeCoursesCache.data ?? [];
  const pinnedCourses = activeCourses.filter((c) => c.isfavourite);
  const unreadCount = notifsCache.data?.unreadcount ?? 0;
  const isSyncing =
    activeCoursesCache.syncing || eventsCache.syncing || notifsCache.syncing;

  const primaryNavItems: Array<{
    id: Exclude<NavTab, "settings">;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: "dashboard",
      label: "Dashboard",
      shortLabel: "Dashboard",
      icon: <ClassicNewsFeedIcon className="h-6 w-6 shrink-0" />,
    },
    {
      id: "courses",
      label: "Mata Kuliah",
      shortLabel: "Matkul",
      icon: <ClassicCoursesIcon className="h-6 w-6 shrink-0" />,
    },
    {
      id: "grades",
      label: "Nilai",
      shortLabel: "Nilai",
      icon: <ClassicGradesIcon className="h-6 w-6 shrink-0" />,
    },
    {
      id: "notifications",
      label: "Notifikasi",
      shortLabel: "Notif",
      icon: <ClassicMessagesIcon className="h-6 w-6 shrink-0" />,
      badge: unreadCount,
    },
  ];

  const contextualWebUrl = selectedCourse
    ? `${session.baseUrl}/course/view.php?id=${selectedCourse.id}`
    : `${session.baseUrl}/my/`;

  const mobileTitle =
    nav === "courses"
      ? "Mata Kuliah"
      : nav === "grades"
        ? "Nilai"
        : nav === "settings"
          ? "Pengaturan"
          : "Notifikasi";

  const fontScaleClass =
    settings.fontSize === "compact"
      ? "text-[13px]"
      : settings.fontSize === "large"
        ? "text-[15px]"
        : "";

  return (
    <div
      className={cn(
        "flex h-screen flex-col bg-[#e5eaf1] text-[#1c1e21]",
        fontScaleClass
      )}
    >
      {/* Full-Width Top Glossy Navy Navbar */}
      <header className="fb-navbar z-30 flex h-12 shrink-0 items-center justify-between gap-2 px-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {selectedCourse ? (
            <button
              type="button"
              onClick={() => setSelectedCourse(null)}
              className="fb-back-btn shrink-0"
            >
              Kembali
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSelectedCourse(null);
                setNav("dashboard");
              }}
              className="fb-wordmark shrink-0 text-xl"
            >
              betterlms
            </button>
          )}
        </div>

        {/* Mobile Center Title on non-Dashboard tabs */}
        {!selectedCourse && nav !== "dashboard" && (
          <span className="truncate text-sm font-bold text-white drop-shadow-[0_-1px_0_rgba(0,0,0,0.5)] md:hidden">
            {mobileTitle}
          </span>
        )}

        {/* Right Glossy Bevel Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleRefreshAll()}
            disabled={isSyncing}
            title={`Terakhir sinkron: ${formatSyncTime(activeCoursesCache.updatedAt)}`}
            className="fb-nav-btn inline-flex items-center gap-1 px-2.5 py-1.5 disabled:opacity-70"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isSyncing && "animate-spin")} />
            <span className="hidden sm:inline">Sync</span>
          </button>

          <button
            type="button"
            onClick={() =>
              handleOpenWeb(
                contextualWebUrl,
                selectedCourse ? selectedCourse.fullname : "E-Learning ITK"
              )
            }
            title={
              selectedCourse
                ? `Buka matkul ini (${settings.webOpenMode === "in-app" ? "In-App Browser" : "External Browser"})`
                : `Buka E-Learning ITK (${settings.webOpenMode === "in-app" ? "In-App Browser" : "External Browser"})`
            }
            className="fb-nav-btn inline-flex items-center gap-1 px-2.5 py-1.5"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {selectedCourse ? "Buka di Web" : "Web ITK"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedCourse(null);
              setNav(nav === "settings" ? "dashboard" : "settings");
            }}
            title="Pengaturan"
            className={cn(
              "fb-nav-btn inline-flex items-center gap-1 px-2.5 py-1.5",
              !selectedCourse && nav === "settings" && "brightness-125"
            )}
          >
            <Settings className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </header>

      {/* Body: 2-Area Desktop (Left Sidebar + 1 Wide Main Column) / Full-Width Mobile */}
      <div className="flex min-h-0 flex-1">
        {/* Desktop Left Sidebar */}
        <aside className="fb-sidebar hidden w-64 shrink-0 flex-col overflow-y-auto md:flex">
          {/* Student Profile Strip */}
          <div className="border-b border-[#c5cedd] bg-white/60 px-3.5 py-3">
            <p className="truncate text-xs font-bold text-[#1d3566]">
              {session.fullname}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[#475569]">
              NIM {session.username} &middot;{" "}
              {isSyncing ? "Menyinkronkan..." : formatSyncTime(activeCoursesCache.updatedAt)}
            </p>
          </div>

          {/* Main Navigation + Settings */}
          <nav className="space-y-1 p-2.5">
            {primaryNavItems.map((item) => {
              const active = !selectedCourse && nav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedCourse(null);
                    setNav(item.id);
                  }}
                  className={cn(
                    "fb-sidebar-item flex w-full items-center justify-between px-2.5 py-2 text-left text-xs font-bold",
                    active && "fb-sidebar-item-active"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="fb-red-badge flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px]">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setSelectedCourse(null);
                setNav("settings");
              }}
              className={cn(
                "fb-sidebar-item flex w-full items-center gap-2.5 px-2.5 py-2 text-left text-xs font-bold",
                !selectedCourse && nav === "settings" && "fb-sidebar-item-active"
              )}
            >
              <ClassicProfileIcon className="h-6 w-6 shrink-0" />
              <span>Pengaturan</span>
            </button>
          </nav>

          {/* Pinned / Favourited Courses ONLY */}
          <div className="border-t border-[#c5cedd] px-2.5 py-3">
            <p className="mb-1.5 flex items-center gap-1 px-2 text-[10px] font-extrabold tracking-wider text-[#5b6b86] uppercase">
              <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
              Matkul Favorit ({pinnedCourses.length})
            </p>
            {pinnedCourses.length === 0 ? (
              <p className="px-2 text-[11px] leading-relaxed text-[#475569]">
                Klik ikon bintang di menu <strong>Mata Kuliah</strong> untuk pin matkul di sini.
              </p>
            ) : (
              <div className="space-y-0.5">
                {pinnedCourses.map((course) => {
                  const isSelected = selectedCourse?.id === course.id;
                  const cleanName = course.fullname.replace(/\s*-\s*A\d+$/, "");
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => setSelectedCourse(course)}
                      className={cn(
                        "fb-sidebar-item flex w-full items-center gap-2 px-2 py-1.5 text-left text-xs",
                        isSelected && "fb-sidebar-item-active font-bold"
                      )}
                    >
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#3b5998]" />
                      <span className="truncate">{cleanName}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Shared Quick Links Component */}
          <QuickLinksPanel
            quickLinks={quickLinks}
            variant="sidebar"
            onOpenWeb={(url) => void handleOpenWeb(url)}
            onAdd={handleAddQuickLink}
            onRemove={handleRemoveQuickLink}
          />
        </aside>

        {/* Main Wide Column */}
        <main className="flex-1 overflow-y-auto px-3 py-4 pb-20 sm:px-5 md:px-7 md:py-6 md:pb-8">
          <div className="mx-auto w-full max-w-4xl">
            {selectedCourse ? (
              <CourseDetailView
                session={session}
                course={selectedCourse}
                defaultCollapsed={settings.defaultCourseSectionsCollapsed}
                onOpenWeb={(url) => void handleOpenWeb(url, selectedCourse.fullname)}
                onToast={showToast}
              />
            ) : nav === "dashboard" ? (
              <DashboardView
                courses={activeCourses}
                events={eventsCache.data ?? []}
                quickLinks={quickLinks}
                settings={settings}
                loading={activeCoursesCache.loading || eventsCache.loading}
                onOpenCourse={setSelectedCourse}
                onToggleFavourite={handleToggleFavourite}
                onGoToCourses={() => setNav("courses")}
                onOpenSettings={() => setNav("settings")}
                onOpenWeb={(url) => void handleOpenWeb(url)}
                onAddQuickLink={handleAddQuickLink}
                onRemoveQuickLink={handleRemoveQuickLink}
              />
            ) : nav === "courses" ? (
              <CoursesView
                session={session}
                defaultTab={settings.defaultCoursesTab}
                onOpenCourse={setSelectedCourse}
                onToggleFavourite={handleToggleFavourite}
              />
            ) : nav === "grades" ? (
              <GradesView session={session} />
            ) : nav === "notifications" ? (
              <NotificationsView
                session={session}
                notifications={notifsCache.data?.notifications ?? []}
                loading={notifsCache.loading}
                onRefresh={() => void notifsCache.refresh()}
                onOpenWeb={(url) => void handleOpenWeb(url)}
              />
            ) : (
              <SettingsView
                session={session}
                settings={settings}
                onUpdateSettings={(next) => void handleUpdateSettings(next)}
                onLogout={() => void handleLogout()}
                onAfterClearCache={() => void handleRefreshAll()}
                onToast={showToast}
              />
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Segmented Glossy Tab Bar */}
      <nav className="safe-bottom fixed right-0 bottom-0 left-0 z-40 grid grid-cols-4 border-t border-[#1d315c] md:hidden">
        {primaryNavItems.map((item) => {
          const active = !selectedCourse && nav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedCourse(null);
                setNav(item.id);
              }}
              className={cn(
                "fb-seg-tab relative flex flex-col items-center justify-center py-2.5 text-[11px]",
                active && "fb-seg-tab-active"
              )}
            >
              <span>{item.shortLabel}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="fb-red-badge absolute -top-2 right-2 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px]">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Classic Toast */}
      {toast && (
        <div className="fixed right-4 bottom-16 z-50 rounded-md border border-[#1d315c] bg-[#294174]/95 px-3.5 py-2 text-xs font-bold text-white shadow-lg md:bottom-5">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
