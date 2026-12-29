// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import type {
  Assignment,
  BbbActivity,
  BbbMeetingInfo,
  BbbRecording,
  ChoiceActivity,
  ChoiceOption,
  CourseForum,
  CourseQuiz,
  ForumDiscussion,
  ForumPost,
  JournalEntry,
  QuizAccessInfo,
  QuizAttempt,
  QuizAttemptReview,
  SubmissionComment,
  SubmissionStatus,
  ZoomState,
} from "@/lib/types";
import type { SimScenario } from "../simConfig";

export interface ActivitiesBundle {
  assignmentsByCourse: Record<number, Assignment[]>;
  submissionStatusByAssign: Record<number, SubmissionStatus>;
  commentsBySubmission: Record<number, SubmissionComment[]>;
  quizzesByCourse: Record<number, CourseQuiz[]>;
  quizAttemptsByQuiz: Record<number, QuizAttempt[]>;
  quizAccessByQuiz: Record<number, QuizAccessInfo>;
  quizReviewByAttempt: Record<number, QuizAttemptReview>;
  forumsByCourse: Record<number, CourseForum[]>;
  discussionsByForum: Record<number, ForumDiscussion[]>;
  postsByDiscussion: Record<number, ForumPost[]>;
  zoomByCmid: Record<number, ZoomState>;
  bbbByCourse: Record<number, BbbActivity[]>;
  bbbMeetingById: Record<number, BbbMeetingInfo>;
  bbbRecordingsById: Record<number, BbbRecording[]>;
  choicesByCourse: Record<number, ChoiceActivity[]>;
  choiceOptionsById: Record<number, ChoiceOption[]>;
  journalByCmid: Record<number, JournalEntry>;
}

const SIM_HOST = "https://sim.kuliah.itk.ac.id";
const HOUR = 3600;
const DAY = 86400;

function makeAssignmentsByCourse(nowSec: number): Record<number, Assignment[]> {
  const fileCfg = (max: string) => [
    { plugin: "file", subtype: "assignsubmission", name: "enabled", value: "1" },
    { plugin: "file", subtype: "assignsubmission", name: "maxfilesubmissions", value: max },
  ];

  const assign301: Assignment = {
    id: 301,
    cmid: 2007,
    course: 101,
    name: "Tugas 4: Implementasi Dashboard Responsif Desktop & Mobile",
    intro: "<p>Unggah laporan PDF beserta tautan repositori proyek. Pastikan tampilan telah diuji pada lebar layar <strong>360 px</strong> dan <strong>1280 px</strong>.</p>",
    duedate: nowSec + 18 * HOUR,
    cutoffdate: nowSec + 42 * HOUR,
    allowsubmissionsfromdate: nowSec - 5 * DAY,
    grade: 100,
    submissiondrafts: 1,
    requiresubmissionstatement: 1,
    teamsubmission: 0,
    introattachments: [{ type: "file", filename: "Template_Laporan_Tugas4.docx", filepath: "/", filesize: 98420, fileurl: `${SIM_HOST}/webservice/pluginfile.php/101/assign/Template_Laporan_Tugas4.docx`, timemodified: nowSec - 5 * DAY }],
    configs: [...fileCfg("3"), { plugin: "onlinetext", subtype: "assignsubmission", name: "enabled", value: "1" }],
  };

  const assign302: Assignment = {
    id: 302,
    cmid: 2101,
    course: 102,
    name: "Tugas 3: Desain Sharding & Indeks PostgreSQL",
    intro: "<p>Jelaskan skema partisi tabel transaksi dan sertakan hasil <code>EXPLAIN ANALYZE</code>.</p>",
    duedate: nowSec - 6 * HOUR,
    cutoffdate: nowSec + 18 * HOUR,
    allowsubmissionsfromdate: nowSec - 10 * DAY,
    grade: 100,
    submissiondrafts: 0,
    requiresubmissionstatement: 0,
    teamsubmission: 0,
    configs: fileCfg("2"),
  };

  const assign303: Assignment = {
    id: 303,
    cmid: 2061,
    course: 103,
    name: "Laporan Praktikum: Analisis Paket Wireshark",
    intro: "<p>Lampirkan berkas tangkapan paket dan ringkasan protokol TCP/TLS.</p>",
    duedate: nowSec + 4 * DAY,
    cutoffdate: 0,
    allowsubmissionsfromdate: nowSec - 7 * DAY,
    grade: 100,
    submissiondrafts: 0,
    requiresubmissionstatement: 0,
    teamsubmission: 0,
    configs: fileCfg("2"),
  };

  return { 101: [assign301], 102: [assign302], 103: [assign303], 104: [assign303], 105: [assign303], 106: [assign303] };
}

