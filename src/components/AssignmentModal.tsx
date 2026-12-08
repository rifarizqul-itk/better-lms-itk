import { useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileUp,
  Paperclip,
  Send,
  Trash2,
  X,
} from "lucide-react";
import {
  downloadAndOpenFile,
  getSubmissionStatus,
  saveAssignmentSubmission,
  submitAssignmentForGrading,
  uploadDraftFile,
} from "@/lib/moodle";
import type { Assignment, Session, SubmissionStatus } from "@/lib/types";
import {
  cn,
  formatBytes,
  formatDateTime,
  formatRelativeDeadline,
  stripHtml,
} from "@/lib/utils";
import { MoodleHtml } from "./MoodleHtml";

interface AssignmentModalProps {
  session: Session;
  assignment: Assignment;
  moduleUrl?: string;
  onClose: () => void;
  onOpenWeb: (url: string) => void;
  onToast: (msg: string) => void;
}

interface AssignmentSubmissionConfig {
  fileEnabled: boolean;
  onlineTextEnabled: boolean;
  maxFiles: number;
  maxBytes: number;
  allowedTypes: string;
}

interface SubmittedFileItem {
  filename: string;
  filesize: number;
  fileurl: string;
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

function isMissingSubmissionPayload(
  fileEnabled: boolean,
  selectedFiles: string[],
  onlineText: string
): boolean {
  const hasFiles = selectedFiles.length > 0;
  const hasText = onlineText.trim().length > 0;
  return fileEnabled && !hasFiles && !hasText;
}

async function uploadSelectedDraftFiles(
  session: Session,
  selectedFiles: string[]
): Promise<number | undefined> {
  let draftItemId: number | undefined;
  for (const filePath of selectedFiles) {
    const uploaded = await uploadDraftFile(session, filePath, draftItemId);
    draftItemId = uploaded.itemid;
  }
  return draftItemId;
}

function extractSubmittedFiles(status: SubmissionStatus | null): SubmittedFileItem[] {
  const plugins = status?.lastattempt?.submission?.plugins;
  if (!plugins) return [];
  return plugins
    .flatMap((p) => p.fileareas ?? [])
    .flatMap((fa) => fa.files ?? []);
}

function AssignmentModalHeader({
  assignment,
  onClose,
}: {
  assignment: Assignment;
  onClose: () => void;
}) {
  return (
    <div className="fb-navbar flex items-start justify-between gap-3 px-4 py-3 text-white">
      <div className="min-w-0">
        <h2 className="text-sm font-bold text-white drop-shadow-[0_-1px_0_rgba(0,0,0,0.5)]">
          {assignment.name}
        </h2>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-blue-100">
          {assignment.duedate > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatDateTime(assignment.duedate)} (
              {formatRelativeDeadline(assignment.duedate)})
            </span>
          )}
          {assignment.teamsubmission === 1 && (
            <span className="rounded bg-white/25 px-1.5 py-0.5 text-[10px] font-bold text-white">
              Tugas Kelompok
            </span>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="fb-nav-btn p-1"
        title="Tutup"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function IntroAttachmentsSection({
  session,
  assignment,
  onToast,
}: {
  session: Session;
  assignment: Assignment;
  onToast: (msg: string) => void;
}) {
  const attachments = assignment.introattachments ?? [];
  if (attachments.length === 0) return null;

  async function handleOpenAttachment(fileurl: string, filename: string) {
    try {
      await downloadAndOpenFile(session, fileurl, `assign_${assignment.id}_${filename}`);
    } catch (e) {
      onToast(`Gagal buka file: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return (
    <div>
      <h3 className="mb-1.5 text-[11px] font-extrabold tracking-wide text-[#3b5998] uppercase">
        Lampiran Soal
      </h3>
      <div className="space-y-1.5">
        {attachments.map((att, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => void handleOpenAttachment(att.fileurl, att.filename)}
            className="flex w-full items-center justify-between rounded border border-[#c5cedd] bg-white px-3 py-2 text-left text-xs transition hover:border-[#6d84b4] hover:bg-[#edeff4]"
          >
            <span className="fb-link flex items-center gap-2 truncate font-bold">
              <Paperclip className="h-3.5 w-3.5 shrink-0 text-[#3b5998]" />
              {att.filename}
            </span>
            <span className="shrink-0 font-medium text-[#475569]">
              {formatBytes(att.filesize)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function SubmittedFilesList({
  files,
  onOpenFile,
}: {
  files: SubmittedFileItem[];
  onOpenFile: (fileurl: string, filename: string) => void;
}) {
  if (files.length === 0) return null;

  return (
    <div className="mt-3 space-y-1.5">
      <p className="text-[11px] font-bold text-[#475569]">
        File yang sudah diunggah:
      </p>
      {files.map((f, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onOpenFile(f.fileurl, f.filename)}
          className="flex w-full items-center justify-between rounded border border-[#c5cedd] bg-[#edeff4] px-3 py-2 text-left text-xs transition hover:border-[#6d84b4] hover:bg-[#e2e7f2]"
        >
          <span className="fb-link truncate font-bold hover:underline">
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

function SubmissionStatusCard({
  session,
  assignmentId,
  status,
  loading,
  onToast,
}: {
  session: Session;
  assignmentId: number;
  status: SubmissionStatus | null;
  loading: boolean;
  onToast: (msg: string) => void;
}) {
  const subStatus = status?.lastattempt?.submission?.status ?? "new";
  const badge = STATUS_BADGES[subStatus] ?? DEFAULT_STATUS_BADGE;
  const submittedFiles = extractSubmittedFiles(status);
  const gradeDisplay = status?.feedback?.gradefordisplay;

  async function handleOpenSubmittedFile(fileurl: string, filename: string) {
    try {
      await downloadAndOpenFile(session, fileurl, `sub_${assignmentId}_${filename}`);
    } catch (e) {
      onToast(`Gagal buka file: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return (
    <div className="rounded-md border border-[#c5cedd] bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold tracking-wide text-[#3b5998] uppercase">
          Status Pengumpulan
        </span>
        {loading ? (
          <span className="text-xs text-[#475569]">Memuat...</span>
        ) : (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold",
              badge.className
            )}
          >
            {subStatus === "submitted" && <CheckCircle2 className="h-3.5 w-3.5" />}
            {badge.label}
          </span>
        )}
      </div>

      {gradeDisplay && (
        <div className="mt-3 rounded border border-[#9fd4a3] bg-[#e9f8eb] px-3 py-2 text-xs text-[#1f6b28]">
          Nilai: <strong>{stripHtml(gradeDisplay)}</strong>
        </div>
      )}

      <SubmittedFilesList
        files={submittedFiles}
        onOpenFile={(url, name) => void handleOpenSubmittedFile(url, name)}
      />
    </div>
  );
}

function FilePickerSection({
  selectedFiles,
  onPickFiles,
  onRemoveFile,
}: {
  selectedFiles: string[];
  onPickFiles: () => void;
  onRemoveFile: (filePath: string) => void;
}) {
  return (
    <div>
      <button
        type="button"
        onClick={onPickFiles}
        className="flex w-full items-center justify-center gap-2 rounded-md border-2 border-dashed border-[#9aa8c2] bg-[#f7f9fc] py-3 text-xs font-bold text-[#3b5998] transition hover:border-[#3b5998] hover:bg-[#edeff4]"
      >
        <FileUp className="h-4 w-4" />
        Pilih File dari Perangkat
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
                <span className="truncate font-bold text-[#1d3566]">
                  {baseName}
                </span>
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
          Yakin ingin mengumpulkan tugas ini secara final? Pastikan file sudah benar.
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
  const allowedSuffix = config.allowedTypes ? ` (${config.allowedTypes})` : "";

  return (
    <div className="space-y-3 rounded-md border border-[#c5cedd] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[11px] font-extrabold tracking-wide text-[#3b5998] uppercase">
          Kumpul Tugas Langsung
        </h3>
        <span className="text-[11px] font-medium text-[#475569]">
          Maks {config.maxFiles} file &middot; {formatBytes(config.maxBytes)}
          {allowedSuffix}
        </span>
      </div>

      {config.fileEnabled && (
        <FilePickerSection
          selectedFiles={selectedFiles}
          onPickFiles={onPickFiles}
          onRemoveFile={onRemoveFile}
        />
      )}

      {config.onlineTextEnabled && (
        <div>
          <label className="mb-1 block text-xs font-bold text-[#475569]">
            Teks Pengumpulan
          </label>
          <textarea
            rows={4}
            value={onlineText}
            onChange={(e) => onChangeOnlineText(e.target.value)}
            placeholder="Tulis jawaban atau catatan pengumpulan..."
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

export function AssignmentModal({
  session,
  assignment,
  moduleUrl,
  onClose,
  onOpenWeb,
  onToast,
}: AssignmentModalProps) {
  const [status, setStatus] = useState<SubmissionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [onlineText, setOnlineText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmFinal, setConfirmFinal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const config = parseAssignmentConfig(assignment, session);

  async function loadStatus() {
    setLoading(true);
    try {
      const res = await getSubmissionStatus(session, assignment.id);
      setStatus(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStatus();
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
      setSelectedFiles(merged);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleSubmit(finalize: boolean) {
    if (isMissingSubmissionPayload(config.fileEnabled, selectedFiles, onlineText)) {
      setError("Pilih minimal 1 file atau isi teks sebelum mengumpulkan.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const draftItemId = await uploadSelectedDraftFiles(session, selectedFiles);
      const trimmedText = onlineText.trim();
      const onlineTextHtml =
        config.onlineTextEnabled && trimmedText ? `<p>${trimmedText}</p>` : undefined;

      await saveAssignmentSubmission(session, assignment.id, {
        draftItemId,
        onlineTextHtml,
      });

      if (finalize && assignment.submissiondrafts === 1) {
        await submitAssignmentForGrading(session, assignment.id);
      }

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

  const lastAttempt = status?.lastattempt;
  const canEditSubmission = !loading && Boolean(lastAttempt?.canedit) && !lastAttempt?.locked;
  const fallbackWebUrl =
    moduleUrl || `${session.baseUrl}/mod/assign/view.php?id=${assignment.cmid}`;

  return (
    <div className="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div className="safe-bottom flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg">
        <AssignmentModalHeader assignment={assignment} onClose={onClose} />

        <div className="flex-1 space-y-4 overflow-y-auto bg-[#f7f9fc] px-5 py-4">
          {assignment.intro && stripHtml(assignment.intro) && (
            <div className="rounded-md border border-[#d8dfea] bg-white p-3.5 text-xs">
              <MoodleHtml
                html={assignment.intro}
                baseUrl={session.baseUrl}
                onOpenWeb={onOpenWeb}
              />
            </div>
          )}

          <IntroAttachmentsSection
            session={session}
            assignment={assignment}
            onToast={onToast}
          />

          <SubmissionStatusCard
            session={session}
            assignmentId={assignment.id}
            status={status}
            loading={loading}
            onToast={onToast}
          />

          {canEditSubmission && (
            <SubmissionFormCard
              config={config}
              submissionDrafts={assignment.submissiondrafts}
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

        <div className="fb-silver-bar flex items-center justify-between border-t border-[#c5cedd] px-4 py-2.5">
          <button
            type="button"
            onClick={() => onOpenWeb(fallbackWebUrl)}
            className="fb-link inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Buka di Web (Auto-Login)
          </button>
          <button
            type="button"
            onClick={onClose}
            className="fb-silver-btn px-3.5 py-1 text-xs"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
