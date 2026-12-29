// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { useFilePreview } from "@/components/FilePreviewModal";
import { ModalShell } from "@/components/MotionPrimitives";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileUp,
  Paperclip,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  getLocalFilesMetadata,
  getSubmissionStatus,
  getUnusedDraftItemId,
  saveAssignmentSubmission,
  submitAssignmentForGrading,
  uploadDraftFile,
} from "@/lib/moodle";
import { logActivityView } from "@/lib/moodleModules";
import { formatAllowedFileTypes } from "@/lib/moodleLabels";
import type {
  Assignment,
  Session,
  SubmissionPluginFile,
  SubmissionStatus,
} from "@/lib/types";
import {
  cn,
  escapeHtmlParagraphs,
  formatBytes,
  formatDateTime,
  formatRelativeDeadline,
  stripHtml,
} from "@/lib/utils";
import { AssignmentCommentsSection } from "./AssignmentCommentsSection";
import { MoodleHtml } from "./MoodleHtml";

interface AssignmentModalProps {
  session: Session;
  assignment: Assignment;
  moduleUrl?: string;
  onClose: () => void;
  onOpenWeb: (url: string) => void;
  onToast: (msg: string) => void;
  onViewed?: () => void;
}

interface AssignmentSubmissionConfig {
  fileEnabled: boolean;
  onlineTextEnabled: boolean;
  maxFiles: number;
  maxBytes: number;
  allowedTypes: string;
}

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
  submitted: {
    label: "Sudah Dikumpulkan",
    className: "border-[#9fd4a3] bg-[#e9f8eb] text-[#1f6b28]",
  },
  draft: {
    label: "Draft Tersimpan",
    className: "border-[#e6c67c] bg-[#fff8e1] text-[#8a5a00]",
  },
};

const DEFAULT_STATUS_BADGE = {
  label: "Belum Mengumpulkan",
  className: "border-[#cbd5e1] bg-[#edeff4] text-[#334155]",
};

function parseAssignmentConfig(
  assignment: Assignment,
  session: Session
): AssignmentSubmissionConfig {
  const configs = assignment.configs ?? [];
  const getCfg = (plugin: string, name: string) =>
    configs.find(
      (c) =>
        c.subtype === "assignsubmission" &&
        c.plugin === plugin &&
        c.name === name
    )?.value;

  return {
    fileEnabled: getCfg("file", "enabled") === "1",
    onlineTextEnabled: getCfg("onlinetext", "enabled") === "1",
    maxFiles: Number(getCfg("file", "maxfilesubmissions") || 1),
    maxBytes: Number(
      getCfg("file", "maxsubmissionsizebytes") || session.usermaxuploadfilesize
    ),
    allowedTypes: getCfg("file", "filetypeslist") || "",
  };
}

function getActiveSubmission(status: SubmissionStatus | null) {
  return status?.lastattempt?.teamsubmission ?? status?.lastattempt?.submission;
}

function extractSubmittedFiles(status: SubmissionStatus | null): SubmissionPluginFile[] {
  const plugins = getActiveSubmission(status)?.plugins ?? [];
  return plugins.flatMap((p) => p.fileareas ?? []).flatMap((fa) => fa.files ?? []);
}

function extractFeedbackFiles(status: SubmissionStatus | null): SubmissionPluginFile[] {
  const plugins = status?.feedback?.plugins ?? [];
  return plugins.flatMap((p) => p.fileareas ?? []).flatMap((fa) => fa.files ?? []);
}

function extractFeedbackHtml(status: SubmissionStatus | null): string {
  const plugins = status?.feedback?.plugins ?? [];
  return plugins
    .flatMap((p) => p.editorfields ?? [])
    .map((ef) => ef.text)
    .filter((t) => Boolean(t && stripHtml(t)))
    .join("<hr/>");
}

function extractExistingOnlineText(status: SubmissionStatus | null): string {
  const plugins = getActiveSubmission(status)?.plugins ?? [];
  const onlinePlugin = plugins.find((p) => p.type === "onlinetext");
  const rawHtml = onlinePlugin?.editorfields?.[0]?.text ?? "";
  return stripHtml(rawHtml);
}

