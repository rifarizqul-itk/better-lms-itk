// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { AnimatedProgressBar, ModalShell } from "@/components/MotionPrimitives";
import {
  cleanupUpdateInstallers,
  downloadAndInstallUpdate,
  retryInstallCachedAndroidApk,
  skipUpdateVersion,
  type AvailableUpdate,
  type UpdateProgress,
} from "@/lib/updater";
import { formatBytes } from "@/lib/utils";

type UpdateStage =
  | "ready"
  | "downloading"
  | "permission_required"
  | "android_launched"
  | "relaunching"
  | "error";

interface UpdateModalProps {
  update: AvailableUpdate;
  isAutoPrompt: boolean;
  onClose: () => void;
  onToast: (msg: string) => void;
}

function formatReleaseDate(raw?: string): string | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function parseReleaseNoteLines(notes: string): string[] {
  return notes
    .split(/\r?\n/)
    .map((line) => line.replace(/^#{1,6}\s*/, "").replace(/^\s*[-*]\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 12);
}

function UpdateProgressPanel({ progress }: { progress: UpdateProgress }) {
  const percent = progress.percent ?? 0;
  const sizeLabel =
    progress.total && progress.total > 0
      ? `${formatBytes(progress.downloaded)} / ${formatBytes(progress.total)}`
      : formatBytes(progress.downloaded);

  return (
    <div className="space-y-2 rounded border border-[#c5cedd] bg-[#f7f9fc] p-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[#1d3566]">Mengunduh pembaruan...</span>
        <span className="font-bold text-[#3b5998]">
          {progress.percent !== null ? `${percent}%` : "..."}
        </span>
      </div>
      <AnimatedProgressBar value={percent} trackClassName="h-2.5" />
      <p className="text-[0.6875rem] text-[#475569]">{sizeLabel}</p>
    </div>
  );
}

function UpdateStatusNotice({
  stage,
  errorMsg,
  releaseUrl,
}: {
  stage: UpdateStage;
  errorMsg: string | null;
  releaseUrl: string;
}) {
  if (stage === "permission_required") {
    return (
      <div className="flex items-start gap-2 rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <p>
          Aktifkan izin &quot;Install unknown apps&quot; di Pengaturan Android untuk
          melanjutkan.
        </p>
      </div>
    );
  }

  if (stage === "android_launched") {
    return (
      <div className="flex items-start gap-2 rounded border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <p>Installer Android dibuka. Konfirmasi pemasangan di layar.</p>
      </div>
    );
  }

  if (stage === "relaunching") {
    return (
      <div className="flex items-start gap-2 rounded border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950">
        <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-emerald-700" />
        <p>Memasang pembaruan dan memulai ulang aplikasi...</p>
      </div>
    );
  }

  if (stage === "error" && errorMsg) {
    return (
      <div className="space-y-2 rounded border border-red-300 bg-red-50 p-3 text-xs text-red-900">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          <p className="break-words">{errorMsg}</p>
        </div>
        <button
          type="button"
          onClick={() => void openUrl(releaseUrl)}
          className="fb-silver-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-[0.6875rem]"
        >
          <ExternalLink className="h-3 w-3 shrink-0 text-[#3b5998]" />
          Buka Halaman Rilis
        </button>
      </div>
    );
  }

  return null;
}

export function UpdateModal({
  update,
  isAutoPrompt,
  onClose,
  onToast,
}: UpdateModalProps) {
  const [stage, setStage] = useState<UpdateStage>("ready");
  const [progress, setProgress] = useState<UpdateProgress>({
    downloaded: 0,
    total: update.sizeBytes ?? null,
    percent: 0,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const busy = stage === "downloading" || stage === "relaunching";
  const noteLines = parseReleaseNoteLines(update.notes);
  const dateLabel = formatReleaseDate(update.publishedAt);

  async function handleStartUpdate() {
    setStage("downloading");
    setErrorMsg(null);
    setProgress({
      downloaded: 0,
      total: update.sizeBytes ?? null,
      percent: 0,
    });
    try {
      const outcome = await downloadAndInstallUpdate(update, setProgress);
      setStage(outcome);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setStage("error");
    }
  }

  async function handleRetryAndroidInstall() {
    if (!update.assetName) {
      await handleStartUpdate();
      return;
    }
    setErrorMsg(null);
    try {
      const outcome = await retryInstallCachedAndroidApk(update.assetName);
      setStage(outcome);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setStage("error");
    }
  }

  async function handleSkip() {
    await skipUpdateVersion(update.version);
    await cleanupUpdateInstallers();
    onToast(`Versi v${update.version} dilewati`);
    onClose();
  }

  function handleDismiss() {
    if (busy) return;
    if (stage === "permission_required" || stage === "error") {
      void cleanupUpdateInstallers();
    }
    onClose();
  }

  return (
    <ModalShell
      backdropClassName="fixed inset-0 z-50 safe-top flex items-end justify-center bg-black/45 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      panelClassName="fb-panel safe-bottom flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-lg sm:rounded-lg"
      onClose={busy ? undefined : handleDismiss}
    >
      <div className="fb-section-header flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
        <span className="flex min-w-0 items-center gap-1.5 font-bold">
          <ArrowDownToLine className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Pembaruan Tersedia</span>
        </span>
        <button
          type="button"
          disabled={busy}
          onClick={handleDismiss}
          aria-label="Tutup"
          className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1 disabled:opacity-50"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-y-contain bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#d8dfea] bg-[#f7f9fc] px-3 py-2.5">
          <div>
            <p className="text-sm font-bold text-[#1d3566]">
              BetterLMS v{update.version}
            </p>
            <p className="text-xs text-[#475569]">
              Terpasang: v{update.currentVersion}
              {dateLabel ? ` | ${dateLabel}` : ""}
              {update.sizeBytes ? ` | ${formatBytes(update.sizeBytes)}` : ""}
            </p>
          </div>
          <span className="rounded border border-[#8a9cc2] bg-[#edf2fa] px-2 py-0.5 text-[0.6875rem] font-bold text-[#1d3566]">
            {update.platform === "android" ? "Android APK" : "Windows"}
          </span>
        </div>

        {noteLines.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-[#1d3566]">Catatan Rilis</p>
            <ul className="max-h-40 space-y-1 overflow-y-auto overscroll-y-contain rounded border border-[#d8dfea] bg-[#fcfdff] px-3 py-2 text-xs text-[#334155]">
              {noteLines.map((line, idx) => (
                <li key={idx} className="leading-relaxed">
                  {line}
                </li>
              ))}
            </ul>
          </div>
        )}

        {stage === "downloading" && <UpdateProgressPanel progress={progress} />}

        <UpdateStatusNotice
          stage={stage}
          errorMsg={errorMsg}
          releaseUrl={update.releaseUrl}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#d8dfea] bg-[#edeff4] px-4 py-2.5">
        {isAutoPrompt && stage === "ready" ? (
          <button
            type="button"
            onClick={() => void handleSkip()}
            className="text-xs font-semibold text-[#475569] hover:text-[#1d3566] hover:underline"
          >
            Lewati versi ini
          </button>
        ) : (
          <span />
        )}

        <div className="flex items-center gap-2">
          {!busy && (
            <button
              type="button"
              onClick={handleDismiss}
              className="fb-silver-btn px-3 py-1.5 text-xs"
            >
              {stage === "android_launched" ? "Tutup" : "Nanti"}
            </button>
          )}

          {stage === "permission_required" ? (
            <button
              type="button"
              onClick={() => void handleRetryAndroidInstall()}
              className="fb-blue-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              <ArrowDownToLine className="h-3.5 w-3.5 shrink-0" />
              Pasang Sekarang
            </button>
          ) : stage !== "android_launched" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleStartUpdate()}
              className="fb-blue-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-60"
            >
              {busy ? (
                <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <ArrowDownToLine className="h-3.5 w-3.5 shrink-0" />
              )}
              {stage === "error"
                ? "Coba Lagi"
                : busy
                  ? "Memproses..."
                  : "Update Sekarang"}
            </button>
          ) : null}
        </div>
      </div>
    </ModalShell>
  );
}