function makeSubmissionStatuses(nowSec: number): Record<number, SubmissionStatus> {
  return {
    301: {
      lastattempt: {
        submission: {
          id: 9001,
          userid: 10001,
          status: "draft",
          timemodified: nowSec - 3 * HOUR,
          plugins: [
            { type: "file", name: "File submissions", fileareas: [{ area: "submission_files", files: [{ filename: "Draft_Dashboard_ITK.pdf", filepath: "/", filesize: 642100, fileurl: `${SIM_HOST}/sim-file/Draft_Dashboard_ITK.pdf`, timemodified: nowSec - 3 * HOUR }] }] },
            { type: "onlinetext", name: "Online text", editorfields: [{ name: "onlinetext", text: "<p>Progres antarmuka desktop & mobile sudah selesai 90%, tinggal finalisasi dokumentasi.</p>" }] },
          ],
        },
        canedit: true,
        cansubmit: true,
        locked: false,
        graded: false,
        gradingstatus: "notgraded",
      },
    },
    302: {
      lastattempt: {
        submission: { id: 9002, userid: 10001, status: "new", timemodified: 0, plugins: [] },
        canedit: true,
        cansubmit: false,
        locked: false,
        graded: false,
        gradingstatus: "notgraded",
      },
    },
    303: {
      lastattempt: {
        submission: {
          id: 9003,
          userid: 10001,
          status: "submitted",
          timemodified: nowSec - 2 * DAY,
          plugins: [{ type: "file", name: "File submissions", fileareas: [{ area: "submission_files", files: [{ filename: "Laporan_Wireshark_NIM11221045.pdf", filepath: "/", filesize: 1120400, fileurl: `${SIM_HOST}/sim-file/Laporan_Wireshark_NIM11221045.pdf`, timemodified: nowSec - 2 * DAY }] }] }],
        },
        canedit: false,
        cansubmit: false,
        locked: false,
        graded: true,
        gradingstatus: "graded",
      },
      feedback: {
        gradefordisplay: "92.00 / 100.00",
        gradeddate: nowSec - DAY,
        plugins: [{ type: "comments", name: "Feedback comments", editorfields: [{ name: "comments", text: "<p>Analisis handshake TLS sangat rapi dan diagram alur mudah dibaca.</p>" }] }],
      },
    },
  };
}

function makeSubmissionComments(nowSec: number): Record<number, SubmissionComment[]> {
  return {
    9001: [
      { id: 7001, content: "Bu, izin konfirmasi apakah screenshot mobile cukup satu ukuran layar atau dua?", timecreated: nowSec - 5 * HOUR, userid: 10001, fullname: "Raka Pratama Wijaya" },
      { id: 7002, content: "Minimal satu ukuran ponsel (360-412px) dan satu ukuran desktop ya, Mas Raka.", timecreated: nowSec - 4 * HOUR, userid: 20001, fullname: "Dr. Nadya Kusuma, M.Kom." },
    ],
  };
}

function makeQuizzes(nowSec: number) {
  const attempt1: QuizAttempt = { id: 8801, quiz: 551, userid: 10001, attempt: 1, state: "finished", timestart: nowSec - 2 * DAY, timefinish: nowSec - 2 * DAY + 1140, sumgrades: 8.5 };
  return {
    quizzesByCourse: {
      101: [{ id: 551, coursemodule: 2008, course: 101, name: "Kuis Evaluasi Pertemuan 7: CSS Layout & Aksesibilitas", intro: "<p>Jawab 10 soal pilihan ganda seputar Flexbox, Grid, dan kontras WCAG AA.</p>", timeopen: nowSec - 4 * DAY, timeclose: nowSec + 3 * DAY, timelimit: 1800, attempts: 2, grade: 100, sumgrades: 10, hasquestions: 1 }],
    },
    quizAttemptsByQuiz: { 551: [attempt1] },
    quizAccessByQuiz: {
      551: { canattempt: true, canreviewmyattempts: true, isfinished: false, accessrules: ["Durasi pengerjaan: 30 menit", "Maksimal percobaan: 2 kali"], preventaccessreasons: [] },
    },
    quizReviewByAttempt: {
      8801: {
        grade: "85.00",
        attempt: attempt1,
        questions: [
          { slot: 1, type: "multichoice", status: "Correct", mark: "1.00", maxmark: 1, html: "<p><strong>Soal 1:</strong> Unit viewport mana yang paling akurat menghindari tertutupnya bilah navigasi dinamis di browser mobile?</p><p><em>Jawaban Anda:</em> <strong>100dvh</strong> (Benar)</p>" },
          { slot: 2, type: "multichoice", status: "Correct", mark: "1.00", maxmark: 1, html: "<p><strong>Soal 2:</strong> Rasio kontras minimum WCAG AA untuk teks normal adalah...</p><p><em>Jawaban Anda:</em> <strong>4.5 : 1</strong> (Benar)</p>" },
        ],
        additionaldata: [],
      },
    },
  };
}

