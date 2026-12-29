// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "motion/react";
import {
  BookOpen,
  ChevronsDownUp,
  ChevronsUpDown,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe,
  HelpCircle,
  Loader2,
  Lock,
  MessageSquare,
  Search,
  Users,
  Video,
} from "lucide-react";
import { useSmartCache } from "@/hooks/useSmartCache";
import {
  checkCachedFilesBatch,
  downloadFileOnly,
  getCourseAssignments,
  getCourseContents,
  toggleManualCompletion,
} from "@/lib/moodle";
import { logActivityView } from "@/lib/moodleModules";
import {
  findTargetModuleInSections,
  type CourseDeepLinkTarget,
} from "@/lib/moodleDeepLink";
import { formatModuleLabel } from "@/lib/moodleLabels";
import { enqueueCompletionAction } from "@/lib/offlineQueue";
import type {
  Assignment,
  Course,
  CourseModule,
  CourseSection,
  ModuleContent,
  Session,
} from "@/lib/types";
import {
  AnimatedProgressBar,
  InteractiveChevron,
  SmoothCollapse,
} from "@/components/MotionPrimitives";
import { SkeuoCheckMedal } from "@/components/SkeuoControls";
import { cn, formatBytes, stripHtml } from "@/lib/utils";
import { AssignmentModal } from "./AssignmentModal";
import { useFilePreview } from "./FilePreviewModal";
import { FolderModal } from "./FolderModal";
import { ForumModal } from "./ForumModal";
import { ItkActivityModal } from "./ItkActivityModal";
import { MoodleHtml } from "./MoodleHtml";
import { PageBookModal } from "./PageBookModal";
import { ParticipantsModal } from "./ParticipantsModal";
import { QuizModal } from "./QuizModal";

interface CourseDetailViewProps {
  session: Session;
  course: Course;
  defaultCollapsed?: boolean;
  initialTarget?: CourseDeepLinkTarget | null;
  onConsumeInitialTarget?: () => void;
  onOpenWeb: (url: string) => void;
  onToast: (msg: string) => void;
}

interface DownloadableItem {
  cacheKey: string;
  fileUrl: string;
  timemodified?: number;
}

const MODULE_ICON_MAP: Record<string, typeof ExternalLink> = {
  assign: ClipboardCheck,
  resource: FileText,
  page: FileText,
  book: BookOpen,
  folder: FolderOpen,
  url: Globe,
  forum: MessageSquare,
  quiz: HelpCircle,
  msteams: Video,
  zoom: Video,
  bigbluebuttonbn: Video,
};

const WEB_ONLY_MODNAMES = new Set(["attendance", "publication", "googlemeet"]);
const ITK_ACTIVITY_MODNAMES = new Set([
  "zoom",
  "msteams",
  "bigbluebuttonbn",
  "choice",
  "journal",
  "checklist",
  "customcert",
]);

function getModuleIcon(modname: string) {
  return MODULE_ICON_MAP[modname] ?? ExternalLink;
}

function buildResourceCacheKey(spec: { courseId: number; cmid: number; filename: string }): string {
  return `c${spec.courseId}_m${spec.cmid}_${spec.filename}`;
}

function buildFolderItemKey(spec: { courseId: number; cmid: number; file: ModuleContent }): string {
  const safeSubpath = (spec.file.filepath || "/")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\//g, "_");
  const prefix = safeSubpath ? `${safeSubpath}_` : "";
  return `c${spec.courseId}_m${spec.cmid}_${prefix}${spec.file.filename}`;
}

function extractFolderDownloadables(spec: { courseId: number; mod: CourseModule }): DownloadableItem[] {
  return (spec.mod.contents ?? [])
    .filter((f) => f.type === "file" || Boolean(f.fileurl))
    .map((f) => ({
      cacheKey: buildFolderItemKey({ courseId: spec.courseId, cmid: spec.mod.id, file: f }),
      fileUrl: f.fileurl,
      timemodified: f.timemodified,
    }));
}

