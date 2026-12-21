import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Bell, ExternalLink, RefreshCw, Settings, Star } from "lucide-react";
import { BrandMascot } from "@/components/BrandMascot";
import { CalendarView } from "@/components/CalendarView";
import {
  ClassicCalendarIcon,
  ClassicCoursesIcon,
  ClassicGradesIcon,
  ClassicMessagesIcon,
  ClassicNewsFeedIcon,
  ClassicNotificationBubbleIcon,
  ClassicProfileIcon,
} from "@/components/ClassicIcons";
import { CourseDetailView } from "@/components/CourseDetailView";
import { CoursesView } from "@/components/CoursesView";
import { DashboardView } from "@/components/DashboardView";
import { GradesView } from "@/components/GradesView";
import { LoginView } from "@/components/LoginView";
import { MessagesView } from "@/components/MessagesView";
import {
  EASE_ORGANIC,
  PopBadge,
  SmoothCollapse,
  SPRING_FLUID,
  SPRING_SNAPPY,
  ViewTransition,
} from "@/components/MotionPrimitives";
import { NotificationsView } from "@/components/NotificationsView";
import { PersonalHubModal } from "@/components/PersonalHubModal";
import { QuickLinksPanel } from "@/components/QuickLinksPanel";
import { SettingsView } from "@/components/SettingsView";
import { useSmartCache } from "@/hooks/useSmartCache";
import {
  getEnrolledCourses,
  getNotifications,
  getUpcomingEvents,
  openInWebAutologin,
  setCourseFavourite,
  setInvalidTokenListener,
} from "@/lib/moodle";
import { getUnreadConversationsCount } from "@/lib/moodleSocial";
import { checkAndNotifyDeadlines } from "@/lib/notifications";
import { flushOfflineQueue } from "@/lib/offlineQueue";
import {
  clearSession,
  DEFAULT_SETTINGS,
  loadQuickLinks,
  loadSavedAccounts,
  loadSession,
  loadSettings,
  removeSavedAccount,
  saveQuickLinks,
  saveSession,
  saveSettings,
  upsertSavedAccount,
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

type NavTab =
  | "dashboard"
  | "courses"
  | "calendar"
  | "messages"
  | "grades"
  | "notifications"
  | "settings";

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
  calendar: "Kalender",
  messages: "Pesan",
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

function buildPrimaryNavItems(counts: {
  unreadNotifs: number;
  unreadMessages: number;
}): PrimaryNavItem[] {
  const { unreadNotifs, unreadMessages } = counts;
  return [
    {
      id: "dashboard",
      label: "Dashboard",
      shortLabel: "Home",
      icon: <ClassicNewsFeedIcon className="h-6 w-6 shrink-0" />,
    },
    {
      id: "courses",
      label: "Mata Kuliah",
      shortLabel: "Matkul",
      icon: <ClassicCoursesIcon className="h-6 w-6 shrink-0" />,
    },
    {
      id: "calendar",
      label: "Kalender",
      shortLabel: "Kalender",
      icon: <ClassicCalendarIcon className="h-6 w-6 shrink-0" />,
    },
    {
      id: "messages",
      label: "Pesan",
      shortLabel: "Pesan",
      icon: <ClassicMessagesIcon className="h-6 w-6 shrink-0" />,
      badge: unreadMessages,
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
      icon: <ClassicNotificationBubbleIcon className="h-6 w-6 shrink-0" />,
      badge: unreadNotifs,
    },
  ];
}

function getWebButtonMeta(spec: {
  selectedCourse: Course | null;
  webOpenMode: AppSettings["webOpenMode"];
}) {
  const modeLabel = spec.webOpenMode === "in-app" ? "In-App Browser" : "External Browser";
  if (spec.selectedCourse) {
    return {
      title: `Buka matkul ini (${modeLabel})`,
      label: "Buka di Web",
      pageTitle: spec.selectedCourse.fullname,
    };
  }
  return {
    title: `Buka E-Learning ITK (${modeLabel})`,
    label: "Web ITK",
    pageTitle: "E-Learning ITK",
  };
}

function MobileNotifButton({
  active,
  unreadNotifs,
  onClick,
}: {
  active: boolean;
  unreadNotifs: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Notifikasi"
      className={cn(
        "fb-nav-btn relative inline-flex items-center p-1.5 md:hidden",
        active && "brightness-125"
      )}
    >
      <Bell className="h-3.5 w-3.5" />
      <PopBadge
        count={unreadNotifs}
        className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px]"
      />
    </button>
  );
}

