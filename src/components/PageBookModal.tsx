// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, ExternalLink, FileText, X } from "lucide-react";
import { ModalShell } from "@/components/MotionPrimitives";
import { fetchMoodleText } from "@/lib/moodle";
import {
  getCourseBooks,
  getCoursePages,
  logActivityView,
} from "@/lib/moodleModules";
import type {
  BookChapterItem,
  CourseModule,
  ModuleContent,
  Session,
} from "@/lib/types";
import { cn, stripHtml } from "@/lib/utils";
import { MoodleHtml } from "./MoodleHtml";

interface PageBookModalProps {
  session: Session;
  courseId: number;
  mod: CourseModule;
  onClose: () => void;
  onOpenWeb: (url: string) => void;
  onViewed?: () => void;
}

interface RawStructureItem {
  title?: string;
  href?: string;
  level?: number;
  subitems?: RawStructureItem[];
}

function parseChapterId(href: string): number | undefined {
  const match = href.match(/^(\d+)\//);
  return match ? Number(match[1]) : undefined;
}

function flattenBookStructure(
  items: RawStructureItem[],
  out: BookChapterItem[] = []
): BookChapterItem[] {
  for (const item of items) {
    if (item.href) {
      out.push({
        title: item.title || "Bab",
        href: item.href,
        level: item.level ?? 0,
        chapterId: parseChapterId(item.href),
      });
    }
    if (Array.isArray(item.subitems)) {
      flattenBookStructure(item.subitems, out);
    }
  }
  return out;
}

function parseStructureJson(raw?: string): BookChapterItem[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as RawStructureItem[];
    return Array.isArray(parsed) ? flattenBookStructure(parsed) : null;
  } catch {
    return null;
  }
}

function extractBookChapters(contents?: ModuleContent[]): BookChapterItem[] {
  if (!contents || contents.length === 0) return [];
  const structEntry = contents.find(
    (c) => c.type === "content" && c.filename === "structure"
  ) as (ModuleContent & { content?: string }) | undefined;

  const fromStruct = parseStructureJson(structEntry?.content);
  if (fromStruct) return fromStruct;

  return contents
    .filter((c) => c.type === "file" && c.filename.endsWith(".html"))
    .map((c, idx) => {
      const href = `${c.filepath || "/"}${c.filename}`.replace(/^\/+/, "");
      return {
        title: `Bab ${idx + 1}`,
        href,
        level: 0,
        chapterId: parseChapterId(href),
      };
    });
}

function findChapterFileUrl(
  contents: ModuleContent[] | undefined,
  href: string
): string | null {
  if (!contents) return null;
  const normalized = href.replace(/^\/+/, "");
  const match = contents.find((c) => {
    const full = `${c.filepath || "/"}${c.filename}`.replace(/^\/+/, "");
    return full === normalized || c.filename === normalized;
  });
  return match?.fileurl ?? null;
}

async function fetchPageData(
  session: Session,
  courseId: number,
  mod: CourseModule
): Promise<{ html: string; intro?: string; pageId?: number; error?: string }> {
  const pages = await getCoursePages(session, { courseId });
  const found = pages.find((p) => p.coursemodule === mod.id || p.id === mod.instance);
  if (!found) {
    return { html: "", error: "Konten tidak tersedia." };
  }
  return { html: found.content || "", intro: found.intro, pageId: found.id };
}

async function fetchBookIntro(
  session: Session,
  courseId: number,
  mod: CourseModule
): Promise<string | undefined> {
  const books = await getCourseBooks(session, { courseId }).catch(() => []);
  return books.find((b) => b.coursemodule === mod.id)?.intro;
}

