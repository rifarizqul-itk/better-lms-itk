import { useEffect, useState } from "react";
import { Reorder, useDragControls } from "motion/react";
import { open } from "@tauri-apps/plugin-dialog";
import { BrandMascot } from "@/components/BrandMascot";
import { SmoothCollapse, SPRING_SNAPPY } from "@/components/MotionPrimitives";
import {
  SkeuoDragGrip,
  SkeuoMultiSegmentControl,
  SkeuoSegmentedControl,
  SkeuoSlider,
  SkeuoToggle,
} from "@/components/SkeuoControls";
import {
  AlertTriangle,
  Award,
  BarChart3,
  BellRing,
  CalendarDays,
  Copy,
  Eye,
  EyeOff,
  FolderLock,
  FolderOpen,
  Globe,
  HardDrive,
  Info,
  LayoutGrid,
  Link2,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Star,
  Trash2,
  UserPlus,
  ZoomIn,
} from "lucide-react";
import {
  clearOfflineFiles,
  getOfflineFilesStats,
  getSiteInfo,
  openLocalFolder,
} from "@/lib/moodle";
import {
  getNotificationPermissionState,
  getRuntimePlatform,
  isMobilePlatform,
  requestNotificationPermission,
  sendTestNotification,
  type NotificationPermissionStatus,
} from "@/lib/notifications";
import {
  clampUiScale,
  clearApiCache,
  DEFAULT_SETTINGS,
  UI_SCALE_DEFAULT,
  UI_SCALE_MAX,
  UI_SCALE_MIN,
  UI_SCALE_STEP,
} from "@/lib/storage";
import type {
  AppSettings,
  DashboardWidgetConfig,
  DashboardWidgetId,
  OfflineFilesStats,
  Session,
} from "@/lib/types";
import { cn, formatBytes } from "@/lib/utils";

interface SettingsViewProps {
  session: Session;
  savedAccounts: Session[];
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onSwitchAccount: (target: Session) => void;
  onAddAccount: () => void;
  onRemoveAccount: (target: Session) => void;
  onOpenPersonalHub: (tab: "files" | "badges") => void;
  onLogout: () => void;
  onAfterClearCache: () => void;
  onToast: (msg: string) => void;
}

const WIDGET_META: Record<
  DashboardWidgetId,
  { title: string; Icon: typeof LayoutGrid }
> = {
  urgent: { title: "Deadline Urgent", Icon: AlertTriangle },
  upcoming: { title: "Deadline Mendatang", Icon: CalendarDays },
  progress: { title: "Progres Semester", Icon: BarChart3 },
  pinnedCourses: { title: "Matkul Favorit", Icon: Star },
  activeCourses: { title: "Grid Mata Kuliah", Icon: LayoutGrid },
  quickLinks: { title: "Quick Links", Icon: Link2 },
};

const REMINDER_OPTIONS = [
  { id: 48, label: "48 jam", shortLabel: "48j" },
  { id: 24, label: "24 jam", shortLabel: "24j" },
  { id: 6, label: "6 jam", shortLabel: "6j" },
  { id: 3, label: "3 jam", shortLabel: "3j" },
  { id: 1, label: "1 jam", shortLabel: "1j" },
] as const;
const URGENT_OPTIONS = [
  { id: 24, label: "24 jam" },
  { id: 48, label: "48 jam" },
  { id: 72, label: "72 jam" },
] as const;
const WEB_MODE_OPTIONS = [
  { id: "in-app", label: "In-App" },
  { id: "external", label: "Browser OS" },
] as const;
const AUTO_SYNC_OPTIONS = [
  { id: 0, label: "Manual" },
  { id: 15, label: "15 mnt" },
  { id: 30, label: "30 mnt" },
  { id: 60, label: "1 jam" },
] as const;
const COURSES_TAB_OPTIONS = [
  { id: "inprogress", label: "Aktif" },
  { id: "favourites", label: "Favorit" },
  { id: "past", label: "Lampau" },
  { id: "all", label: "Semua" },
] as const;
const CONTENT_WIDTH_OPTIONS = [
  { id: "compact", label: "Ramping" },
  { id: "normal", label: "Standar" },
  { id: "wide", label: "Lebar" },
  { id: "full", label: "Penuh" },
] as const;

