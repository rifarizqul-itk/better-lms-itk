// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { loadSettings } from "./storage";
import { stripHtml } from "./utils";
import type {
  Assignment,
  CalendarEvent,
  Course,
  CourseSection,
  GradeItem,
  GradeOverviewItem,
  LocalFileMeta,
  MoodleNotification,
  OfflineFilesStats,
  Session,
  SiteInfo,
  SubmissionStatus,
} from "./types";

export const DEFAULT_BASE_URL = "https://kuliah.itk.ac.id";

export function isTauriEnv(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function moodleLogin(
  baseUrl: string,
  username: string,
  password: string
): Promise<{ token: string; privatetoken?: string }> {
  return invoke<{ token: string; privatetoken?: string }>("moodle_login", {
    baseUrl,
    username,
    password,
  });
}

let invalidTokenListener: ((reason: string) => void) | null = null;

export function setInvalidTokenListener(
  listener: ((reason: string) => void) | null
): void {
  invalidTokenListener = listener;
}

const INVALID_TOKEN_PATTERNS = [
  "invalidtoken",
  "invalid token",
  "token has expired",
  "expiredtoken",
  "require_login_error",
];

function notifyIfInvalidToken(err: unknown): void {
  if (!invalidTokenListener) return;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (INVALID_TOKEN_PATTERNS.some((p) => lower.includes(p))) {
    invalidTokenListener(msg);
  }
}

function serializeMoodleParams(
  params: Record<string, string | number | boolean>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    out[k] = typeof v === "boolean" ? (v ? "1" : "0") : String(v);
  }
  return out;
}

export async function moodleCall<T = unknown>(
  session: Pick<Session, "baseUrl" | "token">,
  wsfunction: string,
  params: Record<string, string | number | boolean> = {}
): Promise<T> {
  try {
    return await invoke<T>("moodle_call", {
      baseUrl: session.baseUrl,
      token: session.token,
      wsfunction,
      params: serializeMoodleParams(params),
    });
  } catch (err) {
    notifyIfInvalidToken(err);
    throw err;
  }
}

export async function getSiteInfo(
  baseUrl: string,
  token: string
): Promise<SiteInfo> {
  return moodleCall<SiteInfo>({ baseUrl, token }, "core_webservice_get_site_info");
}

export async function getEnrolledCourses(
  session: Session,
  classification: "inprogress" | "past" | "future" | "favourites" | "all" = "inprogress"
): Promise<Course[]> {
  const PAGE_SIZE = 60;
  const MAX_PAGES = 10;
  const all: Course[] = [];
  let offset = 0;

  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await moodleCall<{ courses: Course[]; nextoffset?: number }>(
      session,
      "core_course_get_enrolled_courses_by_timeline_classification",
      {
        classification,
        limit: PAGE_SIZE,
        offset,
        sort: "fullname",
      }
    );
    const batch = res?.courses ?? [];
    all.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    const nextOffset =
      typeof res?.nextoffset === "number" && res.nextoffset > offset
        ? res.nextoffset
        : offset + batch.length;
    offset = nextOffset;
  }

  return all;
}

export async function setCourseFavourite(
  session: Session,
  courseId: number,
  favourite: boolean
): Promise<void> {
  await moodleCall(session, "core_course_set_favourite_courses", {
    "courses[0][id]": courseId,
    "courses[0][favourite]": favourite ? 1 : 0,
  });
}

function appendUniqueEvents(
  collected: CalendarEvent[],
  seenIds: Set<number>,
  batch: CalendarEvent[]
): void {
  for (const ev of batch) {
    if (seenIds.has(ev.id)) continue;
    seenIds.add(ev.id);
    collected.push(ev);
  }
}

function resolveNextEventCursor(spec: {
  batchLength: number;
  limit: number;
  nextId?: number;
  prevId?: number;
}): number | null {
  if (spec.batchLength < spec.limit) return null;
  if (!spec.nextId) return null;
  if (spec.nextId === spec.prevId) return null;
  return spec.nextId;
}

