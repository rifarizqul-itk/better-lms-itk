// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import type {
  CalendarDayCell,
  CalendarEvent,
  CalendarMonthView,
  CatalogCourse,
  CourseCategory,
  CourseGroup,
  CourseParticipant,
  GradeItem,
  GradeOverviewItem,
  MessageContact,
  MonthlyCalendarEvent,
  MoodleConversation,
  MoodleNotification,
  PrivateFileItem,
  UserBadge,
} from "@/lib/types";
import type { SimScenario } from "../simConfig";

export interface SocialBundle {
  upcomingEvents: CalendarEvent[];
  personalCalendarEvents: MonthlyCalendarEvent[];
  gradeOverview: GradeOverviewItem[];
  gradeItemsByCourse: Record<number, GradeItem[]>;
  notifications: MoodleNotification[];
  conversations: MoodleConversation[];
  contacts: MessageContact[];
  participantsByCourse: Record<number, CourseParticipant[]>;
  groupsByCourse: Record<number, CourseGroup[]>;
  categories: CourseCategory[];
  catalogCourses: CatalogCourse[];
  privateFiles: PrivateFileItem[];
  badges: UserBadge[];
}

const SIM_HOST = "https://sim.kuliah.itk.ac.id";
const HOUR = 3600;
const DAY = 86400;

interface SeedCtx {
  nowSec: number;
  stress: boolean;
}

interface MonthQuery {
  year: number;
  month: number;
  allEvents: MonthlyCalendarEvent[];
}

interface DayCellSpec {
  year: number;
  month: number;
  mday: number;
  todayKey: string;
  events: MonthlyCalendarEvent[];
}

function makeUpcomingEvents(ctx: SeedCtx): CalendarEvent[] {
  const { nowSec, stress } = ctx;
  const base: CalendarEvent[] = [
    { id: 5001, name: "Tugas 3: Desain Sharding & Indeks PostgreSQL", description: "<p>Batas pengumpulan telah lewat 6 jam lalu (masih dibuka hingga masa tenggang).</p>", modulename: "assign", instance: 302, timesort: nowSec - 6 * HOUR, timestart: nowSec - 6 * HOUR, overdue: true, url: `${SIM_HOST}/mod/assign/view.php?id=2101`, action: { name: "Add submission", url: `${SIM_HOST}/mod/assign/view.php?id=2101`, actionable: true }, course: { id: 102, fullname: "Basis Data Terdistribusi (IF2402-B)", shortname: "IF2402-B" } },
    { id: 5002, name: "Tugas 4: Implementasi Dashboard Responsif Desktop & Mobile", description: "<p>Unggah laporan PDF dan finalisasi draft Anda sebelum batas waktu.</p>", modulename: "assign", instance: 301, timesort: nowSec + 18 * HOUR, timestart: nowSec + 18 * HOUR, overdue: false, url: `${SIM_HOST}/mod/assign/view.php?id=2007`, action: { name: "Edit submission", url: `${SIM_HOST}/mod/assign/view.php?id=2007`, actionable: true }, course: { id: 101, fullname: "Pemrograman Web Lanjut (IF2401-A)", shortname: "IF2401-A" } },
    { id: 5003, name: "Kuis Evaluasi Pertemuan 7: CSS Layout & Aksesibilitas", description: "<p>Kuis daring pilihan ganda berdurasi 30 menit.</p>", modulename: "quiz", instance: 551, timesort: nowSec + 3 * DAY, timestart: nowSec + 3 * DAY, overdue: false, url: `${SIM_HOST}/mod/quiz/view.php?id=2008`, action: { name: "Attempt quiz", url: `${SIM_HOST}/mod/quiz/view.php?id=2008`, actionable: true }, course: { id: 101, fullname: "Pemrograman Web Lanjut (IF2401-A)", shortname: "IF2401-A" } },
    { id: 5004, name: "Laporan Praktikum: Analisis Paket Wireshark", description: "<p>Kumpulkan berkas PCAP dan laporan analisis protokol.</p>", modulename: "assign", instance: 303, timesort: nowSec + 4 * DAY, timestart: nowSec + 4 * DAY, overdue: false, url: `${SIM_HOST}/mod/assign/view.php?id=2061`, course: { id: 103, fullname: "Jaringan Komputer & Keamanan Siber (IF2405-A)", shortname: "IF2405-A" } },
    { id: 5005, name: "Presentasi Evaluasi Heuristik Nielsen (Kelompok 4)", description: "<p>Presentasi temuan usability testing pada prototipe kampus.</p>", modulename: "assign", instance: 304, timesort: nowSec + 6 * DAY, timestart: nowSec + 6 * DAY, overdue: false, url: `${SIM_HOST}/mod/assign/view.php?id=2081`, course: { id: 104, fullname: "Interaksi Manusia & Komputer (IF2408-C)", shortname: "IF2408-C" } },
  ];

  if (!stress) return base;
  const extra: CalendarEvent[] = Array.from({ length: 6 }, (_, i) => ({
    id: 5100 + i,
    name: `Tugas Ekstra Stress Test #${i + 1}: Evaluasi Integrasi Sistem Informasi Akademik Terpadu`,
    modulename: "assign",
    instance: 301,
    timesort: nowSec + (5 + i * 7) * HOUR,
    timestart: nowSec + (5 + i * 7) * HOUR,
    overdue: false,
    url: `${SIM_HOST}/mod/assign/view.php?id=2007`,
    course: { id: 101, fullname: "Pemrograman Web Lanjut (IF2401-A) - Kelas Gabungan Reguler & Praktikum", shortname: "IF2401-A" },
  }));
  return [...base, ...extra];
}