const MOODLE_FILETYPE_GROUPS: Record<string, ReadonlyArray<string>> = {
  document: [".pdf", ".doc", ".docx", ".odt", ".rtf", ".txt", ".epub", ".pages"],
  spreadsheet: [".xls", ".xlsx", ".ods", ".csv", ".tsv", ".numbers"],
  presentation: [".ppt", ".pptx", ".odp", ".key"],
  image: [".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp", ".tif", ".tiff", ".heic"],
  web_image: [".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"],
  archive: [".zip", ".rar", ".7z", ".tar", ".gz", ".tgz", ".bz2"],
  audio: [".mp3", ".wav", ".ogg", ".m4a", ".flac", ".aac", ".opus"],
  video: [".mp4", ".webm", ".mkv", ".mov", ".avi", ".m4v", ".ogv"],
  web_file: [".html", ".htm", ".css", ".js", ".json", ".xml"],
  sourcecode: [".c", ".cpp", ".h", ".py", ".java", ".js", ".ts", ".tsx", ".go", ".rs", ".php", ".sql"],
};

function matchesSingleAllowedToken(lowerFilename: string, tok: string): boolean {
  if (tok.startsWith(".")) return lowerFilename.endsWith(tok);
  if (tok.includes("/")) return true;
  const groupExts = MOODLE_FILETYPE_GROUPS[tok];
  if (groupExts) return groupExts.some((ext) => lowerFilename.endsWith(ext));
  // Unknown Moodle filetype group name: allow client-side and let Moodle server enforce
  return true;
}

function matchesAllowedExtension(params: { filename: string; allowedTypes: string }): boolean {
  const tokens = params.allowedTypes
    .split(/[\s,;]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0 || tokens.includes("*")) return true;

  const lower = params.filename.toLowerCase();
  return tokens.some((tok) => matchesSingleAllowedToken(lower, tok));
}

function checkFileExtensions(params: { paths: string[]; allowedTypes: string }): string | null {
  const invalid = params.paths.find((fp) => {
    const filename = fp.split(/[\\/]/).pop() || fp;
    return !matchesAllowedExtension({ filename, allowedTypes: params.allowedTypes });
  });
  if (!invalid) return null;
  const name = invalid.split(/[\\/]/).pop() || invalid;
  return `Format file "${name}" tidak diizinkan (diizinkan: ${params.allowedTypes}).`;
}

async function checkFileSizes(params: { paths: string[]; maxBytes: number }): Promise<string | null> {
  if (params.maxBytes <= 0) return null;
  try {
    const metas = await getLocalFilesMetadata(params.paths);
    const tooLarge = metas.find((m) => m.size > params.maxBytes);
    if (!tooLarge) return null;
    return `Ukuran "${tooLarge.name}" (${formatBytes(tooLarge.size)}) melebihi batas ${formatBytes(params.maxBytes)}.`;
  } catch {
    return null;
  }
}

async function validateSelectedFiles(params: {
  paths: string[];
  config: AssignmentSubmissionConfig;
}): Promise<string | null> {
  const { paths, config } = params;
  if (paths.length === 0) return null;
  if (paths.length > config.maxFiles) {
    return `Maksimal ${config.maxFiles} file yang diizinkan.`;
  }
  const extErr = checkFileExtensions({ paths, allowedTypes: config.allowedTypes });
  if (extErr) return extErr;
  return checkFileSizes({ paths, maxBytes: config.maxBytes });
}

async function uploadSelectedDraftFiles(
  session: Session,
  selectedFiles: string[]
): Promise<number | undefined> {
  if (selectedFiles.length === 0) return undefined;
  let draftItemId = await getUnusedDraftItemId(session).catch(() => 0);
  for (const filePath of selectedFiles) {
    const uploaded = await uploadDraftFile(
      session,
      filePath,
      draftItemId > 0 ? draftItemId : undefined
    );
    draftItemId = uploaded.itemid;
  }
  return draftItemId || undefined;
}