type PatchFn = (partial: Partial<AppSettings>) => void;

function WidgetReorderRow({
  widget,
  onToggle,
  onMoveUp,
  onMoveDown,
}: {
  widget: DashboardWidgetConfig;
  onToggle: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const dragControls = useDragControls();
  const [dragging, setDragging] = useState(false);
  const { title, Icon } = WIDGET_META[widget.id];

  return (
    <Reorder.Item
      value={widget}
      dragListener={false}
      dragControls={dragControls}
      transition={SPRING_SNAPPY}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => setDragging(false)}
      className={cn(
        "fb-row-interactive flex items-center justify-between gap-3 bg-white px-4 py-2.5",
        dragging && "fb-drag-row-active"
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <SkeuoToggle
          checked={widget.enabled}
          onChange={onToggle}
          ariaLabel={`Tampilkan widget ${title}`}
        />
        <Icon className="h-3.5 w-3.5 shrink-0 text-[#3b5998]" />
        <span className="truncate text-sm font-bold text-[#1d3566]">{title}</span>
      </div>

      <SkeuoDragGrip
        ariaLabel={`Ubah urutan widget ${title}`}
        onPointerDown={(e) => dragControls.start(e)}
        onMoveUp={onMoveUp}
        onMoveDown={onMoveDown}
      />
    </Reorder.Item>
  );
}

function DashboardWidgetsSection({
  settings,
  patch,
  onToast,
}: {
  settings: AppSettings;
  patch: PatchFn;
  onToast: (msg: string) => void;
}) {
  const urgentWidgetOn = settings.dashboardWidgets.some(
    (w) => w.id === "urgent" && w.enabled
  );

  function toggleWidget(id: DashboardWidgetId) {
    const next = settings.dashboardWidgets.map((w) =>
      w.id === id ? { ...w, enabled: !w.enabled } : w
    );
    patch({ dashboardWidgets: next });
  }

  function moveWidget(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= settings.dashboardWidgets.length) return;
    const copy = [...settings.dashboardWidgets];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    patch({ dashboardWidgets: copy });
  }

  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center justify-between px-3.5 py-2 text-xs">
        <span className="flex items-center gap-1.5">
          <LayoutGrid className="h-3.5 w-3.5" />
          Widget Dashboard
        </span>
        <button
          type="button"
          onClick={() => {
            patch({
              dashboardWidgets: DEFAULT_SETTINGS.dashboardWidgets,
              urgentThresholdHours: DEFAULT_SETTINGS.urgentThresholdHours,
            });
            onToast("Susunan Dashboard dikembalikan ke default");
          }}
          className="fb-header-chip-btn inline-flex items-center gap-1 px-2 py-0.5 text-[0.6875rem]"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      <Reorder.Group
        axis="y"
        values={settings.dashboardWidgets}
        onReorder={(dashboardWidgets) => patch({ dashboardWidgets })}
        className="divide-y divide-[#d8dfea]"
      >
        {settings.dashboardWidgets.map((w, idx) => (
          <WidgetReorderRow
            key={w.id}
            widget={w}
            onToggle={() => toggleWidget(w.id)}
            onMoveUp={() => moveWidget(idx, -1)}
            onMoveDown={() => moveWidget(idx, 1)}
          />
        ))}
      </Reorder.Group>

      <SmoothCollapse isOpen={urgentWidgetOn}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d8dfea] bg-[#f7f9fc] px-4 py-3">
          <p className="text-sm font-bold text-[#1d3566]">Batas Deadline Urgent</p>
          <SkeuoSegmentedControl
            options={URGENT_OPTIONS}
            value={settings.urgentThresholdHours}
            onChange={(urgentThresholdHours) => patch({ urgentThresholdHours })}
          />
        </div>
      </SmoothCollapse>
    </section>
  );
}

