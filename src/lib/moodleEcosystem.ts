// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { moodleCall } from "./moodle";
import { stripHtml } from "./utils";
import type {
  BbbActivity,
  BbbMeetingInfo,
  BbbRecording,
  ChoiceActivity,
  ChoiceOption,
  JournalEntry,
  PrivateFileItem,
  PrivateFilesInfo,
  Session,
  UserBadge,
  UserProfile,
  ZoomState,
} from "./types";

// ─── Online Classes (Zoom, MS Teams, BigBlueButton) ─────────────────────────

async function fetchNamedList<T>(
  session: Session,
  req: { wsfunction: string; params: Record<string, string | number>; field: string }
): Promise<T[]> {
  const res = await moodleCall<Record<string, T[] | undefined>>(
    session,
    req.wsfunction,
    req.params
  );
  const list = res?.[req.field];
  return Array.isArray(list) ? list : [];
}

export async function getZoomState(
  session: Session,
  cmid: number
): Promise<ZoomState> {
  return moodleCall<ZoomState>(session, "mod_zoom_get_state", {
    zoomid: cmid,
  });
}

export const getCourseBbbActivities = (session: Session, courseId: number) =>
  fetchNamedList<BbbActivity>(session, {
    wsfunction: "mod_bigbluebuttonbn_get_bigbluebuttonbns_by_courses",
    params: { "courseids[0]": courseId },
    field: "bigbluebuttonbns",
  });

export async function getBbbMeetingInfo(
  session: Session,
  bbbId: number
): Promise<BbbMeetingInfo> {
  return moodleCall<BbbMeetingInfo>(session, "mod_bigbluebuttonbn_meeting_info", {
    bigbluebuttonbnid: bbbId,
    updatecache: 1,
  });
}

function parseBbbTableRecordings(rawData?: string): BbbRecording[] {
  if (!rawData) return [];
  try {
    const parsed = JSON.parse(rawData) as Array<Record<string, unknown>>;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((row, idx) => {
      const playbackHtml = String(row.playback ?? "");
      const hrefMatch = playbackHtml.match(/href=["']([^"']+)["']/i);
      return {
        recordingid: String(row.recordingid ?? row.id ?? idx),
        name: stripHtml(String(row.recording ?? row.name ?? `Rekaman #${idx + 1}`)),
        date: row.date ? stripHtml(String(row.date)) : undefined,
        playbacks: hrefMatch ? [{ type: "presentation", url: hrefMatch[1] }] : [],
      };
    });
  } catch {
    return [];
  }
}

export async function getBbbRecordings(
  session: Session,
  bbbId: number
): Promise<BbbRecording[]> {
  const res = await moodleCall<{
    recordings?: BbbRecording[];
    tabledata?: { data?: string };
  }>(session, "mod_bigbluebuttonbn_get_recordings", {
    bigbluebuttonbnid: bbbId,
  });
  if (Array.isArray(res?.recordings)) return res.recordings;
  return parseBbbTableRecordings(res?.tabledata?.data);
}

// ─── ITK & Moodle Extra Activities (Choice, Journal) ────────────────────────

export const getCourseChoices = (session: Session, courseId: number) =>
  fetchNamedList<ChoiceActivity>(session, {
    wsfunction: "mod_choice_get_choices_by_courses",
    params: { "courseids[0]": courseId },
    field: "choices",
  });

export const getChoiceOptions = (session: Session, choiceId: number) =>
  fetchNamedList<ChoiceOption>(session, {
    wsfunction: "mod_choice_get_choice_options",
    params: { choiceid: choiceId },
    field: "options",
  });

export async function submitChoiceResponse(
  session: Session,
  req: { choiceId: number; responseIds: number[] }
): Promise<void> {
  const params: Record<string, string | number> = { choiceid: req.choiceId };
  req.responseIds.forEach((id, idx) => {
    params[`responses[${idx}]`] = id;
  });
  await moodleCall(session, "mod_choice_submit_choice_response", params);
}

