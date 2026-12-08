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

export interface SubmissionStatus {
  lastattempt?: {
    submission?: {
      id: number;
      status: "new" | "draft" | "submitted" | string;
      timemodified: number;
      plugins?: Array<{
        type: string;
        name: string;
        fileareas?: Array<{
          area: string;
          files: SubmissionPluginFile[];
        }>;
        editorfields?: Array<{
          name: string;
          text: string;
        }>;
      }>;
    };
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
    plugins?: Array<{
      type: string;
      editorfields?: Array<{
        name: string;
        text: string;
      }>;
    }>;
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
  percentageformatted?: string;
  weightformatted?: string;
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
  | "upcoming"
  | "progress"
  | "pinnedCourses"
  | "activeCourses"
  | "quickLinks";

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  enabled: boolean;
}

export type ContentWidthMode = "compact" | "normal" | "wide" | "full";

export interface AppSettings {
  webOpenMode: "in-app" | "external";
  useAutologin: boolean;
  notificationsEnabled: boolean;
  reminderHours: number[]; // e.g., [24, 3]
  urgentThresholdHours: number; // default 48
  autoSyncMinutes: number; // 0 = manual, 15, 30, 60
  defaultCoursesTab: "inprogress" | "favourites" | "past" | "all";
  defaultCourseSectionsCollapsed: boolean;
  fontSize: "compact" | "normal" | "large";
  contentWidth: ContentWidthMode;
  downloadDir?: string;
  dashboardWidgets: DashboardWidgetConfig[];
}

export interface OfflineFilesStats {
  count: number;
  total_bytes: number;
  folder_path: string;
}