function makeGradeOverview(): GradeOverviewItem[] {
  return [
    { courseid: 101, grade: "88.50", rawgrade: "88.5", rank: 4 },
    { courseid: 102, grade: "81.20", rawgrade: "81.2", rank: 9 },
    { courseid: 103, grade: "92.00", rawgrade: "92.0", rank: 2 },
    { courseid: 104, grade: "94.40", rawgrade: "94.4", rank: 1 },
    { courseid: 105, grade: "-", rawgrade: null, rank: null },
    { courseid: 106, grade: "90.00", rawgrade: "90.0", rank: 5 },
  ];
}

function makeGradeItemsByCourse(): Record<number, GradeItem[]> {
  return {
    101: [
      { id: 1, itemname: "Tugas 1: Wireframe & Desain Sistem", itemtype: "mod", itemmodule: "assign", gradeformatted: "90.00", grademin: 0, grademax: 100, rangeformatted: "0-100", percentageformatted: "90.00 %", weightformatted: "15.00 %", rank: 5, numusers: 42, feedback: "<p>Hierarki visual sangat jelas dan konsisten.</p>" },
      { id: 2, itemname: "Tugas 2: Komponen Interaktif & State", itemtype: "mod", itemmodule: "assign", gradeformatted: "91.00", grademin: 0, grademax: 100, rangeformatted: "0-100", percentageformatted: "91.00 %", weightformatted: "15.00 %", rank: 3, numusers: 42 },
      { id: 3, itemname: "Kuis Evaluasi Pertemuan 7", itemtype: "mod", itemmodule: "quiz", gradeformatted: "85.00", grademin: 0, grademax: 100, rangeformatted: "0-100", percentageformatted: "85.00 %", weightformatted: "20.00 %", rank: 6, numusers: 42 },
      { id: 4, itemname: "Total Mata Kuliah", itemtype: "course", gradeformatted: "88.50", grademin: 0, grademax: 100, rangeformatted: "0-100", percentageformatted: "88.50 %", weightformatted: "100.00 %", rank: 4, numusers: 42 },
    ],
    103: [
      { id: 11, itemname: "Laporan Praktikum: Analisis Paket Wireshark", itemtype: "mod", itemmodule: "assign", gradeformatted: "92.00", grademin: 0, grademax: 100, rangeformatted: "0-100", percentageformatted: "92.00 %", weightformatted: "50.00 %", rank: 2, numusers: 38, feedback: "<p>Analisis handshake TLS sangat rapi dan diagram alur mudah dibaca.</p>" },
      { id: 12, itemname: "Total Mata Kuliah", itemtype: "course", gradeformatted: "92.00", grademin: 0, grademax: 100, rangeformatted: "0-100", percentageformatted: "92.00 %", weightformatted: "100.00 %" },
    ],
  };
}

