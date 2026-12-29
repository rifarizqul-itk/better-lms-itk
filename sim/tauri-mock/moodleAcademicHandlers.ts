// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import type { Course, CourseSection, SubmissionStatus } from "@/lib/types";
import { allocateSimId, type SimMockState } from "../mockData/stateStore";

export type RpcParams = Record<string, string>;
export type RpcHandler = (params: RpcParams, state: SimMockState) => unknown;

function numParam(params: RpcParams, key: string, fallback = 0): number {
  const n = Number(params[key]);
  return Number.isFinite(n) ? n : fallback;
}

function extractCourseIdParams(params: RpcParams): number[] {
  const ids: number[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (k.startsWith("courseids[")) {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) ids.push(n);
    }
  }
  return ids;
}

function filterCoursesByClassification(
  courses: Course[],
  classification: string
): Course[] {
  const nowSec = Math.floor(Date.now() / 1000);
  if (classification === "favourites") return courses.filter((c) => c.isfavourite);
  if (classification === "past") return courses.filter((c) => (c.enddate ?? Infinity) < nowSec);
  if (classification === "future") return courses.filter((c) => (c.startdate ?? 0) > nowSec);
  if (classification === "inprogress") {
    return courses.filter((c) => (c.enddate ?? Infinity) >= nowSec);
  }
  return courses;
}

function updateModuleCompletion(
  sectionsByCourse: Record<number, CourseSection[]>,
  cmid: number,
  completed: boolean
): void {
  const nowSec = Math.floor(Date.now() / 1000);
  for (const sections of Object.values(sectionsByCourse)) {
    for (const sec of sections) {
      const mod = sec.modules.find((m) => m.id === cmid);
      if (mod) {
        mod.completiondata = {
          ...(mod.completiondata ?? { state: 0 }),
          state: completed ? 1 : 0,
          timecompleted: completed ? nowSec : undefined,
        };
        return;
      }
    }
  }
}

function saveSubmission(params: RpcParams, state: SimMockState): unknown[] {
  const assignId = numParam(params, "assignmentid");
  const nowSec = Math.floor(Date.now() / 1000);
  const current: SubmissionStatus = state.submissionStatusByAssign[assignId] ?? {
    lastattempt: {
      submission: { id: allocateSimId(), userid: state.siteInfo.userid, status: "draft", timemodified: nowSec, plugins: [] },
      canedit: true,
      cansubmit: true,
      locked: false,
      graded: false,
    },
  };
  const sub = current.lastattempt?.submission;
  if (sub) {
    sub.status = "draft";
    sub.timemodified = nowSec;
    const textHtml = params["plugindata[onlinetext_editor][text]"];
    if (textHtml !== undefined) {
      const plugins = sub.plugins ?? [];
      const existing = plugins.find((p) => p.type === "onlinetext");
      if (existing) {
        existing.editorfields = [{ name: "onlinetext", text: textHtml }];
      } else {
        plugins.push({
          type: "onlinetext",
          name: "Online text",
          editorfields: [{ name: "onlinetext", text: textHtml }],
        });
      }
      sub.plugins = plugins;
    }
  }
  if (current.lastattempt) {
    current.lastattempt.cansubmit = true;
  }
  state.submissionStatusByAssign[assignId] = current;
  return [];
}

function submitForGrading(params: RpcParams, state: SimMockState): unknown[] {
  const assignId = numParam(params, "assignmentid");
  const current = state.submissionStatusByAssign[assignId];
  if (current?.lastattempt?.submission) {
    current.lastattempt.submission.status = "submitted";
    current.lastattempt.submission.timemodified = Math.floor(Date.now() / 1000);
    current.lastattempt.canedit = false;
    current.lastattempt.cansubmit = false;
  }
  return [];
}