function AssignmentModalHeader({
  assignment,
  extensionDueDate,
  onClose,
}: {
  assignment: Assignment;
  extensionDueDate?: number;
  onClose: () => void;
}) {
  const effectiveDue = extensionDueDate || assignment.duedate;

  return (
    <div className="fb-navbar flex items-start justify-between gap-3 px-4 py-3 text-white">
      <div className="min-w-0">
        <h2 className="text-sm font-bold text-white drop-shadow-[0_-1px_0_rgba(0,0,0,0.5)]">
          {assignment.name}
        </h2>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[0.6875rem] text-blue-100">
          {effectiveDue > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatDateTime(effectiveDue)} ({formatRelativeDeadline(effectiveDue)})
            </span>
          )}
          {assignment.teamsubmission === 1 && (
            <span className="inline-flex items-center gap-1 rounded bg-white/25 px-1.5 py-0.5 text-[0.625rem] font-bold text-white">
              <Users className="h-3 w-3" />
              Tugas Kelompok
            </span>
          )}
        </div>
      </div>
      <button type="button" onClick={onClose} className="fb-nav-btn inline-flex shrink-0 items-center justify-center p-1" title="Tutup" aria-label="Tutup">
        <X className="h-3.5 w-3.5 shrink-0" />
      </button>
    </div>
  );
}

function buildScheduleRows(assignment: Assignment, extensionDueDate?: number) {
  const hasExtension = Boolean(extensionDueDate && extensionDueDate > 0);
  const candidates: Array<{ label: string; ts?: number }> = [
    { label: "Dibuka", ts: assignment.allowsubmissionsfromdate },
    ...(hasExtension ? [{ label: "Tenggat Awal", ts: assignment.duedate }] : []),
    { label: "Batas Akhir", ts: assignment.cutoffdate },
  ];
  return candidates
    .filter((c): c is { label: string; ts: number } => Boolean(c.ts && c.ts > 0))
    .map((c) => ({ label: c.label, value: formatDateTime(c.ts) }));
}

function AssignmentScheduleMeta({
  assignment,
  extensionDueDate,
}: {
  assignment: Assignment;
  extensionDueDate?: number;
}) {
  const rows = buildScheduleRows(assignment, extensionDueDate);
  if (rows.length === 0) return null;

  return (
    <div className="grid grid-cols-1 gap-1.5 rounded-md border border-[#d8dfea] bg-white px-3.5 py-2.5 text-[0.6875rem] sm:grid-cols-2">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-2 sm:justify-start">
          <span className="font-bold text-[#475569]">{r.label}:</span>
          <span className="font-semibold text-[#1d3566]">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

function FileAttachmentList({
  title,
  files,
  onOpenFile,
}: {
  title: string;
  files: SubmissionPluginFile[];
  onOpenFile: (file: SubmissionPluginFile) => void;
}) {
  if (files.length === 0) return null;

  return (
    <div className="mt-3 space-y-1.5">
      <p className="text-[0.6875rem] font-bold text-[#475569]">{title}</p>
      {files.map((f, i) => (
        <button
          key={`${f.filename}_${i}`}
          type="button"
          onClick={() => onOpenFile(f)}
          className="flex w-full items-center justify-between rounded border border-[#c5cedd] bg-[#edeff4] px-3 py-2 text-left text-xs transition hover:border-[#6d84b4] hover:bg-[#e2e7f2]"
        >
          <span className="fb-link flex items-center gap-1.5 truncate font-bold hover:underline">
            <Paperclip className="h-3 w-3 shrink-0" />
            {f.filename}
          </span>
          <span className="ml-3 shrink-0 font-bold text-[#475569]">
            {formatBytes(f.filesize)}
          </span>
        </button>
      ))}
    </div>
  );
}

function FeedbackBlock({
  session,
  status,
  onOpenFeedbackFile,
  onOpenWeb,
}: {
  session: Session;
  status: SubmissionStatus | null;
  onOpenFeedbackFile: (file: SubmissionPluginFile) => void;
  onOpenWeb: (url: string) => void;
}) {
  const gradeDisplay = status?.feedback?.gradefordisplay;
  const feedbackHtml = extractFeedbackHtml(status);
  const feedbackFiles = extractFeedbackFiles(status);

  return (
    <>
      {gradeDisplay && (
        <div className="mt-3 rounded border border-[#9fd4a3] bg-[#e9f8eb] px-3 py-2 text-xs text-[#1f6b28]">
          Nilai: <strong>{stripHtml(gradeDisplay)}</strong>
        </div>
      )}

      {feedbackHtml && (
        <div className="mt-3 rounded border border-[#c5cedd] bg-[#f7f9fc] p-3 text-xs">
          <p className="mb-1 text-[0.6875rem] font-bold text-[#1d3566]">Feedback Dosen:</p>
          <MoodleHtml
            html={feedbackHtml}
            baseUrl={session.baseUrl}
            token={session.token}
            onOpenWeb={onOpenWeb}
          />
        </div>
      )}

      <FileAttachmentList
        title="Lampiran Feedback Dosen:"
        files={feedbackFiles}
        onOpenFile={onOpenFeedbackFile}
      />
    </>
  );
}

function formatSubmissionModifiedLine(status: SubmissionStatus | null): string | null {
  const modified = getActiveSubmission(status)?.timemodified;
  return modified ? `Terakhir diubah ${formatDateTime(modified)}` : null;
}

function SubmissionStatusBadge({
  loading,
  subStatus,
}: {
  loading: boolean;
  subStatus: string;
}) {
  if (loading) return <span className="text-xs text-[#475569]">Memuat...</span>;
  const badge = STATUS_BADGES[subStatus] ?? DEFAULT_STATUS_BADGE;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold",
        badge.className
      )}
    >
      {subStatus === "submitted" && <CheckCircle2 className="h-3.5 w-3.5" />}
      {badge.label}
    </span>
  );
}

