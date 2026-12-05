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

interface AssignmentModalProps {
  session: Session;
  assignment: Assignment;
  moduleUrl?: string;
  onClose: () => void;
  onOpenWeb: (url: string) => void;
  onToast: (msg: string) => void;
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

  const configs = assignment.configs ?? [];
  const getCfg = (plugin: string, name: string) =>
    configs.find(
      (c) =>
        c.subtype === "assignsubmission" &&
        c.plugin === plugin &&
        c.name === name
    )?.value;

  const fileEnabled = getCfg("file", "enabled") === "1";
  const onlineTextEnabled = getCfg("onlinetext", "enabled") === "1";
  const maxFiles = Number(getCfg("file", "maxfilesubmissions") || 1);
  const maxBytes = Number(
    getCfg("file", "maxsubmissionsizebytes") || session.usermaxuploadfilesize
  );
  const allowedTypes = getCfg("file", "filetypeslist") || "";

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
        multiple: maxFiles > 1,
        title: "Pilih file tugas untuk diunggah",
      });
      if (!picked) return;
      const arr = Array.isArray(picked) ? picked : [picked];
      const merged = Array.from(new Set([...selectedFiles, ...arr])).slice(
        0,
        maxFiles
      );
      setSelectedFiles(merged);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleSubmit(finalize: boolean) {
    if (fileEnabled && selectedFiles.length === 0 && !onlineText.trim()) {
      setError("Pilih minimal 1 file atau isi teks sebelum mengumpulkan.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      let draftItemId: number | undefined;
      for (const filePath of selectedFiles) {
        const uploaded = await uploadDraftFile(session, filePath, draftItemId);
        draftItemId = uploaded.itemid;
      }

      await saveAssignmentSubmission(session, assignment.id, {
        draftItemId,
        onlineTextHtml:
          onlineTextEnabled && onlineText.trim()
            ? `<p>${onlineText.trim()}</p>`
            : undefined,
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
  const subStatus = lastAttempt?.submission?.status ?? "new";
  const submittedFiles =
    lastAttempt?.submission?.plugins
      ?.flatMap((p) => p.fileareas ?? [])
      .flatMap((fa) => fa.files ?? []) ?? [];
  const fallbackWebUrl =
    moduleUrl || `${session.baseUrl}/mod/assign/view.php?id=${assignment.cmid}`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg">
        {/* Classic Glossy Navy Header */}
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

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-[#f7f9fc] px-5 py-4">
          {/* Instructions */}
          {assignment.intro && (
            <div className="rounded-md border border-[#d8dfea] bg-white p-3.5 text-xs leading-relaxed whitespace-pre-line text-[#1c1e21]">
              {stripHtml(assignment.intro)}
            </div>
          )}

          {/* Intro attachments */}
          {assignment.introattachments &&
            assignment.introattachments.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-[11px] font-extrabold tracking-wide text-[#3b5998] uppercase">
                  Lampiran Soal
                </h3>
                <div className="space-y-1.5">
                  {assignment.introattachments.map((att, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={async () => {
                        try {
                          await downloadAndOpenFile(
                            session,
                            att.fileurl,
                            `assign_${assignment.id}_${att.filename}`
                          );
                        } catch (e) {
                          onToast(
                            `Gagal buka file: ${e instanceof Error ? e.message : String(e)}`
                          );
                        }
                      }}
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
            )}

          {/* Submission Status */}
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
                    subStatus === "submitted"
                      ? "border-[#9fd4a3] bg-[#e9f8eb] text-[#1f6b28]"
                      : subStatus === "draft"
                        ? "border-[#e6c67c] bg-[#fff8e1] text-[#8a5a00]"
                        : "border-[#cbd5e1] bg-[#edeff4] text-[#334155]"
                  )}
                >
                  {subStatus === "submitted" && (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  {subStatus === "submitted"
                    ? "Sudah Dikumpulkan"
                    : subStatus === "draft"
                      ? "Draft Tersimpan"
                      : "Belum Mengumpulkan"}
                </span>
              )}
            </div>

            {status?.feedback?.gradefordisplay && (
              <div className="mt-3 rounded border border-[#9fd4a3] bg-[#e9f8eb] px-3 py-2 text-xs text-[#1f6b28]">
                Nilai: <strong>{stripHtml(status.feedback.gradefordisplay)}</strong>
              </div>
            )}

            {submittedFiles.length > 0 && (
              <div className="mt-3 space-y-1.5">
                <p className="text-[11px] font-bold text-[#475569]">
                  File yang sudah diunggah:
                </p>
                {submittedFiles.map((f, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={async () => {
                      try {
                        await downloadAndOpenFile(
                          session,
                          f.fileurl,
                          `sub_${assignment.id}_${f.filename}`
                        );
                      } catch (e) {
                        onToast(
                          `Gagal buka file: ${e instanceof Error ? e.message : String(e)}`
                        );
                      }
                    }}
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
            )}
          </div>

          {/* Native Submission Form */}
          {!loading && lastAttempt?.canedit && !lastAttempt.locked && (
            <div className="space-y-3 rounded-md border border-[#c5cedd] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[11px] font-extrabold tracking-wide text-[#3b5998] uppercase">
                  Kumpul Tugas Langsung
                </h3>
                <span className="text-[11px] font-medium text-[#475569]">
                  Maks {maxFiles} file &middot; {formatBytes(maxBytes)}
                  {allowedTypes ? ` (${allowedTypes})` : ""}
                </span>
              </div>

              {fileEnabled && (
                <div>
                  <button
                    type="button"
                    onClick={handlePickFiles}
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
                              onClick={() =>
                                setSelectedFiles((prev) =>
                                  prev.filter((x) => x !== fp)
                                )
                              }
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
              )}

              {onlineTextEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#475569]">
                    Teks Pengumpulan
                  </label>
                  <textarea
                    rows={4}
                    value={onlineText}
                    onChange={(e) => setOnlineText(e.target.value)}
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

              {confirmFinal ? (
                <div className="space-y-2 rounded border border-[#e6c67c] bg-[#fff8e1] p-3 text-xs">
                  <p className="font-bold text-[#7a4f00]">
                    Yakin ingin mengumpulkan tugas ini secara final? Pastikan file sudah benar.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmit(true)}
                      className="fb-blue-btn px-3 py-1.5 text-xs disabled:opacity-50"
                    >
                      {submitting ? "Mengunggah..." : "Ya, Kumpulkan Final"}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setConfirmFinal(false)}
                      className="fb-silver-btn px-3 py-1.5 text-xs"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {assignment.submissiondrafts === 1 && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmit(false)}
                      className="fb-silver-btn px-3.5 py-2 text-xs disabled:opacity-50"
                    >
                      Simpan Draft
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmFinal(true)}
                    className="fb-blue-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Kumpulkan Tugas
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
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