function makeForumsByCourse(): Record<number, CourseForum[]> {
  return {
    101: [{ id: 401, course: 101, cmid: 2001, type: "news", name: "Forum Pengumuman & Tanya Jawab Kelas", intro: "<p>Ruang pengumuman resmi dosen dan diskusi teknis antar mahasiswa.</p>", numdiscussions: 2, cancreatediscussions: true }],
    102: [{ id: 402, course: 102, cmid: 2103, type: "general", name: "Diskusi Studi Kasus Konsistensi Eventual", intro: "<p>Bandingkan skenario eventual consistency pada sistem e-commerce vs perbankan.</p>", numdiscussions: 1, cancreatediscussions: true }],
  };
}

function makeDiscussionsByForum(nowSec: number): Record<number, ForumDiscussion[]> {
  return {
    401: [
      { id: 6001, discussion: 6001, name: "Jadwal Demo Proyek Tengah Semester (Ruang Lab Terpadu 2)", subject: "Jadwal Demo Proyek Tengah Semester (Ruang Lab Terpadu 2)", message: "<p>Halo semuanya, demo proyek dilaksanakan hari Kamis pukul 09.00 WITA. Harap membawa perangkat masing-masing.</p>", timemodified: nowSec - 6 * HOUR, created: nowSec - 2 * DAY, userfullname: "Dr. Nadya Kusuma, M.Kom.", numreplies: 2, pinned: true, locked: false, canreply: true },
      { id: 6002, discussion: 6002, name: "Tips Testing Layout Android & Windows Tanpa Emulator Berat", subject: "Tips Testing Layout Android & Windows Tanpa Emulator Berat", message: "<p>Teman-teman, kalian pakai preset viewport apa saja saat cek responsivitas UI?</p>", timemodified: nowSec - 18 * HOUR, created: nowSec - DAY, userfullname: "Aulia Rahmawati", numreplies: 1, pinned: false, locked: false, canreply: true },
    ],
    402: [
      { id: 6003, discussion: 6003, name: "Perbandingan Read Replica vs Multi-Primary di PostgreSQL", subject: "Perbandingan Read Replica vs Multi-Primary di PostgreSQL", message: "<p>Menurut kelompok kalian, kapan replikasi sinkron wajib digunakan?</p>", timemodified: nowSec - DAY, created: nowSec - 3 * DAY, userfullname: "Bagas Saputra, M.T.", numreplies: 1, pinned: false, locked: false, canreply: true },
    ],
  };
}

function makePostsByDiscussion(nowSec: number): Record<number, ForumPost[]> {
  return {
    6001: [
      { id: 6101, subject: "Jadwal Demo Proyek Tengah Semester (Ruang Lab Terpadu 2)", message: "<p>Halo semuanya, demo proyek dilaksanakan hari Kamis pukul 09.00 WITA. Harap membawa perangkat masing-masing.</p>", hasparent: false, timecreated: nowSec - 2 * DAY, author: { id: 20001, fullname: "Dr. Nadya Kusuma, M.Kom." }, capabilities: { reply: true } },
      { id: 6102, subject: "Re: Jadwal Demo Proyek Tengah Semester", message: "<p>Baik Bu, terima kasih infonya. Apakah slide presentasi perlu diunggah sebelum sesi dimulai?</p>", parentid: 6101, hasparent: true, timecreated: nowSec - 26 * HOUR, author: { id: 10002, fullname: "Aulia Rahmawati" }, capabilities: { reply: true } },
      { id: 6103, subject: "Re: Jadwal Demo Proyek Tengah Semester", message: "<p>Betul, silakan unggah PDF maksimal Rabu pukul 23.59 WITA ya.</p>", parentid: 6102, hasparent: true, timecreated: nowSec - 6 * HOUR, author: { id: 20001, fullname: "Dr. Nadya Kusuma, M.Kom." }, capabilities: { reply: true } },
    ],
    6002: [
      { id: 6104, subject: "Tips Testing Layout Android & Windows Tanpa Emulator Berat", message: "<p>Teman-teman, kalian pakai preset viewport apa saja saat cek responsivitas UI?</p>", hasparent: false, timecreated: nowSec - DAY, author: { id: 10002, fullname: "Aulia Rahmawati" }, capabilities: { reply: true } },
      { id: 6105, subject: "Re: Tips Testing Layout Android & Windows", message: "<p>Biasanya cek di 360x800, 412x915 untuk ponsel Android, dan 1280x800 untuk laptop Windows!</p>", parentid: 6104, hasparent: true, timecreated: nowSec - 18 * HOUR, author: { id: 10001, fullname: "Raka Pratama Wijaya" }, capabilities: { reply: true } },
    ],
    6003: [
      { id: 6106, subject: "Perbandingan Read Replica vs Multi-Primary di PostgreSQL", message: "<p>Menurut kelompok kalian, kapan replikasi sinkron wajib digunakan?</p>", hasparent: false, timecreated: nowSec - 3 * DAY, author: { id: 20002, fullname: "Bagas Saputra, M.T." }, capabilities: { reply: true } },
    ],
  };
}

