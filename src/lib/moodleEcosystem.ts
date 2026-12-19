import { moodleCall } from "./moodle";
import type {
  BbbActivity,
  BbbMeetingInfo,
  BbbRecording,
  ChoiceActivity,
  ChoiceOption,
  CourseNote,
  JournalEntry,
  PrivateFileItem,
  PrivateFilesInfo,
  Session,
  UserBadge,
  ZoomActivity,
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

export const getCourseZooms = (session: Session, courseId: number) =>
  fetchNamedList<ZoomActivity>(session, {
    wsfunction: "mod_zoom_get_zoom_by_courses",
    params: { "courseids[0]": courseId },
    field: "zooms",
  });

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

export const getBbbRecordings = (session: Session, bbbId: number) =>
  fetchNamedList<BbbRecording>(session, {
    wsfunction: "mod_bigbluebuttonbn_get_recordings",
    params: { bigbluebuttonbnid: bbbId },
    field: "recordings",
  });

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
  journalId: number
): Promise<JournalEntry | null> {
  const res = await moodleCall<{ entry?: JournalEntry }>(
    session,
    "mod_journal_get_entry",
    { journalid: journalId }
  );
  return res?.entry ?? null;
}

export async function saveJournalEntry(
  session: Session,
  req: { journalId: number; text: string }
): Promise<void> {
  await moodleCall(session, "mod_journal_set_entry", {
    journalid: req.journalId,
    text: req.text,
  });
}

// ─── Private Files, Badges & Course Notes ───────────────────────────────────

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

export async function getCourseNotes(
  session: Session,
  courseId: number
): Promise<CourseNote[]> {
  const res = await moodleCall<{
    personalnotes?: CourseNote[];
    coursenotes?: CourseNote[];
    sitenotes?: CourseNote[];
  }>(session, "core_notes_get_course_notes", {
    courseid: courseId,
    userid: session.userid,
  });
  return [
    ...(res?.personalnotes ?? []),
    ...(res?.coursenotes ?? []),
    ...(res?.sitenotes ?? []),
  ];
}

export async function createCourseNote(
  session: Session,
  req: { courseId: number; text: string }
): Promise<void> {
  await moodleCall(session, "core_notes_create_notes", {
    "notes[0][userid]": session.userid,
    "notes[0][publishstate]": "personal",
    "notes[0][courseid]": req.courseId,
    "notes[0][text]": req.text,
    "notes[0][format]": 1,
  });
}
