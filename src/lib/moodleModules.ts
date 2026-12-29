// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { moodleCall } from "./moodle";
import { stripHtml } from "./utils";
import type {
  Course,
  CourseAnnouncement,
  CourseBook,
  CourseForum,
  CoursePage,
  ForumDiscussion,
  ForumPost,
  Session,
  SubmissionComment,
} from "./types";

export type ActivityViewTarget =
  | { kind: "course"; courseId: number }
  | { kind: "resource"; resourceId: number }
  | { kind: "url"; urlId: number }
  | { kind: "page"; pageId: number }
  | { kind: "folder"; folderId: number }
  | { kind: "assign"; assignId: number }
  | { kind: "book"; bookId: number; chapterId?: number }
  | { kind: "forum"; forumId: number }
  | { kind: "discussion"; discussionId: number };

const VIEW_FN_MAP: Record<ActivityViewTarget["kind"], string> = {
  course: "core_course_view_course",
  resource: "mod_resource_view_resource",
  url: "mod_url_view_url",
  page: "mod_page_view_page",
  folder: "mod_folder_view_folder",
  assign: "mod_assign_view_assign",
  book: "mod_book_view_book",
  forum: "mod_forum_view_forum",
  discussion: "mod_forum_view_forum_discussion",
};

function buildViewParams(target: ActivityViewTarget): Record<string, number> {
  const params: Record<string, number> = {};
  for (const [k, v] of Object.entries(target)) {
    if (k !== "kind" && typeof v === "number") {
      params[k.toLowerCase()] = v;
    }
  }
  return params;
}

export async function logActivityView(
  session: Session,
  target: ActivityViewTarget
): Promise<void> {
  try {
    await moodleCall(session, VIEW_FN_MAP[target.kind], buildViewParams(target));
  } catch {
    // View logging is best-effort and must never interrupt user flow
  }
}

async function fetchCourseList<T>(
  session: Session,
  spec: { wsfunction: string; courseId: number; field?: string }
): Promise<T[]> {
  const res = await moodleCall<Record<string, T[]> | T[]>(
    session,
    spec.wsfunction,
    { "courseids[0]": spec.courseId }
  );
  if (spec.field) {
    return (res as Record<string, T[]>)?.[spec.field] ?? [];
  }
  return Array.isArray(res) ? res : [];
}

export const getCoursePages = (session: Session, query: { courseId: number }) =>
  fetchCourseList<CoursePage>(session, {
    wsfunction: "mod_page_get_pages_by_courses",
    courseId: query.courseId,
    field: "pages",
  });

export const getCourseBooks = (session: Session, query: { courseId: number }) =>
  fetchCourseList<CourseBook>(session, {
    wsfunction: "mod_book_get_books_by_courses",
    courseId: query.courseId,
    field: "books",
  });

export const getCourseForums = (session: Session, query: { courseId: number }) =>
  fetchCourseList<CourseForum>(session, {
    wsfunction: "mod_forum_get_forums_by_courses",
    courseId: query.courseId,
  });

export async function getForumDiscussions(
  session: Session,
  query: { forumId: number; page?: number; perpage?: number }
): Promise<ForumDiscussion[]> {
  const res = await moodleCall<{ discussions?: ForumDiscussion[] }>(
    session,
    "mod_forum_get_forum_discussions",
    {
      forumid: query.forumId,
      sortorder: 1,
      page: query.page ?? 0,
      perpage: query.perpage ?? 20,
    }
  );
  return res?.discussions ?? [];
}

function resolveDiscussionTimestamp(disc: ForumDiscussion): number {
  return disc.created && disc.created > 0 ? disc.created : disc.timemodified;
}

function toCourseAnnouncement(spec: {
  disc: ForumDiscussion;
  forum: CourseForum;
  courseName: string;
  timestamp: number;
}): CourseAnnouncement {
  const { disc, forum, courseName, timestamp } = spec;
  return {
    discussionId: disc.discussion || disc.id,
    forumId: forum.id,
    cmid: forum.cmid,
    courseId: forum.course,
    courseName,
    subject: disc.subject || disc.name || "Pengumuman",
    preview: stripHtml(disc.message).slice(0, 140),
    authorName: disc.userfullname,
    timestamp,
    pinned: disc.pinned,
  };
}

