// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

export interface Session {
  baseUrl: string;
  token: string;
  privatetoken?: string;
  userid: number;
  username: string;
  fullname: string;
  userpictureurl?: string;
  sitename: string;
  usermaxuploadfilesize: number;
}

export interface SiteInfo {
  sitename: string;
  username: string;
  fullname: string;
  userid: number;
  userpictureurl?: string;
  release?: string;
  usermaxuploadfilesize?: number;
  downloadfiles?: number;
  uploadfiles?: number;
}

export interface Course {
  id: number;
  shortname: string;
  fullname: string;
  displayname?: string;
  coursecategory?: string;
  progress?: number | null;
  hasprogress?: boolean;
  isfavourite?: boolean;
  hidden?: boolean;
  courseimage?: string;
  viewurl?: string;
  startdate?: number;
  enddate?: number;
}

export interface CalendarEvent {
  id: number;
  name: string;
  description?: string;
  modulename?: string;
  instance?: number;
  timesort: number;
  timestart: number;
  overdue?: boolean;
  url?: string;
  action?: {
    name: string;
    url: string;
    actionable: boolean;
  };
  course?: {
    id: number;
    fullname: string;
    shortname: string;
    coursecategory?: string;
  };
}

export interface ModuleContent {
  type: string;
  filename: string;
  filepath: string;
  filesize: number;
  fileurl: string;
  timemodified?: number;
  mimetype?: string;
}

export interface CourseModule {
  id: number; // cmid
  instance?: number;
  name: string;
  modname: string;
  modplural?: string;
  url?: string;
  description?: string;
  visible?: number;
  uservisible?: boolean;
  contents?: ModuleContent[];
  completion?: number;
  completiondata?: {
    state: number; // 0 = incomplete, 1 = complete, 2 = pass, 3 = fail
    timecompleted?: number;
    isautomatic?: boolean;
  };
}

export interface CourseSection {
  id: number;
  name: string;
  section: number;
  summary?: string;
  visible?: number;
  modules: CourseModule[];
}

export interface AssignConfig {
  plugin: string;
  subtype: string;
  name: string;
  value: string;
}

export interface Assignment {
  id: number;
  cmid: number;
  course: number;
  name: string;
  intro?: string;
  duedate: number;
  cutoffdate: number;
  allowsubmissionsfromdate: number;
  grade: number;
  submissiondrafts: number;
  requiresubmissionstatement: number;
  teamsubmission: number;
  introattachments?: ModuleContent[];
  configs?: AssignConfig[];
}

export interface SubmissionPluginFile {
  filename: string;
  filepath: string;
  filesize: number;
  fileurl: string;
  timemodified?: number;
  mimetype?: string;
}

export interface SubmissionPlugin {
  type: string;
  name?: string;
  fileareas?: Array<{
    area: string;
    files: SubmissionPluginFile[];
  }>;
  editorfields?: Array<{
    name: string;
    text: string;
  }>;
}

export interface SubmissionRecord {
  id: number;
  userid?: number;
  groupid?: number;
  status: "new" | "draft" | "submitted" | string;
  timemodified: number;
  plugins?: SubmissionPlugin[];
}

export interface SubmissionStatus {
  lastattempt?: {
    submission?: SubmissionRecord;
    teamsubmission?: SubmissionRecord;
    submissiongroup?: number;
    submissiongroupmemberswhoneedtosubmit?: number[];
    canedit: boolean;
    cansubmit: boolean;
    locked: boolean;
    graded: boolean;
    gradingstatus?: string;
    extensionduedate?: number;
  };
  feedback?: {
    gradefordisplay?: string;
    gradeddate?: number;
    plugins?: SubmissionPlugin[];
  };
}

export interface GradeOverviewItem {
  courseid: number;
  grade: string;
  rawgrade?: string | null;
  rank?: number | null;
}

export interface GradeItem {
  id: number;
  itemname: string | null;
  itemtype: string;
  itemmodule?: string | null;
  gradeformatted?: string;
  grademin?: number;
  grademax?: number;
  rangeformatted?: string;
  percentageformatted?: string;
  weightformatted?: string;
  rank?: number | null;
  numusers?: number | null;
  feedback?: string;
}

export interface MoodleNotification {
  id: number;
  subject: string;
  shortenedsubject?: string;
  text: string;
  smallmessage?: string;
  fullmessagehtml?: string;
  contexturl?: string;
  contexturlname?: string;
  timecreated: number;
  read: boolean;
}

export interface QuickLink {
  id: string;
  title: string;
  subtitle?: string;
  type: "course" | "url" | "file";
  courseId?: number;
  url?: string;
}

export type ThemeMode = "system" | "dark" | "light";

export type DashboardWidgetId =
  | "urgent"
  | "announcements"
  | "upcoming"
  | "progress"
  | "pinnedCourses"
  | "activeCourses"
  | "quickLinks";