function extractModuleDownloadables(spec: { courseId: number; mod: CourseModule }): DownloadableItem[] {
  if (spec.mod.modname === "folder") return extractFolderDownloadables(spec);
  const file = spec.mod.modname === "resource" ? spec.mod.contents?.[0] : undefined;
  if (!file?.fileurl) return [];
  return [
    {
      cacheKey: buildResourceCacheKey({ courseId: spec.courseId, cmid: spec.mod.id, filename: file.filename }),
      fileUrl: file.fileurl,
      timemodified: file.timemodified,
    },
  ];
}

function collectSectionDownloadables(spec: { courseId: number; section: CourseSection }): DownloadableItem[] {
  return spec.section.modules.flatMap((mod) =>
    extractModuleDownloadables({ courseId: spec.courseId, mod })
  );
}

function collectCourseDownloadables(spec: { courseId: number; sections: CourseSection[] | null }): DownloadableItem[] {
  return (spec.sections ?? []).flatMap((section) =>
    collectSectionDownloadables({ courseId: spec.courseId, section })
  );
}

function moduleMatchesQuery(spec: { mod: CourseModule; q: string }): boolean {
  const { mod, q } = spec;
  return (
    mod.name.toLowerCase().includes(q) ||
    mod.modname.toLowerCase().includes(q) ||
    stripHtml(mod.description).toLowerCase().includes(q)
  );
}

function filterCourseSections(spec: { sections: CourseSection[] | null; searchQuery: string }): CourseSection[] {
  const raw = (spec.sections ?? []).filter(
    (s) => s.modules.length > 0 || Boolean(s.summary && stripHtml(s.summary))
  );
  const q = spec.searchQuery.trim().toLowerCase();
  if (!q) return raw;

  return raw
    .map((sec) => {
      const secMatch =
        sec.name.toLowerCase().includes(q) ||
        stripHtml(sec.summary).toLowerCase().includes(q);
      if (secMatch) return sec;
      const matchedMods = sec.modules.filter((mod) => moduleMatchesQuery({ mod, q }));
      return matchedMods.length > 0 ? { ...sec, modules: matchedMods } : null;
    })
    .filter((s): s is CourseSection => s !== null);
}

function buildInitialCollapsedMap(spec: {
  sections: CourseSection[];
  defaultCollapsed: boolean;
}): Record<number, boolean> {
  if (!spec.defaultCollapsed) return {};
  const hasTopicZero = spec.sections.some((s) => s.section === 0);
  const next: Record<number, boolean> = {};
  spec.sections.forEach((s, idx) => {
    const isTopicZero = hasTopicZero ? s.section === 0 : idx === 0;
    if (!isTopicZero) next[s.id] = true;
  });
  return next;
}

