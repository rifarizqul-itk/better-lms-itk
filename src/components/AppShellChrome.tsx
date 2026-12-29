// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { AnimatePresence, motion } from "motion/react";
import { Bell, ExternalLink, RefreshCw, Search, Settings, Star } from "lucide-react";
import { BrandMascot } from "@/components/BrandMascot";
import {
  ClassicCalendarIcon,
  ClassicCoursesIcon,
  ClassicGradesIcon,
  ClassicMessagesIcon,
  ClassicNewsFeedIcon,
  ClassicNotificationBubbleIcon,
  ClassicProfileIcon,
} from "@/components/ClassicIcons";
import {
  EASE_ORGANIC,
  PopBadge,
  SPRING_SNAPPY,
} from "@/components/MotionPrimitives";
import { UserAvatar } from "@/components/ProfileModal";
import { QuickLinksPanel } from "@/components/QuickLinksPanel";
import { resolveMoodleAvatarUrl } from "@/lib/moodleEcosystem";
import type { AppSettings, Course, QuickLink, Session } from "@/lib/types";
import { cn, formatSyncTime } from "@/lib/utils";

export type NavTab =
  | "dashboard"
  | "courses"
  | "calendar"
  | "messages"
  | "grades"
  | "notifications"
  | "settings";

export interface PrimaryNavItem {
  id: Exclude<NavTab, "settings">;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
  badge?: number;
}

export function buildPrimaryNavItems(counts: {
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
        "fb-nav-btn relative inline-flex shrink-0 items-center justify-center p-1.5 md:hidden",
        active && "brightness-125"
      )}
    >
      <Bell className="h-3.5 w-3.5 shrink-0" />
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
  onOpenSearch: () => void;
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
  onOpenSearch,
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
      <button
        type="button"
        onClick={onOpenSearch}
        title="Pencarian Cepat (Ctrl+K)"
        aria-label="Pencarian Cepat"
        className="fb-nav-btn inline-flex shrink-0 items-center justify-center gap-1.5 px-2 py-1.5 md:px-2.5"
      >
        <Search className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden md:inline">Cari</span>
        <kbd className="hidden rounded border border-white/25 bg-black/15 px-1 text-[0.5625rem] font-semibold text-blue-100 lg:inline">
          Ctrl+K
        </kbd>
      </button>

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
        <RefreshCw className={cn("h-3.5 w-3.5 shrink-0", isSyncing && "animate-spin")} />
        <span>Sinkron</span>
      </button>

      <button
        type="button"
        onClick={() => onOpenWeb(contextualWebUrl, webMeta.pageTitle)}
        title={webMeta.title}
        className="fb-nav-btn inline-flex shrink-0 items-center justify-center gap-1 px-2.5 py-1.5"
      >
        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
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
          "fb-nav-btn inline-flex shrink-0 items-center justify-center gap-1 px-2 py-1.5 md:hidden",
          settingsActive && "brightness-125"
        )}
      >
        <Settings className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden sm:inline">Pengaturan</span>
      </button>
    </div>
  );
}

export function AppTopBar({
  nav,
  selectedCourse,
  settings,
  isSyncing,
  lastSyncedAt,
  contextualWebUrl,
  unreadNotifs,
  onOpenSearch,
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
  onOpenSearch: () => void;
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
          onOpenSearch={onOpenSearch}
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

export function DesktopSidebar({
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

export function MobileBottomNav({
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
