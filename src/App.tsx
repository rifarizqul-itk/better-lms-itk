// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, X } from "lucide-react";
import {
  AppTopBar,
  buildPrimaryNavItems,
  DesktopSidebar,
  MobileBottomNav,
  type NavTab,
} from "@/components/AppShellChrome";
import { BootSplash } from "@/components/BootSplash";
import { CalendarView } from "@/components/CalendarView";
import { CourseCatalogModal } from "@/components/CourseCatalogModal";
import { CourseDetailView } from "@/components/CourseDetailView";
import { CoursesView } from "@/components/CoursesView";
import { DashboardView } from "@/components/DashboardView";
import { FilePreviewProvider } from "@/components/FilePreviewModal";
import { GlobalSearchModal } from "@/components/GlobalSearchModal";
import { GradesView } from "@/components/GradesView";
import { LoginView } from "@/components/LoginView";
import { MessagesView } from "@/components/MessagesView";
import {
  SmoothCollapse,
  SPRING_FLUID,
  ViewTransition,
} from "@/components/MotionPrimitives";
import { NotificationsView } from "@/components/NotificationsView";
import { OfflineFilesModal } from "@/components/OfflineFilesModal";
import { PersonalHubModal } from "@/components/PersonalHubModal";
import { ProfileModal } from "@/components/ProfileModal";
import { PullToRefreshMain } from "@/components/PullToRefresh";
import { SettingsView } from "@/components/SettingsView";
import { UpdateModal } from "@/components/UpdateModal";
import { useAppUpdater, type AppUpdaterState } from "@/hooks/useAppUpdater";
import { useSmartCache } from "@/hooks/useSmartCache";
import { useAndroidBackNavigation, useBackHandler } from "@/lib/backNavigation";
import {
  getEnrolledCourses,
  getNotifications,
  getUpcomingEvents,
  openInWebAutologin,
  setCourseFavourite,
  setInvalidTokenListener,
} from "@/lib/moodle";
import {
  parseMoodleDeepLink,
  type CourseDeepLinkTarget,
} from "@/lib/moodleDeepLink";
import { getRecentAnnouncements } from "@/lib/moodleModules";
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
  readCachedCourseModules,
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
  CourseAnnouncement,
  MoodleNotification,
  QuickLink,
  Session,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const CONTENT_WIDTH_CLASSES: Record<AppSettings["contentWidth"], string> = {
  compact: "max-w-3xl",
  normal: "max-w-4xl",
  wide: "max-w-6xl",
  full: "max-w-none",
};