function makeNotifications(ctx: SeedCtx): MoodleNotification[] {
  const { nowSec, stress } = ctx;
  const base: MoodleNotification[] = [
    { id: 8001, subject: "Nilai Tugas Anda telah dipublikasikan", shortenedsubject: "Nilai Tugas dipublikasikan", text: "Dr. Nadya Kusuma memberikan nilai 92.00/100 pada Laporan Praktikum: Analisis Paket Wireshark.", smallmessage: "Nilai 92.00/100 pada Laporan Praktikum Wireshark", contexturl: `${SIM_HOST}/mod/assign/view.php?id=2061`, contexturlname: "Laporan Praktikum Wireshark", timecreated: nowSec - 2 * HOUR, read: false },
    { id: 8002, subject: "Balasan baru di Forum Pengumuman Kelas", shortenedsubject: "Balasan Forum Baru", text: "Dr. Nadya Kusuma membalas diskusi 'Jadwal Demo Proyek Tengah Semester (Ruang Lab Terpadu 2)'.", smallmessage: "Balasan baru di Forum Pengumuman Kelas", contexturl: `${SIM_HOST}/mod/forum/discuss.php?d=6001`, contexturlname: "Forum Pengumuman Kelas", timecreated: nowSec - 6 * HOUR, read: false },
    { id: 8003, subject: "Pengingat: Tugas 4 berakhir dalam 18 jam", shortenedsubject: "Pengingat Deadline Tugas 4", text: "Draft Anda untuk Tugas 4: Implementasi Dashboard Responsif belum disubmit final.", smallmessage: "Tugas 4 berakhir dalam 18 jam", contexturl: `${SIM_HOST}/mod/assign/view.php?id=2007`, contexturlname: "Tugas 4", timecreated: nowSec - 12 * HOUR, read: true },
  ];

  if (!stress) return base;
  const extra: MoodleNotification[] = Array.from({ length: 14 }, (_, idx) => ({
    id: 8100 + idx,
    subject: `Notifikasi Simulasi #${idx + 1}: Pembaruan Materi Kuliah Terpadu`,
    text: `Pembaruan modul perkuliahan ke-${idx + 1} telah diunggah oleh dosen pengampu.`,
    smallmessage: `Pembaruan modul #${idx + 1}`,
    timecreated: nowSec - (idx + 3) * HOUR,
    read: idx >= 10,
  }));
  return [...base, ...extra];
}

function makeMessaging(ctx: SeedCtx): { conversations: MoodleConversation[]; contacts: MessageContact[] } {
  const { nowSec } = ctx;
  const contacts: MessageContact[] = [
    { id: 20001, fullname: "Dr. Nadya Kusuma, M.Kom.", isonline: true, iscontact: true },
    { id: 10002, fullname: "Aulia Rahmawati", isonline: true, iscontact: true },
    { id: 10003, fullname: "Dimas Mahendra", isonline: false, iscontact: true },
    { id: 20002, fullname: "Bagas Saputra, M.T.", isonline: false, iscontact: false },
  ];

  const conversations: MoodleConversation[] = [
    {
      id: 701, name: null, type: 1, membercount: 2, isread: false, unreadcount: 1, members: [contacts[1]],
      messages: [
        { id: 70001, useridfrom: 10002, text: "Halo Raka, slide presentasi kelompok IMK sudah aku rapikan ya!", timecreated: nowSec - 5 * HOUR },
        { id: 70002, useridfrom: 10001, text: "Mantap Aul, makasih banyak! Nanti sore aku cek bagian evaluasi heuristiknya.", timecreated: nowSec - 4 * HOUR },
        { id: 70003, useridfrom: 10002, text: "Siap! Kalau sudah oke kabari ya biar kita upload malam ini.", timecreated: nowSec - 40 * 60 },
      ],
    },
    {
      id: 702, name: null, type: 1, membercount: 2, isread: true, unreadcount: 0, members: [contacts[0]],
      messages: [
        { id: 70004, useridfrom: 10001, text: "Selamat siang Bu Nadya, izin menanyakan rubrik penilaian proyek UTS.", timecreated: nowSec - 2 * DAY },
        { id: 70005, useridfrom: 20001, text: "Selamat siang Raka, rubriknya sudah Ibu unggah di Folder Praktikum 7 ya.", timecreated: nowSec - 2 * DAY + 1800 },
      ],
    },
  ];
  return { conversations, contacts };
}