function WebIntegrationSection({
  settings,
  patch,
}: {
  settings: AppSettings;
  patch: PatchFn;
}) {
  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center gap-1.5 px-3.5 py-2 text-xs">
        <Globe className="h-3.5 w-3.5" />
        Integrasi Web
      </div>

      <div className="divide-y divide-[#d8dfea]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <p className="text-sm font-bold text-[#1d3566]">Buka Tautan Web</p>
          <SkeuoSegmentedControl
            options={WEB_MODE_OPTIONS}
            value={settings.webOpenMode}
            onChange={(webOpenMode) => patch({ webOpenMode })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">Auto-Login Web</p>
            <p className="text-xs text-[#475569]">Batas Moodle 1× per 6 menit</p>
          </div>
          <SkeuoToggle
            checked={settings.useAutologin}
            onChange={(useAutologin) => patch({ useAutologin })}
            ariaLabel="Auto-Login Web"
          />
        </div>
      </div>
    </section>
  );
}

function NotificationPermissionBanner({
  open,
  permStatus,
  onRequest,
}: {
  open: boolean;
  permStatus: NotificationPermissionStatus;
  onRequest: () => void;
}) {
  return (
    <SmoothCollapse isOpen={open}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
        <span className="flex items-center gap-1.5 font-medium">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          {permStatus === "denied"
            ? "Izin notifikasi OS nonaktif."
            : "Izin notifikasi OS belum diaktifkan."}
        </span>
        <button
          type="button"
          onClick={onRequest}
          className="fb-silver-btn px-2.5 py-1 text-[0.6875rem]"
        >
          Izinkan
        </button>
      </div>
    </SmoothCollapse>
  );
}

function NotificationsSection({
  settings,
  patch,
  onToast,
}: {
  settings: AppSettings;
  patch: PatchFn;
  onToast: (msg: string) => void;
}) {
  const [permStatus, setPermStatus] = useState<NotificationPermissionStatus>("granted");
  const anyEnabled = settings.notificationsEnabled || settings.moodleNotificationsEnabled;

  useEffect(() => {
    void getNotificationPermissionState().then(setPermStatus);
  }, [settings.notificationsEnabled, settings.moodleNotificationsEnabled]);

  function handleToggleDeadline(enabled: boolean) {
    const nextHours =
      enabled && settings.reminderHours.length === 0
        ? DEFAULT_SETTINGS.reminderHours
        : settings.reminderHours;
    patch({ notificationsEnabled: enabled, reminderHours: nextHours });
  }

  function toggleReminderHour(hour: number) {
    const exists = settings.reminderHours.includes(hour);
    const next = exists
      ? settings.reminderHours.filter((h) => h !== hour)
      : [...settings.reminderHours, hour].sort((a, b) => b - a);
    if (next.length === 0) {
      patch({ notificationsEnabled: false, reminderHours: [] });
      return;
    }
    patch({ reminderHours: next });
  }

  async function handleRequestPermission() {
    const next = await requestNotificationPermission();
    setPermStatus(next);
    onToast(
      next === "granted"
        ? "Izin notifikasi OS aktif."
        : "Izin notifikasi ditolak. Aktifkan melalui pengaturan perangkat."
    );
  }

  async function handleTestNotification() {
    const ok = await sendTestNotification();
    setPermStatus(await getNotificationPermissionState());
    onToast(
      ok
        ? "Notifikasi tes dikirim!"
        : "Izin notifikasi belum diberikan atau tidak didukung di browser."
    );
  }

  const showPermWarning =
    anyEnabled && (permStatus === "denied" || permStatus === "prompt");

  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center justify-between gap-2 px-3.5 py-2 text-xs">
        <span className="flex items-center gap-1.5">
          <BellRing className="h-3.5 w-3.5" />
          Notifikasi &amp; Pengingat
        </span>
        <button
          type="button"
          disabled={!anyEnabled}
          onClick={() => void handleTestNotification()}
          className="fb-header-chip-btn px-2 py-0.5 text-[0.6875rem] disabled:opacity-45"
        >
          Tes
        </button>
      </div>

      <NotificationPermissionBanner
        open={showPermWarning}
        permStatus={permStatus}
        onRequest={() => void handleRequestPermission()}
      />

      <div className="divide-y divide-[#d8dfea]">
        <div>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <p className="text-sm font-bold text-[#1d3566]">Notifikasi Deadline</p>
            <SkeuoToggle
              checked={settings.notificationsEnabled}
              onChange={handleToggleDeadline}
              ariaLabel="Notifikasi Deadline"
            />
          </div>

          <SmoothCollapse isOpen={settings.notificationsEnabled}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e5eaf1] bg-[#f7f9fc] px-4 py-3">
              <p className="text-sm font-bold text-[#1d3566]">Waktu Pengingat</p>
              <SkeuoMultiSegmentControl
                options={REMINDER_OPTIONS}
                values={settings.reminderHours}
                onToggle={toggleReminderHour}
                ariaLabel="Waktu Pengingat Deadline"
                className="w-full sm:w-auto"
                fullWidth
              />
            </div>
          </SmoothCollapse>
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">Notifikasi Moodle</p>
            <p className="text-xs text-[#475569]">Nilai, forum, dan pesan baru</p>
          </div>
          <SkeuoToggle
            checked={settings.moodleNotificationsEnabled}
            onChange={(moodleNotificationsEnabled) =>
              patch({ moodleNotificationsEnabled })
            }
            ariaLabel="Notifikasi Moodle"
          />
        </div>
      </div>
    </section>
  );
}

