import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe,
  HelpCircle,
  MessageSquare,
  Search,
  Video,
} from "lucide-react";
import { useSmartCache } from "@/hooks/useSmartCache";
import {
  downloadAndOpenFile,
  getCourseAssignments,
  getCourseContents,
  toggleManualCompletion,
} from "@/lib/moodle";
import type {
  Assignment,
  Course,
  CourseModule,
  CourseSection,
  Session,
} from "@/lib/types";
import { cn, formatBytes, stripHtml } from "@/lib/utils";
import { AssignmentModal } from "./AssignmentModal";

interface CourseDetailViewProps {
  session: Session;
  course: Course;
  defaultCollapsed?: boolean;
  onOpenWeb: (url: string) => void;
  onToast: (msg: string) => void;
}

function getModuleIcon(modname: string) {
  switch (modname) {
    case "assign":
      return ClipboardCheck;
    case "resource":
    case "page":
    case "book":
      return FileText;
    case "folder":
      return FolderOpen;
    case "url":
      return Globe;
    case "forum":
      return MessageSquare;
    case "quiz":
      return HelpCircle;
    case "msteams":
    case "zoom":
    case "bigbluebuttonbn":
      return Video;
    default:
      return ExternalLink;
  }
}

export function CourseDetailView({
  session,
  course,
  defaultCollapsed = false,
  onOpenWeb,
  onToast,
}: CourseDetailViewProps) {
  const {
    data: sections,
    loading,
    refresh,
    setLocalData,
  } = useSmartCache<CourseSection[]>(
    `course_contents:${session.userid}:${course.id}`,
    () => getCourseContents(session, course.id),
    [session.userid, course.id]
  );

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [activeAssign, setActiveAssign] = useState<{
    assign: Assignment;
    url?: string;
  } | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [collapsedIds, setCollapsedIds] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setSearchQuery("");
    getCourseAssignments(session, course.id)
      .then(setAssignments)
      .catch(() => setAssignments([]));
  }, [session, course.id]);

  useEffect(() => {
    if (!sections || sections.length === 0) return;
    if (defaultCollapsed) {
      const next: Record<number, boolean> = {};
      sections.forEach((s, idx) => {
        if (idx > 0) next[s.id] = true;
      });
      setCollapsedIds(next);
    } else {
      setCollapsedIds({});
    }
  }, [course.id, defaultCollapsed, sections?.length]);

  const visibleSections = useMemo(() => {
    const raw = (sections ?? []).filter(
      (s) => s.modules.length > 0 || (s.summary && stripHtml(s.summary))
    );
    const q = searchQuery.trim().toLowerCase();
    if (!q) return raw;

    return raw
      .map((sec) => {
        const secMatch =
          sec.name.toLowerCase().includes(q) ||
          stripHtml(sec.summary).toLowerCase().includes(q);
        const matchedMods = sec.modules.filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.modname.toLowerCase().includes(q) ||
            stripHtml(m.description).toLowerCase().includes(q)
        );
        if (secMatch) return sec;
        if (matchedMods.length > 0) return { ...sec, modules: matchedMods };
        return null;
      })
      .filter((s): s is CourseSection => s !== null);
  }, [sections, searchQuery]);

  const allCollapsed =
    visibleSections.length > 0 &&
    visibleSections.every((s) => Boolean(collapsedIds[s.id]));

  function toggleSection(id: number) {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handleToggleAllSections() {
    if (allCollapsed) {
      setCollapsedIds({});
    } else {
      const next: Record<number, boolean> = {};
      for (const s of visibleSections) next[s.id] = true;
      setCollapsedIds(next);
    }
  }

  async function handleToggleCompletion(mod: CourseModule) {
    const isCompleted = (mod.completiondata?.state ?? 0) > 0;
    const nextState = !isCompleted;

    setLocalData((prev) =>
      prev
        ? prev.map((sec) => ({
            ...sec,
            modules: sec.modules.map((m) =>
              m.id === mod.id
                ? {
                    ...m,
                    completiondata: {
                      ...(m.completiondata ?? { state: 0 }),
                      state: nextState ? 1 : 0,
                    },
                  }
                : m
            ),
          }))
        : prev
    );

    try {
      await toggleManualCompletion(session, mod.id, nextState);
    } catch (err) {
      onToast(
        `Gagal ubah status selesai: ${err instanceof Error ? err.message : String(err)}`
      );
      void refresh();
    }
  }

  async function handleModuleAction(mod: CourseModule) {
    if (mod.modname === "assign") {
      const found = assignments.find(
        (a) => a.cmid === mod.id || (mod.instance && a.id === mod.instance)
      );
      if (found) {
        setActiveAssign({ assign: found, url: mod.url });
        return;
      }
    }

    if (mod.modname === "resource" && mod.contents && mod.contents.length > 0) {
      const file = mod.contents[0];
      const key = `c${course.id}_m${mod.id}_${file.filename}`;
      setDownloadingKey(key);
      try {
        await downloadAndOpenFile(session, file.fileurl, key);
      } catch (err) {
        onToast(`Gagal buka file: ${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setDownloadingKey(null);
      }
      return;
    }

    if (mod.modname === "url" && mod.contents?.[0]?.fileurl) {
      onOpenWeb(mod.contents[0].fileurl);
      return;
    }

    if (mod.url) {
      onOpenWeb(mod.url);
    }
  }

  const progress = Math.round(course.progress ?? 0);

  return (
    <div className="space-y-4">
      {/* Classic Course Header Panel */}
      <div className="fb-panel overflow-hidden">
        <div className="px-4 py-3.5">
          <div className="min-w-0">
            <span className="rounded border border-[#d0d8e8] bg-[#edeff4] px-2 py-0.5 text-[10px] font-bold text-[#3b5998]">
              {course.coursecategory || course.shortname}
            </span>
            <h1 className="fb-link mt-1.5 text-lg font-bold leading-snug">
              {course.fullname}
            </h1>
            <div className="mt-2 flex max-w-xs items-center gap-2">
              <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#b4bcc8] bg-[#e5eaf1]">
                <div
                  className="h-full bg-gradient-to-b from-[#6f87b7] to-[#3b5998]"
                  style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                />
              </div>
              <span className="text-[11px] font-bold text-[#3b5998]">{progress}%</span>
            </div>
          </div>
        </div>

        {/* Silver Search + Collapse/Expand All Bar */}
        <div className="fb-search-strip-silver flex flex-wrap items-center gap-2 border-t border-[#cfd7e6] px-3.5 py-2">
          <div className="fb-search-pill flex min-w-[200px] flex-1 items-center gap-2 px-3 py-1.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#8995a8]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari materi, PDF, tugas, atau pertemuan..."
              className="w-full bg-transparent text-xs text-[#1c1e21] placeholder-[#5a677d] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleToggleAllSections}
            className="fb-silver-btn shrink-0 px-3 py-1.5 text-xs"
          >
            {allCollapsed ? "Buka Semua" : "Tutup Semua"}
          </button>
        </div>
      </div>

      {/* Chronological Collapsible Sections */}
      {loading && !sections ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-md bg-white/80" />
          ))}
        </div>
      ) : visibleSections.length === 0 ? (
        <div className="fb-panel p-8 text-center text-xs text-[#475569]">
          {searchQuery
            ? `Tidak ada materi yang cocok dengan "${searchQuery}".`
            : "Belum ada materi di mata kuliah ini."}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleSections.map((sec) => {
            const isCollapsed = !searchQuery && Boolean(collapsedIds[sec.id]);
            const nonLabelCount = sec.modules.filter((m) => m.modname !== "label").length;

            return (
              <section key={sec.id} className="fb-panel overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleSection(sec.id)}
                  className="fb-section-header flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    {isCollapsed ? (
                      <ChevronRight className="h-4 w-4 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate">{sec.name || `Topik ${sec.section}`}</span>
                  </span>
                  <span className="shrink-0 rounded border border-[#96a9c9] bg-white/70 px-1.5 py-0.5 text-[10px] font-bold text-[#1d3566]">
                    {nonLabelCount} item
                  </span>
                </button>

                {!isCollapsed && (
                  <>
                    {sec.summary && stripHtml(sec.summary) && (
                      <div className="border-b border-[#d8dfea] bg-[#f7f8fb] px-4 py-2 text-xs text-[#555]">
                        {stripHtml(sec.summary)}
                      </div>
                    )}

                    <div className="divide-y divide-[#d8dfea]">
                      {sec.modules.map((mod) => {
                        if (mod.modname === "label") {
                          const text = stripHtml(mod.description);
                          if (!text) return null;
                          return (
                            <div
                              key={mod.id}
                              className="bg-[#f9fafc] px-4 py-2 text-xs whitespace-pre-line text-[#556075]"
                            >
                              {text}
                            </div>
                          );
                        }

                        const Icon = getModuleIcon(mod.modname);
                        const file = mod.contents?.[0];
                        const fileKey = file ? `c${course.id}_m${mod.id}_${file.filename}` : "";
                        const isDownloading = downloadingKey === fileKey;
                        const isDone = (mod.completiondata?.state ?? 0) > 0;
                        const canManualCheck =
                          mod.completion === 1 ||
                          (mod.completiondata && mod.completiondata.isautomatic === false);
                        const webOnlyBadge =
                          mod.modname === "quiz" ||
                          mod.modname === "attendance" ||
                          mod.modname === "publication";

                        return (
                          <div
                            key={mod.id}
                            className="flex items-center justify-between gap-3 px-4 py-2.5 transition hover:bg-[#f7f9fc]"
                          >
                            <button
                              type="button"
                              onClick={() => void handleModuleAction(mod)}
                              className="flex min-w-0 flex-1 items-center gap-3 text-left"
                            >
                              <div
                                className={cn(
                                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] border",
                                  mod.modname === "assign"
                                    ? "border-[#b59c5c] bg-gradient-to-b from-[#fff7cc] to-[#f0da8a] text-[#6b5620]"
                                    : "border-[#b4bcc8] bg-gradient-to-b from-[#ffffff] to-[#e4e8ef] text-[#3b5998]"
                                )}
                              >
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="fb-link truncate text-sm font-bold hover:underline">
                                  {mod.name}
                                </p>
                                <p className="text-[11px] text-[#475569]">
                                  <span className="capitalize">{mod.modname}</span>
                                  {file && file.filesize > 0 && ` · ${formatBytes(file.filesize)}`}
                                  {isDownloading && " · Mengunduh..."}
                                </p>
                              </div>
                            </button>

                            <div className="flex shrink-0 items-center gap-2">
                              {mod.modname === "resource" && file && (
                                <button
                                  type="button"
                                  onClick={() => void handleModuleAction(mod)}
                                  title="Unduh & Buka Offline"
                                  className="fb-silver-btn p-1.5"
                                >
                                  <Download className="h-3.5 w-3.5 text-[#3b5998]" />
                                </button>
                              )}
                              {webOnlyBadge && (
                                <span className="rounded border border-[#c3cde0] bg-[#edeff4] px-1.5 py-0.5 text-[10px] font-bold text-[#3b5998]">
                                  Web
                                </span>
                              )}
                              {canManualCheck && (
                                <button
                                  type="button"
                                  onClick={() => void handleToggleCompletion(mod)}
                                  title={isDone ? "Tandai belum selesai" : "Tandai selesai"}
                                  className="p-1 text-[#9aa8c2] hover:text-emerald-600"
                                >
                                  {isDone ? (
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                  ) : (
                                    <Circle className="h-4 w-4" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </section>
            );
          })}
        </div>
      )}

      {activeAssign && (
        <AssignmentModal
          session={session}
          assignment={activeAssign.assign}
          moduleUrl={activeAssign.url}
          onClose={() => setActiveAssign(null)}
          onOpenWeb={onOpenWeb}
          onToast={onToast}
        />
      )}
    </div>
  );
}
