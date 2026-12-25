import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Bell, ExternalLink, RefreshCw, Settings, Star, X } from "lucide-react";
import { BootSplash } from "@/components/BootSplash";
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
import { FilePreviewProvider } from "@/components/FilePreviewModal";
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
import { ProfileModal, UserAvatar } from "@/components/ProfileModal";
import { PullToRefreshMain } from "@/components/PullToRefresh";
import { QuickLinksPanel } from "@/components/QuickLinksPanel";
import { SettingsView } from "@/components/SettingsView";
import { UpdateModal } from "@/components/UpdateModal";
import { useAppUpdater, type AppUpdaterState } from "@/hooks/useAppUpdater";
import { useSmartCache } from "@/hooks/useSmartCache";
import { useBackHandler } from "@/lib/backNavigation";
import {
  getEnrolledCourses,
  getNotifications,
  getUpcomingEvents,
  openInWebAutologin,
  setCourseFavourite,
  setInvalidTokenListener,
} from "@/lib/moodle";
import { resolveMoodleAvatarUrl } from "@/lib/moodleEcosystem";
import { getUnreadConversationsCount } from "@/lib/moodleSocial";
import {
  clearAllScheduledReminders,
  initNotificationActionListener,
  notifyNewMoodleUpdates,
  setMinimizeToTray,
  syncDeadlineReminders,
} from "@/lib/notifications";
import { flushOfflineQueue } from "@/lib/offlineQueue";
import {
  clampUiScale,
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
  UI_SCALE_DEFAULT,
  UI_SCALE_STEP,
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
      shortLabel: "Beranda",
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
  const modeLabel = spec.webOpenMode === "in-app" ? "In-App" : "Browser OS";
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
        "fb-nav-btn relative inline-flex items-center justify-center p-1.5 md:hidden",
        active && "brightness-125"
      )}
    >
      <Bell className="h-3.5 w-3.5" />
      <PopBadge
        count={unreadNotifs}
        className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[0.5625rem]"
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
        className="fb-nav-btn hidden items-center justify-center gap-1 px-2.5 py-1.5 disabled:opacity-70 md:inline-flex"
      >
        <RefreshCw className={cn("h-3.5 w-3.5", isSyncing && "animate-spin")} />
        <span>Sinkron</span>
      </button>

      <button
        type="button"
        onClick={() => onOpenWeb(contextualWebUrl, webMeta.pageTitle)}
        title={webMeta.title}
        className="fb-nav-btn inline-flex items-center justify-center gap-1 px-2.5 py-1.5"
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
          "fb-nav-btn inline-flex items-center justify-center gap-1 px-2 py-1.5 md:hidden",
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
      <p className="mb-1.5 flex items-center gap-1 px-2 text-[0.625rem] font-extrabold tracking-wider text-[#5b6b86] uppercase">
        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
        Matkul Favorit ({pinnedCourses.length})
      </p>
      {pinnedCourses.length === 0 ? (
        <div className="flex items-center justify-between gap-1 px-2 text-[0.6875rem] text-[#475569]">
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
          className="flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[0.625rem]"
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
  onOpenProfile,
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
  onOpenProfile: () => void;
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
      <button
        type="button"
        onClick={onOpenProfile}
        title="Lihat Profil Mahasiswa"
        className="flex w-full items-center gap-2.5 border-b border-[#c5cedd] bg-white/60 px-3.5 py-3 text-left transition-colors hover:bg-white/90"
      >
        <UserAvatar
          url={resolveMoodleAvatarUrl({ rawUrl: session.userpictureurl, session })}
          fullname={session.fullname}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold text-[#1d3566]">
            {session.fullname}
          </p>
          <p className="mt-0.5 truncate text-[0.6875rem] text-[#475569]">
            NIM {session.username} &middot;{" "}
            {isSyncing ? "Menyinkronkan..." : formatSyncTime(lastSyncedAt)}
          </p>
        </div>
      </button>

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
    <nav className="fb-mobile-tab-bar safe-bottom fixed right-0 bottom-0 left-0 z-40 grid grid-cols-5 md:hidden">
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
              "fb-mobile-tab relative flex flex-col items-center justify-center gap-0.5 py-1.5 text-[0.625rem]",
              active && "fb-mobile-tab-active"
            )}
          >
            <span
              className={cn(
                "relative flex h-6 w-6 items-center justify-center transition-transform duration-150 drop-shadow-[0_1px_1.5px_rgba(20,35,68,0.28)] [&>svg]:h-6 [&>svg]:w-6",
                active && "scale-[1.08]"
              )}
            >
              {item.icon}
              {item.badge !== undefined && (
                <PopBadge
                  count={item.badge}
                  className="absolute -top-1 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[0.5625rem]"
                />
              )}
            </span>
            <span className="leading-none">{item.shortLabel}</span>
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
  onOpenProfile: () => void;
  onOpenPersonalHub: (tab: "files" | "badges") => void;
  onLogout: () => void;
  onRefreshAll: () => void;
  appUpdater: AppUpdaterState;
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
      onOpenProfile={props.onOpenProfile}
      onOpenPersonalHub={props.onOpenPersonalHub}
      onLogout={props.onLogout}
      onAfterClearCache={props.onRefreshAll}
      appUpdater={props.appUpdater}
      onToast={onToast}
    />
  );
}