function makeParticipantsAndGroups(ctx: SeedCtx): {
  participantsByCourse: Record<number, CourseParticipant[]>;
  groupsByCourse: Record<number, CourseGroup[]>;
} {
  const { nowSec } = ctx;
  return {
    participantsByCourse: {
      101: [
        { id: 20001, fullname: "Dr. Nadya Kusuma, M.Kom.", email: "nadya.kusuma@sim.itk.ac.id", lastaccess: nowSec - 1200, roles: [{ roleid: 3, name: "Dosen Pengampu", shortname: "editingteacher" }], groups: [] },
        { id: 10001, fullname: "Raka Pratama Wijaya", email: "11221045@student.sim.itk.ac.id", lastaccess: nowSec - 60, roles: [{ roleid: 5, name: "Mahasiswa", shortname: "student" }], groups: [{ id: 1, name: "Kelompok Praktikum A1" }] },
        { id: 10002, fullname: "Aulia Rahmawati", email: "11221018@student.sim.itk.ac.id", lastaccess: nowSec - 900, roles: [{ roleid: 5, name: "Mahasiswa", shortname: "student" }], groups: [{ id: 1, name: "Kelompok Praktikum A1" }] },
        { id: 10003, fullname: "Dimas Mahendra", email: "11221062@student.sim.itk.ac.id", lastaccess: nowSec - 14400, roles: [{ roleid: 5, name: "Mahasiswa", shortname: "student" }], groups: [{ id: 2, name: "Kelompok Praktikum A2" }] },
      ],
    },
    groupsByCourse: { 101: [{ id: 1, name: "Kelompok Praktikum A1", description: "Sesi Kamis Pagi" }] },
  };
}

function makeCatalogData(): { categories: CourseCategory[]; catalogCourses: CatalogCourse[] } {
  return {
    categories: [
      { id: 10, name: "Jurusan Matematika & Teknologi Informasi", parent: 0, coursecount: 14, depth: 1 },
      { id: 11, name: "Program Studi Informatika", parent: 10, coursecount: 9, depth: 2 },
      { id: 12, name: "Program Studi Sistem Informasi", parent: 10, coursecount: 5, depth: 2 },
    ],
    catalogCourses: [
      { id: 201, fullname: "Komputasi Awan & DevOps (IF2415-A)", shortname: "IF2415-A", categoryid: 11, categoryname: "Program Studi Informatika", summary: "<p>Pengantar containerization, CI/CD, dan orkestrasi layanan cloud.</p>", enrollmentmethods: ["self"], contacts: [{ id: 20003, fullname: "Fajar Nugroho, M.Cs." }] },
      { id: 202, fullname: "Pengembangan Aplikasi Mobile Lanjut (IF2418-B)", shortname: "IF2418-B", categoryid: 11, categoryname: "Program Studi Informatika", summary: "<p>Desain dan optimasi aplikasi lintas platform Android & iOS.</p>", enrollmentmethods: ["self"], contacts: [{ id: 20001, fullname: "Dr. Nadya Kusuma, M.Kom." }] },
      { id: 203, fullname: "Tata Kelola Teknologi Informasi (SI2404-A)", shortname: "SI2404-A", categoryid: 12, categoryname: "Program Studi Sistem Informasi", summary: "<p>Framework COBIT, manajemen risiko, dan audit sistem informasi.</p>", enrollmentmethods: ["manual"], contacts: [{ id: 20004, fullname: "Sinta Permata, M.MSI." }] },
    ],
  };
}

function makePrivateFilesAndBadges(ctx: SeedCtx): { privateFiles: PrivateFileItem[]; badges: UserBadge[] } {
  const { nowSec } = ctx;
  return {
    privateFiles: [
      { filename: "KTM_Digital_Simulasi.pdf", filepath: "/", filesize: 312400, timemodified: nowSec - 12 * DAY, url: `${SIM_HOST}/sim-private/KTM_Digital_Simulasi.pdf`, isdir: false },
      { filename: "Template_Slide_Presentasi_ITK.pptx", filepath: "/", filesize: 1845000, timemodified: nowSec - 5 * DAY, url: `${SIM_HOST}/sim-private/Template_Slide_Presentasi_ITK.pptx`, isdir: false },
    ],
    badges: [
      { id: 1, name: "Early Submitter (Web Lanjut)", description: "Mengumpulkan 3 tugas berturut-turut lebih dari 24 jam sebelum deadline.", issuername: "E-Learning ITK (Simulasi)", dateissued: nowSec - 15 * DAY, courseid: 101 },
      { id: 2, name: "Active Forum Contributor", description: "Aktif berdiskusi dan membantu rekan mahasiswa di forum kelas.", issuername: "Prodi Informatika ITK", dateissued: nowSec - 30 * DAY, courseid: 101 },
    ],
  };
}