export async function getUpcomingEvents(
  session: Session,
  limit = 50
): Promise<CalendarEvent[]> {
  const sevenDaysAgo = Math.floor(Date.now() / 1000) - 7 * 86400;
  const MAX_PAGES = 6;
  const seenIds = new Set<number>();
  const collected: CalendarEvent[] = [];
  let afterEventId: number | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const params: Record<string, string | number> = {
      timesortfrom: sevenDaysAgo,
      limitnum: limit,
      ...(afterEventId !== undefined ? { aftereventid: afterEventId } : {}),
    };
    const res = await moodleCall<{ events: CalendarEvent[]; lastid?: number }>(
      session,
      "core_calendar_get_action_events_by_timesort",
      params
    );
    const batch = res?.events ?? [];
    appendUniqueEvents(collected, seenIds, batch);
    const nextCursor = resolveNextEventCursor({
      batchLength: batch.length,
      limit,
      nextId: res?.lastid,
      prevId: afterEventId,
    });
    if (nextCursor === null) break;
    afterEventId = nextCursor;
  }

  return collected;
}

export async function getCourseContents(
  session: Session,
  courseId: number
): Promise<CourseSection[]> {
  return moodleCall<CourseSection[]>(session, "core_course_get_contents", {
    courseid: courseId,
  });
}

export async function toggleManualCompletion(
  session: Session,
  cmid: number,
  completed: boolean
): Promise<void> {
  await moodleCall(
    session,
    "core_completion_update_activity_completion_status_manually",
    {
      cmid,
      completed: completed ? 1 : 0,
    }
  );
}

export async function getCourseAssignments(
  session: Session,
  courseId: number
): Promise<Assignment[]> {
  const res = await moodleCall<{
    courses?: Array<{ id: number; assignments: Assignment[] }>;
  }>(session, "mod_assign_get_assignments", {
    "courseids[0]": courseId,
  });
  return res?.courses?.[0]?.assignments ?? [];
}

export async function getSubmissionStatus(
  session: Session,
  assignId: number
): Promise<SubmissionStatus> {
  return moodleCall<SubmissionStatus>(session, "mod_assign_get_submission_status", {
    assignid: assignId,
  });
}

export async function uploadDraftFile(
  session: Session,
  filePath: string,
  itemid?: number
): Promise<{ itemid: number; filename: string; filesize?: number }> {
  const res = await invoke<
    Array<{ itemid: number; filename: string; filesize?: number }>
  >("moodle_upload_file", {
    baseUrl: session.baseUrl,
    token: session.token,
    filePath,
    itemid: itemid ?? null,
  });
  if (!Array.isArray(res) || res.length === 0) {
    throw new Error("Server tidak mengembalikan metadata file yang diunggah.");
  }
  return res[0];
}

export async function saveAssignmentSubmission(
  session: Session,
  assignmentId: number,
  options: {
    draftItemId?: number;
    onlineTextHtml?: string;
  }
): Promise<void> {
  const params: Record<string, string | number> = {
    assignmentid: assignmentId,
  };
  if (options.draftItemId !== undefined) {
    params["plugindata[files_filemanager]"] = options.draftItemId;
  }
  if (options.onlineTextHtml !== undefined) {
    params["plugindata[onlinetext_editor][text]"] = options.onlineTextHtml;
    params["plugindata[onlinetext_editor][format]"] = 1; // HTML format
    params["plugindata[onlinetext_editor][itemid]"] = 0;
  }
  const warnings = await moodleCall<Array<{ message: string }>>(
    session,
    "mod_assign_save_submission",
    params
  );
  if (Array.isArray(warnings) && warnings.length > 0) {
    throw new Error(warnings.map((w) => w.message).join("; "));
  }
}