function makeOnlineClassActivities(nowSec: number) {
  return {
    zoomByCmid: { 2009: { available: true, start_time: nowSec + 2 * DAY, duration: 5400, haspassword: true, joinbeforehost: true, status: "available" } },
    bbbByCourse: { 101: [{ id: 921, coursemodule: 2010, name: "Ruang Diskusi BigBlueButton: Klinik Koding", intro: "<p>Sesi tanya jawab langsung terkait tugas dan arsitektur aplikasi.</p>", openingtime: nowSec - HOUR, closingtime: nowSec + 3 * HOUR, meetingid: "itk-if2401-klinik" }] },
    bbbMeetingById: { 921: { running: true, statusrunning: true, statusopen: true, statusclosed: false, participantcount: 14, canjoin: true, joinurl: `${SIM_HOST}/mod/bigbluebuttonbn/join.php?id=921`, statusmessage: "Sesi klinik koding sedang berlangsung (14 peserta aktif)." } },
    bbbRecordingsById: { 921: [{ recordingid: "rec-01", name: "Rekaman Klinik Koding Pertemuan 6", date: "Minggu lalu, 10:00 WITA", playbacks: [{ type: "presentation", url: `${SIM_HOST}/bbb/playback/rec-01` }] }] },
  };
}

function makeInteractiveActivities(nowSec: number) {
  return {
    choicesByCourse: { 101: [{ id: 931, coursemodule: 2011, name: "Voting Topik Studi Kasus Proyek Akhir", intro: "<p>Pilih satu topik studi kasus yang paling diminati kelompok Anda.</p>", allowupdate: true, allowmultiple: false }] },
    choiceOptionsById: {
      931: [
        { id: 1, text: "Portal Akademik & Jadwal Kuliah Offline-First", checked: true, countanswers: 19 },
        { id: 2, text: "Sistem Peminjaman Ruang Lab Kampus ITK", checked: false, countanswers: 11 },
        { id: 3, text: "Dashboard Pemantauan Sensor IoT Smart Campus", checked: false, countanswers: 8 },
      ],
    },
    journalByCmid: { 2012: { id: 941, text: "Minggu ini berhasil menyusun wireframe desktop dan mobile serta memastikan tabel HTML bisa digeser horizontal di layar sempit.", modified: nowSec - DAY, rating: 95, entrycomment: "Progres konsisten dan fokus pada detail ergonomi layar sentuh. Pertahankan!" } },
  };
}

export function buildActivitiesBundle(scenario: SimScenario, nowSec: number): ActivitiesBundle {
  if (scenario === "empty") {
    return {
      assignmentsByCourse: {}, submissionStatusByAssign: {}, commentsBySubmission: {},
      quizzesByCourse: {}, quizAttemptsByQuiz: {}, quizAccessByQuiz: {}, quizReviewByAttempt: {},
      forumsByCourse: {}, discussionsByForum: {}, postsByDiscussion: {},
      zoomByCmid: {}, bbbByCourse: {}, bbbMeetingById: {}, bbbRecordingsById: {},
      choicesByCourse: {}, choiceOptionsById: {}, journalByCmid: {},
    };
  }

  return {
    assignmentsByCourse: makeAssignmentsByCourse(nowSec),
    submissionStatusByAssign: makeSubmissionStatuses(nowSec),
    commentsBySubmission: makeSubmissionComments(nowSec),
    ...makeQuizzes(nowSec),
    forumsByCourse: makeForumsByCourse(),
    discussionsByForum: makeDiscussionsByForum(nowSec),
    postsByDiscussion: makePostsByDiscussion(nowSec),
    ...makeOnlineClassActivities(nowSec),
    ...makeInteractiveActivities(nowSec),
  };
}
