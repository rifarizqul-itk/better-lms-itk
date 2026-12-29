// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { addSubmissionComment, getSubmissionComments } from "@/lib/moodleModules";
import type { Session, SubmissionComment } from "@/lib/types";
import { formatDateTime, stripHtml } from "@/lib/utils";

interface AssignmentCommentsSectionProps {
  session: Session;
  cmid: number;
  submissionId?: number;
  onToast: (msg: string) => void;
}

function CommentsList({
  comments,
  loading,
}: {
  comments: SubmissionComment[];
  loading: boolean;
}) {
  if (loading && comments.length === 0) {
    return <p className="text-xs text-[#475569]">Memuat komentar...</p>;
  }
  if (comments.length === 0) {
    return <p className="text-xs text-[#475569]">Belum ada komentar.</p>;
  }

  return (
    <div className="mb-3 space-y-2">
      {comments.map((c) => (
        <div
          key={c.id}
          className="rounded border border-[#d8dfea] bg-[#f7f9fc] px-3 py-2 text-xs"
        >
          <div className="flex items-center justify-between gap-2 text-[0.6875rem]">
            <span className="font-bold text-[#1d3566]">{c.fullname}</span>
            <span className="text-[#475569]">
              {c.timecreated ? formatDateTime(c.timecreated) : ""}
            </span>
          </div>
          <p className="mt-1 whitespace-pre-wrap text-[#1c1e21]">
            {stripHtml(c.content)}
          </p>
        </div>
      ))}
    </div>
  );
}

export function AssignmentCommentsSection({
  session,
  cmid,
  submissionId,
  onToast,
}: AssignmentCommentsSectionProps) {
  const [comments, setComments] = useState<SubmissionComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  async function loadComments() {
    if (!submissionId) return;
    setLoading(true);
    try {
      const list = await getSubmissionComments(session, { cmid, submissionId });
      setComments(list);
    } catch {
      setComments([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadComments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cmid, submissionId]);

  if (!submissionId) return null;

  async function handleSend() {
    if (!submissionId || sending) return;
    const trimmed = draft.trim();
    if (!trimmed) return;

    setSending(true);
    try {
      await addSubmissionComment(session, { cmid, submissionId, content: trimmed });
      setDraft("");
      await loadComments();
      onToast("Komentar pengumpulan terkirim.");
    } catch (err) {
      onToast(
        `Gagal kirim komentar: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="rounded-md border border-[#c5cedd] bg-white p-4">
      <div className="mb-2.5 flex items-center gap-1.5 text-[0.6875rem] font-extrabold tracking-wide text-[#3b5998] uppercase">
        <MessageSquare className="h-3.5 w-3.5" />
        Komentar Pengumpulan ({comments.length})
      </div>

      <CommentsList comments={comments} loading={loading} />

      <div className="mt-2.5 flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          placeholder="Tulis komentar..."
          className="flex-1 rounded border border-[#b4bcc8] bg-white px-2.5 py-1.5 text-xs text-[#1c1e21] placeholder-[#5a677d] outline-none focus:border-[#3b5998]"
        />
        <button
          type="button"
          disabled={sending || !draft.trim()}
          onClick={() => void handleSend()}
          className="fb-blue-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs disabled:opacity-50"
        >
          <Send className="h-3 w-3" />
          {sending ? "..." : "Kirim"}
        </button>
      </div>
    </div>
  );
}
