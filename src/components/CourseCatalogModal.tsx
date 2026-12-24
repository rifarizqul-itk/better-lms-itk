import { useEffect, useState } from "react";
import { BookPlus, CheckCircle2, KeyRound, Loader2, Search, X } from "lucide-react";
import { ModalShell } from "@/components/MotionPrimitives";
import {
  getCourseCategories,
  getCourseEnrolmentMethods,
  getSelfEnrolInstanceInfo,
  searchCatalogCourses,
  selfEnrolCourse,
} from "@/lib/moodleAcademic";
import type {
  CatalogCourse,
  CourseCategory,
  SelfEnrolInstanceInfo,
  Session,
} from "@/lib/types";
import { stripHtml } from "@/lib/utils";

interface CourseCatalogModalProps {
  session: Session;
  onClose: () => void;
  onEnrolled: () => void;
  onToast: (msg: string) => void;
}

interface ActiveEnrolPrompt {
  course: CatalogCourse;
  instance: SelfEnrolInstanceInfo;
  needsPassword: boolean;
}

function getClosedEnrolReason(status: boolean | string): string | null {
  if (status === true) return null;
  if (typeof status === "string" && status.trim()) return status;
  return "Pendaftaran mandiri saat ini ditutup untuk mata kuliah ini.";
}

function requiresEnrolPassword(enrolpassword?: string | null): boolean {
  return Boolean(enrolpassword && enrolpassword.toLowerCase() !== "false");
}

function SelfEnrolDialog({
  prompt,
  password,
  submitting,
  onChangePassword,
  onConfirm,
  onCancel,
}: {
  prompt: ActiveEnrolPrompt;
  password: string;
  submitting: boolean;
  onChangePassword: (val: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="rounded border border-[#8b9dc3] bg-[#edf2fa] p-3.5 space-y-2.5">
      <div>
        <p className="text-xs font-bold text-[#1a305e]">
          Daftar ke: {prompt.course.fullname}
        </p>
        <p className="text-[0.6875rem] text-[#475569]">
          Metode: {prompt.instance.name || "Self enrolment"}
        </p>
      </div>

      {prompt.needsPassword && (
        <div className="space-y-1">
          <label className="flex items-center gap-1 text-[0.6875rem] font-bold text-[#1a305e]">
            <KeyRound className="h-3.5 w-3.5" />
            Enrollment Key
          </label>
          <input
            type="text"
            value={password}
            onChange={(e) => onChangePassword(e.target.value)}
            placeholder="Masukkan enrollment key..."
            className="w-full rounded border border-[#b4bcc8] bg-white px-2.5 py-1.5 text-xs text-[#1c1e21] outline-none focus:border-[#3b5998]"
          />
        </div>
      )}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="fb-silver-btn px-3 py-1 text-xs"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={submitting || (prompt.needsPassword && !password.trim())}
          onClick={onConfirm}
          className="fb-blue-btn inline-flex items-center gap-1.5 px-3 py-1 text-xs disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5" />
          )}
          Daftar
        </button>
      </div>
    </div>
  );
}

function CatalogCourseRow({
  course,
  checkingId,
  onSelectEnrol,
}: {
  course: CatalogCourse;
  checkingId: number | null;
  onSelectEnrol: (course: CatalogCourse) => void;
}) {
  const teacherNames = (course.contacts ?? []).map((c) => c.fullname).join(", ");
  const summaryText = stripHtml(course.summary).slice(0, 140);

  return (
    <div className="flex items-start justify-between gap-3 px-3.5 py-3 hover:bg-[#f7f9fc]">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-[#1a305e]">{course.fullname}</p>
        <p className="mt-0.5 text-[0.6875rem] text-[#475569]">
          {[course.shortname, course.categoryname].filter(Boolean).join(" · ")}
        </p>
        {teacherNames && (
          <p className="mt-0.5 text-[0.6875rem] text-[#475569]">Dosen: {teacherNames}</p>
        )}
        {summaryText && (
          <p className="mt-1 line-clamp-2 text-[0.6875rem] text-[#475569]">{summaryText}</p>
        )}
      </div>

      <button
        type="button"
        disabled={checkingId === course.id}
        onClick={() => onSelectEnrol(course)}
        className="fb-silver-btn inline-flex shrink-0 items-center gap-1 px-2.5 py-1.5 text-[0.6875rem]"
      >
        {checkingId === course.id ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <BookPlus className="h-3 w-3 text-[#3b5998]" />
        )}
        Daftar
      </button>
    </div>
  );
}

