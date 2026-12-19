import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { open } from "@tauri-apps/plugin-dialog";
import { SPRING_SNAPPY } from "@/components/MotionPrimitives";
import {
  ArrowDown,
  ArrowUp,
  Award,
  BellRing,
  Check,
  Copy,
  Eye,
  EyeOff,
  FolderLock,
  FolderOpen,
  Globe,
  HardDrive,
  Info,
  LayoutGrid,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  clearOfflineFiles,
  getOfflineFilesStats,
  getSiteInfo,
  openLocalFolder,
} from "@/lib/moodle";
import { sendTestNotification } from "@/lib/notifications";
import { clearApiCache, DEFAULT_SETTINGS } from "@/lib/storage";
import type {
  AppSettings,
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
  { title: string; desc: string }
> = {
  urgent: {
    title: "Banner Deadline Urgent",
    desc: "Kotak merah prioritas untuk tugas yang jatuh tempo dalam ambang batas urgent.",
  },
  upcoming: {
    title: "Deadline Mendatang",
    desc: "Daftar agenda & tugas yang akan datang (di luar yang sudah masuk Urgent).",
  },
  progress: {
    title: "Ringkasan Progres Semester",
    desc: "Bar rata-rata progres semua mata kuliah semester aktif + pintasan cepat.",
  },
  pinnedCourses: {
    title: "Matkul Favorit (Pin)",
    desc: "Kartu cepat mata kuliah yang kamu beri tanda bintang.",
  },
  activeCourses: {
    title: "Grid Mata Kuliah Aktif",
    desc: "Grid kartu seluruh mata kuliah semester aktif langsung di Dashboard.",
  },
  quickLinks: {
    title: "Quick Links",
    desc: "Kumpulan tautan cepat kustom (SIAKAD, Drive, forum, dll.) di Dashboard.",
  },
};

const REMINDER_OPTIONS = [48, 24, 6, 3, 1];
const URGENT_OPTIONS = [24, 48, 72];
const AUTO_SYNC_OPTIONS = [
  { val: 0, label: "Manual" },
  { val: 15, label: "15 mnt" },
  { val: 30, label: "30 mnt" },
  { val: 60, label: "1 jam" },
];
const COURSES_TAB_OPTIONS = [
  { id: "inprogress", label: "Aktif" },
  { id: "favourites", label: "Favorit" },
  { id: "past", label: "Lampau" },
  { id: "all", label: "Semua" },
] as const;
const FONT_SIZE_OPTIONS = [
  { id: "compact", label: "Kompak" },
  { id: "normal", label: "Normal" },
  { id: "large", label: "Besar" },
] as const;
const CONTENT_WIDTH_OPTIONS = [
  { id: "compact", label: "Ramping" },
  { id: "normal", label: "Standar" },
  { id: "wide", label: "Lebar" },
  { id: "full", label: "Penuh" },
] as const;

type PatchFn = (partial: Partial<AppSettings>) => void;

function DashboardWidgetsSection({
  settings,
  patch,
  onToast,
}: {
  settings: AppSettings;
  patch: PatchFn;
  onToast: (msg: string) => void;
}) {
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
          Dashboard Modular (Tambah, Hapus &amp; Urutkan Widget)
        </span>
        <button
          type="button"
          onClick={() => {
            patch({ dashboardWidgets: DEFAULT_SETTINGS.dashboardWidgets });
            onToast("Susunan Dashboard dikembalikan ke default");
          }}
          className="fb-header-chip-btn inline-flex items-center gap-1 px-2 py-0.5 text-[11px]"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      <div className="divide-y divide-[#d8dfea]">
        {settings.dashboardWidgets.map((w, idx) => {
          const meta = WIDGET_META[w.id];
          return (
            <motion.div
              key={w.id}
              layout="position"
              transition={SPRING_SNAPPY}
              className="fb-row-interactive flex items-center justify-between gap-3 px-4 py-3"
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={w.enabled}
                  onChange={() => toggleWidget(w.id)}
                  className="mt-0.5 h-4 w-4 accent-[#3b5998]"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1d3566]">{meta.title}</p>
                  <p className="text-xs text-[#475569]">{meta.desc}</p>
                </div>
              </label>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveWidget(idx, -1)}
                  title="Geser ke atas"
                  className="fb-silver-btn p-1.5 disabled:opacity-35"
                >
                  <ArrowUp className="h-3.5 w-3.5 text-[#3b5998]" />
                </button>
                <button
                  type="button"
                  disabled={idx === settings.dashboardWidgets.length - 1}
                  onClick={() => moveWidget(idx, 1)}
                  title="Geser ke bawah"
                  className="fb-silver-btn p-1.5 disabled:opacity-35"
                >
                  <ArrowDown className="h-3.5 w-3.5 text-[#3b5998]" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>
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
        Browser &amp; Integrasi Web E-Learning
      </div>

      <div className="divide-y divide-[#d8dfea]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">
              Mode Buka Halaman Web (Kuis, Absensi, Link)
            </p>
            <p className="text-xs text-[#475569]">
              Pilih apakah halaman web dibuka di jendela In-App Browser atau browser bawaan OS.
            </p>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => patch({ webOpenMode: "in-app" })}
              className={cn(
                "fb-silver-btn px-3 py-1.5",
                settings.webOpenMode === "in-app" && "fb-silver-btn-active"
              )}
            >
              In-App Browser
            </button>
            <button
              type="button"
              onClick={() => patch({ webOpenMode: "external" })}
              className={cn(
                "fb-silver-btn px-3 py-1.5",
                settings.webOpenMode === "external" && "fb-silver-btn-active"
              )}
            >
              External Browser
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">
              Gunakan Auto-Login Moodle
            </p>
            <p className="text-xs text-[#475569]">
              Masuk otomatis ke web kuliah.itk.ac.id menggunakan privatetoken (cooldown bawaan Moodle 1× per 6 menit).
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.useAutologin}
            onChange={(e) => patch({ useAutologin: e.target.checked })}
            className="h-4 w-4 accent-[#3b5998]"
          />
        </label>
      </div>
    </section>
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
  function toggleReminderHour(hour: number) {
    const exists = settings.reminderHours.includes(hour);
    const next = exists
      ? settings.reminderHours.filter((h) => h !== hour)
      : [...settings.reminderHours, hour].sort((a, b) => b - a);
    patch({ reminderHours: next });
  }

  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center gap-1.5 px-3.5 py-2 text-xs">
        <BellRing className="h-3.5 w-3.5" />
        Notifikasi &amp; Pengingat Deadline
      </div>

      <div className="divide-y divide-[#d8dfea]">
        <label className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">
              Aktifkan Notifikasi OS Lokal
            </p>
            <p className="text-xs text-[#475569]">
              Kirim pengingat otomatis sebelum tugas jatuh tempo tanpa perlu server eksternal.
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.notificationsEnabled}
            onChange={(e) => patch({ notificationsEnabled: e.target.checked })}
            className="h-4 w-4 accent-[#3b5998]"
          />
        </label>

        <div className="px-4 py-3">
          <p className="text-sm font-bold text-[#1d3566]">Waktu Pengingat</p>
          <p className="mb-2 text-xs text-[#475569]">
            Pilih kapan notifikasi deadline dikirim:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {REMINDER_OPTIONS.map((hr) => {
              const active = settings.reminderHours.includes(hr);
              return (
                <button
                  key={hr}
                  type="button"
                  onClick={() => toggleReminderHour(hr)}
                  className={cn(
                    "fb-silver-btn inline-flex items-center gap-1 px-2.5 py-1",
                    active && "fb-silver-btn-active"
                  )}
                >
                  {active && <Check className="h-3 w-3 text-[#3b5998]" />}
                  H-{hr} jam
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">
              Batas Waktu Status &ldquo;Urgent&rdquo; di Dashboard
            </p>
            <p className="text-xs text-[#475569]">
              Tugas dengan sisa waktu di bawah batas ini masuk ke Banner Merah Urgent.
            </p>
          </div>
          <div className="flex gap-1.5">
            {URGENT_OPTIONS.map((hr) => (
              <button
                key={hr}
                type="button"
                onClick={() => patch({ urgentThresholdHours: hr })}
                className={cn(
                  "fb-silver-btn px-3 py-1",
                  settings.urgentThresholdHours === hr && "fb-silver-btn-active"
                )}
              >
                {hr} jam
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <p className="text-xs text-[#475569]">
            Pastikan izin notifikasi Windows/Android berjalan dengan benar.
          </p>
          <button
            type="button"
            onClick={async () => {
              const ok = await sendTestNotification();
              onToast(
                ok
                  ? "Notifikasi tes dikirim!"
                  : "Izin notifikasi belum diberikan atau tidak didukung di browser."
              );
            }}
            className="fb-silver-btn shrink-0 px-3 py-1.5"
          >
            Kirim Notifikasi Tes
          </button>
        </div>
      </div>
    </section>
  );
}

function StorageSyncSection({
  settings,
  offlineStats,
  patch,
  onRefreshOfflineStats,
  onAfterClearCache,
  onToast,
}: {
  settings: AppSettings;
  offlineStats: OfflineFilesStats | null;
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
        Penyimpanan Offline &amp; Sinkronisasi
      </div>

      <div className="divide-y divide-[#d8dfea]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">
              Interval Auto-Sync Background
            </p>
            <p className="text-xs text-[#475569]">
              Seberapa sering aplikasi menyegarkan deadline &amp; notifikasi otomatis.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {AUTO_SYNC_OPTIONS.map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => patch({ autoSyncMinutes: opt.val })}
                className={cn(
                  "fb-silver-btn px-2.5 py-1",
                  settings.autoSyncMinutes === opt.val && "fb-silver-btn-active"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#1d3566]">
                Lokasi Folder Download Default
              </p>
              <p className="truncate font-mono text-[11px] text-[#475569]">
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
                Pilih Folder...
              </button>
              {settings.downloadDir?.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    patch({ downloadDir: "" });
                    onToast("Lokasi download dikembalikan ke default");
                  }}
                  className="fb-silver-btn px-2.5 py-1.5"
                >
                  Reset Default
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
                ? `${offlineStats.count} file tersimpan (${formatBytes(offlineStats.total_bytes)})`
                : "Memeriksa penyimpanan..."}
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
              Hapus File Offline
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">Cache Data API</p>
            <p className="text-xs text-[#475569]">
              Bersihkan cache matkul, materi, dan nilai lokal tanpa keluar dari akun.
            </p>
          </div>
          <button
            type="button"
            disabled={busyStorage}
            onClick={() => void handleClearCache()}
            className="fb-silver-btn px-3 py-1.5"
          >
            Bersihkan Cache API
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
        Tampilan &amp; Perilaku LMS
      </div>

      <div className="divide-y divide-[#d8dfea]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">
              Tab Default Halaman Mata Kuliah
            </p>
            <p className="text-xs text-[#475569]">
              Tab yang otomatis aktif saat kamu membuka menu Mata Kuliah.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {COURSES_TAB_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => patch({ defaultCoursesTab: t.id })}
                className={cn(
                  "fb-silver-btn px-2.5 py-1",
                  settings.defaultCoursesTab === t.id && "fb-silver-btn-active"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">
              Tutup Section Otomatis di Detail Matkul
            </p>
            <p className="text-xs text-[#475569]">
              Saat membuka matkul, semua topik kecuali topik pertama otomatis terlipat agar tidak perlu scroll panjang.
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.defaultCourseSectionsCollapsed}
            onChange={(e) =>
              patch({ defaultCourseSectionsCollapsed: e.target.checked })
            }
            className="h-4 w-4 accent-[#3b5998]"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">Ukuran Teks Konten</p>
            <p className="text-xs text-[#475569]">
              Sesuaikan skala teks agar nyaman dibaca saat belajar lama.
            </p>
          </div>
          <div className="flex gap-1.5">
            {FONT_SIZE_OPTIONS.map((sz) => (
              <button
                key={sz.id}
                type="button"
                onClick={() => patch({ fontSize: sz.id })}
                className={cn(
                  "fb-silver-btn px-2.5 py-1",
                  settings.fontSize === sz.id && "fb-silver-btn-active"
                )}
              >
                {sz.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">
              Lebar Area Konten (Desktop)
            </p>
            <p className="text-xs text-[#475569]">
              Atur lebar kolom isi di layar Windows agar pas dengan ukuran monitor.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CONTENT_WIDTH_OPTIONS.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => patch({ contentWidth: w.id })}
                className={cn(
                  "fb-silver-btn px-2.5 py-1",
                  (settings.contentWidth ?? "normal") === w.id && "fb-silver-btn-active"
                )}
              >
                {w.label}
              </button>
            ))}
          </div>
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
    <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#d8dfea] bg-[#edeff4] px-3 py-2">
      <div className="min-w-0">
        <span className="text-[11px] font-bold text-[#556075]">Moodle Token: </span>
        <span className="font-mono text-[11px] text-[#1c1e21]">
          {showToken ? token : "••••••••••••••••••••••••••••••••"}
        </span>
      </div>
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => setShowToken((v) => !v)}
          className="fb-silver-btn inline-flex items-center gap-1 px-2 py-1 text-[11px]"
        >
          {showToken ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
          {showToken ? "Sembunyikan" : "Tampilkan"}
        </button>
        <button
          type="button"
          onClick={() => void handleCopyToken()}
          className="fb-silver-btn inline-flex items-center gap-1 px-2 py-1 text-[11px]"
        >
          <Copy className="h-3 w-3" />
          Salin
        </button>
      </div>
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
        <p className="text-[11px] font-bold text-[#1d3566]">
          Akun Tersimpan ({savedAccounts.length})
        </p>
        <button
          type="button"
          onClick={onAddAccount}
          className="fb-silver-btn inline-flex items-center gap-1 px-2 py-0.5 text-[11px]"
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
                <p className="truncate text-[10px] text-[#475569]">
                  NIM {acc.username}
                </p>
              </div>
              {!isCurrent && (
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => onSwitchAccount(acc)}
                    className="fb-blue-btn px-2 py-0.5 text-[10px]"
                  >
                    Pakai
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveAccount(acc)}
                    className="fb-silver-btn px-2 py-0.5 text-[10px] text-red-700"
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
            <p className="text-[11px] text-[#475569]">Mahasiswa</p>
            <p className="font-bold text-[#1d3566]">{session.fullname}</p>
            <p className="text-[#556075]">
              NIM {session.username} &middot; User ID #{session.userid}
            </p>
          </div>
          <div className="rounded border border-[#d8dfea] bg-[#f7f9fc] p-2.5">
            <p className="text-[11px] text-[#475569]">Server &amp; Auto-Login</p>
            <p className="truncate font-bold text-[#1d3566]">{session.baseUrl}</p>
            <p className="text-[#556075]">
              Auto-Login: {session.privatetoken ? "Aktif (privatetoken tersedia)" : "Tidak tersedia"}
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
            Private Files (100 MB)
          </button>
          <button
            type="button"
            onClick={() => onOpenPersonalHub("badges")}
            className="fb-silver-btn inline-flex items-center gap-1.5 px-2.5 py-1.5"
          >
            <Award className="h-3.5 w-3.5 text-[#3b5998]" />
            Lencana (Badges)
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
        <div>
          <p className="font-bold text-[#1d3566]">Better LMS ITK v0.2.0 (Beta)</p>
          <p className="text-[#475569]">
            Client native multi-platform (Tauri v2 + React) untuk E-Learning ITK. Koneksi langsung ke kampus tanpa server perantara.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onCopyDiagnostics()}
          className="fb-silver-btn shrink-0 px-3 py-1.5"
        >
          Salin Info Diagnostik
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
      version: "0.2.0",
      server: session.baseUrl,
      moodleRelease: moodleRelease ?? "4.1+",
      hasPrivateToken: Boolean(session.privatetoken),
      settings: {
        webOpenMode: settings.webOpenMode,
        useAutologin: settings.useAutologin,
        notificationsEnabled: settings.notificationsEnabled,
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
