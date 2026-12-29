// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useState } from "react";
import { ModalShell } from "@/components/MotionPrimitives";
import { useBackHandler } from "@/lib/backNavigation";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  ExternalLink,
  Eye,
  HelpCircle,
  Loader2,
  X,
} from "lucide-react";
import {
  getCourseQuizzes,
  getQuizAccessInfo,
  getQuizAttemptReview,
  getQuizBestGrade,
  getQuizUserAttempts,
} from "@/lib/moodleAcademic";
import type {
  CourseModule,
  CourseQuiz,
  QuizAccessInfo,
  QuizAttempt,
  QuizAttemptReview,
  Session,
} from "@/lib/types";
import { formatQuizReviewStatus } from "@/lib/moodleLabels";
import { formatDateTime } from "@/lib/utils";
import { MoodleHtml } from "./MoodleHtml";

interface QuizModalProps {
  session: Session;
  courseId: number;
  mod: CourseModule;
  onClose: () => void;
  onOpenWeb: (url: string) => void;
  onToast: (msg: string) => void;
}

function formatDurationSeconds(sec?: number): string {
  if (!sec || sec <= 0) return "Tidak dibatasi";
  const mins = Math.round(sec / 60);
  if (mins < 60) return `${mins} menit`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h} jam ${m} menit` : `${h} jam`;
}

function formatAttemptState(state: string): string {
  const map: Record<string, string> = {
    finished: "Selesai",
    inprogress: "Sedang dikerjakan",
    overdue: "Terlambat",
    abandoned: "Tidak diselesaikan",
  };
  return map[state] ?? state;
}

function QuizScheduleGrid({
  quiz,
  bestGrade,
}: {
  quiz: CourseQuiz;
  bestGrade: { hasgrade: boolean; grade?: number } | null;
}) {
  const maxAttempts =
    quiz.attempts && quiz.attempts > 0 ? `${quiz.attempts}x` : "Tak terbatas";
  const gradeLabel =
    bestGrade?.hasgrade && bestGrade.grade !== undefined
      ? `${bestGrade.grade}${quiz.grade ? ` / ${quiz.grade}` : ""}`
      : "Belum dinilai";

  const items = [
    { label: "Dibuka", value: quiz.timeopen ? formatDateTime(quiz.timeopen) : "Kapan saja" },
    { label: "Ditutup", value: quiz.timeclose ? formatDateTime(quiz.timeclose) : "Tidak dibatasi" },
    { label: "Durasi", value: formatDurationSeconds(quiz.timelimit) },
    { label: "Batas Percobaan", value: maxAttempts },
  ];

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-2">
        {items.map((it) => (
          <div
            key={it.label}
            className="rounded border border-[#d8dfea] bg-[#f7f9fc] px-3 py-2"
          >
            <p className="text-[0.625rem] font-bold uppercase text-[#475569]">{it.label}</p>
            <p className="mt-0.5 text-xs font-bold text-[#1c1e21]">{it.value}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between rounded border border-[#c3cde0] bg-[#edf2fa] px-3 py-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-[#1a305e]">
          <Award className="h-4 w-4 text-[#3b5998]" />
          Nilai Terbaik
        </span>
        <span className="text-sm font-extrabold text-[#1a305e]">{gradeLabel}</span>
      </div>
    </div>
  );
}

function QuizAttemptReviewPanel({
  review,
  session,
  onBack,
  onOpenWeb,
}: {
  review: QuizAttemptReview;
  session: Session;
  onBack: () => void;
  onOpenWeb: (url: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded border border-[#c3cde0] bg-[#f4f6fa] px-3 py-2">
        <div>
          <p className="text-xs font-bold text-[#1a305e]">
            Review Percobaan #{review.attempt?.attempt ?? "-"}
          </p>
          {review.grade !== undefined && review.grade !== null && review.grade !== "" && (
            <p className="text-[0.6875rem] text-[#475569]">Nilai: {review.grade}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onBack}
          className="fb-silver-btn inline-flex shrink-0 items-center justify-center gap-1 px-2.5 py-1 text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
          Ringkasan
        </button>
      </div>

      {review.questions.length === 0 ? (
        <p className="rounded border border-[#d8dfea] bg-white p-4 text-center text-xs text-[#475569]">
          Review soal tidak diaktifkan.
        </p>
      ) : (
        <div className="space-y-2.5">
          {review.questions.map((q) => (
            <div
              key={q.slot}
              className="rounded border border-[#d8dfea] bg-white p-3"
            >
              <div className="mb-2 flex items-center justify-between border-b border-[#eceff5] pb-1.5 text-[0.6875rem]">
                <span className="font-bold text-[#1a305e]">Soal #{q.slot}</span>
                <span className="text-[#475569]">
                  {[
                    formatQuizReviewStatus(q.status),
                    q.mark !== undefined ? `Skor: ${q.mark}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              <MoodleHtml
                html={q.html}
                baseUrl={session.baseUrl}
                token={session.token}
                onOpenWeb={onOpenWeb}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function QuizAttemptsSection({
  attempts,
  quiz,
  canReview,
  reviewLoadingId,
  onOpenReview,
}: {
  attempts: QuizAttempt[];
  quiz: CourseQuiz;
  canReview: boolean;
  reviewLoadingId: number | null;
  onOpenReview: (attemptId: number) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-bold text-[#1a305e]">
        Riwayat Percobaan ({attempts.length})
      </p>
      {attempts.length === 0 ? (
        <p className="rounded border border-[#d8dfea] bg-[#f9fafc] p-3 text-xs text-[#475569]">
          Belum ada percobaan.
        </p>
      ) : (
        <div className="divide-y divide-[#d8dfea] rounded border border-[#d8dfea] bg-white">
          {attempts.map((att) => (
            <QuizAttemptRow
              key={att.id}
              att={att}
              quiz={quiz}
              canReview={canReview}
              reviewLoadingId={reviewLoadingId}
              onOpenReview={onOpenReview}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function QuizAttemptRow({
  att,
  quiz,
  canReview,
  reviewLoadingId,
  onOpenReview,
}: {
  att: QuizAttempt;
  quiz: CourseQuiz;
  canReview: boolean;
  reviewLoadingId: number | null;
  onOpenReview: (attemptId: number) => void;
}) {
  const score =
    att.sumgrades !== null && att.sumgrades !== undefined
      ? `${att.sumgrades}${quiz.sumgrades ? ` / ${quiz.sumgrades}` : ""}`
      : "-";

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs">
      <div>
        <p className="font-bold text-[#1c1e21]">
          Percobaan #{att.attempt} · {formatAttemptState(att.state)}
        </p>
        <p className="text-[0.6875rem] text-[#475569]">
          Mulai: {formatDateTime(att.timestart)}
          {att.timefinish > 0 ? ` · Selesai: ${formatDateTime(att.timefinish)}` : ""}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="rounded border border-[#d0d8e8] bg-[#f4f6fa] px-2 py-0.5 text-[0.6875rem] font-bold text-[#1a305e]">
          Skor: {score}
        </span>
        {canReview && att.state === "finished" && (
          <button
            type="button"
            disabled={reviewLoadingId === att.id}
            onClick={() => onOpenReview(att.id)}
            className="fb-silver-btn inline-flex items-center gap-1 px-2 py-1 text-[0.6875rem]"
          >
            {reviewLoadingId === att.id ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Eye className="h-3 w-3" />
            )}
            Review
          </button>
        )}
      </div>
    </div>
  );
}

async function fetchQuizBundle(
  session: Session,
  query: { courseId: number; mod: CourseModule }
) {
  const list = await getCourseQuizzes(session, query.courseId);
  const quiz = list.find(
    (q) => q.coursemodule === query.mod.id || (query.mod.instance && q.id === query.mod.instance)
  );
  if (!quiz) throw new Error("Detail kuis tidak ditemukan di server.");
  const [attempts, bestGrade, accessInfo] = await Promise.all([
    getQuizUserAttempts(session, { quizId: quiz.id }).catch(() => []),
    getQuizBestGrade(session, quiz.id).catch(() => null),
    getQuizAccessInfo(session, quiz.id).catch(() => null),
  ]);
  return { quiz, attempts, bestGrade, accessInfo };
}

function QuizAccessStatus({
  accessInfo,
}: {
  accessInfo: QuizAccessInfo | null;
}) {
  const preventReasons = accessInfo?.preventaccessreasons ?? [];
  if (preventReasons.length > 0) {
    return (
      <div className="rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
        <p className="mb-1 flex items-center gap-1.5 font-bold">
          <AlertCircle className="h-3.5 w-3.5" />
          Catatan Akses Kuis
        </p>
        <ul className="list-disc space-y-0.5 pl-4">
          {preventReasons.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      </div>
    );
  }
  return null;
}

function QuizModalHeader({
  title,
  onClose,
}: {
  title: string;
  onClose: () => void;
}) {
  return (
    <div className="fb-navbar flex items-center justify-between gap-2 px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-2 text-white">
        <HelpCircle className="h-4 w-4 shrink-0" />
        <h2 className="truncate text-sm font-bold">{title}</h2>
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
  );
}

function QuizModalFooter({
  url,
  webActionLabel,
  onClose,
  onOpenWeb,
}: {
  url?: string;
  webActionLabel: string;
  onClose: () => void;
  onOpenWeb: (url: string) => void;
}) {
  return (
    <div className="flex items-center justify-end gap-2 border-t border-[#d8dfea] bg-[#f4f6fa] px-4 py-2.5">
      <button type="button" onClick={onClose} className="fb-silver-btn px-3 py-1.5 text-xs">
        Tutup
      </button>
      {url && (
        <button
          type="button"
          onClick={() => onOpenWeb(url)}
          title="Kuis dikerjakan di browser demi keamanan timer"
          className="fb-blue-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          {webActionLabel}
        </button>
      )}
    </div>
  );
}

function QuizModalBody({
  session,
  loading,
  error,
  review,
  quiz,
  bestGrade,
  accessInfo,
  attempts,
  reviewLoadingId,
  onClearReview,
  onOpenReview,
  onOpenWeb,
}: {
  session: Session;
  loading: boolean;
  error: string | null;
  review: QuizAttemptReview | null;
  quiz: CourseQuiz | null;
  bestGrade: { hasgrade: boolean; grade?: number } | null;
  accessInfo: QuizAccessInfo | null;
  attempts: QuizAttempt[];
  reviewLoadingId: number | null;
  onClearReview: () => void;
  onOpenReview: (attemptId: number) => void;
  onOpenWeb: (url: string) => void;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#475569]">
        <Loader2 className="h-4 w-4 animate-spin text-[#3b5998]" />
        Memuat informasi kuis...
      </div>
    );
  }
  if (error) {
    return (
      <div className="rounded border border-red-200 bg-red-50 p-3 text-xs text-red-700">
        {error}
      </div>
    );
  }
  if (review) {
    return (
      <QuizAttemptReviewPanel
        review={review}
        session={session}
        onBack={onClearReview}
        onOpenWeb={onOpenWeb}
      />
    );
  }
  if (!quiz) return null;
  return (
    <>
      <QuizScheduleGrid quiz={quiz} bestGrade={bestGrade} />
      {quiz.intro && (
        <div className="rounded border border-[#d8dfea] bg-[#f9fafc] p-3 text-xs">
          <MoodleHtml
            html={quiz.intro}
            baseUrl={session.baseUrl}
            token={session.token}
            onOpenWeb={onOpenWeb}
          />
        </div>
      )}
      <QuizAccessStatus accessInfo={accessInfo} />
      <QuizAttemptsSection
        attempts={attempts}
        quiz={quiz}
        canReview={accessInfo?.canreviewmyattempts !== false}
        reviewLoadingId={reviewLoadingId}
        onOpenReview={onOpenReview}
      />
    </>
  );
}

export function QuizModal({
  session,
  courseId,
  mod,
  onClose,
  onOpenWeb,
  onToast,
}: QuizModalProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<CourseQuiz | null>(null);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [bestGrade, setBestGrade] = useState<{ hasgrade: boolean; grade?: number } | null>(null);
  const [accessInfo, setAccessInfo] = useState<QuizAccessInfo | null>(null);
  const [review, setReview] = useState<QuizAttemptReview | null>(null);
  const [reviewLoadingId, setReviewLoadingId] = useState<number | null>(null);

  useBackHandler({
    enabled: Boolean(review),
    onBack: () => setReview(null),
  });

  useEffect(() => {
    let cancelled = false;
    async function loadQuiz() {
      setLoading(true);
      setError(null);
      try {
        const bundle = await fetchQuizBundle(session, { courseId, mod });
        if (cancelled) return;
        setQuiz(bundle.quiz);
        setAttempts(bundle.attempts);
        setBestGrade(bundle.bestGrade);
        setAccessInfo(bundle.accessInfo);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadQuiz();
    return () => {
      cancelled = true;
    };
  }, [session, courseId, mod]);

  async function handleOpenReview(attemptId: number) {
    setReviewLoadingId(attemptId);
    try {
      const data = await getQuizAttemptReview(session, attemptId);
      setReview(data);
    } catch (err) {
      onToast(
        `Review kuis tidak tersedia: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setReviewLoadingId(null);
    }
  }

  const hasInProgress = attempts.some((a) => a.state === "inprogress");
  const webActionLabel = hasInProgress ? "Lanjutkan di Web" : "Kerjakan di Web";

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      panelClassName="safe-bottom flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg"
    >
        <QuizModalHeader title={mod.name} onClose={onClose} />
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-y-contain p-4">
          <QuizModalBody
            session={session}
            loading={loading}
            error={error}
            review={review}
            quiz={quiz}
            bestGrade={bestGrade}
            accessInfo={accessInfo}
            attempts={attempts}
            reviewLoadingId={reviewLoadingId}
            onClearReview={() => setReview(null)}
            onOpenReview={(id) => void handleOpenReview(id)}
            onOpenWeb={onOpenWeb}
          />
        </div>
        <QuizModalFooter
          url={mod.url}
          webActionLabel={webActionLabel}
          onClose={onClose}
          onOpenWeb={onOpenWeb}
        />
    </ModalShell>
  );
}