export interface CourseAnnouncement {
  discussionId: number;
  forumId: number;
  cmid: number;
  courseId: number;
  courseName: string;
  subject: string;
  preview: string;
  authorName?: string;
  timestamp: number;
  pinned?: boolean;
}

export interface CachedCourseModuleEntry {
  courseId: number;
  sectionName: string;
  mod: CourseModule;
}

export interface OfflineFileEntry {
  filename: string;
  display_name: string;
  path: string;
  size: number;
  modified_ms: number;
  course_id?: number | null;
  cmid?: number | null;
}

export type TrackedAssignmentState =
  | "graded"
  | "submitted"
  | "draft"
  | "overdue"
  | "pending";

export interface TrackedAssignmentItem {
  assignment: Assignment;
  courseId: number;
  courseName: string;
  state: TrackedAssignmentState;
  gradeDisplay?: string;
  effectiveDueDate: number;
}

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  enabled: boolean;
}

export type ContentWidthMode = "compact" | "normal" | "wide" | "full";

export interface AppSettings {
  settingsVersion?: number;
  webOpenMode: "in-app" | "external";
  useAutologin: boolean;
  notificationsEnabled: boolean;
  moodleNotificationsEnabled: boolean;
  minimizeToTray: boolean;
  autoCheckUpdates: boolean;
  reminderHours: number[]; // e.g., [24, 3]
  urgentThresholdHours: number; // default 48
  autoSyncMinutes: number; // 0 = manual, 15, 30, 60
  defaultCoursesTab: "inprogress" | "favourites" | "past" | "all";
  defaultCourseSectionsCollapsed: boolean;
  uiScale: number; // 75..130 (%)
  fontSize?: "compact" | "normal" | "large"; // legacy field migrated to uiScale
  contentWidth: ContentWidthMode;
  downloadDir?: string;
  dashboardWidgets: DashboardWidgetConfig[];
}

export interface OfflineFilesStats {
  count: number;
  total_bytes: number;
  folder_path: string;
}

export interface LocalFileMeta {
  path: string;
  name: string;
  size: number;
}

export interface CoursePage {
  id: number;
  coursemodule: number;
  course: number;
  name: string;
  intro?: string;
  content: string;
  timemodified?: number;
}

export interface CourseBook {
  id: number;
  coursemodule: number;
  course: number;
  name: string;
  intro?: string;
  timemodified?: number;
}

export interface BookChapterItem {
  title: string;
  href: string;
  level: number;
  chapterId?: number;
}

export interface CourseForum {
  id: number;
  course: number;
  cmid: number;
  type: string;
  name: string;
  intro?: string;
  numdiscussions?: number;
  cancreatediscussions?: boolean;
}

export interface ForumDiscussion {
  id: number;
  discussion: number;
  name: string;
  subject: string;
  message: string;
  timemodified: number;
  created?: number;
  userfullname?: string;
  userpictureurl?: string;
  numreplies: number;
  pinned?: boolean;
  locked?: boolean;
  canreply?: boolean;
}

export interface ForumPostAttachment {
  filename: string;
  filesize: number;
  fileurl?: string;
  urls?: {
    view?: string;
    export?: string;
  };
}

export interface ForumPost {
  id: number;
  subject: string;
  message: string;
  parentid?: number;
  hasparent?: boolean;
  timecreated: number;
  author?: {
    id: number;
    fullname: string;
    urls?: { profileimage?: string };
  };
  capabilities?: {
    reply?: boolean;
  };
  attachments?: ForumPostAttachment[];
}

export interface SubmissionComment {
  id: number;
  content: string;
  timecreated: number;
  strftimeformat?: string;
  userid: number;
  fullname: string;
}

export interface CourseQuiz {
  id: number;
  coursemodule: number;
  course: number;
  name: string;
  intro?: string;
  timeopen?: number;
  timeclose?: number;
  timelimit?: number;
  attempts?: number;
  grade?: number;
  sumgrades?: number;
  hasquestions?: number;
}

export interface QuizAttempt {
  id: number;
  quiz: number;
  userid: number;
  attempt: number;
  state: "inprogress" | "finished" | "overdue" | "abandoned" | string;
  timestart: number;
  timefinish: number;
  sumgrades?: number | null;
}

export interface QuizAccessInfo {
  canattempt: boolean;
  canmanage?: boolean;
  canpreview?: boolean;
  canreviewmyattempts?: boolean;
  isfinished?: boolean;
  preventaccessreasons?: string[];
  accessrules?: string[];
}

export interface QuizReviewQuestion {
  slot: number;
  type: string;
  html: string;
  status?: string;
  mark?: string;
  maxmark?: number;
  flagged?: boolean;
}

export interface QuizAttemptReview {
  grade?: number | string;
  attempt?: QuizAttempt;
  questions: QuizReviewQuestion[];
  additionaldata?: Array<{ id: string; title: string; content: string }>;
}

export interface ConversationMember {
  id: number;
  fullname: string;
  profileimageurl?: string;
  isonline?: boolean;
  iscontact?: boolean;
}