export async function getJournalEntry(
  session: Session,
  cmid: number
): Promise<JournalEntry | null> {
  const res = await moodleCall<{ entry?: JournalEntry }>(
    session,
    "mod_journal_get_entry",
    { journalid: cmid }
  );
  return res?.entry ?? null;
}

export async function saveJournalEntry(
  session: Session,
  req: { cmid: number; text: string }
): Promise<void> {
  await moodleCall(session, "mod_journal_set_text", {
    journalid: req.cmid,
    text: req.text,
  });
}

// ─── Private Files & Badges ─────────────────────────────────────────────────

export async function getPrivateFilesInfo(
  session: Session
): Promise<PrivateFilesInfo> {
  return moodleCall<PrivateFilesInfo>(
    session,
    "core_user_get_private_files_info",
    { userid: session.userid }
  );
}

export async function getPrivateFilesList(
  session: Session
): Promise<PrivateFileItem[]> {
  const res = await moodleCall<{ files?: PrivateFileItem[] }>(
    session,
    "core_files_get_files",
    {
      contextid: -1,
      component: "user",
      filearea: "private",
      itemid: 0,
      filepath: "/",
      filename: "",
      contextlevel: "user",
      instanceid: session.userid,
    }
  );
  return (res?.files ?? []).filter((f) => !f.isdir && Boolean(f.url));
}

export async function addPrivateFilesFromDraft(
  session: Session,
  draftId: number
): Promise<void> {
  await moodleCall(session, "core_user_add_user_private_files", {
    draftid: draftId,
  });
}

export async function getUserBadges(session: Session): Promise<UserBadge[]> {
  const res = await moodleCall<{ badges?: UserBadge[] }>(
    session,
    "core_badges_get_user_badges",
    { userid: session.userid, page: 0, perpage: 50 }
  );
  return res?.badges ?? [];
}

// ─── User Profile ───────────────────────────────────────────────────────────

function rewriteMoodlePluginfileUrl(spec: { parsed: URL; token: string }): string {
  const { parsed, token } = spec;
  const isRawPluginfile =
    parsed.pathname.includes("/pluginfile.php/") &&
    !parsed.pathname.includes("/webservice/pluginfile.php/");
  if (isRawPluginfile) {
    parsed.pathname = parsed.pathname.replace(
      "/pluginfile.php/",
      "/webservice/pluginfile.php/"
    );
  }
  const isWsPluginfile = parsed.pathname.includes("/webservice/pluginfile.php/");
  if (isWsPluginfile && !parsed.searchParams.has("token")) {
    parsed.searchParams.set("token", token);
  }
  return parsed.toString();
}

export function resolveMoodleAvatarUrl(
  spec: { rawUrl?: string; session: Pick<Session, "baseUrl" | "token"> }
): string | undefined {
  const trimmed = spec.rawUrl?.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return trimmed;

  try {
    const parsed = new URL(trimmed);
    const base = new URL(spec.session.baseUrl);
    if (parsed.host.toLowerCase() !== base.host.toLowerCase()) return trimmed;
    return rewriteMoodlePluginfileUrl({ parsed, token: spec.session.token });
  } catch {
    return trimmed;
  }
}

export async function getUserProfile(session: Session): Promise<UserProfile | null> {
  const res = await moodleCall<UserProfile[]>(
    session,
    "core_user_get_users_by_field",
    {
      field: "id",
      "values[0]": session.userid,
    }
  );
  if (!Array.isArray(res) || res.length === 0) return null;
  return res[0];
}

export async function updateUserProfilePicture(
  session: Session,
  req: { draftItemId: number }
): Promise<{ success: boolean; profileimageurl?: string }> {
  const res = await moodleCall<{ success?: boolean; profileimageurl?: string }>(
    session,
    "core_user_update_picture",
    {
      draftitemid: req.draftItemId,
      userid: 0,
      delete: 0,
    }
  );
  return {
    success: Boolean(res?.success),
    profileimageurl: res?.profileimageurl,
  };
}