function SubmissionStatusCard({
  session,
  assignment,
  status,
  loading,
  onOpenWeb,
}: {
  session: Session;
  assignment: Assignment;
  status: SubmissionStatus | null;
  loading: boolean;
  onOpenWeb: (url: string) => void;
}) {
  const { openPreview } = useFilePreview();
  const subStatus = getActiveSubmission(status)?.status ?? "new";
  const submittedFiles = extractSubmittedFiles(status);

  function handleOpenFile(prefix: string, file: SubmissionPluginFile) {
    openPreview({
      filename: file.filename,
      fileUrl: file.fileurl,
      cacheKey: `${prefix}_${assignment.id}_${file.filename}`,
      filesize: file.filesize,
      timemodified: file.timemodified,
      mimetype: file.mimetype,
    });
  }

  const modifiedLine = formatSubmissionModifiedLine(status);

  return (
    <div className="rounded-md border border-[#c5cedd] bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[0.6875rem] font-extrabold tracking-wide text-[#3b5998] uppercase">
          Status Pengumpulan
        </span>
        <SubmissionStatusBadge loading={loading} subStatus={subStatus} />
      </div>

      {modifiedLine && (
        <p className="mt-2 text-[0.6875rem] text-[#475569]">{modifiedLine}</p>
      )}

      <FeedbackBlock
        session={session}
        status={status}
        onOpenFeedbackFile={(file) => void handleOpenFile("fb", file)}
        onOpenWeb={onOpenWeb}
      />

      <FileAttachmentList
        title="File yang sudah diunggah:"
        files={submittedFiles}
        onOpenFile={(file) => void handleOpenFile("sub", file)}
      />
    </div>
  );
}