function filterRecentDiscussionsPage(spec: {
  batch: ForumDiscussion[];
  forum: CourseForum;
  courseName: string;
  cutoffSec: number;
}): { items: CourseAnnouncement[]; hitOlder: boolean } {
  const items: CourseAnnouncement[] = [];
  let hitOlder = false;
  for (const disc of spec.batch) {
    const timestamp = resolveDiscussionTimestamp(disc);
    if (timestamp < spec.cutoffSec) {
      if (!disc.pinned) hitOlder = true;
      continue;
    }
    items.push(
      toCourseAnnouncement({
        disc,
        forum: spec.forum,
        courseName: spec.courseName,
        timestamp,
      })
    );
  }
  return { items, hitOlder };
}

async function fetchRecentForumDiscussions(spec: {
  session: Session;
  forum: CourseForum;
  courseName: string;
  cutoffSec: number;
}): Promise<CourseAnnouncement[]> {
  const PAGE_SIZE = 20;
  const MAX_PAGES = 5;
  const collected: CourseAnnouncement[] = [];

  for (let page = 0; page < MAX_PAGES; page++) {
    const batch = await getForumDiscussions(spec.session, {
      forumId: spec.forum.id,
      page,
      perpage: PAGE_SIZE,
    });
    if (batch.length === 0) break;
    const { items, hitOlder } = filterRecentDiscussionsPage({
      batch,
      forum: spec.forum,
      courseName: spec.courseName,
      cutoffSec: spec.cutoffSec,
    });
    collected.push(...items);
    if (hitOlder || batch.length < PAGE_SIZE) break;
  }
  return collected;
}

export async function getRecentAnnouncements(
  session: Session,
  courses: Course[],
  days = 14
): Promise<CourseAnnouncement[]> {
  if (courses.length === 0) return [];
  const params: Record<string, number> = {};
  courses.forEach((c, idx) => {
    params[`courseids[${idx}]`] = c.id;
  });

  const forums = await moodleCall<CourseForum[]>(
    session,
    "mod_forum_get_forums_by_courses",
    params
  );
  const newsForums = (Array.isArray(forums) ? forums : []).filter(
    (f) => f.type === "news"
  );
  if (newsForums.length === 0) return [];

  const courseNameMap = new Map(courses.map((c) => [c.id, c.fullname]));
  const cutoffSec = Math.floor(Date.now() / 1000) - days * 86400;

  const chunks = await Promise.all(
    newsForums.map((forum) =>
      fetchRecentForumDiscussions({
        session,
        forum,
        courseName: courseNameMap.get(forum.course) ?? "Mata Kuliah",
        cutoffSec,
      }).catch(() => [] as CourseAnnouncement[])
    )
  );

  return chunks.flat().sort((a, b) => b.timestamp - a.timestamp);
}

export async function getDiscussionPosts(
  session: Session,
  query: { discussionId: number }
): Promise<ForumPost[]> {
  const res = await moodleCall<{ posts?: ForumPost[] }>(
    session,
    "mod_forum_get_discussion_posts",
    {
      discussionid: query.discussionId,
      sortby: "created",
      sortdirection: "ASC",
    }
  );
  return res?.posts ?? [];
}

export async function submitForumPost(
  session: Session,
  payload:
    | { mode: "discussion"; forumId: number; subject: string; messageHtml: string }
    | { mode: "reply"; postId: number; subject: string; messageHtml: string }
): Promise<number> {
  if (payload.mode === "discussion") {
    const res = await moodleCall<{ discussionid?: number }>(
      session,
      "mod_forum_add_discussion",
      {
        forumid: payload.forumId,
        subject: payload.subject,
        message: payload.messageHtml,
      }
    );
    return res?.discussionid ?? 0;
  }
  const res = await moodleCall<{ postid?: number }>(
    session,
    "mod_forum_add_discussion_post",
    {
      postid: payload.postId,
      subject: payload.subject,
      message: payload.messageHtml,
    }
  );
  return res?.postid ?? 0;
}

export async function getSubmissionComments(
  session: Session,
  query: { cmid: number; submissionId: number }
): Promise<SubmissionComment[]> {
  const res = await moodleCall<{ comments?: SubmissionComment[] }>(
    session,
    "core_comment_get_comments",
    {
      contextlevel: "module",
      instanceid: query.cmid,
      component: "assignsubmission_comments",
      area: "submission_comments",
      itemid: query.submissionId,
      page: 0,
    }
  );
  return res?.comments ?? [];
}

export async function addSubmissionComment(
  session: Session,
  payload: { cmid: number; submissionId: number; content: string }
): Promise<void> {
  await moodleCall(session, "core_comment_add_comments", {
    "comments[0][contextlevel]": "module",
    "comments[0][instanceid]": payload.cmid,
    "comments[0][component]": "assignsubmission_comments",
    "comments[0][area]": "submission_comments",
    "comments[0][itemid]": payload.submissionId,
    "comments[0][content]": payload.content,
  });
}