function CourseHeaderPanel({
  course,
  searchQuery,
  allCollapsed,
  downloadableCount,
  batchStatus,
  onChangeSearch,
  onToggleAllSections,
  onOpenParticipants,
  onBatchDownloadCourse,
}: {
  course: Course;
  searchQuery: string;
  allCollapsed: boolean;
  downloadableCount: number;
  batchStatus: string | null;
  onChangeSearch: (value: string) => void;
  onToggleAllSections: () => void;
  onOpenParticipants: () => void;
  onBatchDownloadCourse: () => void;
}) {
  const progress = Math.min(100, Math.max(0, Math.round(course.progress ?? 0)));

  return (
    <div className="fb-panel overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5">
        <div className="min-w-[200px] flex-1">
          <span className="inline-block max-w-full truncate rounded border border-[#d0d8e8] bg-[#edeff4] px-2 py-0.5 text-[0.625rem] font-bold text-[#3b5998]">
            {course.coursecategory || course.shortname}
          </span>
          <h1 className="fb-link mt-1.5 text-lg font-bold leading-snug">
            {course.fullname}
          </h1>
          <div className="mt-2 flex max-w-xs items-center gap-2">
            <AnimatedProgressBar value={progress} trackClassName="h-2 flex-1" />
            <span className="text-[0.6875rem] font-bold text-[#3b5998]">{progress}%</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenParticipants}
            className="fb-silver-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs"
          >
            <Users className="h-3.5 w-3.5 text-[#3b5998]" />
            Peserta & Grup
          </button>
          {downloadableCount > 0 && (
            <button
              type="button"
              disabled={Boolean(batchStatus)}
              onClick={onBatchDownloadCourse}
              className="fb-blue-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs disabled:opacity-60"
            >
              {batchStatus ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {batchStatus ?? `Unduh Semua (${downloadableCount})`}
            </button>
          )}
        </div>
      </div>

      <div className="fb-search-strip-silver flex flex-wrap items-center gap-2 border-t border-[#cfd7e6] px-3.5 py-2">
        <div className="fb-search-pill flex min-w-[200px] flex-1 items-center gap-2 px-3 py-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-[#8995a8]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Cari materi..."
            className="w-full bg-transparent text-xs text-[#1c1e21] placeholder-[#5a677d] outline-none"
          />
        </div>
        <button
          type="button"
          onClick={onToggleAllSections}
          title={allCollapsed ? "Buka semua topik" : "Lipat semua topik"}
          className="fb-silver-btn inline-flex shrink-0 items-center gap-1 px-2.5 py-1.5 text-xs"
        >
          {allCollapsed ? (
            <ChevronsUpDown className="h-3.5 w-3.5 text-[#3b5998]" />
          ) : (
            <ChevronsDownUp className="h-3.5 w-3.5 text-[#3b5998]" />
          )}
          {allCollapsed ? "Buka" : "Lipat"}
        </button>
      </div>
    </div>
  );
}

function findAssignmentForModule(
  assignments: Assignment[],
  mod: CourseModule
): Assignment | undefined {
  return assignments.find(
    (a) => a.cmid === mod.id || (mod.instance && a.id === mod.instance)
  );
}

function resolveExternalModuleUrl(mod: CourseModule): string | undefined {
  if (mod.modname === "url" && mod.contents?.[0]?.fileurl) {
    return mod.contents[0].fileurl;
  }
  return mod.url;
}

function CompletionIndicator({
  mod,
  onToggleCompletion,
}: {
  mod: CourseModule;
  onToggleCompletion: (mod: CourseModule) => void;
}) {
  const isDone = (mod.completiondata?.state ?? 0) > 0;
  const canManualCheck =
    mod.completion === 1 || mod.completiondata?.isautomatic === false;

  if (canManualCheck) {
    return (
      <SkeuoCheckMedal
        done={isDone}
        interactive
        title={isDone ? "Tandai belum selesai" : "Tandai selesai"}
        onClick={() => onToggleCompletion(mod)}
      />
    );
  }
  if (mod.completiondata?.isautomatic && isDone) {
    return <SkeuoCheckMedal done title="Selesai otomatis" />;
  }
  return null;
}

function ModuleActionButtons({
  mod,
  hasFile,
  isCached,
  onDownloadOnly,
  onToggleCompletion,
}: {
  mod: CourseModule;
  hasFile: boolean;
  isCached: boolean;
  onDownloadOnly: (mod: CourseModule) => void;
  onToggleCompletion: (mod: CourseModule) => void;
}) {
  const webOnlyBadge = WEB_ONLY_MODNAMES.has(mod.modname);
  const showDownload = mod.modname === "resource" && hasFile && !isCached;

  return (
    <div className="flex shrink-0 items-center gap-2">
      {isCached && (
        <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[0.625rem] font-bold text-emerald-800">
          Offline
        </span>
      )}
      {showDownload && (
        <button
          type="button"
          onClick={() => onDownloadOnly(mod)}
          title="Unduh untuk offline"
          aria-label="Unduh untuk offline"
          className="fb-silver-btn inline-flex shrink-0 items-center justify-center p-1.5"
        >
          <Download className="h-3.5 w-3.5 shrink-0 text-[#3b5998]" />
        </button>
      )}
      {webOnlyBadge && (
        <span className="rounded border border-[#c3cde0] bg-[#edeff4] px-1.5 py-0.5 text-[0.625rem] font-bold text-[#3b5998]">
          Web
        </span>
      )}
      <CompletionIndicator mod={mod} onToggleCompletion={onToggleCompletion} />
    </div>
  );
}

