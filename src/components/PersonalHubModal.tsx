import { useCallback, useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { Award, Download, FileText, FolderLock, Loader2, Upload, X } from "lucide-react";
import { ModalShell } from "@/components/MotionPrimitives";
import { downloadAndOpenFile, uploadDraftFile } from "@/lib/moodle";
import {
  addPrivateFilesFromDraft,
  getPrivateFilesInfo,
  getPrivateFilesList,
  getUserBadges,
} from "@/lib/moodleEcosystem";
import type { PrivateFileItem, PrivateFilesInfo, Session, UserBadge } from "@/lib/types";
import { cn, formatBytes, formatDateTime } from "@/lib/utils";

interface PersonalHubModalProps {
  session: Session;
  initialTab?: "files" | "badges";
  onClose: () => void;
  onToast: (msg: string) => void;
}

const PRIVATE_QUOTA_BYTES = 104857600; // 100 MB (ITK Moodle userquota)

function PrivateFilesTab({
  info,
  files,
  loading,
  uploading,
  openingName,
  onUpload,
  onOpenFile,
}: {
  info: PrivateFilesInfo | null;
  files: PrivateFileItem[];
  loading: boolean;
  uploading: boolean;
  openingName: string | null;
  onUpload: () => void;
  onOpenFile: (file: PrivateFileItem) => void;
}) {
  const usedBytes = info?.filesize ?? 0;
  const pct = Math.min(100, Math.round((usedBytes / PRIVATE_QUOTA_BYTES) * 100));

  return (
    <div className="space-y-3">
      <div className="rounded border border-[#c3cde0] bg-[#edf2fa] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#1a305e]">
              {formatBytes(usedBytes)} / 100 MB
            </p>
            <p className="text-[0.6875rem] text-[#475569]">
              {info?.filecount ?? files.length} file
            </p>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onUpload}
            className="fb-blue-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            {uploading ? "Mengunggah..." : "Unggah"}
          </button>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full border border-[#b4bcc8] bg-white">
          <div
            className="h-full bg-gradient-to-b from-[#6f87b7] to-[#3b5998]"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#475569]">
          <Loader2 className="h-4 w-4 animate-spin text-[#3b5998]" />
          Memuat Private Files...
        </div>
      ) : files.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#475569]">
          Belum ada file.
        </p>
      ) : (
        <div className="divide-y divide-[#d8dfea] rounded border border-[#d8dfea] bg-white">
          {files.map((f) => (
            <div
              key={`${f.filepath}${f.filename}`}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[#f7f9fc]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText className="h-4 w-4 shrink-0 text-[#3b5998]" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#1c1e21]">{f.filename}</p>
                  <p className="text-[0.6875rem] text-[#475569]">
                    {formatBytes(f.filesize)} · {formatDateTime(f.timemodified)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={openingName === f.filename}
                onClick={() => onOpenFile(f)}
                className="fb-silver-btn inline-flex shrink-0 items-center gap-1 px-2.5 py-1 text-[0.6875rem]"
              >
                {openingName === f.filename ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Download className="h-3 w-3 text-[#3b5998]" />
                )}
                Buka
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BadgesTab({ badges, loading }: { badges: UserBadge[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#475569]">
        <Loader2 className="h-4 w-4 animate-spin text-[#3b5998]" />
        Memuat...
      </div>
    );
  }
  if (badges.length === 0) {
    return (
      <p className="py-10 text-center text-xs text-[#475569]">
        Belum ada badge.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {badges.map((b) => (
        <div
          key={b.id}
          className="flex items-start gap-3 rounded border border-[#d8dfea] bg-white p-3"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-[#b59c5c] bg-[#fff7cc] text-[#6b5620]">
            <Award className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1a305e]">{b.name}</p>
            {b.description && (
              <p className="mt-0.5 line-clamp-2 text-[0.6875rem] text-[#475569]">
                {b.description}
              </p>
            )}
            <p className="mt-1 text-[0.625rem] text-[#475569]">
              {[b.issuername, b.dateissued ? formatDateTime(b.dateissued) : null]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function PersonalHubModal({
  session,
  initialTab = "files",
  onClose,
  onToast,
}: PersonalHubModalProps) {
  const [tab, setTab] = useState<"files" | "badges">(initialTab);
  const [loading, setLoading] = useState(true);
  const [filesInfo, setFilesInfo] = useState<PrivateFilesInfo | null>(null);
  const [files, setFiles] = useState<PrivateFileItem[]>([]);
  const [badges, setBadges] = useState<UserBadge[]>([]);
  const [uploading, setUploading] = useState(false);
  const [openingName, setOpeningName] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [info, list, badgeList] = await Promise.all([
        getPrivateFilesInfo(session).catch(() => null),
        getPrivateFilesList(session).catch(() => []),
        getUserBadges(session).catch(() => []),
      ]);
      setFilesInfo(info);
      setFiles(list);
      setBadges(badgeList);
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleUploadPrivateFile() {
    try {
      const picked = await open({
        multiple: false,
        title: "Pilih File untuk Diunggah ke Private Files Moodle",
      });
      if (!picked || Array.isArray(picked)) return;
      setUploading(true);
      const uploaded = await uploadDraftFile(session, picked);
      await addPrivateFilesFromDraft(session, uploaded.itemid);
      onToast(`File "${uploaded.filename}" berhasil disimpan ke Private Files.`);
      await loadAll();
    } catch (err) {
      onToast(`Gagal mengunggah file: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setUploading(false);
    }
  }

  async function handleOpenPrivateFile(file: PrivateFileItem) {
    setOpeningName(file.filename);
    try {
      const key = `private_${session.userid}_${file.filename}`;
      await downloadAndOpenFile(session, file.url, key, file.timemodified);
    } catch (err) {
      onToast(`Gagal membuka file: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setOpeningName(null);
    }
  }

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      panelClassName="safe-bottom flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg"
    >
        <div className="fb-navbar flex items-center justify-between gap-2 px-4 py-2.5 text-white">
          <div className="flex items-center gap-2">
            <FolderLock className="h-4 w-4 shrink-0" />
            <h2 className="text-sm font-bold">Private Files & Badges</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="fb-nav-btn inline-flex shrink-0 items-center justify-center p-1"
            title="Tutup"
            aria-label="Tutup"
          >
            <X className="h-3.5 w-3.5 shrink-0" />
          </button>
        </div>

        <div className="fb-silver-bar grid grid-cols-2 gap-1.5 border-b border-[#cfd7e6] px-3.5 py-2">
          <button
            type="button"
            onClick={() => setTab("files")}
            className={cn(
              "fb-silver-btn py-1.5 text-center text-xs",
              tab === "files" && "fb-silver-btn-active"
            )}
          >
            Private Files ({files.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("badges")}
            className={cn(
              "fb-silver-btn py-1.5 text-center text-xs",
              tab === "badges" && "fb-silver-btn-active"
            )}
          >
            Badges ({badges.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {tab === "files" ? (
            <PrivateFilesTab
              info={filesInfo}
              files={files}
              loading={loading}
              uploading={uploading}
              openingName={openingName}
              onUpload={() => void handleUploadPrivateFile()}
              onOpenFile={(f) => void handleOpenPrivateFile(f)}
            />
          ) : (
            <BadgesTab badges={badges} loading={loading} />
          )}
        </div>
    </ModalShell>
  );
}
