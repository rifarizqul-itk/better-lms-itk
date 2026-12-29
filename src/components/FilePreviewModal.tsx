// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence } from "motion/react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCode2,
  FileImage,
  FileText,
  Loader2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ModalShell } from "@/components/MotionPrimitives";
import {
  detectPreviewKind,
  exportOfflineFile,
  inferMimeType,
  openLocalFileExternal,
  readLocalFileBytes,
  type PreviewFileTarget,
  type PreviewKind,
} from "@/lib/filePreview";
import { downloadFileOnly } from "@/lib/moodle";
import type { Session } from "@/lib/types";
import { formatBytes } from "@/lib/utils";

const LazyPdfPreviewPane = lazy(() =>
  import("@/components/PdfPreviewPane").then((m) => ({ default: m.PdfPreviewPane }))
);

interface FilePreviewContextValue {
  openPreview: (target: PreviewFileTarget) => void;
}

const FilePreviewContext = createContext<FilePreviewContextValue>({
  openPreview: () => undefined,
});

export function useFilePreview(): FilePreviewContextValue {
  return useContext(FilePreviewContext);
}

const MAX_TEXT_PREVIEW_BYTES = 1_500_000;

function ImagePreviewPane({
  bytes,
  filename,
  mimetype,
}: {
  bytes: Uint8Array;
  filename: string;
  mimetype?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const copy = new Uint8Array(bytes);
    const blob = new Blob([copy], { type: inferMimeType({ filename, mimetype }) });
    const nextUrl = URL.createObjectURL(blob);
    setUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [bytes, filename, mimetype]);

  if (!url) return null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-end border-b border-[#cfd7e6] bg-[#f4f6fa] px-3 py-1.5">
        <button
          type="button"
          onClick={() => setZoomed((z) => !z)}
          className="fb-silver-btn inline-flex items-center gap-1 px-2.5 py-1 text-[0.6875rem]"
        >
          {zoomed ? <ZoomOut className="h-3.5 w-3.5 shrink-0" /> : <ZoomIn className="h-3.5 w-3.5 shrink-0" />}
          {zoomed ? "Pas Layar" : "Perbesar"}
        </button>
      </div>
      <div
        data-ptr-ignore="true"
        className="flex flex-1 items-center justify-center overflow-auto overscroll-contain bg-[#dce2ec] p-4"
      >
        <img
          src={url}
          alt={filename}
          className={
            zoomed
              ? "max-w-none rounded bg-white shadow-md"
              : "max-h-full max-w-full rounded bg-white object-contain shadow-md"
          }
        />
      </div>
    </div>
  );
}

function TextPreviewPane({ bytes }: { bytes: Uint8Array }) {
  const truncated = bytes.byteLength > MAX_TEXT_PREVIEW_BYTES;
  const slice = truncated ? bytes.subarray(0, MAX_TEXT_PREVIEW_BYTES) : bytes;
  const text = new TextDecoder("utf-8", { fatal: false }).decode(slice);

  return (
    <div
      data-ptr-ignore="true"
      className="flex-1 overflow-auto overscroll-contain bg-[#f7f9fc] p-4"
    >
      {truncated && (
        <p className="mb-2 rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
          Menampilkan sebagian awal file (lebih dari 1.5 MB).
        </p>
      )}
      <pre className="rounded border border-[#d8dfea] bg-white p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-[#1c1e21]">
        {text}
      </pre>
    </div>
  );
}