function StorageSyncSection({
  settings,
  offlineStats,
  isMobile,
  patch,
  onRefreshOfflineStats,
  onAfterClearCache,
  onToast,
}: {
  settings: AppSettings;
  offlineStats: OfflineFilesStats | null;
  isMobile: boolean;
  patch: PatchFn;
  onRefreshOfflineStats: (dirOverride?: string) => Promise<void>;
  onAfterClearCache: () => void;
  onToast: (msg: string) => void;
}) {
  const [busyStorage, setBusyStorage] = useState(false);

  async function handlePickDownloadDir() {
    try {
      const picked = await open({
        directory: true,
        multiple: false,
        title: "Pilih Folder Default Download Materi & Tugas",
      });
      if (!picked || Array.isArray(picked)) return;
      patch({ downloadDir: picked });
      onToast(`Folder download diubah ke: ${picked}`);
    } catch (err) {
      onToast(
        `Gagal memilih folder: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  async function handleClearCache() {
    setBusyStorage(true);
    try {
      const removed = await clearApiCache();
      onAfterClearCache();
      onToast(`Cache API dibersihkan (${removed} entri) & mulai sinkron ulang`);
    } finally {
      setBusyStorage(false);
    }
  }

  async function handleClearOfflineFiles() {
    setBusyStorage(true);
    try {
      const removed = await clearOfflineFiles(settings.downloadDir);
      await onRefreshOfflineStats(settings.downloadDir);
      onToast(`${removed} file materi offline berhasil dihapus`);
    } catch (err) {
      onToast(
        `Gagal hapus file offline: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setBusyStorage(false);
    }
  }

  const downloadDirLabel = settings.downloadDir?.trim()
    ? settings.downloadDir
    : offlineStats?.folder_path || "Default (AppLocalData/offline_files)";

  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center gap-1.5 px-3.5 py-2 text-xs">
        <HardDrive className="h-3.5 w-3.5" />
        Penyimpanan &amp; Sinkronisasi
      </div>

      <div className="divide-y divide-[#d8dfea]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <p className="text-sm font-bold text-[#1d3566]">Sinkronisasi Otomatis</p>
          <SkeuoSegmentedControl
            options={AUTO_SYNC_OPTIONS}
            value={settings.autoSyncMinutes}
            onChange={(autoSyncMinutes) => patch({ autoSyncMinutes })}
          />
        </div>

        {!isMobile && (
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="text-sm font-bold text-[#1d3566]">Tetap di System Tray</p>
              <p className="text-xs text-[#475569]">Aktif saat jendela ditutup</p>
            </div>
            <SkeuoToggle
              checked={settings.minimizeToTray}
              onChange={(minimizeToTray) => patch({ minimizeToTray })}
              ariaLabel="Tetap di System Tray"
            />
          </div>
        )}

        <div className="space-y-2 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#1d3566]">Folder Unduhan</p>
              <p className="truncate font-mono text-[0.6875rem] text-[#475569]">
                {downloadDirLabel}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => void handlePickDownloadDir()}
                className="fb-silver-btn inline-flex items-center gap-1 px-2.5 py-1.5"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[#3b5998]" />
                Ubah
              </button>
              {settings.downloadDir?.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    patch({ downloadDir: "" });
                    onToast("Lokasi download dikembalikan ke default");
                  }}
                  title="Reset ke folder default"
                  aria-label="Reset ke folder default"
                  className="fb-silver-btn inline-flex items-center justify-center p-1.5"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#3b5998]" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">File Materi Offline</p>
            <p className="text-xs text-[#475569]">
              {offlineStats
                ? `${offlineStats.count} file (${formatBytes(offlineStats.total_bytes)})`
                : "Memeriksa..."}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {offlineStats?.folder_path && (
              <button
                type="button"
                onClick={() => void openLocalFolder(offlineStats.folder_path)}
                className="fb-silver-btn inline-flex items-center gap-1 px-2.5 py-1.5"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[#3b5998]" />
                Buka Folder
              </button>
            )}
            <button
              type="button"
              disabled={busyStorage}
              onClick={() => void handleClearOfflineFiles()}
              className="fb-silver-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-red-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">Cache Data</p>
            <p className="text-xs text-[#475569]">Akun tetap login</p>
          </div>
          <button
            type="button"
            disabled={busyStorage}
            onClick={() => void handleClearCache()}
            className="fb-silver-btn px-3 py-1.5"
          >
            Bersihkan
          </button>
        </div>
      </div>
    </section>
  );
}

function DisplayBehaviorSection({
  settings,
  patch,
}: {
  settings: AppSettings;
  patch: PatchFn;
}) {
  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center gap-1.5 px-3.5 py-2 text-xs">
        <Sliders className="h-3.5 w-3.5" />
        Tampilan &amp; Perilaku
      </div>

      <div className="divide-y divide-[#d8dfea]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <p className="text-sm font-bold text-[#1d3566]">Tab Awal Mata Kuliah</p>
          <SkeuoSegmentedControl
            options={COURSES_TAB_OPTIONS}
            value={settings.defaultCoursesTab}
            onChange={(defaultCoursesTab) => patch({ defaultCoursesTab })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">Lipat Topik Otomatis</p>
            <p className="text-xs text-[#475569]">Sisakan topik pertama terbuka</p>
          </div>
          <SkeuoToggle
            checked={settings.defaultCourseSectionsCollapsed}
            onChange={(defaultCourseSectionsCollapsed) =>
              patch({ defaultCourseSectionsCollapsed })
            }
            ariaLabel="Lipat Topik Otomatis"
          />
        </div>

        <div className="flex items-center gap-3 px-4 py-3">
          <div className="flex shrink-0 items-center gap-1.5">
            <ZoomIn className="hidden h-4 w-4 shrink-0 text-[#3b5998] sm:block" />
            <p className="text-sm font-bold text-[#1d3566]">Zoom</p>
          </div>
          <div className="min-w-0 flex-1">
            <SkeuoSlider
              value={settings.uiScale ?? UI_SCALE_DEFAULT}
              min={UI_SCALE_MIN}
              max={UI_SCALE_MAX}
              step={UI_SCALE_STEP}
              defaultValue={UI_SCALE_DEFAULT}
              ariaLabel="Skala Zoom Tampilan"
              decrementLabel="Perkecil tampilan"
              incrementLabel="Perbesar tampilan"
              onChange={(next) => patch({ uiScale: clampUiScale(next) })}
            />
          </div>
          <button
            type="button"
            onClick={() => patch({ uiScale: UI_SCALE_DEFAULT })}
            disabled={(settings.uiScale ?? UI_SCALE_DEFAULT) === UI_SCALE_DEFAULT}
            title="Klik untuk reset ke 100%"
            className="min-w-[3rem] shrink-0 rounded px-1.5 py-0.5 text-right text-sm font-bold tabular-nums text-[#1d3566] transition-colors hover:bg-[#edf2fa] disabled:cursor-default disabled:hover:bg-transparent"
          >
            {settings.uiScale ?? UI_SCALE_DEFAULT}%
          </button>
        </div>

        <div className="hidden flex-wrap items-center justify-between gap-3 px-4 py-3 md:flex">
          <p className="text-sm font-bold text-[#1d3566]">Lebar Konten</p>
          <SkeuoSegmentedControl
            options={CONTENT_WIDTH_OPTIONS}
            value={settings.contentWidth ?? "normal"}
            onChange={(contentWidth) => patch({ contentWidth })}
          />
        </div>
      </div>
    </section>
  );
}

function TokenPreviewBar({
  token,
  onToast,
}: {
  token: string;
  onToast: (msg: string) => void;
}) {
  const [showToken, setShowToken] = useState(false);

  async function handleCopyToken() {
    try {
      await navigator.clipboard.writeText(token);
      onToast("Token berhasil disalin ke clipboard");
    } catch {
      onToast("Gagal menyalin token");
    }
  }

  return (
    <div className="space-y-1.5 rounded border border-[#d8dfea] bg-[#edeff4] px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 truncate">
          <span className="text-[0.6875rem] font-bold text-[#556075]">Moodle Token: </span>
          <span className="font-mono text-[0.6875rem] text-[#1c1e21]">
            {showToken ? token : "••••••••••••••••••••••••••••••••"}
          </span>
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            onClick={() => setShowToken((v) => !v)}
            title={showToken ? "Sembunyikan token" : "Tampilkan token"}
            aria-label={showToken ? "Sembunyikan token" : "Tampilkan token"}
            className="fb-silver-btn inline-flex items-center justify-center p-1.5"
          >
            {showToken ? (
              <EyeOff className="h-3.5 w-3.5 text-[#3b5998]" />
            ) : (
              <Eye className="h-3.5 w-3.5 text-[#3b5998]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => void handleCopyToken()}
            title="Salin token"
            aria-label="Salin token"
            className="fb-silver-btn inline-flex items-center justify-center p-1.5"
          >
            <Copy className="h-3.5 w-3.5 text-[#3b5998]" />
          </button>
        </div>
      </div>
      <p className="flex items-center gap-1 text-[0.6875rem] font-medium text-[#7a4f00]">
        <AlertTriangle className="h-3 w-3 shrink-0 text-amber-700" />
        Rahasia, jangan bagikan token ini ke siapa pun.
      </p>
    </div>
  );
}

function SavedAccountsList({
  session,
  savedAccounts,
  onSwitchAccount,
  onAddAccount,
  onRemoveAccount,
}: {
  session: Session;
  savedAccounts: Session[];
  onSwitchAccount: (target: Session) => void;
  onAddAccount: () => void;
  onRemoveAccount: (target: Session) => void;
}) {
  if (savedAccounts.length === 0) return null;
  return (
    <div className="space-y-1.5 rounded border border-[#d8dfea] bg-[#f7f9fc] p-2.5">
      <div className="flex items-center justify-between">
        <p className="text-[0.6875rem] font-bold text-[#1d3566]">
          Akun Tersimpan ({savedAccounts.length})
        </p>
        <button
          type="button"
          onClick={onAddAccount}
          className="fb-silver-btn inline-flex items-center gap-1 px-2 py-0.5 text-[0.6875rem]"
        >
          <UserPlus className="h-3 w-3 text-[#3b5998]" />
          Tambah Akun
        </button>
      </div>
      <div className="divide-y divide-[#d8dfea]">
        {savedAccounts.map((acc) => {
          const isCurrent =
            acc.userid === session.userid && acc.baseUrl === session.baseUrl;
          return (
            <div
              key={`${acc.baseUrl}:${acc.userid}`}
              className="flex items-center justify-between gap-2 py-1.5"
            >
              <div className="min-w-0">
                <p className="truncate font-bold text-[#1c1e21]">
                  {acc.fullname} {isCurrent && "(Aktif)"}
                </p>
                <p className="truncate text-[0.625rem] text-[#475569]">
                  NIM {acc.username}
                </p>
              </div>
              {!isCurrent && (
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => onSwitchAccount(acc)}
                    className="fb-blue-btn px-2 py-0.5 text-[0.625rem]"
                  >
                    Pakai
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveAccount(acc)}
                    className="fb-silver-btn px-2 py-0.5 text-[0.625rem] text-red-700"
                  >
                    Hapus
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface AccountConnectionProps {
  session: Session;
  savedAccounts: Session[];
  onSwitchAccount: (target: Session) => void;
  onAddAccount: () => void;
  onRemoveAccount: (target: Session) => void;
  onOpenPersonalHub: (tab: "files" | "badges") => void;
  onLogout: () => void;
  onMoodleRelease: (release: string) => void;
  onToast: (msg: string) => void;
}

function AccountConnectionSection({
  session,
  savedAccounts,
  onSwitchAccount,
  onAddAccount,
  onRemoveAccount,
  onOpenPersonalHub,
  onLogout,
  onMoodleRelease,
  onToast,
}: AccountConnectionProps) {
  const [testingConn, setTestingConn] = useState(false);

  async function handleTestConnection() {
    setTestingConn(true);
    try {
      const info = await getSiteInfo(session.baseUrl, session.token);
      onMoodleRelease(info.release ?? "Moodle OK");
      onToast(`Koneksi OK! Server: ${info.sitename} (${info.release ?? "Moodle"})`);
    } catch (err) {
      onToast(
        `Tes koneksi gagal: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setTestingConn(false);
    }
  }

  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center gap-1.5 px-3.5 py-2 text-xs">
        <ShieldCheck className="h-3.5 w-3.5" />
        Akun &amp; Koneksi Server
      </div>

      <div className="space-y-3 px-4 py-3.5 text-xs">
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded border border-[#d8dfea] bg-[#f7f9fc] p-2.5">
            <p className="text-[0.6875rem] text-[#475569]">Mahasiswa</p>
            <p className="font-bold text-[#1d3566]">{session.fullname}</p>
            <p className="text-[#556075]">
              NIM {session.username} &middot; User ID #{session.userid}
            </p>
          </div>
          <div className="rounded border border-[#d8dfea] bg-[#f7f9fc] p-2.5">
            <p className="text-[0.6875rem] text-[#475569]">Server &amp; Auto-Login</p>
            <p className="truncate font-bold text-[#1d3566]">{session.baseUrl}</p>
            <p className="text-[#556075]">
              Auto-Login: {session.privatetoken ? "Aktif" : "Nonaktif"}
            </p>
          </div>
        </div>

        <TokenPreviewBar token={session.token} onToast={onToast} />

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onOpenPersonalHub("files")}
            className="fb-silver-btn inline-flex items-center gap-1.5 px-2.5 py-1.5"
          >
            <FolderLock className="h-3.5 w-3.5 text-[#3b5998]" />
            Private Files
          </button>
          <button
            type="button"
            onClick={() => onOpenPersonalHub("badges")}
            className="fb-silver-btn inline-flex items-center gap-1.5 px-2.5 py-1.5"
          >
            <Award className="h-3.5 w-3.5 text-[#3b5998]" />
            Badges
          </button>
        </div>

        <SavedAccountsList
          session={session}
          savedAccounts={savedAccounts}
          onSwitchAccount={onSwitchAccount}
          onAddAccount={onAddAccount}
          onRemoveAccount={onRemoveAccount}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={testingConn}
            onClick={() => void handleTestConnection()}
            className="fb-silver-btn inline-flex items-center gap-1.5 px-3 py-1.5"
          >
            <RefreshCw className={cn("h-3.5 w-3.5 text-[#3b5998]", testingConn && "animate-spin")} />
            {testingConn ? "Menguji..." : "Tes Koneksi & Token"}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="fb-silver-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-red-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar / Ganti Akun
          </button>
        </div>
      </div>
    </section>
  );
}

function AboutDiagnosticsSection({
  onCopyDiagnostics,
}: {
  onCopyDiagnostics: () => Promise<void>;
}) {
  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center gap-1.5 px-3.5 py-2 text-xs">
        <Info className="h-3.5 w-3.5" />
        Tentang &amp; Diagnostik
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
        <div className="flex items-center gap-2.5">
          <BrandMascot variant="badge" className="h-9 w-9 shrink-0" label="Better LMS ITK" />
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-bold text-[#1d3566]">Better LMS ITK v0.7.0-beta</span>
            <span className="text-[#475569]">&middot; kuliah.itk.ac.id</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void onCopyDiagnostics()}
          className="fb-silver-btn shrink-0 px-3 py-1.5"
        >
          Salin Diagnostik
        </button>
      </div>
    </section>
  );
}

export function SettingsView({
  session,
  savedAccounts,
  settings,
  onUpdateSettings,
  onSwitchAccount,
  onAddAccount,
  onRemoveAccount,
  onOpenPersonalHub,
  onLogout,
  onAfterClearCache,
  onToast,
}: SettingsViewProps) {
  const [moodleRelease, setMoodleRelease] = useState<string | null>(null);
  const [offlineStats, setOfflineStats] = useState<OfflineFilesStats | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    void getRuntimePlatform().then((p) => setIsMobile(isMobilePlatform(p)));
  }, []);

  async function refreshOfflineStats(dirOverride?: string) {
    try {
      const st = await getOfflineFilesStats(dirOverride ?? settings.downloadDir);
      setOfflineStats(st);
    } catch {
      setOfflineStats(null);
    }
  }

  useEffect(() => {
    void refreshOfflineStats(settings.downloadDir);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.downloadDir]);

  function patch(partial: Partial<AppSettings>) {
    onUpdateSettings({ ...settings, ...partial });
  }

  async function handleCopyDiagnostics() {
    const diag = {
      app: "better-lms-itk",
      version: "0.7.0-beta",
      server: session.baseUrl,
      moodleRelease: moodleRelease ?? "4.1+",
      hasPrivateToken: Boolean(session.privatetoken),
      settings: {
        webOpenMode: settings.webOpenMode,
        useAutologin: settings.useAutologin,
        notificationsEnabled: settings.notificationsEnabled,
        moodleNotificationsEnabled: settings.moodleNotificationsEnabled,
        minimizeToTray: settings.minimizeToTray,
        reminderHours: settings.reminderHours,
        urgentThresholdHours: settings.urgentThresholdHours,
        autoSyncMinutes: settings.autoSyncMinutes,
        fontSize: settings.fontSize,
        enabledWidgets: settings.dashboardWidgets
          .filter((w) => w.enabled)
          .map((w) => w.id),
      },
      offlineFiles: offlineStats
        ? { count: offlineStats.count, totalBytes: offlineStats.total_bytes }
        : null,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(diag, null, 2));
      onToast("Info diagnostik (tanpa token/PII) disalin ke clipboard");
    } catch {
      onToast("Gagal menyalin info diagnostik");
    }
  }

  return (
    <div className="space-y-5">
      <DashboardWidgetsSection settings={settings} patch={patch} onToast={onToast} />
      <WebIntegrationSection settings={settings} patch={patch} />
      <NotificationsSection settings={settings} patch={patch} onToast={onToast} />
      <StorageSyncSection
        settings={settings}
        offlineStats={offlineStats}
        isMobile={isMobile}
        patch={patch}
        onRefreshOfflineStats={refreshOfflineStats}
        onAfterClearCache={onAfterClearCache}
        onToast={onToast}
      />
      <DisplayBehaviorSection settings={settings} patch={patch} />
      <AccountConnectionSection
        session={session}
        savedAccounts={savedAccounts}
        onSwitchAccount={onSwitchAccount}
        onAddAccount={onAddAccount}
        onRemoveAccount={onRemoveAccount}
        onOpenPersonalHub={onOpenPersonalHub}
        onLogout={onLogout}
        onMoodleRelease={setMoodleRelease}
        onToast={onToast}
      />
      <AboutDiagnosticsSection onCopyDiagnostics={handleCopyDiagnostics} />
    </div>
  );
}