function formatModuleDetailMetric(mod: CourseModule): string | null {
  if (mod.modname === "folder") {
    const files = (mod.contents ?? []).filter(
      (c) => c.type === "file" || Boolean(c.fileurl)
    );
    return files.length > 0 ? `${files.length} file` : null;
  }
  const file = mod.contents?.[0];
  return file && file.filesize > 0 ? formatBytes(file.filesize) : null;
}

function getModuleMetaLabel(spec: { mod: CourseModule; isDownloading: boolean }): string {
  const parts = [
    formatModuleLabel(spec.mod.modname),
    formatModuleDetailMetric(spec.mod),
    spec.isDownloading ? "Mengunduh..." : null,
  ];
  return parts.filter(Boolean).join(" · ");
}

function ModuleIconTile({
  modname,
  isLocked,
}: {
  modname: string;
  isLocked: boolean;
}) {
  const Icon = getModuleIcon(modname);
  const isAssign = modname === "assign";
  return (
    <div
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] border",
        isAssign
          ? "border-[#b59c5c] bg-gradient-to-b from-[#fff7cc] to-[#f0da8a] text-[#6b5620]"
          : "border-[#b4bcc8] bg-gradient-to-b from-[#ffffff] to-[#e4e8ef] text-[#3b5998]"
      )}
    >
      {isLocked ? <Lock className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
    </div>
  );
}

function CourseModuleRow({
  courseId,
  baseUrl,
  token,
  mod,
  downloadingKey,
  cachedKeys,
  onModuleAction,
  onDownloadOnly,
  onToggleCompletion,
  onOpenWeb,
}: {
  courseId: number;
  baseUrl: string;
  token: string;
  mod: CourseModule;
  downloadingKey: string | null;
  cachedKeys: Set<string>;
  onModuleAction: (mod: CourseModule) => void;
  onDownloadOnly: (mod: CourseModule) => void;
  onToggleCompletion: (mod: CourseModule) => void;
  onOpenWeb: (url: string) => void;
}) {
  if (mod.modname === "label") {
    const rawHtml = mod.description ?? "";
    if (!stripHtml(rawHtml)) return null;
    return (
      <div className="bg-[#f9fafc] px-4 py-3 text-xs">
        <MoodleHtml html={rawHtml} baseUrl={baseUrl} token={token} onOpenWeb={onOpenWeb} />
      </div>
    );
  }

  const file = mod.contents?.[0];
  const fileKey = file
    ? buildResourceCacheKey({ courseId, cmid: mod.id, filename: file.filename })
    : "";
  const isDownloading = downloadingKey === fileKey;
  const isCached = Boolean(fileKey && cachedKeys.has(fileKey));
  const isLocked = mod.uservisible === false;

  return (
    <div
      className={cn(
        "fb-row-interactive flex items-center justify-between gap-3 px-4 py-2.5",
        isLocked && "opacity-65"
      )}
    >
      <button
        type="button"
        onClick={() => onModuleAction(mod)}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <ModuleIconTile modname={mod.modname} isLocked={isLocked} />
        <div className="min-w-0 flex-1">
          <p className="fb-link truncate text-sm font-bold hover:underline">
            {mod.name}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2 py-0.5 text-[0.625rem] font-semibold",
                file
                  ? "border-[#cfdcf0] bg-[#edf2fb] text-[#2d477e]"
                  : "border-[#d8dfea] bg-[#f4f6fa] text-[#475569]"
              )}
            >
              {getModuleMetaLabel({ mod, isDownloading })}
            </span>
            {isLocked && (
              <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[0.625rem] font-semibold text-amber-800">
                Terkunci
              </span>
            )}
          </div>
        </div>
      </button>

      <ModuleActionButtons
        mod={mod}
        hasFile={Boolean(file)}
        isCached={isCached}
        onDownloadOnly={onDownloadOnly}
        onToggleCompletion={onToggleCompletion}
      />
    </div>
  );
}

