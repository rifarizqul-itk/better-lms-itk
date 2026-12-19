import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, StickyNote, X } from "lucide-react";
import { ModalShell } from "@/components/MotionPrimitives";
import { createCourseNote, getCourseNotes } from "@/lib/moodleEcosystem";
import type { CourseNote, Session } from "@/lib/types";
import { formatDateTime, stripHtml } from "@/lib/utils";

interface CourseNotesModalProps {
  session: Session;
  courseId: number;
  courseName: string;
  onClose: () => void;
  onToast: (msg: string) => void;
}

function NotesListBody({ loading, notes }: { loading: boolean; notes: CourseNote[] }) {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#475569]">
        <Loader2 className="h-4 w-4 animate-spin text-[#3b5998]" />
        Memuat catatan...
      </div>
    );
  }
  if (notes.length === 0) {
    return (
      <p className="py-8 text-center text-xs text-[#475569]">
        Belum ada catatan untuk mata kuliah ini.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {notes.map((n) => (
        <div key={n.id} className="rounded border border-[#d8dfea] bg-[#f9fafc] p-3 text-xs">
          <p className="whitespace-pre-wrap text-[#1c1e21]">{stripHtml(n.content)}</p>
          {n.lastmodified && (
            <p className="mt-1.5 text-[10px] text-[#475569]">
              Diperbarui: {formatDateTime(n.lastmodified)}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

export function CourseNotesModal({
  session,
  courseId,
  courseName,
  onClose,
  onToast,
}: CourseNotesModalProps) {
  const [notes, setNotes] = useState<CourseNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [newText, setNewText] = useState("");
  const [saving, setSaving] = useState(false);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getCourseNotes(session, courseId);
      setNotes(list);
    } catch (err) {
      onToast(`Gagal memuat catatan: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  }, [session, courseId, onToast]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  async function handleAddNote() {
    if (!newText.trim()) return;
    setSaving(true);
    try {
      await createCourseNote(session, { courseId, text: newText.trim() });
      setNewText("");
      onToast("Catatan pribadi ditambahkan ke Moodle.");
      await loadNotes();
    } catch (err) {
      onToast(`Gagal menyimpan catatan: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5"
      panelClassName="fb-panel flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden bg-white shadow-xl"
    >
        <div className="fb-navbar safe-top flex items-center justify-between gap-2 px-4 py-2.5 text-white">
          <div className="flex min-w-0 items-center gap-2">
            <StickyNote className="h-4 w-4 shrink-0" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold">Catatan Mata Kuliah</h2>
              <p className="truncate text-[10px] text-white/80">{courseName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-white/90 hover:bg-white/15"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 border-b border-[#cfd7e6] bg-[#edf2fa] p-3.5">
          <textarea
            rows={3}
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Tulis catatan pribadi untuk mata kuliah ini..."
            className="w-full rounded border border-[#b4bcc8] bg-white p-2.5 text-xs text-[#1c1e21] outline-none focus:border-[#3b5998]"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving || !newText.trim()}
              onClick={() => void handleAddNote()}
              className="fb-blue-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Tambah Catatan
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5">
          <NotesListBody loading={loading} notes={notes} />
        </div>
    </ModalShell>
  );
}
