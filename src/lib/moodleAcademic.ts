// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { getSubmissionStatus, moodleCall } from "./moodle";
import { stripHtml } from "./utils";
import type {
  Assignment,
  CatalogCourse,
  Course,
  CourseCategory,
  CourseGroup,
  CourseParticipant,
  CourseQuiz,
  EnrolmentMethod,
  QuizAccessInfo,
  QuizAttempt,
  QuizAttemptReview,
  SelfEnrolInstanceInfo,
  Session,
  SubmissionStatus,
  TrackedAssignmentItem,
  TrackedAssignmentState,
} from "./types";

// ─── Quiz (mod_quiz) ────────────────────────────────────────────────────────

export async function getCourseQuizzes(
  session: Session,
  courseId: number
): Promise<CourseQuiz[]> {
  const res = await moodleCall<{ quizzes?: CourseQuiz[] }>(
    session,
    "mod_quiz_get_quizzes_by_courses",
    { "courseids[0]": courseId }
  );
  return res?.quizzes ?? [];
}

export async function getQuizUserAttempts(
  session: Session,
  req: { quizId: number; status?: "all" | "finished" | "unfinished" }
): Promise<QuizAttempt[]> {
  const res = await moodleCall<{ attempts?: QuizAttempt[] }>(
    session,
    "mod_quiz_get_user_attempts",
    {
      quizid: req.quizId,
      status: req.status ?? "all",
      includepreviews: 0,
    }
  );
  return res?.attempts ?? [];
}

export async function getQuizBestGrade(
  session: Session,
  quizId: number
): Promise<{ hasgrade: boolean; grade?: number }> {
  const res = await moodleCall<{ hasgrade?: boolean; grade?: number }>(
    session,
    "mod_quiz_get_user_best_grade",
    { quizid: quizId }
  );
  return {
    hasgrade: Boolean(res?.hasgrade),
    grade: typeof res?.grade === "number" ? res.grade : undefined,
  };
}

export async function getQuizAccessInfo(
  session: Session,
  quizId: number
): Promise<QuizAccessInfo> {
  return moodleCall<QuizAccessInfo>(
    session,
    "mod_quiz_get_quiz_access_information",
    { quizid: quizId }
  );
}

export async function getQuizAttemptReview(
  session: Session,
  attemptId: number
): Promise<QuizAttemptReview> {
  const res = await moodleCall<QuizAttemptReview>(
    session,
    "mod_quiz_get_attempt_review",
    { attemptid: attemptId, page: -1 }
  );
  return {
    grade: res?.grade,
    attempt: res?.attempt,
    questions: res?.questions ?? [],
    additionaldata: res?.additionaldata ?? [],
  };
}

// ─── Participants & Groups ──────────────────────────────────────────────────

async function fetchCourseArray<T>(
  session: Session,
  req: { wsfunction: string; courseId: number }
): Promise<T[]> {
  const res = await moodleCall<T[]>(session, req.wsfunction, {
    courseid: req.courseId,
  });
  return Array.isArray(res) ? res : [];
}

export const getCourseParticipants = (session: Session, courseId: number) =>
  fetchCourseArray<CourseParticipant>(session, {
    wsfunction: "core_enrol_get_enrolled_users",
    courseId,
  });

export async function getCourseUserGroups(
  session: Session,
  courseId: number
): Promise<CourseGroup[]> {
  const res = await moodleCall<{ groups?: CourseGroup[] }>(
    session,
    "core_group_get_course_user_groups",
    { courseid: courseId, userid: session.userid }
  );
  return res?.groups ?? [];
}

// ─── Global Course Catalog & Self-Enrollment ────────────────────────────────

export async function getCourseCategories(
  session: Session
): Promise<CourseCategory[]> {
  const res = await moodleCall<CourseCategory[]>(
    session,
    "core_course_get_categories",
    { addsubcategories: 1 }
  );
  return Array.isArray(res) ? res : [];
}

async function fetchCoursesByCategory(
  session: Session,
  categoryId: number
): Promise<{ total: number; courses: CatalogCourse[] }> {
  const res = await moodleCall<{ courses?: CatalogCourse[] }>(
    session,
    "core_course_get_courses_by_field",
    { field: "category", value: String(categoryId) }
  );
  const courses = res?.courses ?? [];
  return { total: courses.length, courses };
}

function filterCatalogByCategory(
  res: { total?: number; courses?: CatalogCourse[] },
  categoryId: number
): { total: number; courses: CatalogCourse[] } {
  const raw = res?.courses ?? [];
  if (categoryId <= 0) {
    return { total: res?.total ?? raw.length, courses: raw };
  }
  const courses = raw.filter((c) => c.categoryid === categoryId);
  return { total: courses.length, courses };
}

export async function searchCatalogCourses(
  session: Session,
  req: { query: string; categoryId?: number; page?: number; perpage?: number }
): Promise<{ total: number; courses: CatalogCourse[] }> {
  const trimmed = req.query.trim();
  const categoryId = req.categoryId ?? 0;
  if (categoryId > 0 && !trimmed) {
    return fetchCoursesByCategory(session, categoryId);
  }

  const res = await moodleCall<{ total?: number; courses?: CatalogCourse[] }>(
    session,
    "core_course_search_courses",
    {
      criterianame: "search",
      criteriavalue: trimmed,
      page: req.page ?? 0,
      perpage: req.perpage ?? 20,
    }
  );
  return filterCatalogByCategory(res, categoryId);
}