function PageBookHeader({
  isBook,
  title,
  subtitle,
  onClose,
}: {
  isBook: boolean;
  title: string;
  subtitle: string;
  onClose: () => void;
}) {
  return (
    <div className="fb-navbar flex items-start justify-between gap-3 px-4 py-3 text-white">
      <div className="flex min-w-0 items-center gap-2.5">
        {isBook ? (
          <BookOpen className="h-4 w-4 shrink-0 text-blue-100" />
        ) : (
          <FileText className="h-4 w-4 shrink-0 text-blue-100" />
        )}
        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold text-white drop-shadow-[0_-1px_0_rgba(0,0,0,0.5)]">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[0.6875rem] text-blue-100">{subtitle}</p>
          )}
        </div>
      </div>
      <button type="button" onClick={onClose} className="fb-nav-btn inline-flex shrink-0 items-center justify-center p-1" title="Tutup" aria-label="Tutup">
        <X className="h-3.5 w-3.5 shrink-0" />
      </button>
    </div>
  );
}

function PageBookFooter({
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

function BookTocBar({
  chapters,
  activeIdx,
  onSelect,
}: {
  chapters: BookChapterItem[];
  activeIdx: number;
  onSelect: (idx: number) => void;
}) {
  if (chapters.length <= 1) return null;
  return (
    <div className="rounded-md border border-[#c5cedd] bg-white p-2.5">
      <p className="mb-1.5 text-[0.625rem] font-extrabold tracking-wide text-[#3b5998] uppercase">
        Daftar Isi
      </p>
      <div className="flex flex-wrap gap-1.5">
        {chapters.map((ch, idx) => (
          <button
            key={`${ch.href}_${idx}`}
            type="button"
            onClick={() => onSelect(idx)}
            className={cn(
              "rounded border px-2.5 py-1 text-left text-xs font-bold transition",
              idx === activeIdx
                ? "border-[#29447e] bg-[#3b5998] text-white"
                : "border-[#cbd5e1] bg-[#edeff4] text-[#1d3566] hover:bg-[#e1e6f0]"
            )}
          >
            {idx + 1}. {ch.title}
          </button>
        ))}
      </div>
    </div>
  );
}

function BookChapterPager({
  activeIdx,
  total,
  onChange,
}: {
  activeIdx: number;
  total: number;
  onChange: (next: number) => void;
}) {
  if (total <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-2">
      <button
        type="button"
        disabled={activeIdx <= 0}
        onClick={() => onChange(Math.max(0, activeIdx - 1))}
        className="fb-silver-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs disabled:opacity-40"
      >
        <ChevronLeft className="h-3.5 w-3.5" />
        Sebelumnya
      </button>
      <button
        type="button"
        disabled={activeIdx >= total - 1}
        onClick={() => onChange(Math.min(total - 1, activeIdx + 1))}
        className="fb-silver-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs disabled:opacity-40"
      >
        Berikutnya
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function PageBookContentBox({
  session,
  contentBaseUrl,
  loading,
  error,
  htmlContent,
  onOpenWeb,
}: {
  session: Session;
  contentBaseUrl?: string;
  loading: boolean;
  error: string | null;
  htmlContent: string;
  onOpenWeb: (url: string) => void;
}) {
  if (loading) {
    return (
      <div className="space-y-2.5 py-4">
        <div className="h-4 w-3/4 animate-pulse rounded bg-[#edeff4]" />
        <div className="h-4 w-full animate-pulse rounded bg-[#edeff4]" />
        <div className="h-4 w-5/6 animate-pulse rounded bg-[#edeff4]" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="rounded border border-[#e0a8a8] bg-[#fff5f5] p-3 text-xs font-bold text-[#a62424]">
        {error}
      </div>
    );
  }
  if (!htmlContent.trim()) {
    return <p className="text-xs text-[#475569]">Konten kosong.</p>;
  }
  return (
    <MoodleHtml
      html={htmlContent}
      baseUrl={contentBaseUrl || session.baseUrl}
      token={session.token}
      onOpenWeb={onOpenWeb}
    />
  );
}

function buildModalSubtitle(
  isBook: boolean,
  activeIdx: number,
  chapters: BookChapterItem[]
): string {
  if (!isBook) return "";
  const current = chapters[activeIdx];
  return current
    ? `Bab ${activeIdx + 1} dari ${chapters.length}: ${current.title}`
    : "Buku Materi";
}

async function loadBookChapterText(spec: {
  session: Session;
  mod: CourseModule;
  chapter: BookChapterItem;
  fileUrl: string;
  onViewed?: () => void;
}): Promise<string> {
  const text = await fetchMoodleText(spec.session, spec.fileUrl);
  if (spec.mod.instance) {
    void logActivityView(spec.session, {
      kind: "book",
      bookId: spec.mod.instance,
      chapterId: spec.chapter.chapterId,
    }).then(() => spec.onViewed?.());
  }
  return text;
}

function useBookIntroEffect(spec: {
  session: Session;
  courseId: number;
  mod: CourseModule;
  isBook: boolean;
  onIntro: (html: string) => void;
}) {
  useEffect(() => {
    if (!spec.isBook) return;
    let active = true;
    void fetchBookIntro(spec.session, spec.courseId, spec.mod).then((intro) => {
      if (active && intro) spec.onIntro(intro);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.courseId, spec.mod.id, spec.isBook]);
}

function applyPageDataResult(
  res: Awaited<ReturnType<typeof fetchPageData>>,
  spec: {
    session: Session;
    onViewed?: () => void;
    setHtmlContent: (v: string) => void;
    setIntroHtml: (v: string) => void;
    setError: (v: string | null) => void;
  }
) {
  spec.setHtmlContent(res.html);
  if (res.intro) spec.setIntroHtml(res.intro);
  if (res.error) spec.setError(res.error);
  if (res.pageId) {
    void logActivityView(spec.session, { kind: "page", pageId: res.pageId }).then(() =>
      spec.onViewed?.()
    );
  }
}

function usePageDataEffect(spec: {
  session: Session;
  courseId: number;
  mod: CourseModule;
  isBook: boolean;
  onViewed?: () => void;
  setHtmlContent: (v: string) => void;
  setIntroHtml: (v: string) => void;
  setError: (v: string | null) => void;
  setLoading: (v: boolean) => void;
}) {
  useEffect(() => {
    if (spec.isBook) return;
    let active = true;
    spec.setLoading(true);
    spec.setError(null);
    void fetchPageData(spec.session, spec.courseId, spec.mod)
      .then((res) => {
        if (active) applyPageDataResult(res, spec);
      })
      .catch((err) => {
        if (active) spec.setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (active) spec.setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.courseId, spec.mod.id, spec.isBook]);
}

function resolveChapterSource(
  chapters: BookChapterItem[],
  activeChapterIdx: number,
  contents?: CourseModule["contents"]
): { chapter: BookChapterItem; fileUrl: string } | null {
  const chapter = chapters[activeChapterIdx];
  const fileUrl = chapter ? findChapterFileUrl(contents, chapter.href) : null;
  return chapter && fileUrl ? { chapter, fileUrl } : null;
}

function useBookChapterEffect(spec: {
  session: Session;
  mod: CourseModule;
  isBook: boolean;
  chapters: BookChapterItem[];
  activeChapterIdx: number;
  onViewed?: () => void;
  setHtmlContent: (v: string) => void;
  setError: (v: string | null) => void;
  setLoading: (v: boolean) => void;
}) {
  useEffect(() => {
    if (!spec.isBook) return;
    let active = true;
    const source = resolveChapterSource(spec.chapters, spec.activeChapterIdx, spec.mod.contents);
    if (!source) {
      spec.setError("Bab ini hanya tersedia di Web.");
      spec.setLoading(false);
      return;
    }
    spec.setLoading(true);
    spec.setError(null);
    void loadBookChapterText({
      session: spec.session,
      mod: spec.mod,
      chapter: source.chapter,
      fileUrl: source.fileUrl,
      onViewed: spec.onViewed,
    })
      .then((text) => {
        if (active) spec.setHtmlContent(text);
      })
      .catch((err) => {
        if (active) spec.setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (active) spec.setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.isBook, spec.activeChapterIdx, spec.chapters]);
}

function usePageBookContent(spec: {
  session: Session;
  courseId: number;
  mod: CourseModule;
  isBook: boolean;
  chapters: BookChapterItem[];
  activeChapterIdx: number;
  onViewed?: () => void;
}) {
  const [htmlContent, setHtmlContent] = useState("");
  const [introHtml, setIntroHtml] = useState(spec.mod.description ?? "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useBookIntroEffect({ ...spec, onIntro: setIntroHtml });
  usePageDataEffect({ ...spec, setHtmlContent, setIntroHtml, setError, setLoading });
  useBookChapterEffect({ ...spec, setHtmlContent, setError, setLoading });

  return { htmlContent, introHtml, loading, error };
}

function PageBookIntroBox({
  introHtml,
  session,
  onOpenWeb,
}: {
  introHtml: string;
  session: Session;
  onOpenWeb: (url: string) => void;
}) {
  if (!introHtml || !stripHtml(introHtml)) return null;
  return (
    <div className="rounded-md border border-[#d8dfea] bg-[#edeff4]/60 p-3 text-xs">
      <MoodleHtml
        html={introHtml}
        baseUrl={session.baseUrl}
        token={session.token}
        onOpenWeb={onOpenWeb}
      />
    </div>
  );
}

export function PageBookModal({
  session,
  courseId,
  mod,
  onClose,
  onOpenWeb,
  onViewed,
}: PageBookModalProps) {
  const isBook = mod.modname === "book";
  const chapters = useMemo(
    () => (isBook ? extractBookChapters(mod.contents) : []),
    [isBook, mod.contents]
  );
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const { htmlContent, introHtml, loading, error } = usePageBookContent({
    session,
    courseId,
    mod,
    isBook,
    chapters,
    activeChapterIdx,
    onViewed,
  });

  const activeChapterSource = useMemo(
    () => (isBook ? resolveChapterSource(chapters, activeChapterIdx, mod.contents) : null),
    [isBook, chapters, activeChapterIdx, mod.contents]
  );

  const fallbackWebUrl =
    mod.url || `${session.baseUrl}/mod/${mod.modname}/view.php?id=${mod.id}`;

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="safe-top fixed inset-0 z-50 flex items-end justify-center bg-[#1a253b]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      panelClassName="safe-bottom flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-lg border border-[#1d315c] bg-white text-[#1c1e21] shadow-2xl sm:rounded-lg"
    >
        <PageBookHeader
          isBook={isBook}
          title={mod.name}
          subtitle={buildModalSubtitle(isBook, activeChapterIdx, chapters)}
          onClose={onClose}
        />

        <div className="flex-1 space-y-3 overflow-y-auto overscroll-y-contain bg-[#f7f9fc] px-5 py-4">
          {isBook && (
            <BookTocBar
              chapters={chapters}
              activeIdx={activeChapterIdx}
              onSelect={setActiveChapterIdx}
            />
          )}

          <PageBookIntroBox introHtml={introHtml} session={session} onOpenWeb={onOpenWeb} />

          <div className="rounded-md border border-[#c5cedd] bg-white p-4 text-xs sm:text-sm">
            <PageBookContentBox
              session={session}
              contentBaseUrl={activeChapterSource?.fileUrl}
              loading={loading}
              error={error}
              htmlContent={htmlContent}
              onOpenWeb={onOpenWeb}
            />
          </div>

          {isBook && (
            <BookChapterPager
              activeIdx={activeChapterIdx}
              total={chapters.length}
              onChange={setActiveChapterIdx}
            />
          )}
        </div>

        <PageBookFooter
          fallbackWebUrl={fallbackWebUrl}
          onOpenWeb={onOpenWeb}
          onClose={onClose}
        />
    </ModalShell>
  );
}
