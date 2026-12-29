// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useState } from "react";
import { Download, ExternalLink, Eye, FileText, FolderOpen, X } from "lucide-react";
import { useFilePreview } from "@/components/FilePreviewModal";
import { ModalShell } from "@/components/MotionPrimitives";
import { downloadFileOnly } from "@/lib/moodle";
import { logActivityView } from "@/lib/moodleModules";
import type { CourseModule, ModuleContent, Session } from "@/lib/types";
import { formatBytes, stripHtml } from "@/lib/utils";
import { MoodleHtml } from "./MoodleHtml";

interface FolderModalProps {
  session: Session;
  courseId: number;
  mod: CourseModule;
  onClose: () => void;
  onOpenWeb: (url: string) => void;
  onToast: (msg: string) => void;
  onViewed?: () => void;
}

function buildFolderCacheKey(courseId: number, cmid: number, file: ModuleContent) {
  const safeSubpath = (file.filepath || "/")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\//g, "_");
  const prefix = safeSubpath ? `${safeSubpath}_` : "";
  return `c${courseId}_m${cmid}_${prefix}${file.filename}`;
}

function formatSubfolderLabel(filepath?: string): string | null {
  if (!filepath || filepath === "/") return null;
  return filepath.replace(/^\/+|\/+$/g, "");
}

function FolderModalHeader({
  title,
  fileCount,
  totalBytes,
  batchProgress,
  onDownloadAll,
  onClose,
}: {
  title: string;
  fileCount: number;
  totalBytes: number;
  batchProgress: string | null;
  onDownloadAll: () => void;
  onClose: () => void;
}) {
  const sizeSuffix = totalBytes > 0 ? ` · ${formatBytes(totalBytes)}` : "";
  return (
    <div className="fb-navbar flex items-start justify-between gap-3 px-4 py-3 text-white">
      <div className="flex min-w-0 items-center gap-2.5">
        <FolderOpen className="h-4 w-4 shrink-0 text-blue-100" />
        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold text-white drop-shadow-[0_-1px_0_rgba(0,0,0,0.5)]">
            {title}
          </h2>
          <p className="text-[0.6875rem] text-blue-100">
            {fileCount} file{sizeSuffix}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {fileCount > 1 && (
          <button
            type="button"
            disabled={Boolean(batchProgress)}
            onClick={onDownloadAll}
            title={batchProgress ?? "Unduh Semua"}
            aria-label={batchProgress ?? "Unduh Semua"}
            className="fb-nav-btn inline-flex shrink-0 items-center justify-center gap-1 px-2 py-1 text-xs disabled:opacity-60 sm:px-2.5"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">{batchProgress ?? "Unduh Semua"}</span>
            {batchProgress && (
              <span className="sm:hidden">{batchProgress.replace(/^Mengunduh\s*/, "")}</span>
            )}
          </button>
        )}
        <button type="button" onClick={onClose} className="fb-nav-btn inline-flex shrink-0 items-center justify-center p-1" title="Tutup" aria-label="Tutup">
          <X className="h-3.5 w-3.5 shrink-0" />
        </button>
      </div>
    </div>
  );
}

function FolderFileRow({
  file,
  isBusy,
  onOpen,
}: {
  file: ModuleContent;
  isBusy: boolean;
  onOpen: () => void;
}) {
  const subfolder = formatSubfolderLabel(file.filepath);
  const metaParts = [
    subfolder,
    formatBytes(file.filesize),
    isBusy ? "Mengunduh..." : null,
  ].filter(Boolean);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-[#f2f5fa]"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] border border-[#b4bcc8] bg-gradient-to-b from-[#ffffff] to-[#e4e8ef] text-[#3b5998]">
          <FileText className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0">
          <p className="fb-link truncate text-xs font-bold hover:underline">
            {file.filename}
          </p>
          <p className="text-[0.6875rem] text-[#475569]">{metaParts.join(" · ")}</p>
        </div>
      </div>
      <span className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1.5">
        <Eye className="h-3.5 w-3.5 text-[#3b5998]" />
      </span>
    </button>
  );
}

