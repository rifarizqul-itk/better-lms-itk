import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { loadSettings } from "./storage";
import type {
  Assignment,
  CalendarEvent,
  Course,
  CourseSection,
  GradeItem,
  GradeOverviewItem,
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

export async function moodleCall<T = unknown>(
  session: Pick<Session, "baseUrl" | "token">,
  wsfunction: string,
  params: Record<string, string | number | boolean> = {}
): Promise<T> {
  const stringParams: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    stringParams[k] = typeof v === "boolean" ? (v ? "1" : "0") : String(v);
  }
  return invoke<T>("moodle_call", {
    baseUrl: session.baseUrl,
    token: session.token,
    wsfunction,
    params: stringParams,
  });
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
  const res = await moodleCall<{ courses: Course[] }>(
    session,
    "core_course_get_enrolled_courses_by_timeline_classification",
    {
      classification,
      limit: 60,
      offset: 0,
      sort: "fullname",
    }
  );
  return res?.courses ?? [];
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

export async function getUpcomingEvents(
  session: Session,
  limit = 25
): Promise<CalendarEvent[]> {
  const now = Math.floor(Date.now() / 1000);
  // Include events overdue within the last 7 days as well as upcoming
  const sevenDaysAgo = now - 7 * 86400;
  const res = await moodleCall<{ events: CalendarEvent[] }>(
    session,
    "core_calendar_get_action_events_by_timesort",
    {
      timesortfrom: sevenDaysAgo,
      limitnum: limit,
    }
  );
  return res?.events ?? [];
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

export async function getCourseGradeItems(
  session: Session,
  courseId: number
): Promise<GradeItem[]> {
  const res = await moodleCall<{
    usergrades?: Array<{ gradeitems: GradeItem[] }>;
  }>(session, "gradereport_user_get_grade_items", {
    courseid: courseId,
    userid: session.userid,
  });
  return res?.usergrades?.[0]?.gradeitems ?? [];
}

export async function getNotifications(
  session: Session,
  limit = 25
): Promise<{ notifications: MoodleNotification[]; unreadcount: number }> {
  const res = await moodleCall<{
    notifications: MoodleNotification[];
    unreadcount: number;
  }>(session, "message_popup_get_popup_notifications", {
    useridto: session.userid,
    limit,
    offset: 0,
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

export async function openInWebAutologin(
  session: Session,
  targetUrl: string,
  options?: {
    mode?: "in-app" | "external";
    useAutologin?: boolean;
    title?: string;
  }
): Promise<{ usedAutologin: boolean; note?: string }> {
  const mode = options?.mode ?? "in-app";
  const allowAutologin = options?.useAutologin ?? true;

  const launchUrl = async (urlToOpen: string) => {
    if (mode === "in-app" && isTauriEnv()) {
      try {
        await invoke("open_in_app_browser", {
          url: urlToOpen,
          title: options?.title ?? "E-Learning ITK — In-App Browser",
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
          ? "Auto-login kena cooldown 6 menit Moodle, dibuka langsung tanpa auto-login."
          : `Auto-login tidak tersedia (${msg}), dibuka langsung.`,
      };
    }
  }
  await launchUrl(targetUrl);
  return { usedAutologin: false };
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
  customDir?: string
): Promise<string | null> {
  return invoke<string | null>("moodle_check_cached_file", {
    cacheKey,
    customDir: customDir || null,
  });
}

export async function downloadAndOpenFile(
  session: Session,
  fileUrl: string,
  cacheKey: string
): Promise<string> {
  const settings = await loadSettings();
  const customDir = settings.downloadDir?.trim() || undefined;
  const cached = await checkCachedFile(cacheKey, customDir);
  const localPath =
    cached ??
    (await invoke<string>("moodle_download_file", {
      fileUrl,
      token: session.token,
      cacheKey,
      customDir: customDir ?? null,
    }));
  await invoke("open_local_path", { path: localPath });
  return localPath;
}