function getContextualWebUrl(session: Session, selectedCourse: Course | null) {
  return selectedCourse
    ? `${session.baseUrl}/course/view.php?id=${selectedCourse.id}`
    : `${session.baseUrl}/my/`;
}

function resolveZoomShortcutDelta(e: KeyboardEvent): "reset" | number | null {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  if (e.key === "0") return "reset";
  if (e.key === "=" || e.key === "+") return UI_SCALE_STEP;
  if (e.key === "-" || e.key === "_") return -UI_SCALE_STEP;
  return null;
}

function applyRootZoomScale(appScalePct: number): void {
  const root = document.documentElement;
  const appScale = clampUiScale(appScalePct) / 100;
  root.dataset.appScale = String(appScale);
  const osScale = Number(root.dataset.simOsFontScale ?? "1") || 1;
  const totalPct = Math.round(appScale * osScale * 1000) / 10;
  root.style.fontSize = totalPct === 100 ? "" : `${totalPct}%`;
}

function useAppZoomScale(
  uiScale: number,
  onSetScale: (nextScale: number) => void
) {
  useEffect(() => {
    applyRootZoomScale(uiScale);
  }, [uiScale]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const action = resolveZoomShortcutDelta(e);
      if (action === null) return;
      e.preventDefault();
      const next = action === "reset" ? UI_SCALE_DEFAULT : clampUiScale(uiScale + action);
      if (next !== uiScale) onSetScale(next);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [uiScale, onSetScale]);
}

function isErrorToast(spec: { text: string }): boolean {
  return /^(gagal|error)\b|ditolak|lockout|tidak tersedia/i.test(spec.text);
}

