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

interface PrimaryNavItem {
  id: Exclude<NavTab, "settings">;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
  badge?: number;
}

const MOBILE_TITLES: Record<NavTab, string> = {
  dashboard: "Dashboard",
  courses: "Mata Kuliah",
  grades: "Nilai",
  notifications: "Notifikasi",
  settings: "Pengaturan",
};

const FONT_SIZE_CLASSES: Record<AppSettings["fontSize"], string> = {
  compact: "text-[13px]",
  normal: "",
  large: "text-[15px]",
};

const CONTENT_WIDTH_CLASSES: Record<AppSettings["contentWidth"], string> = {
  compact: "max-w-3xl",
  normal: "max-w-4xl",
  wide: "max-w-6xl",
  full: "max-w-none",
};

function buildPrimaryNavItems(unreadCount: number): PrimaryNavItem[] {
  return [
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
}

function TopBarActions({
  nav,
  selectedCourse,
  webOpenMode,
  isSyncing,
  lastSyncedAt,
  contextualWebUrl,
  onSelectCourse,
  onNavigate,
  onRefreshAll,
  onOpenWeb,
}: {
  nav: NavTab;
  selectedCourse: Course | null;
  webOpenMode: AppSettings["webOpenMode"];
  isSyncing: boolean;
  lastSyncedAt: number | null;
  contextualWebUrl: string;
  onSelectCourse: (course: Course | null) => void;
  onNavigate: (tab: NavTab) => void;
  onRefreshAll: () => void;
  onOpenWeb: (url: string, title?: string) => void;
}) {
  const modeLabel =
    webOpenMode === "in-app" ? "In-App Browser" : "External Browser";
  const webButtonTitle = selectedCourse
    ? `Buka matkul ini (${modeLabel})`
    : `Buka E-Learning ITK (${modeLabel})`;
  const webLabel = selectedCourse ? "Buka di Web" : "Web ITK";
  const webPageTitle = selectedCourse ? selectedCourse.fullname : "E-Learning ITK";
  const settingsActive = !selectedCourse && nav === "settings";

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        onClick={onRefreshAll}
        disabled={isSyncing}
        title={`Terakhir sinkron: ${formatSyncTime(lastSyncedAt)}`}
        className="fb-nav-btn inline-flex items-center gap-1 px-2.5 py-1.5 disabled:opacity-70"
      >
        <RefreshCw className={cn("h-3.5 w-3.5", isSyncing && "animate-spin")} />
        <span className="hidden sm:inline">Sync</span>
      </button>

      <button
        type="button"
        onClick={() => onOpenWeb(contextualWebUrl, webPageTitle)}
        title={webButtonTitle}
        className="fb-nav-btn inline-flex items-center gap-1 px-2.5 py-1.5"
      >
        <ExternalLink className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{webLabel}</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onSelectCourse(null);
          onNavigate(nav === "settings" ? "dashboard" : "settings");
        }}
        title="Pengaturan"
        className={cn(
          "fb-nav-btn inline-flex items-center gap-1 px-2.5 py-1.5",
          settingsActive && "brightness-125"
        )}
      >
        <Settings className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Settings</span>
      </button>
    </div>
  );
}

function AppTopBar({
  nav,
  selectedCourse,
  settings,
  isSyncing,
  lastSyncedAt,
  contextualWebUrl,
  onSelectCourse,
  onNavigate,
  onRefreshAll,
  onOpenWeb,
}: {
  nav: NavTab;
  selectedCourse: Course | null;
  settings: AppSettings;
  isSyncing: boolean;
  lastSyncedAt: number | null;
  contextualWebUrl: string;
  onSelectCourse: (course: Course | null) => void;
  onNavigate: (tab: NavTab) => void;
  onRefreshAll: () => void;
  onOpenWeb: (url: string, title?: string) => void;
}) {
  return (
    <header className="fb-navbar safe-top z-30 shrink-0">
      <div className="flex h-12 items-center justify-between gap-2 px-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {selectedCourse ? (
            <button
              type="button"
              onClick={() => onSelectCourse(null)}
              className="fb-back-btn shrink-0"
            >
              Kembali
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onSelectCourse(null);
                onNavigate("dashboard");
              }}
              className="fb-wordmark shrink-0 text-xl"
            >
              betterlms
            </button>
          )}
        </div>

        {!selectedCourse && nav !== "dashboard" && (
          <span className="truncate text-sm font-bold text-white drop-shadow-[0_-1px_0_rgba(0,0,0,0.5)] md:hidden">
            {MOBILE_TITLES[nav]}
          </span>
        )}

        <TopBarActions
          nav={nav}
          selectedCourse={selectedCourse}
          webOpenMode={settings.webOpenMode}
          isSyncing={isSyncing}
          lastSyncedAt={lastSyncedAt}
          contextualWebUrl={contextualWebUrl}
          onSelectCourse={onSelectCourse}
          onNavigate={onNavigate}
          onRefreshAll={onRefreshAll}
          onOpenWeb={onOpenWeb}
        />
      </div>
    </header>
  );
}