function FilePickerSection({
  selectedFiles,
  hasExistingDraftFiles,
  onPickFiles,
  onRemoveFile,
}: {
  selectedFiles: string[];
  hasExistingDraftFiles: boolean;
  onPickFiles: () => void;
  onRemoveFile: (filePath: string) => void;
}) {
  return (
    <div>
      {hasExistingDraftFiles && (
        <p className="mb-2 rounded border border-[#e6c67c] bg-[#fff8e1] px-2.5 py-1.5 text-[0.6875rem] text-[#7a4f00]">
          File baru menggantikan draft saat ini. Kosongkan jika langsung mengumpulkan draft.
        </p>
      )}

      <button
        type="button"
        onClick={onPickFiles}
        className="flex w-full items-center justify-center gap-2 rounded-md border-2 border-dashed border-[#9aa8c2] bg-[#f7f9fc] py-3 text-xs font-bold text-[#3b5998] transition hover:border-[#3b5998] hover:bg-[#edeff4]"
      >
        <FileUp className="h-4 w-4" />
        Pilih File
      </button>

      {selectedFiles.length > 0 && (
        <div className="mt-2 space-y-1.5">
          {selectedFiles.map((fp) => {
            const baseName = fp.split(/[\\/]/).pop() || fp;
            return (
              <div
                key={fp}
                className="flex items-center justify-between rounded border border-[#d8dfea] bg-[#edeff4] px-3 py-1.5 text-xs"
              >
                <span className="truncate font-bold text-[#1d3566]">{baseName}</span>
                <button
                  type="button"
                  onClick={() => onRemoveFile(fp)}
                  className="text-[#475569] hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SubmissionActionsBar({
  submissionDrafts,
  submitting,
  confirmFinal,
  onSetConfirmFinal,
  onSubmit,
}: {
  submissionDrafts?: number;
  submitting: boolean;
  confirmFinal: boolean;
  onSetConfirmFinal: (val: boolean) => void;
  onSubmit: (finalize: boolean) => void;
}) {
  if (confirmFinal) {
    return (
      <div className="space-y-2 rounded border border-[#e6c67c] bg-[#fff8e1] p-3 text-xs">
        <p className="font-bold text-[#7a4f00]">
          Kumpulkan tugas secara final?
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => onSubmit(true)}
            className="fb-blue-btn px-3 py-1.5 text-xs disabled:opacity-50"
          >
            {submitting ? "Mengunggah..." : "Ya, Kumpulkan Final"}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => onSetConfirmFinal(false)}
            className="fb-silver-btn px-3 py-1.5 text-xs"
          >
            Batal
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {submissionDrafts === 1 && (
        <button
          type="button"
          disabled={submitting}
          onClick={() => onSubmit(false)}
          className="fb-silver-btn px-3.5 py-2 text-xs disabled:opacity-50"
        >
          Simpan Draft
        </button>
      )}
      <button
        type="button"
        disabled={submitting}
        onClick={() => onSetConfirmFinal(true)}
        className="fb-blue-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
      >
        <Send className="h-3.5 w-3.5" />
        Kumpulkan Tugas
      </button>
    </div>
  );
}

function SubmissionFormCard({
  config,
  submissionDrafts,
  hasExistingDraftFiles,
  selectedFiles,
  onlineText,
  submitting,
  confirmFinal,
  error,
  onPickFiles,
  onRemoveFile,
  onChangeOnlineText,
  onSetConfirmFinal,
  onSubmit,
}: {
  config: AssignmentSubmissionConfig;
  submissionDrafts?: number;
  hasExistingDraftFiles: boolean;
  selectedFiles: string[];
  onlineText: string;
  submitting: boolean;
  confirmFinal: boolean;
  error: string | null;
  onPickFiles: () => void;
  onRemoveFile: (filePath: string) => void;
  onChangeOnlineText: (val: string) => void;
  onSetConfirmFinal: (val: boolean) => void;
  onSubmit: (finalize: boolean) => void;
}) {
  const readableTypes = formatAllowedFileTypes(config.allowedTypes);
  const allowedSuffix = readableTypes ? ` (${readableTypes})` : "";

  return (
    <div className="space-y-3 rounded-md border border-[#c5cedd] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[0.6875rem] font-extrabold tracking-wide text-[#3b5998] uppercase">
          Pengumpulan
        </h3>
        <span className="text-[0.6875rem] font-medium text-[#475569]">
          Maks {config.maxFiles} file &middot; {formatBytes(config.maxBytes)}
          {allowedSuffix}
        </span>
      </div>

      {config.fileEnabled && (
        <FilePickerSection
          selectedFiles={selectedFiles}
          hasExistingDraftFiles={hasExistingDraftFiles}
          onPickFiles={onPickFiles}
          onRemoveFile={onRemoveFile}
        />
      )}

      {config.onlineTextEnabled && (
        <div>
          <label className="mb-1 block text-xs font-bold text-[#475569]">
            Teks Online
          </label>
          <textarea
            rows={4}
            value={onlineText}
            onChange={(e) => onChangeOnlineText(e.target.value)}
            placeholder="Tulis jawaban..."
            className="w-full rounded border border-[#b4bcc8] bg-white p-2.5 text-xs text-[#1c1e21] placeholder-[#5a677d] outline-none focus:border-[#3b5998]"
          />
        </div>
      )}

      {error && (
        <div className="rounded border border-[#e0a8a8] bg-[#fff5f5] px-3 py-2 text-xs font-bold text-[#a62424]">
          {error}
        </div>
      )}

      <SubmissionActionsBar
        submissionDrafts={submissionDrafts}
        submitting={submitting}
        confirmFinal={confirmFinal}
        onSetConfirmFinal={onSetConfirmFinal}
        onSubmit={onSubmit}
      />
    </div>
  );
}

function AssignmentFooterBar({
  fallbackWebUrl,
  onOpenWeb,
  onClose,
}: {
  fallbackWebUrl: string;
  onOpenWeb: (url: string) => void;
  onClose: () => void;
}) {
  return (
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
  );
}

async function performSubmissionUpload(params: {
  session: Session;
  assignment: Assignment;
  config: AssignmentSubmissionConfig;
  selectedFiles: string[];
  onlineText: string;
  finalize: boolean;
}) {
  const { session, assignment, config, selectedFiles, onlineText, finalize } = params;
  const trimmedText = onlineText.trim();
  const hasNewPayload = selectedFiles.length > 0 || trimmedText.length > 0;

  if (hasNewPayload) {
    const draftItemId = await uploadSelectedDraftFiles(session, selectedFiles);
    const onlineTextHtml =
      config.onlineTextEnabled && trimmedText
        ? escapeHtmlParagraphs(trimmedText)
        : undefined;
    await saveAssignmentSubmission(session, assignment.id, {
      draftItemId,
      onlineTextHtml,
    });
  }

  if (finalize && assignment.submissiondrafts === 1) {
    await submitAssignmentForGrading(session, assignment.id);
  }
}

export function AssignmentModal({
  session,
  assignment,
  moduleUrl,
  onClose,
  onOpenWeb,
  onToast,
  onViewed,
}: AssignmentModalProps) {
  const { openPreview } = useFilePreview();
  const [status, setStatus] = useState<SubmissionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [onlineText, setOnlineText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmFinal, setConfirmFinal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const config = parseAssignmentConfig(assignment, session);

  async function loadStatus(prefillDraftText = false) {
    setLoading(true);
    try {
      const res = await getSubmissionStatus(session, assignment.id);
      setStatus(res);
      if (prefillDraftText) {
        const existingText = extractExistingOnlineText(res);
        if (existingText) setOnlineText(existingText);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStatus(true);
    void logActivityView(session, { kind: "assign", assignId: assignment.id }).then(() =>
      onViewed?.()
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignment.id]);

  async function handlePickFiles() {
    try {
      const picked = await open({
        multiple: config.maxFiles > 1,
        title: "Pilih file tugas untuk diunggah",
      });
      if (!picked) return;
      const arr = Array.isArray(picked) ? picked : [picked];
      const merged = Array.from(new Set([...selectedFiles, ...arr])).slice(
        0,
        config.maxFiles
      );
      const validationErr = await validateSelectedFiles({ paths: merged, config });
      if (validationErr) {
        setError(validationErr);
        return;
      }
      setSelectedFiles(merged);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  const lastAttempt = status?.lastattempt;
  const activeSub = getActiveSubmission(status);
  const existingFiles = extractSubmittedFiles(status);
  const canFinalizeDraft =
    activeSub?.status === "draft" && Boolean(lastAttempt?.cansubmit);

  async function handleSubmit(finalize: boolean) {
    const hasNewPayload = selectedFiles.length > 0 || onlineText.trim().length > 0;
    const allowEmptySubmit = finalize && canFinalizeDraft;
    if (!hasNewPayload && !allowEmptySubmit) {
      setError("Pilih minimal 1 file atau isi teks sebelum mengumpulkan.");
      return;
    }

    const validationErr = await validateSelectedFiles({ paths: selectedFiles, config });
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await performSubmissionUpload({
        session,
        assignment,
        config,
        selectedFiles,
        onlineText,
        finalize,
      });
      onToast(
        finalize
          ? "Tugas berhasil dikumpulkan!"
          : "Draft tugas berhasil disimpan ke E-Learning!"
      );
      setSelectedFiles([]);
      setConfirmFinal(false);
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  const canEditSubmission =
    !loading && Boolean(lastAttempt?.canedit) && !lastAttempt?.locked;
  const fallbackWebUrl =
    moduleUrl || `${session.baseUrl}/mod/assign/view.php?id=${assignment.cmid}`;

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      panelClassName="safe-bottom flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg"
    >
        <AssignmentModalHeader
          assignment={assignment}
          extensionDueDate={lastAttempt?.extensionduedate}
          onClose={onClose}
        />

        <div className="flex-1 space-y-4 overflow-y-auto overscroll-y-contain bg-[#f7f9fc] px-5 py-4">
          <AssignmentScheduleMeta
            assignment={assignment}
            extensionDueDate={lastAttempt?.extensionduedate}
          />

          {assignment.intro && stripHtml(assignment.intro) && (
            <div className="rounded-md border border-[#d8dfea] bg-white p-3.5 text-xs">
              <MoodleHtml
                html={assignment.intro}
                baseUrl={session.baseUrl}
                token={session.token}
                onOpenWeb={onOpenWeb}
              />
            </div>
          )}

          {assignment.introattachments && assignment.introattachments.length > 0 && (
            <div className="rounded-md border border-[#c5cedd] bg-white px-4 pb-3.5 pt-1">
              <FileAttachmentList
                title="Lampiran Soal:"
                files={assignment.introattachments}
                onOpenFile={(file) =>
                  openPreview({
                    filename: file.filename,
                    fileUrl: file.fileurl,
                    cacheKey: `assign_${assignment.id}_${file.filename}`,
                    filesize: file.filesize,
                    timemodified: file.timemodified,
                    mimetype: file.mimetype,
                  })
                }
              />
            </div>
          )}

          <SubmissionStatusCard
            session={session}
            assignment={assignment}
            status={status}
            loading={loading}
            onOpenWeb={onOpenWeb}
          />

          <AssignmentCommentsSection
            session={session}
            cmid={assignment.cmid}
            submissionId={activeSub?.id}
            onToast={onToast}
          />

          {canEditSubmission && (
            <SubmissionFormCard
              config={config}
              submissionDrafts={assignment.submissiondrafts}
              hasExistingDraftFiles={
                activeSub?.status === "draft" && existingFiles.length > 0
              }
              selectedFiles={selectedFiles}
              onlineText={onlineText}
              submitting={submitting}
              confirmFinal={confirmFinal}
              error={error}
              onPickFiles={() => void handlePickFiles()}
              onRemoveFile={(fp) =>
                setSelectedFiles((prev) => prev.filter((x) => x !== fp))
              }
              onChangeOnlineText={setOnlineText}
              onSetConfirmFinal={setConfirmFinal}
              onSubmit={(finalize) => void handleSubmit(finalize)}
            />
          )}
        </div>

        <AssignmentFooterBar
          fallbackWebUrl={fallbackWebUrl}
          onOpenWeb={onOpenWeb}
          onClose={onClose}
        />
    </ModalShell>
  );
}