export interface ConversationMessage {
  id: number;
  useridfrom: number;
  text: string;
  timecreated: number;
}

export interface MoodleConversation {
  id: number;
  name?: string | null;
  type: number;
  membercount: number;
  ismuted?: boolean;
  isfavourite?: boolean;
  isread: boolean;
  unreadcount?: number | null;
  members: ConversationMember[];
  messages: ConversationMessage[];
}

export interface MessageContact {
  id: number;
  fullname: string;
  profileimageurl?: string;
  isonline?: boolean;
  iscontact?: boolean;
}

export interface CourseParticipantRole {
  roleid: number;
  name: string;
  shortname: string;
}

export interface CourseGroup {
  id: number;
  name: string;
  description?: string;
}

export interface CourseParticipant {
  id: number;
  fullname: string;
  email?: string;
  profileimageurl?: string;
  lastaccess?: number;
  roles?: CourseParticipantRole[];
  groups?: CourseGroup[];
}

export interface MonthlyCalendarEvent {
  id: number;
  name: string;
  description?: string;
  eventtype: string;
  modulename?: string;
  instance?: number;
  timestart: number;
  timeduration?: number;
  url?: string;
  viewurl?: string;
  canedit?: boolean;
  candelete?: boolean;
  course?: {
    id: number;
    fullname: string;
    shortname?: string;
  };
}

export interface CalendarDayCell {
  mday: number;
  wday: number;
  timestamp: number;
  istoday: boolean;
  isweekend?: boolean;
  hasevents: boolean;
  events: MonthlyCalendarEvent[];
}

export interface CalendarMonthView {
  year: number;
  month: number;
  weeks: Array<{
    prepadding: number[];
    postpadding: number[];
    days: CalendarDayCell[];
  }>;
  daynames?: Array<{ dayno: number; shortname: string; fullname: string }>;
}

export interface CourseCategory {
  id: number;
  name: string;
  parent: number;
  coursecount: number;
  depth?: number;
}

export interface CatalogCourse {
  id: number;
  fullname: string;
  displayname?: string;
  shortname: string;
  categoryid: number;
  categoryname?: string;
  summary?: string;
  enrollmentmethods?: string[];
  contacts?: Array<{ id: number; fullname: string }>;
}

export interface EnrolmentMethod {
  id: number;
  courseid: number;
  type: string;
  name: string;
  status: boolean | string;
}

export interface SelfEnrolInstanceInfo {
  id: number;
  courseid: number;
  name: string;
  status: boolean | string;
  enrolpassword?: string | null;
}

export interface OfflineCompletionAction {
  id: string;
  cmid: number;
  completed: boolean;
  queuedAt: number;
  attempts?: number;
}

export interface ZoomState {
  available?: boolean;
  start_time?: number;
  duration?: number;
  haspassword?: boolean;
  joinbeforehost?: boolean;
  status?: string;
}

export interface BbbActivity {
  id: number;
  coursemodule: number;
  name: string;
  intro?: string;
  openingtime?: number;
  closingtime?: number;
  meetingid?: string;
}

export interface BbbMeetingInfo {
  running?: boolean;
  statusrunning?: boolean;
  statusopen?: boolean;
  statusclosed?: boolean;
  participantcount?: number;
  canjoin?: boolean;
  joinurl?: string;
  statusmessage?: string;
}

export interface BbbRecording {
  recordingid: string;
  name: string;
  date?: string;
  playbacks?: Array<{ type: string; url: string }>;
}

export interface ChoiceOption {
  id: number;
  text: string;
  checked?: boolean;
  countanswers?: number;
  disabled?: boolean;
}

export interface ChoiceActivity {
  id: number;
  coursemodule: number;
  name: string;
  intro?: string;
  timeopen?: number;
  timeclose?: number;
  allowupdate?: boolean;
  allowmultiple?: boolean;
}

export interface JournalEntry {
  id?: number;
  text?: string;
  modified?: number;
  rating?: number | null;
  entrycomment?: string;
}

export interface PrivateFilesInfo {
  filecount: number;
  foldercount: number;
  filesize: number;
  filesizewithoutreferences?: number;
}

export interface PrivateFileItem {
  filename: string;
  filepath: string;
  filesize: number;
  timemodified: number;
  url: string;
  isdir: boolean;
}

export interface UserBadge {
  id: number;
  name: string;
  description?: string;
  issuername?: string;
  dateissued?: number;
  badgeurl?: string;
  uniquehash?: string;
  courseid?: number;
}

export interface UserProfileCustomField {
  name: string;
  shortname: string;
  type?: string;
  value: string;
}

export interface UserProfile {
  id: number;
  username?: string;
  fullname: string;
  firstname?: string;
  lastname?: string;
  email?: string;
  department?: string;
  institution?: string;
  idnumber?: string;
  city?: string;
  country?: string;
  description?: string;
  profileimageurl?: string;
  profileimageurlsmall?: string;
  firstaccess?: number;
  lastaccess?: number;
  customfields?: UserProfileCustomField[];
}