interface MainContentProps {
  session: Session;
  savedAccounts: Session[];
  nav: NavTab;
  selectedCourse: Course | null;
  courseDeepLinkTarget: CourseDeepLinkTarget | null;
  settings: AppSettings;
  activeCourses: Course[];
  events: CalendarEvent[];
  announcements: CourseAnnouncement[];
  notifications: MoodleNotification[];
  quickLinks: QuickLink[];
  dashboardLoading: boolean;
  announcementsLoading: boolean;
  notifsLoading: boolean;
  offlineStatsVersion: number;
  onSelectCourse: (course: Course | null) => void;
  onConsumeDeepLinkTarget: () => void;
  onOpenDeepLink: (target: CourseDeepLinkTarget) => void;
  onOpenMoodleUrl: (url: string) => void;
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
  onOpenOfflineManager: () => void;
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
        initialTarget={props.courseDeepLinkTarget}
        onConsumeInitialTarget={props.onConsumeDeepLinkTarget}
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
        announcements={props.announcements}
        quickLinks={props.quickLinks}
        settings={settings}
        loading={props.dashboardLoading}
        announcementsLoading={props.announcementsLoading}
        onOpenCourse={props.onSelectCourse}
        onOpenDeepLink={props.onOpenDeepLink}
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
    return (
      <CalendarView
        session={session}
        courses={props.activeCourses}
        onOpenDeepLink={props.onOpenDeepLink}
        onOpenWeb={(url) => onOpenWeb(url)}
        onToast={onToast}
      />
    );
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
        onOpenContext={props.onOpenMoodleUrl}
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
      onOpenOfflineManager={props.onOpenOfflineManager}
      offlineStatsVersion={props.offlineStatsVersion}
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
  hasBottomNav,
  onDismiss,
}: {
  toast: string;
  hasBottomNav: boolean;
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
        hasBottomNav ? "safe-toast-bottom" : "safe-toast-bottom-plain",
        "fixed right-4 left-4 z-50 flex items-start justify-between gap-2.5 rounded-md border px-3.5 py-2 text-xs font-bold text-white shadow-lg sm:left-auto sm:max-w-md",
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

function isGlobalSearchShortcutKey(e: KeyboardEvent): boolean {
  const hasModifier = e.ctrlKey || e.metaKey;
  if (!hasModifier || e.altKey) return false;
  return e.key.toLowerCase() === "k";
}

function useGlobalSearchShortcut(opts: {
  enabled: boolean;
  onToggle: () => void;
}) {
  useEffect(() => {
    if (!opts.enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isGlobalSearchShortcutKey(e)) return;
      e.preventDefault();
      opts.onToggle();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [opts.enabled, opts.onToggle]);
}

function AppOverlays({
  session,
  activeCourses,
  events,
  announcements,
  personalHubTab,
  profileOpen,
  searchOpen,
  offlineManagerOpen,
  catalogOpen,
  onClosePersonalHub,
  onCloseProfile,
  onCloseSearch,
  onCloseOfflineManager,
  onCloseCatalog,
  onOpenCourse,
  onOpenDeepLink,
  onOpenCatalog,
  onCoursesChanged,
  onOfflineFilesChanged,
  onOpenWeb,
  onAvatarUpdated,
  onToast,
}: {
  session: Session;
  activeCourses: Course[];
  events: CalendarEvent[];
  announcements: CourseAnnouncement[];
  personalHubTab: "files" | "badges" | null;
  profileOpen: boolean;
  searchOpen: boolean;
  offlineManagerOpen: boolean;
  catalogOpen: boolean;
  onClosePersonalHub: () => void;
  onCloseProfile: () => void;
  onCloseSearch: () => void;
  onCloseOfflineManager: () => void;
  onCloseCatalog: () => void;
  onOpenCourse: (course: Course) => void;
  onOpenDeepLink: (target: CourseDeepLinkTarget) => void;
  onOpenCatalog: () => void;
  onCoursesChanged: () => void;
  onOfflineFilesChanged: () => void;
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
        {searchOpen && (
          <GlobalSearchModal
            key="global-search-modal"
            session={session}
            courses={activeCourses}
            events={events}
            announcements={announcements}
            onClose={onCloseSearch}
            onOpenCourse={onOpenCourse}
            onOpenDeepLink={onOpenDeepLink}
            onOpenCatalog={onOpenCatalog}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {offlineManagerOpen && (
          <OfflineFilesModal
            key="offline-files-modal"
            courses={activeCourses}
            onClose={onCloseOfflineManager}
            onChanged={onOfflineFilesChanged}
            onToast={onToast}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {catalogOpen && (
          <CourseCatalogModal
            key="global-catalog-modal"
            session={session}
            onClose={onCloseCatalog}
            onEnrolled={onCoursesChanged}
            onToast={onToast}
          />
        )}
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

const MAX_TAB_HISTORY = 10;

interface TabNavState {
  current: NavTab;
  history: NavTab[];
}

function reduceNavigateTab(prev: TabNavState, nextTab: NavTab): TabNavState {
  if (nextTab === prev.current) return prev;
  if (nextTab === "dashboard") return { current: "dashboard", history: [] };
  const deduped = prev.history.filter((t) => t !== nextTab);
  const nextHistory = [...deduped, prev.current].slice(-MAX_TAB_HISTORY);
  return { current: nextTab, history: nextHistory };
}

function reduceBackTab(prev: TabNavState): TabNavState {
  if (prev.history.length === 0) return { current: "dashboard", history: [] };
  const target = prev.history[prev.history.length - 1];
  return { current: target, history: prev.history.slice(0, -1) };
}

function useTabNavigation() {
  const [state, setState] = useState<TabNavState>({
    current: "dashboard",
    history: [],
  });
  const navigateTo = useCallback((nextTab: NavTab) => {
    setState((prev) => reduceNavigateTab(prev, nextTab));
  }, []);
  const goBackTab = useCallback(() => {
    setState((prev) => reduceBackTab(prev));
  }, []);
  const resetToDashboard = useCallback(() => {
    setState({ current: "dashboard", history: [] });
  }, []);
  return { nav: state.current, navigateTo, goBackTab, resetToDashboard };
}

function useAppBackNavigation(opts: {
  hasSession: boolean;
  hasSelectedCourse: boolean;
  hasAuthOverlay: boolean;
  nav: NavTab;
  onClearCourse: () => void;
  onClearAuthOverlay: () => void;
  onGoBackTab: () => void;
}) {
  useBackHandler({
    enabled: opts.hasSession && !opts.hasAuthOverlay && opts.nav !== "dashboard",
    onBack: opts.onGoBackTab,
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
  const { nav, navigateTo, goBackTab, resetToDashboard } = useTabNavigation();
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [courseDeepLinkTarget, setCourseDeepLinkTarget] =
    useState<CourseDeepLinkTarget | null>(null);
  const [quickLinks, setQuickLinks] = useState<QuickLink[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [tokenExpiredMsg, setTokenExpiredMsg] = useState<string | null>(null);
  const [authOverlay, setAuthOverlay] = useState<"reauth" | "addAccount" | null>(null);
  const [personalHubTab, setPersonalHubTab] = useState<"files" | "badges" | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [offlineManagerOpen, setOfflineManagerOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [offlineStatsVersion, setOfflineStatsVersion] = useState(0);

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

  const toggleSearch = useCallback(() => setSearchOpen((v) => !v), []);
  useGlobalSearchShortcut({
    enabled: Boolean(session && !authOverlay),
    onToggle: toggleSearch,
  });

  useAndroidBackNavigation({
    onExitPrompt: () => showToast("Tekan kembali sekali lagi untuk keluar"),
  });

  useAppBackNavigation({
    hasSession: Boolean(session),
    hasSelectedCourse: Boolean(selectedCourse),
    hasAuthOverlay: Boolean(authOverlay),
    nav,
    onClearCourse: () => setSelectedCourse(null),
    onClearAuthOverlay: () => setAuthOverlay(null),
    onGoBackTab: goBackTab,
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
    () => getUpcomingEvents(session!, 50),
    [userId]
  );

  const activeCourseIdsKey = (activeCoursesCache.data ?? [])
    .map((c) => c.id)
    .join(",");
  const announcementsCache = useSmartCache<CourseAnnouncement[]>(
    userId && activeCourseIdsKey
      ? `announcements:${userId}:${activeCourseIdsKey}`
      : null,
    () => getRecentAnnouncements(session!, activeCoursesCache.data ?? [], 14),
    [userId, activeCourseIdsKey]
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
        navigateTo("notifications");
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
      resetToDashboard();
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
      void announcementsCache.refresh();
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
    resetToDashboard();
    showToast(`Selamat datang, ${newSession.fullname}!`);
  }

  async function handleSwitchAccount(target: Session) {
    await clearAllScheduledReminders();
    await saveSession(target);
    setSession(target);
    setTokenExpiredMsg(null);
    setSelectedCourse(null);
    resetToDashboard();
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
    resetToDashboard();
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

  async function resolveCourseForTarget(
    target: CourseDeepLinkTarget
  ): Promise<Course | null> {
    const list = activeCoursesCache.data ?? [];
    if (target.courseId) {
      return list.find((c) => c.id === target.courseId) ?? null;
    }
    if (target.cmid && session) {
      const cached = await readCachedCourseModules(session.userid);
      const hit = cached.find((entry) => entry.mod.id === target.cmid);
      if (hit) {
        return list.find((c) => c.id === hit.courseId) ?? null;
      }
    }
    return null;
  }

  async function handleOpenDeepLink(target: CourseDeepLinkTarget) {
    const course = await resolveCourseForTarget(target);
    if (course) {
      setSelectedCourse(course);
      setCourseDeepLinkTarget(target);
      return;
    }
    if (target.fallbackUrl) {
      await handleOpenWeb(target.fallbackUrl);
    }
  }

  async function handleOpenMoodleUrl(url: string) {
    if (/\/grade\/report\//i.test(url)) {
      setSelectedCourse(null);
      navigateTo("grades");
      return;
    }
    const parsed = parseMoodleDeepLink(url);
    if (parsed) {
      const course = await resolveCourseForTarget(parsed);
      if (course) {
        setSelectedCourse(course);
        setCourseDeepLinkTarget(parsed);
        return;
      }
    }
    await handleOpenWeb(url);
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
      announcementsCache.refresh(),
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
    announcementsCache.syncing,
    notifsCache.syncing,
    unreadMsgsCache.syncing,
  ].some(Boolean);
  const primaryNavItems = buildPrimaryNavItems({ unreadNotifs: unreadCount, unreadMessages });
  const contextualWebUrl = session ? getContextualWebUrl(session, selectedCourse) : "";
  const eventsList = eventsCache.data ?? [];
  const announcementsList = announcementsCache.data ?? [];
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
        onOpenSearch={() => setSearchOpen(true)}
        onSelectCourse={setSelectedCourse}
        onNavigate={navigateTo}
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
          onNavigate={navigateTo}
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
                  courseDeepLinkTarget={courseDeepLinkTarget}
                  settings={settings}
                  activeCourses={activeCourses}
                  events={eventsList}
                  announcements={announcementsList}
                  notifications={notificationsList}
                  quickLinks={quickLinks}
                  dashboardLoading={dashboardLoading}
                  announcementsLoading={announcementsCache.loading}
                  notifsLoading={notifsCache.loading}
                  offlineStatsVersion={offlineStatsVersion}
                  onSelectCourse={setSelectedCourse}
                  onConsumeDeepLinkTarget={() => setCourseDeepLinkTarget(null)}
                  onOpenDeepLink={(target) => void handleOpenDeepLink(target)}
                  onOpenMoodleUrl={(url) => void handleOpenMoodleUrl(url)}
                  onNavigate={navigateTo}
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
                  onOpenOfflineManager={() => setOfflineManagerOpen(true)}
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
        onNavigate={navigateTo}
      />

      <AppOverlays
        session={session}
        activeCourses={activeCourses}
        events={eventsList}
        announcements={announcementsList}
        personalHubTab={personalHubTab}
        profileOpen={profileOpen}
        searchOpen={searchOpen}
        offlineManagerOpen={offlineManagerOpen}
        catalogOpen={catalogOpen}
        onClosePersonalHub={() => setPersonalHubTab(null)}
        onCloseProfile={() => setProfileOpen(false)}
        onCloseSearch={() => setSearchOpen(false)}
        onCloseOfflineManager={() => setOfflineManagerOpen(false)}
        onCloseCatalog={() => setCatalogOpen(false)}
        onOpenCourse={(course) => setSelectedCourse(course)}
        onOpenDeepLink={(target) => void handleOpenDeepLink(target)}
        onOpenCatalog={() => setCatalogOpen(true)}
        onCoursesChanged={() => void activeCoursesCache.refresh()}
        onOfflineFilesChanged={() => setOfflineStatsVersion((v) => v + 1)}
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
        {toast && (
          <ToastBanner
            toast={toast}
            hasBottomNav={Boolean(session && !authOverlay)}
            onDismiss={dismissToast}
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