function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: string;
  onDismiss: () => void;
}) {
  const isError = isErrorToast({ text: toast });
  return (
    <motion.div
      key={toast}
      initial={{ opacity: 0, y: 14, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.96 }}
      transition={SPRING_FLUID}
      role={isError ? "alert" : "status"}
      className={cn(
        "safe-toast-bottom fixed right-4 left-4 z-50 flex items-start justify-between gap-2.5 rounded-md border px-3.5 py-2 text-xs font-bold text-white shadow-lg sm:left-auto sm:max-w-md",
        isError
          ? "border-[#7f1d1d] bg-[#991b1b]/95"
          : "border-[#1d315c] bg-[#294174]/95"
      )}
    >
      <span className="flex min-w-0 flex-1 items-start gap-1.5 break-words">
        {isError && <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-200" />}
        <span className="min-w-0 break-words">{toast}</span>
      </span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup notifikasi"
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-white/80 transition-colors hover:bg-white/15 hover:text-white"
      >
        <X className="h-3.5 w-3.5 shrink-0" />
      </button>
    </motion.div>
  );
}

function AppOverlays({
  session,
  personalHubTab,
  profileOpen,
  toast,
  onClosePersonalHub,
  onCloseProfile,
  onDismissToast,
  onOpenWeb,
  onAvatarUpdated,
  onToast,
}: {
  session: Session;
  personalHubTab: "files" | "badges" | null;
  profileOpen: boolean;
  toast: string | null;
  onClosePersonalHub: () => void;
  onCloseProfile: () => void;
  onDismissToast: () => void;
  onOpenWeb: (url: string, title?: string) => void;
  onAvatarUpdated: (update: { url?: string }) => void;
  onToast: (msg: string) => void;
}) {
  return (
    <>
      <AnimatePresence>
        {personalHubTab && (
          <PersonalHubModal
            key="personal-hub-modal"
            session={session}
            initialTab={personalHubTab}
            onClose={onClosePersonalHub}
            onToast={onToast}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {profileOpen && (
          <ProfileModal
            key="profile-modal"
            session={session}
            onClose={onCloseProfile}
            onOpenWeb={onOpenWeb}
            onAvatarUpdated={onAvatarUpdated}
            onToast={onToast}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && <ToastBanner toast={toast} onDismiss={onDismissToast} />}
      </AnimatePresence>
    </>
  );
}

function TokenExpiredBanner({
  open,
  onReauth,
}: {
  open: boolean;
  onReauth: () => void;
}) {
  return (
    <SmoothCollapse isOpen={open}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-400 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
        <span className="flex items-center gap-2 font-medium">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          Sesi berakhir. Login ulang; pengaturan &amp; file offline tetap aman.
        </span>
        <button
          type="button"
          onClick={onReauth}
          className="fb-blue-btn px-3 py-1 text-xs"
        >
          Login Ulang
        </button>
      </div>
    </SmoothCollapse>
  );
}

function formatToastText(spec: { raw: string }): string {
  const compact = spec.raw.replace(/\s+/g, " ").trim();
  return compact.length > 200 ? `${compact.slice(0, 197)}...` : compact;
}

function resolveAuthOverlayProps(spec: {
  session: Session;
  authOverlay: "reauth" | "addAccount";
}) {
  if (spec.authOverlay === "reauth") {
    return {
      initialUsername: spec.session.username,
      reasonBanner:
        "Sesi berakhir. Login ulang; pengaturan & file offline tetap aman.",
    };
  }
  return {
    initialUsername: "",
    reasonBanner: "Masuk dengan akun lain.",
  };
}

function ScreenRouter({
  booting,
  session,
  authOverlay,
  onLoginSuccess,
  onCancelAuthOverlay,
  authenticatedView,
}: {
  booting: boolean;
  session: Session | null;
  authOverlay: "reauth" | "addAccount" | null;
  onLoginSuccess: (next: Session) => void;
  onCancelAuthOverlay: () => void;
  authenticatedView: React.ReactNode;
}) {
  if (booting) return null;
  if (!session) return <LoginView onSuccess={onLoginSuccess} />;
  if (authOverlay) {
    const overlayProps = resolveAuthOverlayProps({ session, authOverlay });
    return (
      <LoginView
        initialUsername={overlayProps.initialUsername}
        reasonBanner={overlayProps.reasonBanner}
        onSuccess={onLoginSuccess}
        onCancel={onCancelAuthOverlay}
      />
    );
  }
  return <>{authenticatedView}</>;
}

function useAppBackNavigation(opts: {
  hasSession: boolean;
  hasSelectedCourse: boolean;
  hasAuthOverlay: boolean;
  nav: NavTab;
  onClearCourse: () => void;
  onClearAuthOverlay: () => void;
  onGoHome: () => void;
}) {
  useBackHandler({
    enabled:
      opts.hasSession &&
      !opts.hasSelectedCourse &&
      !opts.hasAuthOverlay &&
      opts.nav !== "dashboard",
    onBack: opts.onGoHome,
  });
  useBackHandler({
    enabled: opts.hasSession && opts.hasSelectedCourse && !opts.hasAuthOverlay,
    onBack: opts.onClearCourse,
  });
  useBackHandler({
    enabled: opts.hasAuthOverlay,
    onBack: opts.onClearAuthOverlay,
  });
}

function useToastAutoDismiss(opts: {
  toast: string | null;
  onClear: () => void;
}) {
  const { toast, onClear } = opts;
  useEffect(() => {
    if (!toast) return;
    const ms = isErrorToast({ text: toast }) ? 5500 : 3500;
    const timer = setTimeout(onClear, ms);
    return () => clearTimeout(timer);
  }, [toast, onClear]);
}

export function App() {
  const [booting, setBooting] = useState(true);
  const [splashMinDone, setSplashMinDone] = useState(false);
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
  const [profileOpen, setProfileOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(formatToastText({ raw: msg }));
  }, []);

  const handleSplashDone = useCallback(() => {
    setSplashMinDone(true);
  }, []);

  const handleStepZoomScale = useCallback((nextScale: number) => {
    setSettings((prev) => {
      const next = { ...prev, uiScale: nextScale };
      void saveSettings(next);
      return next;
    });
  }, []);

  useAppZoomScale(settings.uiScale ?? UI_SCALE_DEFAULT, handleStepZoomScale);

  useAppBackNavigation({
    hasSession: Boolean(session),
    hasSelectedCourse: Boolean(selectedCourse),
    hasAuthOverlay: Boolean(authOverlay),
    nav,
    onClearCourse: () => setSelectedCourse(null),
    onClearAuthOverlay: () => setAuthOverlay(null),
    onGoHome: () => setNav("dashboard"),
  });

  const dismissToast = useCallback(() => setToast(null), []);
  useToastAutoDismiss({ toast, onClear: dismissToast });
  const appUpdater = useAppUpdater({
    enabled: !booting && settings.autoCheckUpdates,
    onToast: showToast,
  });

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
    void setMinimizeToTray(settings.minimizeToTray);
  }, [settings.minimizeToTray]);

  useEffect(() => {
    if (!userId || !eventsCache.data) return;
    const runSync = () =>
      void syncDeadlineReminders(eventsCache.data!, settings, userId);
    runSync();
    const onVis = () => {
      if (document.visibilityState === "visible") runSync();
    };
    // Re-arm desktop timers hourly so reminders >24h away arm automatically in tray
    const hourlyRearm = setInterval(runSync, 60 * 60 * 1000);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(hourlyRearm);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [
    userId,
    eventsCache.data,
    settings.notificationsEnabled,
    settings.reminderHours,
  ]);

  useEffect(() => {
    if (!userId || !notifsCache.data?.notifications) return;
    void notifyNewMoodleUpdates(userId, notifsCache.data.notifications, settings);
  }, [userId, notifsCache.data, settings.moodleNotificationsEnabled]);

  useEffect(() => {
    if (!session) return;
    let disposed = false;
    let cleanup: (() => void) | null = null;
    void initNotificationActionListener((payload) => {
      if (disposed) return;
      if (payload.kind === "moodle_notif") {
        setSelectedCourse(null);
        setNav("notifications");
        return;
      }
      if (payload.courseId) {
        const match = (activeCoursesCache.data ?? []).find(
          (c) => c.id === payload.courseId
        );
        if (match) {
          setSelectedCourse(match);
          return;
        }
      }
      setSelectedCourse(null);
      setNav("dashboard");
    }).then((fn) => {
      if (disposed) fn();
      else cleanup = fn;
    });
    return () => {
      disposed = true;
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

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
    await clearAllScheduledReminders();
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

  async function handleAvatarUpdated(update: { url?: string }) {
    if (!session || !update.url) return;
    const updated: Session = { ...session, userpictureurl: update.url };
    setSession(updated);
    await saveSession(updated);
    const updatedAccounts = await upsertSavedAccount(updated);
    setSavedAccounts(updatedAccounts);
  }

  async function handleLogout() {
    await clearAllScheduledReminders();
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

  const showBootSplash = booting || !splashMinDone;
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
  const contextualWebUrl = session ? getContextualWebUrl(session, selectedCourse) : "";
  const eventsList = eventsCache.data ?? [];
  const notificationsList = notifsCache.data?.notifications ?? [];
  const dashboardLoading = [activeCoursesCache.loading, eventsCache.loading].some(
    Boolean
  );
  const viewKey = selectedCourse ? `course-${selectedCourse.id}` : nav;

  const authenticatedView = session && (
    <div className="flex h-dvh flex-col bg-[#e5eaf1] text-[#1c1e21]">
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
          onOpenProfile={() => setProfileOpen(true)}
          onOpenWeb={(url) => void handleOpenWeb(url)}
          onAddQuickLink={handleAddQuickLink}
          onRemoveQuickLink={handleRemoveQuickLink}
        />

        <PullToRefreshMain
          className="safe-bottom-main flex-1 overflow-y-auto"
          isSyncing={isSyncing}
          lastSyncedAt={activeCoursesCache.updatedAt}
          onRefresh={handleRefreshAll}
        >
          <div
            className={cn(
              "mx-auto w-full px-3 py-4 transition-[max-width] duration-150 sm:px-5 md:px-7 md:py-6",
              CONTENT_WIDTH_CLASSES[settings.contentWidth ?? "normal"]
            )}
          >
            <TokenExpiredBanner
              open={Boolean(tokenExpiredMsg)}
              onReauth={() => setAuthOverlay("reauth")}
            />

            <AnimatePresence mode="wait" initial={false}>
              <ViewTransition
                key={viewKey}
                viewKey={viewKey}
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
                  onOpenProfile={() => setProfileOpen(true)}
                  onOpenPersonalHub={(tab) => setPersonalHubTab(tab)}
                  onLogout={() => void handleLogout()}
                  onRefreshAll={() => void handleRefreshAll()}
                  appUpdater={appUpdater}
                  onToast={showToast}
                />
              </ViewTransition>
            </AnimatePresence>
          </div>
        </PullToRefreshMain>
      </div>

      <MobileBottomNav
        nav={nav}
        selectedCourse={selectedCourse}
        primaryNavItems={primaryNavItems}
        onSelectCourse={setSelectedCourse}
        onNavigate={setNav}
      />

      <AppOverlays
        session={session}
        personalHubTab={personalHubTab}
        profileOpen={profileOpen}
        toast={toast}
        onClosePersonalHub={() => setPersonalHubTab(null)}
        onCloseProfile={() => setProfileOpen(false)}
        onDismissToast={dismissToast}
        onOpenWeb={(url, title) => void handleOpenWeb(url, title)}
        onAvatarUpdated={(update) => void handleAvatarUpdated(update)}
        onToast={showToast}
      />
    </div>
  );

  return (
    <FilePreviewProvider session={session} onToast={showToast}>
      <ScreenRouter
        booting={booting}
        session={session}
        authOverlay={authOverlay}
        onLoginSuccess={(next) => void handleLoginSuccess(next)}
        onCancelAuthOverlay={() => setAuthOverlay(null)}
        authenticatedView={authenticatedView}
      />
      <AnimatePresence>
        {appUpdater.modalOpen && appUpdater.availableUpdate && (
          <UpdateModal
            key="app-update-modal"
            update={appUpdater.availableUpdate}
            isAutoPrompt={appUpdater.isAutoPrompt}
            onClose={appUpdater.closeUpdateModal}
            onToast={showToast}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showBootSplash && <BootSplash key="boot-splash" onMinDurationDone={handleSplashDone} />}
      </AnimatePresence>
    </FilePreviewProvider>
  );
}

export default App;
