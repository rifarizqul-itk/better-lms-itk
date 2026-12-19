import { moodleCall } from "./moodle";
import type {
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
  assign: "mod_assign_view_assignment",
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