export async function submitAssignmentForGrading(
  session: Session,
  assignmentId: number
): Promise<void> {
  const warnings = await moodleCall<Array<{ message: string }>>(
    session,
    "mod_assign_submit_for_grading",
    {
      assignmentid: assignmentId,
      acceptsubmissionstatement: 1,
    }
  );
  if (Array.isArray(warnings) && warnings.length > 0) {
    throw new Error(warnings.map((w) => w.message).join("; "));
  }
}

export async function getGradeOverview(
  session: Session
): Promise<GradeOverviewItem[]> {
  const res = await moodleCall<{ grades: GradeOverviewItem[] }>(
    session,
    "gradereport_overview_get_course_grades"
  );
  return res?.grades ?? [];
}

interface GradeTableCell {
  class?: string;
  content?: string;
}

interface GradeTableRow {
  itemname?: GradeTableCell;
  weight?: GradeTableCell;
  grade?: GradeTableCell;
  range?: GradeTableCell;
  percentage?: GradeTableCell;
  rank?: GradeTableCell;
  feedback?: GradeTableCell;
}

function parseGradeRank(raw?: string): { rank?: number; numusers?: number } {
  const clean = stripHtml(raw);
  const match = clean.match(/^(\d+)\s*\/\s*(\d+)$/);
  return match ? { rank: Number(match[1]), numusers: Number(match[2]) } : {};
}