const WEEKDAY_NAMES = [
  { dayno: 0, shortname: "Min", fullname: "Minggu" },
  { dayno: 1, shortname: "Sen", fullname: "Senin" },
  { dayno: 2, shortname: "Sel", fullname: "Selasa" },
  { dayno: 3, shortname: "Rab", fullname: "Rabu" },
  { dayno: 4, shortname: "Kam", fullname: "Kamis" },
  { dayno: 5, shortname: "Jum", fullname: "Jumat" },
  { dayno: 6, shortname: "Sab", fullname: "Sabtu" },
];

function groupEventsByDay(query: MonthQuery): Map<number, MonthlyCalendarEvent[]> {
  const { year, month, allEvents } = query;
  const byDay = new Map<number, MonthlyCalendarEvent[]>();
  for (const ev of allEvents) {
    const d = new Date(ev.timestart * 1000);
    if (d.getFullYear() !== year || d.getMonth() + 1 !== month) continue;
    const list = byDay.get(d.getDate()) ?? [];
    list.push(ev);
    byDay.set(d.getDate(), list);
  }
  return byDay;
}

function makeDayCell(spec: DayCellSpec): CalendarDayCell {
  const { year, month, mday, todayKey, events } = spec;
  const cellDate = new Date(year, month - 1, mday);
  const wday = cellDate.getDay();
  return {
    mday,
    wday,
    timestamp: Math.floor(cellDate.getTime() / 1000),
    istoday: `${year}-${month}-${mday}` === todayKey,
    isweekend: wday === 0 || wday === 6,
    hasevents: events.length > 0,
    events,
  };
}

export function buildMonthlyCalendarView(query: MonthQuery): CalendarMonthView {
  const { year, month } = query;
  const daysInMonth = new Date(year, month, 0).getDate();
  const startWday = new Date(year, month - 1, 1).getDay();
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  const byDay = groupEventsByDay(query);

  const cells: CalendarDayCell[] = Array.from({ length: daysInMonth }, (_, i) =>
    makeDayCell({ year, month, mday: i + 1, todayKey, events: byDay.get(i + 1) ?? [] })
  );

  const weeks: CalendarMonthView["weeks"] = [];
  let cursor = 0;
  let preCount = startWday;

  while (cursor < cells.length) {
    const take = Math.min(7 - preCount, cells.length - cursor);
    const days = cells.slice(cursor, cursor + take);
    const postCount = 7 - preCount - days.length;
    weeks.push({
      prepadding: Array.from({ length: preCount }, (_, i) => i),
      days,
      postpadding: Array.from({ length: postCount }, (_, i) => i),
    });
    cursor += take;
    preCount = 0;
  }

  return { year, month, weeks, daynames: WEEKDAY_NAMES };
}

export function buildSocialBundle(opts: { scenario: SimScenario; nowSec: number }): SocialBundle {
  const { scenario, nowSec } = opts;
  if (scenario === "empty") {
    return {
      upcomingEvents: [], personalCalendarEvents: [], gradeOverview: [], gradeItemsByCourse: {},
      notifications: [], conversations: [], contacts: [], participantsByCourse: {},
      groupsByCourse: {}, categories: [], catalogCourses: [], privateFiles: [], badges: [],
    };
  }

  const ctx: SeedCtx = { nowSec, stress: scenario === "stress" };
  return {
    upcomingEvents: makeUpcomingEvents(ctx),
    personalCalendarEvents: [{ id: 9901, name: "Belajar Kelompok Basis Data (Perpustakaan ITK)", description: "<p>Review materi indexing & query tuning bersama tim.</p>", eventtype: "user", timestart: nowSec + 2 * DAY, timeduration: 7200, canedit: true, candelete: true }],
    gradeOverview: makeGradeOverview(),
    gradeItemsByCourse: makeGradeItemsByCourse(),
    notifications: makeNotifications(ctx),
    ...makeMessaging(ctx),
    ...makeParticipantsAndGroups(ctx),
    ...makeCatalogData(),
    ...makePrivateFilesAndBadges(ctx),
  };
}