function FolderFilesList({
  courseId,
  cmid,
  files,
  downloadingKey,
  onOpenFile,
}: {
  courseId: number;
  cmid: number;
  files: ModuleContent[];
  downloadingKey: string | null;
  onOpenFile: (file: ModuleContent) => void;
}) {
  if (files.length === 0) {
    return (
      <div className="rounded-md border border-[#d8dfea] bg-white p-6 text-center text-xs text-[#475569]">
        Folder ini belum memiliki file.
      </div>
    );
  }

  return (
    <div className="divide-y divide-[#d8dfea] overflow-hidden rounded-md border border-[#c5cedd] bg-white">
      {files.map((file, idx) => {
        const key = buildFolderCacheKey(courseId, cmid, file);
        return (
          <FolderFileRow
            key={`${key}_${idx}`}
            file={file}
            isBusy={downloadingKey === key}
            onOpen={() => onOpenFile(file)}
          />
        );
      })}
    </div>
  );
}

export function FolderModal({
  session,
  courseId,
  mod,
  onClose,
  onOpenWeb,
  onToast,
  onViewed,
}: FolderModalProps) {
  const { openPreview } = useFilePreview();
  const [batchProgress, setBatchProgress] = useState<string | null>(null);

  const files = (mod.contents ?? []).filter((c) => c.type === "file" || Boolean(c.fileurl));
  const totalBytes = files.reduce((acc, f) => acc + (f.filesize || 0), 0);
  const fallbackWebUrl = mod.url || `${session.baseUrl}/mod/folder/view.php?id=${mod.id}`;
  const hasDesc = Boolean(mod.description && stripHtml(mod.description));

  useEffect(() => {
    if (!mod.instance) return;
    void logActivityView(session, { kind: "folder", folderId: mod.instance }).then(() =>
      onViewed?.()
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mod.instance]);

  function handleOpenFile(file: ModuleContent) {
    const key = buildFolderCacheKey(courseId, mod.id, file);
    openPreview({
      filename: file.filename,
      fileUrl: file.fileurl,
      cacheKey: key,
      filesize: file.filesize,
      timemodified: file.timemodified,
      mimetype: file.mimetype,
    });
  }

  async function handleDownloadAll() {
    if (files.length === 0 || batchProgress) return;
    let successCount = 0;
    for (let i = 0; i < files.length; i++) {
      setBatchProgress(`Mengunduh ${i + 1}/${files.length}...`);
      try {
        const key = buildFolderCacheKey(courseId, mod.id, files[i]);
        await downloadFileOnly(session, files[i].fileurl, key, files[i].timemodified);
        successCount++;
      } catch {
        // Continue downloading remaining files
      }
    }
    setBatchProgress(null);
    onToast(`${successCount} dari ${files.length} file berhasil disimpan offline.`);
  }

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      panelClassName="safe-bottom flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg"
    >
        <FolderModalHeader
          title={mod.name}
          fileCount={files.length}
          totalBytes={totalBytes}
          batchProgress={batchProgress}
          onDownloadAll={() => void handleDownloadAll()}
          onClose={onClose}
        />

        <div className="flex-1 space-y-3 overflow-y-auto overscroll-y-contain bg-[#f7f9fc] px-4 py-4">
          {hasDesc && mod.description && (
            <div className="rounded-md border border-[#d8dfea] bg-white p-3 text-xs">
              <MoodleHtml
                html={mod.description}
                baseUrl={session.baseUrl}
                token={session.token}
                onOpenWeb={onOpenWeb}
              />
            </div>
          )}

          <FolderFilesList
            courseId={courseId}
            cmid={mod.id}
            files={files}
            downloadingKey={null}
            onOpenFile={handleOpenFile}
          />
        </div>

        <div className="fb-silver-bar flex items-center justify-between border-t border-[#c5cedd] px-4 py-2.5">
          <button
            type="button"
            onClick={() => onOpenWeb(fallbackWebUrl)}
            className="fb-link inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Buka di Web
          </button>
          <button type="button" onClick={onClose} className="fb-silver-btn px-3.5 py-1 text-xs">
            Tutup
          </button>
        </div>
    </ModalShell>
  );
}