function UnsupportedPreviewPane({ filename }: { filename: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-[#f7f9fc] p-8 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-[#b4bcc8] bg-gradient-to-b from-white to-[#e4e8ef] text-[#3b5998] shadow-xs">
        <FileText className="h-7 w-7" />
      </div>
      <div className="max-w-sm space-y-1">
        <p className="break-words text-sm font-bold text-[#1d3566]">{filename}</p>
        <p className="text-xs text-[#475569]">
          Preview belum tersedia untuk format ini.
        </p>
      </div>
    </div>
  );
}

function PreviewHeaderIcon({ kind }: { kind: PreviewKind }) {
  if (kind === "image") return <FileImage className="h-4 w-4 shrink-0" />;
  if (kind === "text") return <FileCode2 className="h-4 w-4 shrink-0" />;
  return <FileText className="h-4 w-4 shrink-0" />;
}

interface PreviewLoadState {
  status: "loading" | "ready" | "error";
  localPath: string | null;
  bytes: Uint8Array | null;
  errorMsg: string | null;
}

async function resolvePreviewLocalPath(
  session: Session,
  target: PreviewFileTarget
): Promise<string> {
  if (target.localPath) return target.localPath;
  return downloadFileOnly(
    session,
    target.fileUrl,
    target.cacheKey,
    target.timemodified
  );
}

function useLoadedPreviewFile(
  session: Session,
  target: PreviewFileTarget,
  kind: PreviewKind
): PreviewLoadState {
  const [state, setState] = useState<PreviewLoadState>({
    status: "loading",
    localPath: null,
    bytes: null,
    errorMsg: null,
  });

  useEffect(() => {
    let active = true;
    setState({ status: "loading", localPath: null, bytes: null, errorMsg: null });

    async function load() {
      const localPath = await resolvePreviewLocalPath(session, target);
      if (!active) return;

      target.onCached?.(target.cacheKey);
      target.onAfterLoad?.();

      const bytes =
        kind === "unsupported" ? null : await readLocalFileBytes({ localPath });
      if (!active) return;
      setState({ status: "ready", localPath, bytes, errorMsg: null });
    }

    load().catch((err) => {
      if (!active) return;
      setState({
        status: "error",
        localPath: null,
        bytes: null,
        errorMsg: err instanceof Error ? err.message : String(err),
      });
    });

    return () => {
      active = false;
    };
  }, [session, target, kind]);

  return state;
}

function ReadyPreviewPane({
  kind,
  target,
  bytes,
}: {
  kind: PreviewKind;
  target: PreviewFileTarget;
  bytes: Uint8Array | null;
}) {
  if (kind === "pdf" && bytes) {
    return (
      <Suspense
        fallback={
          <div className="flex flex-1 items-center justify-center gap-2 bg-[#f7f9fc] p-8 text-xs text-[#475569]">
            <Loader2 className="h-5 w-5 animate-spin text-[#3b5998]" />
            Menyiapkan viewer PDF...
          </div>
        }
      >
        <LazyPdfPreviewPane bytes={bytes} />
      </Suspense>
    );
  }
  if (kind === "image" && bytes) {
    return (
      <ImagePreviewPane
        bytes={bytes}
        filename={target.filename}
        mimetype={target.mimetype}
      />
    );
  }
  if (kind === "text" && bytes) return <TextPreviewPane bytes={bytes} />;
  return <UnsupportedPreviewPane filename={target.filename} />;
}

function FilePreviewFooter({
  filesize,
  busyExport,
  busyExternal,
  onExport,
  onOpenExternal,
}: {
  filesize?: number;
  busyExport: boolean;
  busyExternal: boolean;
  onExport: () => void;
  onOpenExternal: () => void;
}) {
  const sizeLabel = filesize && filesize > 0 ? formatBytes(filesize) : null;
  return (
    <div className="fb-silver-bar flex flex-wrap items-center justify-between gap-2 border-t border-[#cfd7e6] px-3.5 py-2">
      <span className="text-[0.6875rem] font-medium text-[#475569]">
        {sizeLabel ?? ""}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={busyExport}
          onClick={onExport}
          className="fb-silver-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs disabled:opacity-60"
        >
          {busyExport ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5 shrink-0 text-[#3b5998]" />
          )}
          Simpan
        </button>
        <button
          type="button"
          disabled={busyExternal}
          onClick={onOpenExternal}
          className="fb-blue-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs disabled:opacity-60"
        >
          {busyExternal ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          ) : (
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          )}
          Buka di Aplikasi Lain
        </button>
      </div>
    </div>
  );
}