function CourseSectionCard({
  courseId,
  baseUrl,
  token,
  section,
  isCollapsed,
  downloadingKey,
  cachedKeys,
  batchBusy,
  onToggleSection,
  onBatchDownloadSection,
  onModuleAction,
  onDownloadOnly,
  onToggleCompletion,
  onOpenWeb,
}: {
  courseId: number;
  baseUrl: string;
  token: string;
  section: CourseSection;
  isCollapsed: boolean;
  downloadingKey: string | null;
  cachedKeys: Set<string>;
  batchBusy: boolean;
  onToggleSection: (id: number) => void;
  onBatchDownloadSection: (sec: CourseSection) => void;
  onModuleAction: (mod: CourseModule) => void;
  onDownloadOnly: (mod: CourseModule) => void;
  onToggleCompletion: (mod: CourseModule) => void;
  onOpenWeb: (url: string) => void;
}) {
  const nonLabelCount = section.modules.filter((m) => m.modname !== "label").length;
  const hasSummary = Boolean(section.summary && stripHtml(section.summary));
  const sectionFilesCount = collectSectionDownloadables({ courseId, section }).length;

  return (
    <section className="fb-panel overflow-hidden">
      <div className="fb-section-header flex items-center justify-between gap-2 px-3.5 py-2 text-xs">
        <button
          type="button"
          onClick={() => onToggleSection(section.id)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          <InteractiveChevron isOpen={!isCollapsed} />
          <span className="truncate">{section.name || `Topik ${section.section}`}</span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          {sectionFilesCount > 0 && (
            <button
              type="button"
              disabled={batchBusy}
              onClick={() => onBatchDownloadSection(section)}
              title={`Unduh ${sectionFilesCount} file di topik ini`}
              className="rounded border border-[#96a9c9] bg-white/80 p-1 text-[#1d3566] transition hover:bg-white disabled:opacity-50"
            >
              <Download className="h-3 w-3" />
            </button>
          )}
          <span className="rounded border border-[#96a9c9] bg-white/70 px-1.5 py-0.5 text-[0.625rem] font-bold text-[#1d3566]">
            {nonLabelCount} item
          </span>
        </div>
      </div>

      <SmoothCollapse isOpen={!isCollapsed}>
        {hasSummary && section.summary && (
          <div className="border-b border-[#d8dfea] bg-[#f7f8fb] px-4 py-2.5 text-xs">
            <MoodleHtml
              html={section.summary}
              baseUrl={baseUrl}
              token={token}
              onOpenWeb={onOpenWeb}
            />
          </div>
        )}

        <div className="divide-y divide-[#d8dfea]">
          {section.modules.map((mod) => (
            <CourseModuleRow
              key={mod.id}
              courseId={courseId}
              baseUrl={baseUrl}
              token={token}
              mod={mod}
              downloadingKey={downloadingKey}
              cachedKeys={cachedKeys}
              onModuleAction={onModuleAction}
              onDownloadOnly={onDownloadOnly}
              onToggleCompletion={onToggleCompletion}
              onOpenWeb={onOpenWeb}
            />
          ))}
        </div>
      </SmoothCollapse>
    </section>
  );
}

type ActiveModalState =
  | { kind: "assign"; assign: Assignment; mod: CourseModule }
  | { kind: "folder"; mod: CourseModule }
  | { kind: "pagebook"; mod: CourseModule }
  | { kind: "forum"; mod: CourseModule; initialDiscussionId?: number }
  | { kind: "quiz"; mod: CourseModule }
  | { kind: "itk"; mod: CourseModule }
  | { kind: "participants" }
  | null;

interface CourseModalHostProps {
  session: Session;
  course: Course;
  modal: ActiveModalState;
  onClose: () => void;
  onOpenWeb: (url: string) => void;
  onToast: (msg: string) => void;
  onViewed: (mod: CourseModule) => void;
}

type ModalContext = Omit<CourseModalHostProps, "modal">;

function renderCourseMetaModal(modal: ActiveModalState, ctx: ModalContext) {
  if (modal?.kind === "participants") {
    return (
      <ParticipantsModal
        key="participants"
        session={ctx.session}
        courseId={ctx.course.id}
        courseName={ctx.course.fullname}
        onClose={ctx.onClose}
        onToast={ctx.onToast}
      />
    );
  }
  return null;
}

function isMetaModal(
  modal: ActiveModalState
): modal is Extract<ActiveModalState, { kind: "participants" }> | null {
  return !modal || modal.kind === "participants";
}

function renderCourseModuleModal(modal: ActiveModalState, ctx: ModalContext) {
  if (isMetaModal(modal)) return null;
  if (modal.kind === "assign") {
    return (
      <AssignmentModal
        key={`assign-${modal.mod.id}`}
        session={ctx.session}
        assignment={modal.assign}
        moduleUrl={modal.mod.url}
        onClose={ctx.onClose}
        onOpenWeb={ctx.onOpenWeb}
        onToast={ctx.onToast}
        onViewed={() => ctx.onViewed(modal.mod)}
      />
    );
  }
  if (modal.kind === "folder") {
    return (
      <FolderModal
        key={`folder-${modal.mod.id}`}
        session={ctx.session}
        courseId={ctx.course.id}
        mod={modal.mod}
        onClose={ctx.onClose}
        onOpenWeb={ctx.onOpenWeb}
        onToast={ctx.onToast}
        onViewed={() => ctx.onViewed(modal.mod)}
      />
    );
  }
  if (modal.kind === "pagebook") {
    return (
      <PageBookModal
        key={`pagebook-${modal.mod.id}`}
        session={ctx.session}
        courseId={ctx.course.id}
        mod={modal.mod}
        onClose={ctx.onClose}
        onOpenWeb={ctx.onOpenWeb}
        onViewed={() => ctx.onViewed(modal.mod)}
      />
    );
  }
  if (modal.kind === "quiz") {
    return (
      <QuizModal
        key={`quiz-${modal.mod.id}`}
        session={ctx.session}
        courseId={ctx.course.id}
        mod={modal.mod}
        onClose={ctx.onClose}
        onOpenWeb={ctx.onOpenWeb}
        onToast={ctx.onToast}
      />
    );
  }
  if (modal.kind === "itk") {
    return (
      <ItkActivityModal
        key={`itk-${modal.mod.id}`}
        session={ctx.session}
        courseId={ctx.course.id}
        mod={modal.mod}
        onClose={ctx.onClose}
        onOpenWeb={ctx.onOpenWeb}
        onToast={ctx.onToast}
      />
    );
  }
  return (
    <ForumModal
      key={`forum-${modal.mod.id}-${modal.initialDiscussionId ?? 0}`}
      session={ctx.session}
      courseId={ctx.course.id}
      mod={modal.mod}
      initialDiscussionId={modal.initialDiscussionId}
      onClose={ctx.onClose}
      onOpenWeb={ctx.onOpenWeb}
      onToast={ctx.onToast}
      onViewed={() => ctx.onViewed(modal.mod)}
    />
  );
}

function CourseModalHost({ modal, ...ctx }: CourseModalHostProps) {
  return (
    <AnimatePresence>
      {renderCourseMetaModal(modal, ctx) ?? renderCourseModuleModal(modal, ctx)}
    </AnimatePresence>
  );
}

function resolveNativeModal(
  mod: CourseModule,
  assignments: Assignment[],
  initialDiscussionId?: number
): ActiveModalState {
  if (mod.modname === "assign") {
    const found = findAssignmentForModule(assignments, mod);
    return found ? { kind: "assign", assign: found, mod } : null;
  }
  if (mod.modname === "folder") return { kind: "folder", mod };
  if (mod.modname === "page" || mod.modname === "book") {
    return { kind: "pagebook", mod };
  }
  if (mod.modname === "forum") {
    return { kind: "forum", mod, initialDiscussionId };
  }
  if (mod.modname === "quiz") return { kind: "quiz", mod };
  if (ITK_ACTIVITY_MODNAMES.has(mod.modname)) return { kind: "itk", mod };
  return null;
}

export function CourseDetailView({
  session,
  course,
  defaultCollapsed = true,
  initialTarget,
  onConsumeInitialTarget,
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

  const { openPreview } = useFilePreview();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [activeModal, setActiveModal] = useState<ActiveModalState>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [cachedKeys, setCachedKeys] = useState<Set<string>>(new Set());
  const [batchStatus, setBatchStatus] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [collapsedIds, setCollapsedIds] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setSearchQuery("");
    void logActivityView(session, { kind: "course", courseId: course.id });
    getCourseAssignments(session, course.id)
      .then(setAssignments)
      .catch(() => setAssignments([]));
  }, [session, course.id]);

  useEffect(() => {
    if (!sections || sections.length === 0) return;
    setCollapsedIds(buildInitialCollapsedMap({ sections, defaultCollapsed }));
  }, [course.id, defaultCollapsed, sections?.length]);

  const allDownloadables = useMemo(
    () => collectCourseDownloadables({ courseId: course.id, sections }),
    [course.id, sections]
  );

  useEffect(() => {
    if (allDownloadables.length === 0) {
      setCachedKeys(new Set());
      return;
    }
    checkCachedFilesBatch(allDownloadables)
      .then(setCachedKeys)
      .catch(() => setCachedKeys(new Set()));
  }, [allDownloadables]);

  const visibleSections = useMemo(
    () => filterCourseSections({ sections, searchQuery }),
    [sections, searchQuery]
  );

  const allCollapsed =
    visibleSections.length > 0 &&
    visibleSections.every((s) => Boolean(collapsedIds[s.id]));

  function refreshIfAutoIncomplete(mod: CourseModule) {
    if (mod.completiondata?.isautomatic && (mod.completiondata?.state ?? 0) === 0) {
      void refresh();
    }
  }

  function toggleSection(id: number) {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handleToggleAllSections() {
    if (allCollapsed) {
      setCollapsedIds({});
      return;
    }
    const next: Record<number, boolean> = {};
    for (const s of visibleSections) next[s.id] = true;
    setCollapsedIds(next);
  }

  async function handleToggleCompletion(mod: CourseModule) {
    const nextState = (mod.completiondata?.state ?? 0) <= 0;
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
    } catch {
      await enqueueCompletionAction({
        userId: session.userid,
        cmid: mod.id,
        completed: nextState,
      });
      onToast("Disimpan ke antrean offline, akan disinkronkan saat online.");
    }
  }

  function openResourcePreview(mod: CourseModule): boolean {
    const file = mod.contents?.[0];
    if (!file) return false;
    const key = buildResourceCacheKey({
      courseId: course.id,
      cmid: mod.id,
      filename: file.filename,
    });
    openPreview({
      filename: file.filename,
      fileUrl: file.fileurl,
      cacheKey: key,
      filesize: file.filesize,
      timemodified: file.timemodified,
      mimetype: file.mimetype,
      onCached: (cachedKey) => setCachedKeys((prev) => new Set(prev).add(cachedKey)),
      onAfterLoad: () => {
        if (!mod.instance) return;
        void logActivityView(session, { kind: "resource", resourceId: mod.instance }).then(
          () => refreshIfAutoIncomplete(mod)
        );
      },
    });
    return true;
  }

  async function downloadResourceOnly(mod: CourseModule) {
    const file = mod.contents?.[0];
    if (!file) return;
    const key = buildResourceCacheKey({
      courseId: course.id,
      cmid: mod.id,
      filename: file.filename,
    });
    setDownloadingKey(key);
    try {
      await downloadFileOnly(session, file.fileurl, key, file.timemodified);
      setCachedKeys((prev) => new Set(prev).add(key));
      onToast(`"${file.filename}" tersimpan offline.`);
    } catch (err) {
      onToast(`Gagal mengunduh file: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setDownloadingKey(null);
    }
  }

  async function runBatchDownload(items: DownloadableItem[], scopeLabel: string) {
    if (items.length === 0 || batchStatus) return;
    let ok = 0;
    const nextCached = new Set(cachedKeys);
    for (let i = 0; i < items.length; i++) {
      setBatchStatus(`Unduh ${i + 1}/${items.length}...`);
      try {
        await downloadFileOnly(
          session,
          items[i].fileUrl,
          items[i].cacheKey,
          items[i].timemodified
        );
        nextCached.add(items[i].cacheKey);
        ok++;
      } catch {
        // continue with remaining files
      }
    }
    setCachedKeys(nextCached);
    setBatchStatus(null);
    onToast(`${ok} dari ${items.length} file ${scopeLabel} tersimpan offline.`);
  }

  async function resolveModuleAssignments(mod: CourseModule): Promise<Assignment[]> {
    if (mod.modname !== "assign" || findAssignmentForModule(assignments, mod)) {
      return assignments;
    }
    try {
      const fresh = await getCourseAssignments(session, course.id);
      setAssignments(fresh);
      return fresh;
    } catch {
      return assignments;
    }
  }

  async function handleModuleAction(
    mod: CourseModule,
    initialDiscussionId?: number
  ) {
    if (mod.uservisible === false) {
      onToast("Aktivitas ini masih terkunci sesuai syarat akses mata kuliah.");
      return;
    }
    const list = await resolveModuleAssignments(mod);
    const nativeModal = resolveNativeModal(mod, list, initialDiscussionId);
    if (nativeModal) {
      setActiveModal(nativeModal);
      return;
    }

    if (mod.modname === "resource" && openResourcePreview(mod)) return;

    if (mod.modname === "url" && mod.instance) {
      void logActivityView(session, { kind: "url", urlId: mod.instance }).then(() =>
        refreshIfAutoIncomplete(mod)
      );
    }
    const externalUrl = resolveExternalModuleUrl(mod);
    if (externalUrl) onOpenWeb(externalUrl);
  }

  useEffect(() => {
    if (!initialTarget || !sections || sections.length === 0) return;
    const match = findTargetModuleInSections(sections, initialTarget);
    onConsumeInitialTarget?.();
    if (!match) return;
    setCollapsedIds((prev) => ({ ...prev, [match.section.id]: false }));
    void handleModuleAction(match.mod, initialTarget.discussionId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTarget, sections]);

  return (
    <div className="space-y-4">
      <CourseHeaderPanel
        course={course}
        searchQuery={searchQuery}
        allCollapsed={allCollapsed}
        downloadableCount={allDownloadables.length}
        batchStatus={batchStatus}
        onChangeSearch={setSearchQuery}
        onToggleAllSections={handleToggleAllSections}
        onOpenParticipants={() => setActiveModal({ kind: "participants" })}
        onBatchDownloadCourse={() =>
          void runBatchDownload(allDownloadables, "mata kuliah")
        }
      />

      {loading && !sections ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="fb-skeleton h-24 rounded-md" />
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
          {visibleSections.map((sec) => (
            <CourseSectionCard
              key={sec.id}
              courseId={course.id}
              baseUrl={session.baseUrl}
              token={session.token}
              section={sec}
              isCollapsed={!searchQuery && Boolean(collapsedIds[sec.id])}
              downloadingKey={downloadingKey}
              cachedKeys={cachedKeys}
              batchBusy={Boolean(batchStatus)}
              onToggleSection={toggleSection}
              onBatchDownloadSection={(s) =>
                void runBatchDownload(
                  collectSectionDownloadables({ courseId: course.id, section: s }),
                  `topik "${s.name || `Topik ${s.section}`}"`
                )
              }
              onModuleAction={(mod) => void handleModuleAction(mod)}
              onDownloadOnly={(mod) => void downloadResourceOnly(mod)}
              onToggleCompletion={(mod) => void handleToggleCompletion(mod)}
              onOpenWeb={onOpenWeb}
            />
          ))}
        </div>
      )}

      <CourseModalHost
        session={session}
        course={course}
        modal={activeModal}
        onClose={() => setActiveModal(null)}
        onOpenWeb={onOpenWeb}
        onToast={onToast}
        onViewed={refreshIfAutoIncomplete}
      />
    </div>
  );
}