function parseGradeRange(
  raw?: string
): { grademin?: number; grademax?: number; rangeformatted?: string } {
  const clean = stripHtml(raw);
  if (!clean || clean === "-") return {};
  const match = clean.match(/^(-?\d+(?:\.\d+)?)\s*[\u2013-]\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return { rangeformatted: clean };
  return {
    grademin: Number(match[1]),
    grademax: Number(match[2]),
    rangeformatted: clean,
  };
}

function isGradeDataRow(row: GradeTableRow): boolean {
  if (!row || typeof row !== "object") return false;
  if (Array.isArray(row)) return false;
  return Boolean(row.itemname && row.grade);
}

function isTotalGradeCell(cell: GradeTableCell): boolean {
  const cls = cell.class ?? "";
  return cls.includes("baggt") || cls.includes("baggb");
}

function extractOptionalCellText(cell?: GradeTableCell): string | undefined {
  const text = stripHtml(cell?.content);
  return text || undefined;
}

function extractTableFeedback(cell?: GradeTableCell): string | undefined {
  const raw = cell?.content;
  return raw && stripHtml(raw) ? raw : undefined;
}

function mapGradeTableRow(entry: { row: GradeTableRow; idx: number }): GradeItem | null {
  const { row, idx } = entry;
  if (!isGradeDataRow(row)) return null;
  const itemname = row.itemname!;
  const grade = row.grade!;
  return {
    id: -(idx + 1),
    itemname: extractOptionalCellText(itemname) ?? null,
    itemtype: isTotalGradeCell(itemname) ? "course" : "mod",
    gradeformatted: extractOptionalCellText(grade) ?? "-",
    weightformatted: extractOptionalCellText(row.weight),
    percentageformatted: extractOptionalCellText(row.percentage),
    ...parseGradeRange(row.range?.content),
    ...parseGradeRank(row.rank?.content),
    feedback: extractTableFeedback(row.feedback),
  };
}

async function getCourseGradeItemsFromTable(
  session: Session,
  courseId: number
): Promise<GradeItem[]> {
  const res = await moodleCall<{
    tables?: Array<{ tabledata?: GradeTableRow[] }>;
  }>(session, "gradereport_user_get_grades_table", {
    courseid: courseId,
    userid: session.userid,
  });
  const rows = res?.tables?.[0]?.tabledata ?? [];
  return rows
    .map((row, idx) => mapGradeTableRow({ row, idx }))
    .filter((item): item is GradeItem => item !== null);
}

export async function getCourseGradeItems(
  session: Session,
  courseId: number
): Promise<GradeItem[]> {
  try {
    const res = await moodleCall<{
      usergrades?: Array<{ gradeitems: GradeItem[] }>;
    }>(session, "gradereport_user_get_grade_items", {
      courseid: courseId,
      userid: session.userid,
    });
    return res?.usergrades?.[0]?.gradeitems ?? [];
  } catch {
    // Fallback to gradereport_user_get_grades_table (same Moodle grade_report_user source)
    // when server throws invalid_response_exception on specific courses
    return getCourseGradeItemsFromTable(session, courseId);
  }
}

export async function getNotifications(
  session: Session,
  limit = 25,
  offset = 0
): Promise<{ notifications: MoodleNotification[]; unreadcount: number }> {
  const res = await moodleCall<{
    notifications: MoodleNotification[];
    unreadcount: number;
  }>(session, "message_popup_get_popup_notifications", {
    useridto: session.userid,
    limit,
    offset,
  });
  return {
    notifications: res?.notifications ?? [],
    unreadcount: res?.unreadcount ?? 0,
  };
}

export async function markNotificationRead(
  session: Session,
  notificationId: number
): Promise<void> {
  await moodleCall(session, "core_message_mark_notification_read", {
    notificationid: notificationId,
  });
}

export async function markAllNotificationsRead(session: Session): Promise<void> {
  await moodleCall(session, "core_message_mark_all_notifications_as_read", {
    useridto: session.userid,
  });
}

type WebOpenResult = { usedAutologin: boolean; note?: string };
type WebOpenOptions = {
  mode?: "in-app" | "external";
  useAutologin?: boolean;
  title?: string;
};

const inFlightWebOpens = new Map<string, Promise<WebOpenResult>>();

async function executeOpenInWebAutologin(spec: {
  session: Session;
  targetUrl: string;
  options?: WebOpenOptions;
}): Promise<WebOpenResult> {
  const { session, targetUrl, options } = spec;
  const mode = options?.mode ?? "in-app";
  const allowAutologin = options?.useAutologin ?? true;

  const launchUrl = async (urlToOpen: string) => {
    if (mode === "in-app" && isTauriEnv()) {
      try {
        await invoke("open_in_app_browser", {
          url: urlToOpen,
          title: options?.title ?? "E-Learning ITK",
        });
        return;
      } catch {
        // Fallback to external browser on platforms without secondary windows
        await openUrl(urlToOpen);
        return;
      }
    }
    await openUrl(urlToOpen);
  };

  if (allowAutologin && session.privatetoken) {
    try {
      const autologinUrl = await invoke<string>("moodle_get_autologin_url", {
        baseUrl: session.baseUrl,
        token: session.token,
        privatetoken: session.privatetoken,
        userid: session.userid,
        targetUrl,
      });
      await launchUrl(autologinUrl);
      return { usedAutologin: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await launchUrl(targetUrl);
      return {
        usedAutologin: false,
        note: msg.includes("lockout")
          ? "Masuk otomatis sedang dibatasi sementara, dibuka langsung."
          : `Masuk otomatis tidak tersedia (${msg}), dibuka langsung.`,
      };
    }
  }
  await launchUrl(targetUrl);
  return { usedAutologin: false };
}

export function openInWebAutologin(
  session: Session,
  targetUrl: string,
  options?: WebOpenOptions
): Promise<WebOpenResult> {
  const flightKey = `${session.userid}|${targetUrl}`;
  const existing = inFlightWebOpens.get(flightKey);
  if (existing) return existing;

  const pending = executeOpenInWebAutologin({
    session,
    targetUrl,
    options,
  }).finally(() => {
    inFlightWebOpens.delete(flightKey);
  });
  inFlightWebOpens.set(flightKey, pending);
  return pending;
}

export async function getOfflineFilesStats(
  customDir?: string
): Promise<OfflineFilesStats> {
  return invoke<OfflineFilesStats>("get_offline_files_stats", {
    customDir: customDir || null,
  });
}

export async function clearOfflineFiles(customDir?: string): Promise<number> {
  return invoke<number>("clear_offline_files", {
    customDir: customDir || null,
  });
}

export async function openLocalFolder(folderPath: string): Promise<void> {
  await invoke("open_local_path", { path: folderPath });
}

export async function checkCachedFile(
  cacheKey: string,
  customDir?: string,
  timemodified?: number
): Promise<string | null> {
  return invoke<string | null>("moodle_check_cached_file", {
    cacheKey,
    customDir: customDir || null,
    minModified: timemodified && timemodified > 0 ? timemodified : null,
  });
}

export async function checkCachedFilesBatch(
  items: Array<{ cacheKey: string; timemodified?: number }>
): Promise<Set<string>> {
  if (items.length === 0) return new Set();
  const settings = await loadSettings();
  const customDir = settings.downloadDir?.trim() || null;
  const cachedKeys = await invoke<string[]>("moodle_check_cached_files_batch", {
    req: {
      items: items.map((it) => ({
        cache_key: it.cacheKey,
        timemodified: it.timemodified && it.timemodified > 0 ? it.timemodified : null,
      })),
      custom_dir: customDir,
    },
  });
  return new Set(cachedKeys);
}

const inFlightDownloads = new Map<string, Promise<string>>();

async function executeDownloadFileOnly(spec: {
  session: Session;
  fileUrl: string;
  cacheKey: string;
  timemodified?: number;
}): Promise<string> {
  const settings = await loadSettings();
  const customDir = settings.downloadDir?.trim() || undefined;
  const cached = await checkCachedFile(spec.cacheKey, customDir, spec.timemodified);
  if (cached) return cached;
  return invoke<string>("moodle_download_file", {
    req: {
      file_url: spec.fileUrl,
      token: spec.session.token,
      cache_key: spec.cacheKey,
      custom_dir: customDir ?? null,
      base_url: spec.session.baseUrl,
    },
  });
}

export function downloadFileOnly(
  session: Session,
  fileUrl: string,
  cacheKey: string,
  timemodified?: number
): Promise<string> {
  const flightKey = `${session.baseUrl}|${cacheKey}|${timemodified ?? ""}`;
  const existing = inFlightDownloads.get(flightKey);
  if (existing) return existing;

  const pending = executeDownloadFileOnly({
    session,
    fileUrl,
    cacheKey,
    timemodified,
  }).finally(() => {
    inFlightDownloads.delete(flightKey);
  });
  inFlightDownloads.set(flightKey, pending);
  return pending;
}

export async function downloadAndOpenFile(
  session: Session,
  fileUrl: string,
  cacheKey: string,
  timemodified?: number
): Promise<string> {
  const localPath = await downloadFileOnly(session, fileUrl, cacheKey, timemodified);
  await invoke("open_local_path", { path: localPath });
  return localPath;
}

export async function fetchMoodleText(
  session: Session,
  fileUrl: string
): Promise<string> {
  return invoke<string>("moodle_fetch_text", {
    req: {
      file_url: fileUrl,
      token: session.token,
      base_url: session.baseUrl,
    },
  });
}

export async function getLocalFilesMetadata(
  paths: string[]
): Promise<LocalFileMeta[]> {
  return invoke<LocalFileMeta[]>("get_local_files_metadata", { paths });
}

export async function getUnusedDraftItemId(session: Session): Promise<number> {
  const res = await moodleCall<{ itemid: number }>(
    session,
    "core_files_get_unused_draft_itemid"
  );
  return res?.itemid ?? 0;
}

export async function takePendingDeepLink(): Promise<string | null> {
  if (!isTauriEnv()) return null;
  try {
    return await invoke<string | null>("take_pending_deep_link");
  } catch {
    return null;
  }
}