export const ACADEMIC_RPC_HANDLERS: Record<string, RpcHandler> = {
  core_course_get_enrolled_courses_by_timeline_classification: (params, state) => {
    const classification = params.classification || "inprogress";
    const offset = numParam(params, "offset", 0);
    const limit = numParam(params, "limit", 60);
    const filtered = filterCoursesByClassification(state.courses, classification);
    const slice = filtered.slice(offset, offset + limit);
    return { courses: slice, nextoffset: offset + slice.length };
  },

  core_course_set_favourite_courses: (params, state) => {
    const courseId = numParam(params, "courses[0][id]");
    const fav = params["courses[0][favourite]"] === "1";
    const found = state.courses.find((c) => c.id === courseId);
    if (found) found.isfavourite = fav;
    return { warnings: [] };
  },

  core_course_get_contents: (params, state) => {
    const courseId = numParam(params, "courseid");
    return state.sectionsByCourse[courseId] ?? [];
  },

  core_completion_update_activity_completion_status_manually: (params, state) => {
    const cmid = numParam(params, "cmid");
    const completed = params.completed === "1";
    updateModuleCompletion(state.sectionsByCourse, cmid, completed);
    return { status: true };
  },

  mod_assign_get_assignments: (params, state) => {
    const courseIds = extractCourseIdParams(params);
    return {
      courses: courseIds.map((courseId) => ({
        id: courseId,
        assignments: state.assignmentsByCourse[courseId] ?? [],
      })),
    };
  },

  mod_assign_get_submission_status: (params, state) => {
    const assignId = numParam(params, "assignid");
    return (
      state.submissionStatusByAssign[assignId] ?? {
        lastattempt: {
          submission: { id: 0, status: "new", timemodified: 0, plugins: [] },
          canedit: true,
          cansubmit: false,
          locked: false,
          graded: false,
        },
      }
    );
  },

  mod_assign_save_submission: saveSubmission,
  mod_assign_submit_for_grading: submitForGrading,

  gradereport_overview_get_course_grades: (_params, state) => ({
    grades: state.gradeOverview,
  }),

  gradereport_user_get_grade_items: (params, state) => {
    const courseId = numParam(params, "courseid");
    return {
      usergrades: [{ gradeitems: state.gradeItemsByCourse[courseId] ?? [] }],
    };
  },

  mod_page_get_pages_by_courses: (params, state) => ({
    pages: state.pagesByCourse[numParam(params, "courseids[0]")] ?? [],
  }),

  mod_book_get_books_by_courses: (params, state) => ({
    books: state.booksByCourse[numParam(params, "courseids[0]")] ?? [],
  }),

  mod_quiz_get_quizzes_by_courses: (params, state) => ({
    quizzes: state.quizzesByCourse[numParam(params, "courseids[0]")] ?? [],
  }),

  mod_quiz_get_user_attempts: (params, state) => ({
    attempts: state.quizAttemptsByQuiz[numParam(params, "quizid")] ?? [],
  }),

  mod_quiz_get_user_best_grade: (params, state) => {
    const attempts = state.quizAttemptsByQuiz[numParam(params, "quizid")] ?? [];
    if (attempts.length === 0) return { hasgrade: false };
    return { hasgrade: true, grade: 85 };
  },

  mod_quiz_get_quiz_access_information: (params, state) =>
    state.quizAccessByQuiz[numParam(params, "quizid")] ?? {
      canattempt: false,
      preventaccessreasons: ["Kuis simulasi belum dibuka."],
    },

  mod_quiz_get_attempt_review: (params, state) =>
    state.quizReviewByAttempt[numParam(params, "attemptid")] ?? { questions: [] },

  core_enrol_get_enrolled_users: (params, state) =>
    state.participantsByCourse[numParam(params, "courseid")] ??
    state.participantsByCourse[101] ??
    [],

  core_group_get_course_user_groups: (params, state) => ({
    groups: state.groupsByCourse[numParam(params, "courseid")] ?? [],
  }),

  core_course_get_categories: (_params, state) => state.categories,

  core_course_get_courses_by_field: (params, state) => {
    const catId = Number(params.value);
    return {
      courses: state.catalogCourses.filter((c) => c.categoryid === catId),
    };
  },

  core_course_search_courses: (params, state) => {
    const q = (params.criteriavalue || "").toLowerCase();
    const matched = q
      ? state.catalogCourses.filter(
          (c) =>
            c.fullname.toLowerCase().includes(q) ||
            c.shortname.toLowerCase().includes(q)
        )
      : state.catalogCourses;
    return { total: matched.length, courses: matched };
  },

  core_enrol_get_course_enrolment_methods: (params) => {
    const courseId = numParam(params, "courseid");
    return [
      { id: 901, courseid: courseId, type: "self", name: "Self enrolment (Student)", status: true },
    ];
  },

  enrol_self_get_instance_info: (params) => ({
    id: numParam(params, "instanceid", 901),
    courseid: 201,
    name: "Self enrolment (Student)",
    status: true,
    enrolpassword: null,
  }),

  enrol_self_enrol_user: (params, state) => {
    const courseId = numParam(params, "courseid");
    const cat = state.catalogCourses.find((c) => c.id === courseId);
    if (cat && !state.courses.some((c) => c.id === courseId)) {
      const nowSec = Math.floor(Date.now() / 1000);
      state.courses.push({
        id: cat.id,
        shortname: cat.shortname,
        fullname: cat.fullname,
        displayname: cat.fullname,
        coursecategory: cat.categoryname,
        progress: 0,
        hasprogress: true,
        isfavourite: false,
        startdate: nowSec,
        enddate: nowSec + 90 * 86400,
      });
    }
    return { status: true, warnings: [] };
  },
};
