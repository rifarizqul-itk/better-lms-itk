// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  Eye,
  FileText,
  HardDrive,
  Loader2,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useFilePreview } from "@/components/FilePreviewModal";
import { ModalShell } from "@/components/MotionPrimitives";
import {
  deleteOfflineFile,
  exportOfflineFile,
  listOfflineFiles,
} from "@/lib/filePreview";
import type { Course, OfflineFileEntry } from "@/lib/types";
import { formatBytes, formatDateTime } from "@/lib/utils";

interface OfflineFilesModalProps {
  courses: Course[];
  onClose: () => void;
  onChanged: () => void;
  onToast: (msg: string) => void;
}

interface OfflineFileGroup {
  key: string;
  title: string;
  items: OfflineFileEntry[];
}

function groupOfflineFiles(
  files: OfflineFileEntry[],
  courses: Course[],
  query: string
): OfflineFileGroup[] {
  const courseMap = new Map(courses.map((c) => [c.id, c.fullname]));
  const q = query.trim().toLowerCase();
  const filtered = q
    ? files.filter((f) => {
        const courseTitle = f.course_id ? courseMap.get(f.course_id) ?? "" : "";
        return (
          f.display_name.toLowerCase().includes(q) ||
          f.filename.toLowerCase().includes(q) ||
          courseTitle.toLowerCase().includes(q)
        );
      })
    : files;

  const grouped = new Map<string, OfflineFileGroup>();
  for (const file of filtered) {
    const cid = file.course_id;
    const key = cid ? `course-${cid}` : "other";
    const title = cid ? courseMap.get(cid) ?? `Mata Kuliah #${cid}` : "File Lainnya";
    const bucket = grouped.get(key) ?? { key, title, items: [] };
    bucket.items.push(file);
    grouped.set(key, bucket);
  }
  return Array.from(grouped.values()).sort((a, b) => a.title.localeCompare(b.title));
}

function OfflineFileRow({
  file,
  busyPath,
  onPreview,
  onExport,
  onDelete,
}: {
  file: OfflineFileEntry;
  busyPath: string | null;
  onPreview: () => void;
  onExport: () => void;
  onDelete: () => void;
}) {
  const isBusy = busyPath === file.path;
  const modifiedSec = Math.floor(file.modified_ms / 1000);

  return (
    <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 hover:bg-[#f7f9fc]">
      <button
        type="button"
        onClick={onPreview}
        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
      >
        <FileText className="h-4 w-4 shrink-0 text-[#3b5998]" />
        <div className="min-w-0 flex-1">
          <p className="fb-link truncate text-xs font-bold hover:underline">
            {file.display_name}
          </p>
          <p className="text-[0.6875rem] text-[#475569]">
            {formatBytes(file.size)}
            {modifiedSec > 0 ? ` · ${formatDateTime(modifiedSec)}` : ""}
          </p>
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onPreview}
          title="Lihat file"
          aria-label={`Lihat ${file.display_name}`}
          className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1.5"
        >
          <Eye className="h-3.5 w-3.5 shrink-0 text-[#3b5998]" />
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={onExport}
          title="Simpan ke Downloads"
          aria-label={`Simpan ${file.display_name} ke Downloads`}
          className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1.5 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5 shrink-0 text-[#3b5998]" />
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={onDelete}
          title="Hapus file offline"
          aria-label={`Hapus ${file.display_name}`}
          className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1.5 text-red-700 disabled:opacity-50"
        >
          {isBusy ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          ) : (
            <Trash2 className="h-3.5 w-3.5 shrink-0" />
          )}
        </button>
      </div>
    </div>
  );
}

export function OfflineFilesModal({
  courses,
  onClose,
  onChanged,
  onToast,
}: OfflineFilesModalProps) {
  const { openPreview } = useFilePreview();
  const [files, setFiles] = useState<OfflineFileEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [busyPath, setBusyPath] = useState<string | null>(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listOfflineFiles();
      setFiles(list);
    } catch (err) {
      onToast(
        `Gagal memuat daftar file offline: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  const groups = useMemo(
    () => groupOfflineFiles(files, courses, query),
    [files, courses, query]
  );
  const totalBytes = useMemo(
    () => files.reduce((sum, f) => sum + f.size, 0),
    [files]
  );

  async function handleExport(file: OfflineFileEntry) {
    setBusyPath(file.path);
    try {
      const saved = await exportOfflineFile({
        localPath: file.path,
        displayName: file.display_name,
      });
      onToast(`Disimpan ke ${saved}`);
    } catch (err) {
      onToast(
        `Gagal mengekspor file: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setBusyPath(null);
    }
  }

  async function handleDelete(file: OfflineFileEntry) {
    setBusyPath(file.path);
    try {
      await deleteOfflineFile(file.path);
      setFiles((prev) => prev.filter((item) => item.path !== file.path));
      onChanged();
      onToast(`"${file.display_name}" dihapus dari penyimpanan offline.`);
    } catch (err) {
      onToast(
        `Gagal menghapus file: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setBusyPath(null);
    }
  }

  function handlePreview(file: OfflineFileEntry) {
    openPreview({
      filename: file.display_name,
      fileUrl: "",
      cacheKey: file.filename,
      localPath: file.path,
      filesize: file.size,
    });
  }

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      panelClassName="safe-bottom flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg"
    >
      <div className="fb-navbar flex items-center justify-between gap-2 px-4 py-2.5 text-white">
        <div className="flex min-w-0 items-center gap-2">
          <HardDrive className="h-4 w-4 shrink-0 text-blue-100" />
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold">File Materi Offline</h2>
            <p className="text-[0.6875rem] text-blue-100">
              {files.length} file ({formatBytes(totalBytes)})
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Tutup"
          aria-label="Tutup daftar file offline"
          className="fb-nav-btn inline-flex shrink-0 items-center justify-center p-1"
        >
          <X className="h-3.5 w-3.5 shrink-0" />
        </button>
      </div>

      {files.length > 0 && (
        <div className="fb-search-strip-silver border-b border-[#cfd7e6] px-3.5 py-2">
          <div className="fb-search-pill flex items-center gap-2 px-3 py-1.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#8995a8]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari file atau mata kuliah..."
              className="w-full bg-transparent text-xs text-[#1c1e21] placeholder-[#5a677d] outline-none"
            />
          </div>
        </div>
      )}

      <div
        data-ptr-ignore="true"
        className="flex-1 space-y-3 overflow-y-auto overscroll-y-contain bg-[#f7f9fc] p-3.5"
      >
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#475569]">
            <Loader2 className="h-4 w-4 animate-spin text-[#3b5998]" />
            Memuat file offline...
          </div>
        ) : groups.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#475569]">
            {query.trim()
              ? "Tidak ada file yang cocok."
              : "Belum ada file offline."}
          </p>
        ) : (
          groups.map((group) => (
            <section key={group.key} className="fb-panel overflow-hidden">
              <div className="fb-section-header flex items-center justify-between gap-2 px-3.5 py-1.5 text-xs">
                <span className="truncate">{group.title}</span>
                <span className="shrink-0 text-[0.625rem] font-bold text-[#1d3566]">
                  {group.items.length} file
                </span>
              </div>
              <div className="divide-y divide-[#d8dfea]">
                {group.items.map((file) => (
                  <OfflineFileRow
                    key={file.path}
                    file={file}
                    busyPath={busyPath}
                    onPreview={() => handlePreview(file)}
                    onExport={() => void handleExport(file)}
                    onDelete={() => void handleDelete(file)}
                  />
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </ModalShell>
  );
}