function SidebarPinnedCourses({
  pinnedCourses,
  selectedCourse,
  onSelectCourse,
}: {
  pinnedCourses: Course[];
  selectedCourse: Course | null;
  onSelectCourse: (course: Course | null) => void;
}) {
  return (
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
                onClick={() => onSelectCourse(course)}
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
  );
}

function DesktopSidebar({
  session,
  nav,
  selectedCourse,
  primaryNavItems,
  pinnedCourses,
  quickLinks,
  isSyncing,
  lastSyncedAt,
  onSelectCourse,
  onNavigate,
  onOpenWeb,
  onAddQuickLink,
  onRemoveQuickLink,
}: {
  session: Session;
  nav: NavTab;
  selectedCourse: Course | null;
  primaryNavItems: PrimaryNavItem[];
  pinnedCourses: Course[];
  quickLinks: QuickLink[];
  isSyncing: boolean;
  lastSyncedAt: number | null;
  onSelectCourse: (course: Course | null) => void;
  onNavigate: (tab: NavTab) => void;
  onOpenWeb: (url: string) => void;
  onAddQuickLink: (link: Omit<QuickLink, "id">) => Promise<void>;
  onRemoveQuickLink: (id: string) => Promise<void>;
}) {
  return (
    <aside className="fb-sidebar hidden w-64 shrink-0 flex-col overflow-y-auto md:flex">
      <div className="border-b border-[#c5cedd] bg-white/60 px-3.5 py-3">
        <p className="truncate text-xs font-bold text-[#1d3566]">
          {session.fullname}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-[#475569]">
          NIM {session.username} &middot;{" "}
          {isSyncing ? "Menyinkronkan..." : formatSyncTime(lastSyncedAt)}
        </p>
      </div>

      <nav className="space-y-1 p-2.5">
        {primaryNavItems.map((item) => {
          const active = !selectedCourse && nav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectCourse(null);
                onNavigate(item.id);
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
            onSelectCourse(null);
            onNavigate("settings");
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

      <SidebarPinnedCourses
        pinnedCourses={pinnedCourses}
        selectedCourse={selectedCourse}
        onSelectCourse={onSelectCourse}
      />

      <QuickLinksPanel
        quickLinks={quickLinks}
        variant="sidebar"
        onOpenWeb={onOpenWeb}
        onAdd={onAddQuickLink}
        onRemove={onRemoveQuickLink}
      />
    </aside>
  );
}

function MobileBottomNav({
  nav,
  selectedCourse,
  primaryNavItems,
  onSelectCourse,
  onNavigate,
}: {
  nav: NavTab;
  selectedCourse: Course | null;
  primaryNavItems: PrimaryNavItem[];
  onSelectCourse: (course: Course | null) => void;
  onNavigate: (tab: NavTab) => void;
}) {
  return (
    <nav className="safe-bottom fixed right-0 bottom-0 left-0 z-40 grid grid-cols-4 border-t border-[#1d315c] bg-[#2d467c] md:hidden">
      {primaryNavItems.map((item) => {
        const active = !selectedCourse && nav === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSelectCourse(null);
              onNavigate(item.id);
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
  );
}

function MainContent({
  session,
  nav,
  selectedCourse,
  settings,
  activeCourses,
  events,
  notifications,
  quickLinks,
  dashboardLoading,
  notifsLoading,
  onSelectCourse,
  onNavigate,
  onToggleFavourite,
  onOpenWeb,
  onAddQuickLink,
  onRemoveQuickLink,
  onRefreshNotifs,
  onUpdateSettings,
  onLogout,
  onRefreshAll,
  onToast,
}: {
  session: Session;
  nav: NavTab;
  selectedCourse: Course | null;
  settings: AppSettings;
  activeCourses: Course[];
  events: CalendarEvent[];
  notifications: MoodleNotification[];
  quickLinks: QuickLink[];
  dashboardLoading: boolean;
  notifsLoading: boolean;
  onSelectCourse: (course: Course | null) => void;
  onNavigate: (tab: NavTab) => void;
  onToggleFavourite: (course: Course) => Promise<boolean>;
  onOpenWeb: (url: string, title?: string) => void;
  onAddQuickLink: (link: Omit<QuickLink, "id">) => Promise<void>;
  onRemoveQuickLink: (id: string) => Promise<void>;
  onRefreshNotifs: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onLogout: () => void;
  onRefreshAll: () => void;
  onToast: (msg: string) => void;
}) {
  if (selectedCourse) {
    return (
      <CourseDetailView
        session={session}
        course={selectedCourse}
        defaultCollapsed={settings.defaultCourseSectionsCollapsed}
        onOpenWeb={(url) => onOpenWeb(url, selectedCourse.fullname)}
        onToast={onToast}
      />
    );
  }

  if (nav === "dashboard") {
    return (
      <DashboardView
        courses={activeCourses}
        events={events}
        quickLinks={quickLinks}
        settings={settings}
        loading={dashboardLoading}
        onOpenCourse={onSelectCourse}
        onToggleFavourite={onToggleFavourite}
        onGoToCourses={() => onNavigate("courses")}
        onOpenSettings={() => onNavigate("settings")}
        onOpenWeb={(url) => onOpenWeb(url)}
        onAddQuickLink={onAddQuickLink}
        onRemoveQuickLink={onRemoveQuickLink}
      />
    );
  }

  if (nav === "courses") {
    return (
      <CoursesView
        session={session}
        defaultTab={settings.defaultCoursesTab}
        onOpenCourse={onSelectCourse}
        onToggleFavourite={onToggleFavourite}
      />
    );
  }

  if (nav === "grades") {
    return <GradesView session={session} />;
  }

  if (nav === "notifications") {
    return (
      <NotificationsView
        session={session}
        notifications={notifications}
        loading={notifsLoading}
        onRefresh={onRefreshNotifs}
        onOpenWeb={(url) => onOpenWeb(url)}
      />
    );
  }

  return (
    <SettingsView
      session={session}
      settings={settings}
      onUpdateSettings={onUpdateSettings}
      onLogout={onLogout}
      onAfterClearCache={onRefreshAll}
      onToast={onToast}
    />
  );
}

function getContextualWebUrl(session: Session, selectedCourse: Course | null) {
  return selectedCourse
    ? `${session.baseUrl}/course/view.php?id=${selectedCourse.id}`
    : `${session.baseUrl}/my/`;
}

function BootSplash() {
  return (
    <div
      className="flex h-screen items-center justify-center"
      style={{ background: "linear-gradient(180deg, #5c76ab 0%, #3b5998 100%)" }}
    >
      <span className="fb-wordmark text-2xl">betterlms</span>
    </div>
  );
}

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

  const userId = session?.userid;
  const activeCoursesCache = useSmartCache<Course[]>(
    userId ? `courses:${userId}:inprogress` : null,
    () => getEnrolledCourses(session!, "inprogress"),
    [userId]
  );

  const eventsCache = useSmartCache<CalendarEvent[]>(
    userId ? `events:${userId}` : null,
    () => getUpcomingEvents(session!, 25),
    [userId]
  );

  const notifsCache = useSmartCache<{
    notifications: MoodleNotification[];
    unreadcount: number;
  }>(
    userId ? `notifs:${userId}` : null,
    () => getNotifications(session!, 25),
    [userId]
  );

  useEffect(() => {
    if (eventsCache.data && eventsCache.data.length > 0) {
      void checkAndNotifyDeadlines(eventsCache.data, settings);
    }
  }, [eventsCache.data, settings.notificationsEnabled, settings.reminderHours]);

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
  }, [userId, settings.autoSyncMinutes]);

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

  if (booting) return <BootSplash />;
  if (!session) return <LoginView onSuccess={handleLoginSuccess} />;

  const activeCourses = activeCoursesCache.data ?? [];
  const pinnedCourses = activeCourses.filter((c) => c.isfavourite);
  const unreadCount = notifsCache.data?.unreadcount ?? 0;
  const isSyncing = [
    activeCoursesCache.syncing,
    eventsCache.syncing,
    notifsCache.syncing,
  ].some(Boolean);
  const primaryNavItems = buildPrimaryNavItems(unreadCount);
  const contextualWebUrl = getContextualWebUrl(session, selectedCourse);
  const eventsList = eventsCache.data ?? [];
  const notificationsList = notifsCache.data?.notifications ?? [];
  const dashboardLoading = [activeCoursesCache.loading, eventsCache.loading].some(
    Boolean
  );

  return (
    <div
      className={cn(
        "flex h-screen flex-col bg-[#e5eaf1] text-[#1c1e21]",
        FONT_SIZE_CLASSES[settings.fontSize]
      )}
    >
      <AppTopBar
        nav={nav}
        selectedCourse={selectedCourse}
        settings={settings}
        isSyncing={isSyncing}
        lastSyncedAt={activeCoursesCache.updatedAt}
        contextualWebUrl={contextualWebUrl}
        onSelectCourse={setSelectedCourse}
        onNavigate={setNav}
        onRefreshAll={() => void handleRefreshAll()}
        onOpenWeb={(url, title) => void handleOpenWeb(url, title)}
      />

      <div className="flex min-h-0 flex-1">
        <DesktopSidebar
          session={session}
          nav={nav}
          selectedCourse={selectedCourse}
          primaryNavItems={primaryNavItems}
          pinnedCourses={pinnedCourses}
          quickLinks={quickLinks}
          isSyncing={isSyncing}
          lastSyncedAt={activeCoursesCache.updatedAt}
          onSelectCourse={setSelectedCourse}
          onNavigate={setNav}
          onOpenWeb={(url) => void handleOpenWeb(url)}
          onAddQuickLink={handleAddQuickLink}
          onRemoveQuickLink={handleRemoveQuickLink}
        />

        <main className="safe-bottom-main flex-1 overflow-y-auto px-3 py-4 sm:px-5 md:px-7 md:py-6">
          <div
            className={cn(
              "mx-auto w-full transition-[max-width] duration-150",
              CONTENT_WIDTH_CLASSES[settings.contentWidth ?? "normal"]
            )}
          >
            <MainContent
              session={session}
              nav={nav}
              selectedCourse={selectedCourse}
              settings={settings}
              activeCourses={activeCourses}
              events={eventsList}
              notifications={notificationsList}
              quickLinks={quickLinks}
              dashboardLoading={dashboardLoading}
              notifsLoading={notifsCache.loading}
              onSelectCourse={setSelectedCourse}
              onNavigate={setNav}
              onToggleFavourite={handleToggleFavourite}
              onOpenWeb={(url, title) => void handleOpenWeb(url, title)}
              onAddQuickLink={handleAddQuickLink}
              onRemoveQuickLink={handleRemoveQuickLink}
              onRefreshNotifs={() => void notifsCache.refresh()}
              onUpdateSettings={(next) => void handleUpdateSettings(next)}
              onLogout={() => void handleLogout()}
              onRefreshAll={() => void handleRefreshAll()}
              onToast={showToast}
            />
          </div>
        </main>
      </div>

      <MobileBottomNav
        nav={nav}
        selectedCourse={selectedCourse}
        primaryNavItems={primaryNavItems}
        onSelectCourse={setSelectedCourse}
        onNavigate={setNav}
      />

      {toast && (
        <div className="safe-toast-bottom fixed right-4 z-50 rounded-md border border-[#1d315c] bg-[#294174]/95 px-3.5 py-2 text-xs font-bold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