function FilePreviewModal({
  session,
  target,
  onClose,
  onToast,
}: {
  session: Session;
  target: PreviewFileTarget;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const kind = detectPreviewKind({
    filename: target.filename,
    mimetype: target.mimetype,
  });
  const loadState = useLoadedPreviewFile(session, target, kind);
  const [busyExternal, setBusyExternal] = useState(false);
  const [busyExport, setBusyExport] = useState(false);

  async function handleOpenExternal() {
    if (!loadState.localPath) return;
    setBusyExternal(true);
    try {
      await openLocalFileExternal({ localPath: loadState.localPath });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onToast(`File tersimpan offline, tetapi gagal dibuka di aplikasi lain: ${msg}`);
    } finally {
      setBusyExternal(false);
    }
  }

  async function handleExportDownloads() {
    if (!loadState.localPath) return;
    setBusyExport(true);
    try {
      const saved = await exportOfflineFile({
        localPath: loadState.localPath,
        displayName: target.filename,
      });
      onToast(`Disimpan ke ${saved}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onToast(`Gagal menyimpan ke Downloads: ${msg}`);
    } finally {
      setBusyExport(false);
    }
  }

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      panelClassName="safe-bottom flex h-[90dvh] max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg"
    >
      <div className="fb-navbar flex items-center justify-between gap-2 px-4 py-2.5 text-white">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <PreviewHeaderIcon kind={kind} />
          <h2 className="truncate text-sm font-bold">{target.filename}</h2>
          {loadState.localPath && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded border border-emerald-300/60 bg-emerald-600/35 px-1.5 py-0.5 text-[0.625rem] font-bold text-emerald-100">
              <CheckCircle2 className="h-3 w-3 shrink-0" />
              Offline
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Tutup"
          aria-label="Tutup preview"
          className="fb-nav-btn inline-flex shrink-0 items-center justify-center p-1"
        >
          <X className="h-3.5 w-3.5 shrink-0" />
        </button>
      </div>

      {loadState.status === "loading" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 bg-[#f7f9fc] p-10 text-xs text-[#475569]">
          <Loader2 className="h-6 w-6 animate-spin text-[#3b5998]" />
          <span>Mengunduh dan menyiapkan preview...</span>
        </div>
      )}
      {loadState.status === "error" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 bg-[#f7f9fc] p-8 text-center text-xs text-[#475569]">
          <AlertCircle className="h-6 w-6 text-red-600" />
          <p className="font-bold text-[#1d3566]">Gagal memuat file</p>
          <p className="max-w-md break-words">{loadState.errorMsg}</p>
        </div>
      )}
      {loadState.status === "ready" && (
        <ReadyPreviewPane kind={kind} target={target} bytes={loadState.bytes} />
      )}

      {loadState.localPath && (
        <FilePreviewFooter
          filesize={target.filesize}
          busyExport={busyExport}
          busyExternal={busyExternal}
          onExport={() => void handleExportDownloads()}
          onOpenExternal={() => void handleOpenExternal()}
        />
      )}
    </ModalShell>
  );
}

export function FilePreviewProvider({
  session,
  onToast,
  children,
}: {
  session: Session | null;
  onToast: (msg: string) => void;
  children: React.ReactNode;
}) {
  const [target, setTarget] = useState<PreviewFileTarget | null>(null);

  const openPreview = useCallback((next: PreviewFileTarget) => {
    setTarget(next);
  }, []);

  return (
    <FilePreviewContext.Provider value={{ openPreview }}>
      {children}
      <AnimatePresence>
        {session && target && (
          <FilePreviewModal
            key={target.cacheKey}
            session={session}
            target={target}
            onClose={() => setTarget(null)}
            onToast={onToast}
          />
        )}
      </AnimatePresence>
    </FilePreviewContext.Provider>
  );
}