export const getCourseEnrolmentMethods = (session: Session, courseId: number) =>
  fetchCourseArray<EnrolmentMethod>(session, {
    wsfunction: "core_enrol_get_course_enrolment_methods",
    courseId,
  });

export async function getSelfEnrolInstanceInfo(
  session: Session,
  instanceId: number
): Promise<SelfEnrolInstanceInfo> {
  return moodleCall<SelfEnrolInstanceInfo>(
    session,
    "enrol_self_get_instance_info",
    { instanceid: instanceId }
  );
}

export async function selfEnrolCourse(
  session: Session,
  req: { courseId: number; password?: string; instanceId?: number }
): Promise<{ status: boolean; warnings?: Array<{ message: string }> }> {
  const params: Record<string, string | number> = {
    courseid: req.courseId,
  };
  if (req.password !== undefined && req.password !== "") {
    params.password = req.password;
  }
  if (req.instanceId) {
    params.instanceid = req.instanceId;
  }
  return moodleCall<{ status: boolean; warnings?: Array<{ message: string }> }>(
    session,
    "enrol_self_enrol_user",
    params
  );
}

// ─── Cross-Course Assignment Tracker ────────────────────────────────────────

function resolveEffectiveDueDate(
  assignment: Assignment,
  status: SubmissionStatus | null
): number {
  const extDue = status?.lastattempt?.extensionduedate;
  return extDue && extDue > 0 ? extDue : assignment.duedate;
}

function extractSubmissionState(status: SubmissionStatus | null): string | undefined {
  const attempt = status?.lastattempt;
  if (!attempt) return undefined;
  return (attempt.teamsubmission ?? attempt.submission)?.status;
}

function isAssignmentGraded(spec: {
  status: SubmissionStatus | null;
  gradeDisplay?: string;
}): boolean {
  return Boolean(spec.status?.lastattempt?.graded || spec.gradeDisplay);
}

function isOverdueDueDate(spec: { dueDate: number; nowSec: number }): boolean {
  return spec.dueDate > 0 && spec.dueDate < spec.nowSec;
}

function classifyTrackedState(spec: {
  status: SubmissionStatus | null;
  gradeDisplay?: string;
  effectiveDueDate: number;
  nowSec: number;
}): TrackedAssignmentState {
  if (isAssignmentGraded({ status: spec.status, gradeDisplay: spec.gradeDisplay })) {
    return "graded";
  }
  const subStatus = extractSubmissionState(spec.status);
  if (subStatus === "submitted") return "submitted";
  if (subStatus === "draft") return "draft";
  return isOverdueDueDate({ dueDate: spec.effectiveDueDate, nowSec: spec.nowSec })
    ? "overdue"
    : "pending";
}

function resolveTrackedState(spec: {
  assignment: Assignment;
  status: SubmissionStatus | null;
  nowSec: number;
}): { state: TrackedAssignmentState; gradeDisplay?: string; effectiveDueDate: number } {
  const effectiveDueDate = resolveEffectiveDueDate(spec.assignment, spec.status);
  const gradeDisplay = stripHtml(spec.status?.feedback?.gradefordisplay) || undefined;
  const state = classifyTrackedState({
    status: spec.status,
    gradeDisplay,
    effectiveDueDate,
    nowSec: spec.nowSec,
  });
  return { state, gradeDisplay, effectiveDueDate };
}

async function runWithConcurrency<T, R>(spec: {
  items: T[];
  limit: number;
  worker: (item: T) => Promise<R>;
}): Promise<R[]> {
  const results = new Array<R>(spec.items.length);
  let cursor = 0;

  async function next() {
    while (cursor < spec.items.length) {
      const idx = cursor++;
      results[idx] = await spec.worker(spec.items[idx]);
    }
  }

  const workerCount = Math.min(spec.limit, spec.items.length);
  await Promise.all(Array.from({ length: workerCount }, () => next()));
  return results;
}

export async function getTrackedAssignments(
  session: Session,
  courses: Course[]
): Promise<TrackedAssignmentItem[]> {
  if (courses.length === 0) return [];
  const params: Record<string, number> = {};
  courses.forEach((c, idx) => {
    params[`courseids[${idx}]`] = c.id;
  });

  const res = await moodleCall<{
    courses?: Array<{ id: number; fullname?: string; assignments?: Assignment[] }>;
  }>(session, "mod_assign_get_assignments", params);

  const courseNameMap = new Map(courses.map((c) => [c.id, c.fullname]));
  const flat: Array<{ assignment: Assignment; courseId: number; courseName: string }> = [];
  for (const c of res?.courses ?? []) {
    const courseName = courseNameMap.get(c.id) ?? c.fullname ?? "Mata Kuliah";
    for (const assignment of c.assignments ?? []) {
      flat.push({ assignment, courseId: c.id, courseName });
    }
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const tracked = await runWithConcurrency({
    items: flat,
    limit: 5,
    worker: async (entry) => {
      const status = await getSubmissionStatus(session, entry.assignment.id).catch(
        () => null
      );
      const resolved = resolveTrackedState({
        assignment: entry.assignment,
        status,
        nowSec,
      });
      return {
        assignment: entry.assignment,
        courseId: entry.courseId,
        courseName: entry.courseName,
        ...resolved,
      };
    },
  });

  return tracked.sort((a, b) => {
    const aDue = a.effectiveDueDate || Number.MAX_SAFE_INTEGER;
    const bDue = b.effectiveDueDate || Number.MAX_SAFE_INTEGER;
    return aDue - bDue;
  });
}