interface TopBarActionsProps {
  nav: NavTab;
  selectedCourse: Course | null;
  webOpenMode: AppSettings["webOpenMode"];
  isSyncing: boolean;
  lastSyncedAt: number | null;
  contextualWebUrl: string;
  unreadNotifs: number;
  onSelectCourse: (course: Course | null) => void;
  onNavigate: (tab: NavTab) => void;
  onRefreshAll: () => void;
  onOpenWeb: (url: string, title?: string) => void;
}

function TopBarActions({
  nav,
  selectedCourse,
  webOpenMode,
  isSyncing,
  lastSyncedAt,
  contextualWebUrl,
  unreadNotifs,
  onSelectCourse,
  onNavigate,
  onRefreshAll,
  onOpenWeb,
}: TopBarActionsProps) {
  const webMeta = getWebButtonMeta({ selectedCourse, webOpenMode });
  const settingsActive = !selectedCourse && nav === "settings";
  const notifsActive = !selectedCourse && nav === "notifications";

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <MobileNotifButton
        active={notifsActive}
        unreadNotifs={unreadNotifs}
        onClick={() => {
          onSelectCourse(null);
          onNavigate("notifications");
        }}
      />

      <button
        type="button"
        onClick={onRefreshAll}
        disabled={isSyncing}
        title={`Terakhir sinkron: ${formatSyncTime(lastSyncedAt)}`}
        className="fb-nav-btn inline-flex items-center gap-1 px-2.5 py-1.5 disabled:opacity-70"
      >
        <RefreshCw className={cn("h-3.5 w-3.5", isSyncing && "animate-spin")} />
        <span className="hidden sm:inline">Sinkron</span>
      </button>

      <button
        type="button"
        onClick={() => onOpenWeb(contextualWebUrl, webMeta.pageTitle)}
        title={webMeta.title}
        className="fb-nav-btn inline-flex items-center gap-1 px-2.5 py-1.5"
      >
        <ExternalLink className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{webMeta.label}</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onSelectCourse(null);
          onNavigate(nav === "settings" ? "dashboard" : "settings");
        }}
        title="Pengaturan"
        aria-label="Pengaturan"
        className={cn(
          "fb-nav-btn inline-flex items-center gap-1 px-2 py-1.5 md:hidden",
          settingsActive && "brightness-125"
        )}
      >
        <Settings className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Pengaturan</span>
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
  unreadNotifs,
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
  unreadNotifs: number;
  onSelectCourse: (course: Course | null) => void;
  onNavigate: (tab: NavTab) => void;
  onRefreshAll: () => void;
  onOpenWeb: (url: string, title?: string) => void;
}) {
  return (
    <header className="fb-navbar safe-top z-30 shrink-0">
      <div className="flex h-12 items-center justify-between gap-2 px-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <AnimatePresence mode="wait" initial={false}>
            {selectedCourse ? (
              <motion.button
                key="back-btn"
                type="button"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.18, ease: EASE_ORGANIC }}
                onClick={() => onSelectCourse(null)}
                className="fb-back-btn shrink-0"
              >
                Kembali
              </motion.button>
            ) : (
              <motion.button
                key="wordmark"
                type="button"
                initial={{ opacity: 0, x: 6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 6 }}
                transition={{ duration: 0.18, ease: EASE_ORGANIC }}
                onClick={() => {
                  onSelectCourse(null);
                  onNavigate("dashboard");
                }}
                className="fb-wordmark inline-flex shrink-0 items-center gap-1.5 text-xl"
              >
                <BrandMascot variant="character" className="h-6 w-6" />
                <span>betterlms</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {!selectedCourse && nav !== "dashboard" && (
            <motion.span
              key={nav}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: EASE_ORGANIC }}
              className="truncate text-sm font-bold text-white drop-shadow-[0_-1px_0_rgba(0,0,0,0.5)] md:hidden"
            >
              {MOBILE_TITLES[nav]}
            </motion.span>
          )}
        </AnimatePresence>

        <TopBarActions
          nav={nav}
          selectedCourse={selectedCourse}
          webOpenMode={settings.webOpenMode}
          isSyncing={isSyncing}
          lastSyncedAt={lastSyncedAt}
          contextualWebUrl={contextualWebUrl}
          unreadNotifs={unreadNotifs}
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
  onGoToCourses,
}: {
  pinnedCourses: Course[];
  selectedCourse: Course | null;
  onSelectCourse: (course: Course | null) => void;
  onGoToCourses: () => void;
}) {
  return (
    <div className="border-t border-[#c5cedd] px-2.5 py-3">
      <p className="mb-1.5 flex items-center gap-1 px-2 text-[10px] font-extrabold tracking-wider text-[#5b6b86] uppercase">
        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
        Matkul Favorit ({pinnedCourses.length})
      </p>
      {pinnedCourses.length === 0 ? (
        <div className="flex items-center justify-between gap-1 px-2 text-[11px] text-[#475569]">
          <span>Belum ada favorit.</span>
          <button
            type="button"
            onClick={onGoToCourses}
            className="fb-link shrink-0 font-bold hover:underline"
          >
            Pilih &rarr;
          </button>
        </div>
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

function SidebarNavButton({
  active,
  icon,
  label,
  badge,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "fb-sidebar-item flex w-full items-center justify-between px-2.5 py-2 text-left text-xs font-bold",
        active && "fb-sidebar-item-active"
      )}
    >
      {active && (
        <motion.span
          layoutId="sidebar-active-indicator"
          transition={SPRING_SNAPPY}
          className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-full bg-[#3b5998]"
        />
      )}
      <span className="flex items-center gap-2.5">
        {icon}
        <span>{label}</span>
      </span>
      {badge !== undefined && (
        <PopBadge
          count={badge}
          className="flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px]"
        />
      )}
    </button>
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
  const selectTab = (tab: NavTab) => {
    onSelectCourse(null);
    onNavigate(tab);
  };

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
        {primaryNavItems.map((item) => (
          <SidebarNavButton
            key={item.id}
            active={!selectedCourse && nav === item.id}
            icon={item.icon}
            label={item.label}
            badge={item.badge}
            onClick={() => selectTab(item.id)}
          />
        ))}

        <SidebarNavButton
          active={!selectedCourse && nav === "settings"}
          icon={<ClassicProfileIcon className="h-6 w-6 shrink-0" />}
          label="Pengaturan"
          onClick={() => selectTab("settings")}
        />
      </nav>

      <SidebarPinnedCourses
        pinnedCourses={pinnedCourses}
        selectedCourse={selectedCourse}
        onSelectCourse={onSelectCourse}
        onGoToCourses={() => selectTab("courses")}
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
  const mobileItems = primaryNavItems.filter((item) => item.id !== "notifications");
  return (
    <nav className="safe-bottom fixed right-0 bottom-0 left-0 z-40 grid grid-cols-5 border-t border-[#1d315c] bg-[#2d467c] md:hidden">
      {mobileItems.map((item) => {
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
            {item.badge !== undefined && (
              <PopBadge
                count={item.badge}
                className="absolute -top-2 right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px]"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}

interface MainContentProps {
  session: Session;
  savedAccounts: Session[];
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
  onRefreshUnreadMsgs: () => void;
  onCoursesChanged: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onSwitchAccount: (target: Session) => void;
  onAddAccount: () => void;
  onRemoveAccount: (target: Session) => void;
  onOpenPersonalHub: (tab: "files" | "badges") => void;
  onLogout: () => void;
  onRefreshAll: () => void;
  onToast: (msg: string) => void;
}

function MainContent(props: MainContentProps) {
  const { session, nav, selectedCourse, settings, onOpenWeb, onToast } = props;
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
        courses={props.activeCourses}
        events={props.events}
        quickLinks={props.quickLinks}
        settings={settings}
        loading={props.dashboardLoading}
        onOpenCourse={props.onSelectCourse}
        onToggleFavourite={props.onToggleFavourite}
        onGoToCourses={() => props.onNavigate("courses")}
        onOpenSettings={() => props.onNavigate("settings")}
        onOpenWeb={(url) => onOpenWeb(url)}
        onAddQuickLink={props.onAddQuickLink}
        onRemoveQuickLink={props.onRemoveQuickLink}
      />
    );
  }
  if (nav === "courses") {
    return (
      <CoursesView
        session={session}
        defaultTab={settings.defaultCoursesTab}
        onOpenCourse={props.onSelectCourse}
        onToggleFavourite={props.onToggleFavourite}
        onToast={onToast}
        onCoursesChanged={props.onCoursesChanged}
      />
    );
  }
  if (nav === "calendar") {
    return <CalendarView session={session} onOpenWeb={(url) => onOpenWeb(url)} onToast={onToast} />;
  }
  if (nav === "messages") {
    return <MessagesView session={session} onToast={onToast} onUnreadChanged={props.onRefreshUnreadMsgs} />;
  }
  if (nav === "grades") {
    return <GradesView session={session} onOpenWeb={(url) => onOpenWeb(url)} />;
  }
  if (nav === "notifications") {
    return (
      <NotificationsView
        session={session}
        notifications={props.notifications}
        loading={props.notifsLoading}
        onRefresh={props.onRefreshNotifs}
        onOpenWeb={(url) => onOpenWeb(url)}
        onToast={onToast}
      />
    );
  }
  return (
    <SettingsView
      session={session}
      savedAccounts={props.savedAccounts}
      settings={settings}
      onUpdateSettings={props.onUpdateSettings}
      onSwitchAccount={props.onSwitchAccount}
      onAddAccount={props.onAddAccount}
      onRemoveAccount={props.onRemoveAccount}
      onOpenPersonalHub={props.onOpenPersonalHub}
      onLogout={props.onLogout}
      onAfterClearCache={props.onRefreshAll}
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
      className="flex h-dvh items-center justify-center"
      style={{ background: "linear-gradient(180deg, #5c76ab 0%, #3b5998 100%)" }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={SPRING_FLUID}
        className="flex flex-col items-center gap-2.5"
      >
        <BrandMascot variant="character" className="h-16 w-16" label="Better LMS ITK" />
        <span className="fb-wordmark text-2xl">betterlms</span>
      </motion.div>
    </div>
  );
}

export function App() {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [savedAccounts, setSavedAccounts] = useState<Session[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [nav, setNav] = useState<NavTab>("dashboard");
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [quickLinks, setQuickLinks] = useState<QuickLink[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [tokenExpiredMsg, setTokenExpiredMsg] = useState<string | null>(null);
  const [authOverlay, setAuthOverlay] = useState<"reauth" | "addAccount" | null>(null);
  const [personalHubTab, setPersonalHubTab] = useState<"files" | "badges" | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    setInvalidTokenListener((reason) => {
      setTokenExpiredMsg(reason);
    });
    return () => setInvalidTokenListener(null);
  }, []);

  useEffect(() => {
    Promise.all([
      loadSession(),
      loadSavedAccounts(),
      loadQuickLinks(),
      loadSettings(),
    ])
      .then(([savedSession, accounts, savedLinks, savedSettings]) => {
        setSession(savedSession);
        setSavedAccounts(
          accounts.length > 0 ? accounts : savedSession ? [savedSession] : []
        );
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

  const unreadMsgsCache = useSmartCache<number>(
    userId ? `unread_msgs:${userId}` : null,
    () => getUnreadConversationsCount(session!),
    [userId]
  );

  useEffect(() => {
    if (!session) return;
    const syncOffline = () => {
      void flushOfflineQueue(session).then((res) => {
        if (res.synced > 0) {
          showToast(`${res.synced} aksi offline berhasil disinkronkan.`);
        }
      });
    };
    syncOffline();
    window.addEventListener("online", syncOffline);
    return () => window.removeEventListener("online", syncOffline);
  }, [session, showToast]);

  useEffect(() => {
    if (!eventsCache.data || eventsCache.data.length === 0) return;
    const runCheck = () => void checkAndNotifyDeadlines(eventsCache.data!, settings);
    runCheck();
    const onVis = () => {
      if (document.visibilityState === "visible") runCheck();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [eventsCache.data, settings.notificationsEnabled, settings.reminderHours]);

  useEffect(() => {
    if (!session || settings.autoSyncMinutes <= 0) return;
    const ms = settings.autoSyncMinutes * 60 * 1000;
    const timer = setInterval(() => {
      void activeCoursesCache.refresh();
      void eventsCache.refresh();
      void notifsCache.refresh();
      void unreadMsgsCache.refresh();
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
    const updatedAccounts = await upsertSavedAccount(newSession);
    setSavedAccounts(updatedAccounts);
    setSession(newSession);
    setTokenExpiredMsg(null);
    setAuthOverlay(null);
    setSelectedCourse(null);
    setNav("dashboard");
    showToast(`Selamat datang, ${newSession.fullname}!`);
  }

  async function handleSwitchAccount(target: Session) {
    await saveSession(target);
    setSession(target);
    setTokenExpiredMsg(null);
    setSelectedCourse(null);
    setNav("dashboard");
    showToast(`Beralih ke akun ${target.fullname}`);
  }

  async function handleRemoveAccount(target: Session) {
    const next = await removeSavedAccount({ userid: target.userid, baseUrl: target.baseUrl });
    setSavedAccounts(next);
    showToast(`Akun ${target.fullname} dihapus dari daftar tersimpan.`);
  }

  async function handleLogout() {
    await clearSession();
    setSession(null);
    setTokenExpiredMsg(null);
    setAuthOverlay(null);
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
    const tasks: Array<Promise<unknown>> = [
      activeCoursesCache.refresh(),
      eventsCache.refresh(),
      notifsCache.refresh(),
      unreadMsgsCache.refresh(),
    ];
    if (session) tasks.push(flushOfflineQueue(session));
    await Promise.all(tasks);
    showToast("Data berhasil disinkronkan");
  }

  if (booting) return <BootSplash />;
  if (!session) return <LoginView onSuccess={handleLoginSuccess} />;
  if (authOverlay) {
    return (
      <LoginView
        initialUsername={authOverlay === "reauth" ? session.username : ""}
        reasonBanner={
          authOverlay === "reauth"
            ? "Sesi berakhir. Login ulang — pengaturan & file offline tetap aman."
            : "Masuk dengan akun lain."
        }
        onSuccess={handleLoginSuccess}
        onCancel={() => setAuthOverlay(null)}
      />
    );
  }

  const activeCourses = activeCoursesCache.data ?? [];
  const pinnedCourses = activeCourses.filter((c) => c.isfavourite);
  const unreadCount = notifsCache.data?.unreadcount ?? 0;
  const unreadMessages = unreadMsgsCache.data ?? 0;
  const isSyncing = [
    activeCoursesCache.syncing,
    eventsCache.syncing,
    notifsCache.syncing,
    unreadMsgsCache.syncing,
  ].some(Boolean);
  const primaryNavItems = buildPrimaryNavItems({ unreadNotifs: unreadCount, unreadMessages });
  const contextualWebUrl = getContextualWebUrl(session, selectedCourse);
  const eventsList = eventsCache.data ?? [];
  const notificationsList = notifsCache.data?.notifications ?? [];
  const dashboardLoading = [activeCoursesCache.loading, eventsCache.loading].some(
    Boolean
  );

  return (
    <div
      className={cn(
        "flex h-dvh flex-col bg-[#e5eaf1] text-[#1c1e21]",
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
        unreadNotifs={unreadCount}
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
            <SmoothCollapse isOpen={Boolean(tokenExpiredMsg)}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-400 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                <span className="flex items-center gap-2 font-medium">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  Sesi berakhir. Login ulang — pengaturan &amp; file offline tetap aman.
                </span>
                <button
                  type="button"
                  onClick={() => setAuthOverlay("reauth")}
                  className="fb-blue-btn px-3 py-1 text-xs"
                >
                  Login Ulang
                </button>
              </div>
            </SmoothCollapse>

            <AnimatePresence mode="wait" initial={false}>
              <ViewTransition
                key={selectedCourse ? `course-${selectedCourse.id}` : nav}
                viewKey={selectedCourse ? `course-${selectedCourse.id}` : nav}
                direction={selectedCourse ? "forward" : "vertical"}
              >
                <MainContent
                  session={session}
                  savedAccounts={savedAccounts}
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
                  onRefreshUnreadMsgs={() => void unreadMsgsCache.refresh()}
                  onCoursesChanged={() => void activeCoursesCache.refresh()}
                  onUpdateSettings={(next) => void handleUpdateSettings(next)}
                  onSwitchAccount={(target) => void handleSwitchAccount(target)}
                  onAddAccount={() => setAuthOverlay("addAccount")}
                  onRemoveAccount={(target) => void handleRemoveAccount(target)}
                  onOpenPersonalHub={(tab) => setPersonalHubTab(tab)}
                  onLogout={() => void handleLogout()}
                  onRefreshAll={() => void handleRefreshAll()}
                  onToast={showToast}
                />
              </ViewTransition>
            </AnimatePresence>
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

      <AnimatePresence>
        {personalHubTab && (
          <PersonalHubModal
            key="personal-hub-modal"
            session={session}
            initialTab={personalHubTab}
            onClose={() => setPersonalHubTab(null)}
            onToast={showToast}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast}
            initial={{ opacity: 0, y: 14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={SPRING_FLUID}
            className="safe-toast-bottom fixed right-4 z-50 rounded-md border border-[#1d315c] bg-[#294174]/95 px-3.5 py-2 text-xs font-bold text-white shadow-lg"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
