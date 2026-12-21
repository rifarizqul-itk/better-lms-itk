import { moodleCall } from "./moodle";
import type {
  CatalogCourse,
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