export function CourseCatalogModal({
  session,
  onClose,
  onEnrolled,
  onToast,
}: CourseCatalogModalProps) {
  const [categories, setCategories] = useState<CourseCategory[]>([]);
  const [categoryId, setCategoryId] = useState<number>(0);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CatalogCourse[]>([]);
  const [total, setTotal] = useState(0);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [checkingId, setCheckingId] = useState<number | null>(null);
  const [enrolPrompt, setEnrolPrompt] = useState<ActiveEnrolPrompt | null>(null);
  const [enrolPassword, setEnrolPassword] = useState("");
  const [enrolling, setEnrolling] = useState(false);

  useEffect(() => {
    getCourseCategories(session)
      .then((cats) => setCategories(cats.filter((c) => c.coursecount > 0)))
      .catch(() => setCategories([]));
  }, [session]);

  async function handleSearch() {
    if (!query.trim() && categoryId <= 0) {
      onToast("Masukkan kata kunci matkul atau pilih kategori terlebih dahulu.");
      return;
    }
    setSearching(true);
    setHasSearched(true);
    setEnrolPrompt(null);
    try {
      const res = await searchCatalogCourses(session, {
        query,
        categoryId: categoryId > 0 ? categoryId : undefined,
        page: 0,
        perpage: 25,
      });
      setResults(res.courses);
      setTotal(res.total);
    } catch (err) {
      onToast(
        `Pencarian matkul gagal: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setSearching(false);
    }
  }

  async function handlePrepareEnrol(course: CatalogCourse) {
    setCheckingId(course.id);
    setEnrolPassword("");
    try {
      const methods = await getCourseEnrolmentMethods(session, course.id);
      const selfMethod = methods.find((m) => m.type === "self");
      if (!selfMethod) {
        onToast("Mata kuliah ini tidak membuka pendaftaran mandiri (self-enrollment).");
        return;
      }
      const info = await getSelfEnrolInstanceInfo(session, selfMethod.id);
      const closedReason = getClosedEnrolReason(info.status);
      if (closedReason) {
        onToast(closedReason);
        return;
      }
      setEnrolPrompt({
        course,
        instance: info,
        needsPassword: requiresEnrolPassword(info.enrolpassword),
      });
    } catch (err) {
      onToast(
        `Tidak bisa cek pendaftaran: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setCheckingId(null);
    }
  }

  async function handleConfirmEnrol() {
    if (!enrolPrompt) return;
    setEnrolling(true);
    try {
      const res = await selfEnrolCourse(session, {
        courseId: enrolPrompt.course.id,
        instanceId: enrolPrompt.instance.id,
        password: enrolPassword.trim() || undefined,
      });
      if (!res.status) {
        const msg =
          res.warnings?.map((w) => w.message).join("; ") ||
          "Pendaftaran ditolak. Periksa kembali enrollment key.";
        onToast(msg);
        return;
      }
      onToast(`Berhasil mendaftar ke ${enrolPrompt.course.fullname}!`);
      setEnrolPrompt(null);
      onEnrolled();
      onClose();
    } catch (err) {
      onToast(`Gagal mendaftar: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setEnrolling(false);
    }
  }

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      panelClassName="safe-bottom flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg"
    >
        <div className="fb-navbar flex items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex items-center gap-2 text-white">
            <BookPlus className="h-4 w-4 shrink-0" />
            <h2 className="text-sm font-bold">Cari & Daftar Mata Kuliah</h2>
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

        <div className="fb-search-strip-silver space-y-2 border-b border-[#cfd7e6] px-3.5 py-2.5">
          <div className="flex gap-2">
            <div className="fb-search-pill flex flex-1 items-center gap-2 px-3 py-1.5">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#8995a8]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleSearch();
                }}
                placeholder="Cari mata kuliah atau kode..."
                className="w-full bg-transparent text-xs text-[#1c1e21] placeholder-[#5a677d] outline-none"
              />
            </div>
            <button
              type="button"
              disabled={searching}
              onClick={() => void handleSearch()}
              className="fb-blue-btn px-3.5 py-1.5 text-xs"
            >
              Cari
            </button>
          </div>

          {categories.length > 0 && (
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
              className="w-full rounded border border-[#b4bcc8] bg-white px-2.5 py-1.5 text-xs text-[#1c1e21] outline-none"
            >
              <option value={0}>Semua Kategori / Semester</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({cat.coursecount})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
          {enrolPrompt && (
            <SelfEnrolDialog
              prompt={enrolPrompt}
              password={enrolPassword}
              submitting={enrolling}
              onChangePassword={setEnrolPassword}
              onConfirm={() => void handleConfirmEnrol()}
              onCancel={() => setEnrolPrompt(null)}
            />
          )}

          {searching ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#475569]">
              <Loader2 className="h-4 w-4 animate-spin text-[#3b5998]" />
              Mencari di katalog E-Learning ITK...
            </div>
          ) : !hasSearched ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-xs text-[#475569]">
              <Search className="h-6 w-6 text-[#8b9dc3]" />
              <span>Cari mata kuliah atau pilih kategori</span>
            </div>
          ) : results.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#475569]">
              Tidak ditemukan.
            </p>
          ) : (
            <>
              <p className="text-[0.6875rem] text-[#475569]">
                Menampilkan {results.length} dari {total} hasil
              </p>
              <div className="divide-y divide-[#d8dfea] rounded border border-[#d8dfea] bg-white">
                {results.map((c) => (
                  <CatalogCourseRow
                    key={c.id}
                    course={c}
                    checkingId={checkingId}
                    onSelectEnrol={(course) => void handlePrepareEnrol(course)}
                  />
                ))}
              </div>
            </>
          )}
        </div>
    </ModalShell>
  );
}
