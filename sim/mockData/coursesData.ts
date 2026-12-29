// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import type {
  Course,
  CourseBook,
  CoursePage,
  CourseSection,
} from "@/lib/types";
import type { SimScenario } from "../simConfig";

export interface CourseBundle {
  courses: Course[];
  sectionsByCourse: Record<number, CourseSection[]>;
  pagesByCourse: Record<number, CoursePage[]>;
  booksByCourse: Record<number, CourseBook[]>;
  bookChapterHtml: Record<string, string>;
}

const SIM_HOST = "https://sim.kuliah.itk.ac.id";
const DAY = 86400;

interface CourseSpec {
  id: number;
  code: string;
  title: string;
  cat: string;
  progress: number;
  fav: boolean;
  startDaysAgo: number;
  endDaysFromNow: number;
  longEligible?: boolean;
}

const COURSE_SPECS: CourseSpec[] = [
  { id: 101, code: "IF2401-A", title: "Pemrograman Web Lanjut", cat: "Informatika (Genap 2026/2027)", progress: 78, fav: true, startDaysAgo: 60, endDaysFromNow: 60, longEligible: true },
  { id: 102, code: "IF2402-B", title: "Basis Data Terdistribusi", cat: "Informatika (Genap 2026/2027)", progress: 62, fav: true, startDaysAgo: 60, endDaysFromNow: 60, longEligible: true },
  { id: 103, code: "IF2405-A", title: "Jaringan Komputer & Keamanan Siber", cat: "Informatika (Genap 2026/2027)", progress: 45, fav: false, startDaysAgo: 60, endDaysFromNow: 60 },
  { id: 104, code: "IF2408-C", title: "Interaksi Manusia & Komputer", cat: "Informatika (Genap 2026/2027)", progress: 91, fav: true, startDaysAgo: 60, endDaysFromNow: 60 },
  { id: 105, code: "IF2410-A", title: "Kecerdasan Buatan & Pembelajaran Mesin", cat: "Informatika (Genap 2026/2027)", progress: 33, fav: false, startDaysAgo: 60, endDaysFromNow: 60 },
  { id: 106, code: "IF2301-A", title: "Algoritma & Struktur Data", cat: "Informatika (Ganjil 2025/2026)", progress: 100, fav: false, startDaysAgo: 240, endDaysFromNow: -90 },
];

function makeBaseCourses(nowSec: number, stress: boolean): Course[] {
  const longSuffix = " - Kelas Gabungan Reguler & Praktikum Terpadu Semester Genap 2026/2027";
  return COURSE_SPECS.map((c) => {
    const full = `${c.title} (${c.code})${stress && c.longEligible ? longSuffix : ""}`;
    return {
      id: c.id,
      shortname: c.code,
      fullname: full,
      displayname: full,
      coursecategory: c.cat,
      progress: c.progress,
      hasprogress: true,
      isfavourite: c.fav,
      hidden: false,
      viewurl: `${SIM_HOST}/course/view.php?id=${c.id}`,
      startdate: nowSec - c.startDaysAgo * DAY,
      enddate: nowSec + c.endDaysFromNow * DAY,
    };
  });
}

function makeCourse101InfoSection(nowSec: number): CourseSection {
  return {
    id: 1001,
    section: 0,
    name: "Informasi Perkuliahan & RPS",
    summary:
      "<p>Selamat datang di kelas <strong>Pemrograman Web Lanjut</strong>. Periksa rubrik penilaian di tabel berikut:</p>" +
      "<table><thead><tr><th>Komponen</th><th>Bobot</th><th>Keterangan</th></tr></thead>" +
      "<tbody><tr><td>Tugas Mingguan</td><td>30%</td><td>Dikumpulkan via Moodle setiap Jumat</td></tr>" +
      "<tr><td>UTS Proyek</td><td>30%</td><td>Presentasi prototipe antarmuka</td></tr>" +
      "<tr><td>UAS & Evaluasi</td><td>40%</td><td>Demo aplikasi end-to-end</td></tr></tbody></table>",
    visible: 1,
    modules: [
      { id: 2001, instance: 401, name: "Forum Pengumuman & Tanya Jawab Kelas", modname: "forum", url: `${SIM_HOST}/mod/forum/view.php?id=2001`, completion: 1, completiondata: { state: 1, timecompleted: nowSec - 10 * DAY } },
      {
        id: 2002,
        instance: 501,
        name: "RPS Pemrograman Web Lanjut 2026.pdf",
        modname: "resource",
        url: `${SIM_HOST}/mod/resource/view.php?id=2002`,
        completion: 1,
        completiondata: { state: 1, timecompleted: nowSec - 8 * DAY },
        contents: [{ type: "file", filename: "RPS_Pemrograman_Web_Lanjut_2026.pdf", filepath: "/", filesize: 482340, fileurl: `${SIM_HOST}/webservice/pluginfile.php/101/mod_resource/content/1/RPS_Pemrograman_Web_Lanjut_2026.pdf`, timemodified: nowSec - 14 * DAY, mimetype: "application/pdf" }],
      },
      {
        id: 2003,
        instance: 601,
        name: "Dokumentasi Resmi React & Web API",
        modname: "url",
        url: `${SIM_HOST}/mod/url/view.php?id=2003`,
        contents: [{ type: "url", filename: "react-docs", filepath: "/", filesize: 0, fileurl: "https://react.dev/reference/react" }],
        completion: 1,
        completiondata: { state: 0 },
      },
    ],
  };
}

function makeCourse101Week7Section(nowSec: number): CourseSection {
  const bookStructure = JSON.stringify([
    { title: "1. Arsitektur Web Modern", href: "1/index.html", level: 0 },
    { title: "2. State & Caching Lokal", href: "2/index.html", level: 0 },
    { title: "2.1 Strategi Optimistic UI", href: "3/index.html", level: 1 },
  ]);

  return {
    id: 1002,
    section: 1,
    name: "Pertemuan 7: Arsitektur Frontend & Responsive Layout",
    summary: "<p>Pelajari modul bacaan dan kerjakan tugas implementasi <em>adaptive layout</em> untuk desktop serta mobile.</p>",
    visible: 1,
    modules: [
      { id: 2004, instance: 701, name: "Catatan Kuliah: Pola Desain Antarmuka Adaptif", modname: "page", url: `${SIM_HOST}/mod/page/view.php?id=2004`, completion: 1, completiondata: { state: 1, timecompleted: nowSec - 2 * DAY } },
      {
        id: 2005,
        instance: 801,
        name: "Buku Modul: Panduan State & Performa UI",
        modname: "book",
        url: `${SIM_HOST}/mod/book/view.php?id=2005`,
        completion: 1,
        completiondata: { state: 0 },
        contents: [
          // @ts-expect-error Moodle embeds book TOC JSON in `content`
          { type: "content", filename: "structure", filepath: "/", filesize: bookStructure.length, fileurl: "", content: bookStructure },
          { type: "file", filename: "index.html", filepath: "/1/", filesize: 1200, fileurl: `${SIM_HOST}/sim-book/801/1/index.html` },
          { type: "file", filename: "index.html", filepath: "/2/", filesize: 1400, fileurl: `${SIM_HOST}/sim-book/801/2/index.html` },
          { type: "file", filename: "index.html", filepath: "/3/", filesize: 1100, fileurl: `${SIM_HOST}/sim-book/801/3/index.html` },
        ],
      },
      {
        id: 2006,
        instance: 901,
        name: "Folder Slide & Starter Kit Praktikum 7",
        modname: "folder",
        url: `${SIM_HOST}/mod/folder/view.php?id=2006`,
        contents: [
          { type: "file", filename: "Slide_07_Adaptive_Layout.pptx", filepath: "/slides/", filesize: 2845120, fileurl: `${SIM_HOST}/webservice/pluginfile.php/101/mod_folder/Slide_07_Adaptive_Layout.pptx`, timemodified: nowSec - 3 * DAY },
          { type: "file", filename: "Rubrik_Penilaian_Lab07.pdf", filepath: "/rubrik/", filesize: 215040, fileurl: `${SIM_HOST}/webservice/pluginfile.php/101/mod_folder/Rubrik_Penilaian_Lab07.pdf`, timemodified: nowSec - 3 * DAY },
        ],
        completion: 1,
        completiondata: { state: 0 },
      },
      { id: 2007, instance: 301, name: "Tugas 4: Implementasi Dashboard Responsif Desktop & Mobile", modname: "assign", url: `${SIM_HOST}/mod/assign/view.php?id=2007`, completion: 2, completiondata: { state: 0, isautomatic: true } },
      { id: 2008, instance: 551, name: "Kuis Evaluasi Pertemuan 7: CSS Layout & Aksesibilitas", modname: "quiz", url: `${SIM_HOST}/mod/quiz/view.php?id=2008`, completion: 2, completiondata: { state: 1, isautomatic: true } },
    ],
  };
}

function makeCourse101Week8Section(): CourseSection {
  return {
    id: 1003,
    section: 2,
    name: "Pertemuan 8: Sesi Sinkron & Refleksi Mingguan",
    summary: "<p>Gunakan tautan kelas daring dan isi polling topik studi kasus.</p>",
    visible: 1,
    modules: [
      { id: 2009, instance: 911, name: "Kelas Daring Zoom: Review Proyek Tengah Semester", modname: "zoom", url: `${SIM_HOST}/mod/zoom/view.php?id=2009`, completion: 1, completiondata: { state: 0 } },
      { id: 2010, instance: 921, name: "Ruang Diskusi BigBlueButton: Klinik Koding", modname: "bigbluebuttonbn", url: `${SIM_HOST}/mod/bigbluebuttonbn/view.php?id=2010`, completion: 1, completiondata: { state: 0 } },
      { id: 2011, instance: 931, name: "Voting Topik Studi Kasus Proyek Akhir", modname: "choice", url: `${SIM_HOST}/mod/choice/view.php?id=2011`, completion: 1, completiondata: { state: 0 } },
      { id: 2012, instance: 941, name: "Jurnal Refleksi Progres Mingguan", modname: "journal", url: `${SIM_HOST}/mod/journal/view.php?id=2012`, completion: 1, completiondata: { state: 0 } },
    ],
  };
}

function makeCourse102Sections(nowSec: number): CourseSection[] {
  return [
    {
      id: 1101,
      section: 0,
      name: "Pengantar Basis Data Terdistribusi",
      summary: "<p>Materi replikasi, sharding, dan konsistensi transaksi.</p>",
      visible: 1,
      modules: [
        { id: 2101, instance: 302, name: "Tugas 3: Desain Sharding & Indeks PostgreSQL", modname: "assign", url: `${SIM_HOST}/mod/assign/view.php?id=2101`, completion: 2, completiondata: { state: 0, isautomatic: true } },
        {
          id: 2102,
          instance: 502,
          name: "Modul_06_Replikasi_dan_CAP_Theorem.pdf",
          modname: "resource",
          url: `${SIM_HOST}/mod/resource/view.php?id=2102`,
          completion: 1,
          completiondata: { state: 1, timecompleted: nowSec - 4 * DAY },
          contents: [{ type: "file", filename: "Modul_06_Replikasi_dan_CAP_Theorem.pdf", filepath: "/", filesize: 1524000, fileurl: `${SIM_HOST}/webservice/pluginfile.php/102/mod_resource/content/1/Modul_06_Replikasi_dan_CAP_Theorem.pdf`, timemodified: nowSec - 5 * DAY, mimetype: "application/pdf" }],
        },
        { id: 2103, instance: 402, name: "Diskusi Studi Kasus Konsistensi Eventual", modname: "forum", url: `${SIM_HOST}/mod/forum/view.php?id=2103`, completion: 1, completiondata: { state: 0 } },
      ],
    },
  ];
}

function makeGenericSections(courseId: number, title: string, nowSec: number): CourseSection[] {
  return [
    {
      id: courseId * 10 + 1,
      section: 0,
      name: `Ringkasan & Materi ${title}`,
      summary: `<p>Kumpulan materi perkuliahan dan tugas untuk <strong>${title}</strong>.</p>`,
      visible: 1,
      modules: [
        { id: courseId * 20 + 1, instance: 303, name: `Laporan Praktikum: ${title}`, modname: "assign", url: `${SIM_HOST}/mod/assign/view.php?id=${courseId * 20 + 1}`, completion: 1, completiondata: { state: courseId === 106 ? 1 : 0, timecompleted: nowSec - 3 * DAY } },
        {
          id: courseId * 20 + 2,
          instance: courseId * 5,
          name: `Slide_Pertemuan_Terbaru_${courseId}.pdf`,
          modname: "resource",
          url: `${SIM_HOST}/mod/resource/view.php?id=${courseId * 20 + 2}`,
          completion: 1,
          completiondata: { state: 1 },
          contents: [{ type: "file", filename: `Slide_Pertemuan_Terbaru_${courseId}.pdf`, filepath: "/", filesize: 940200, fileurl: `${SIM_HOST}/webservice/pluginfile.php/${courseId}/mod_resource/Slide_${courseId}.pdf`, timemodified: nowSec - 6 * DAY, mimetype: "application/pdf" }],
        },
      ],
    },
  ];
}

export function buildCoursesBundle(scenario: SimScenario, nowSec: number): CourseBundle {
  if (scenario === "empty") {
    return { courses: [], sectionsByCourse: {}, pagesByCourse: {}, booksByCourse: {}, bookChapterHtml: {} };
  }

  return {
    courses: makeBaseCourses(nowSec, scenario === "stress"),
    sectionsByCourse: {
      101: [makeCourse101InfoSection(nowSec), makeCourse101Week7Section(nowSec), makeCourse101Week8Section()],
      102: makeCourse102Sections(nowSec),
      103: makeGenericSections(103, "Jaringan Komputer", nowSec),
      104: makeGenericSections(104, "Interaksi Manusia & Komputer", nowSec),
      105: makeGenericSections(105, "Kecerdasan Buatan", nowSec),
      106: makeGenericSections(106, "Algoritma & Struktur Data", nowSec),
    },
    pagesByCourse: {
      101: [
        {
          id: 701,
          coursemodule: 2004,
          course: 101,
          name: "Catatan Kuliah: Pola Desain Antarmuka Adaptif",
          intro: "<p>Ringkasan prinsip tata letak responsif pada layar desktop dan perangkat seluler.</p>",
          content:
            "<h2>1. Prinsip Mobile-First & Safe Area</h2>" +
            "<p>Pastikan kontainer utama memanfaatkan <code>100dvh</code> dan mengisolasi area scroll agar navigasi bawah tetap stabil saat keyboard muncul.</p>" +
            "<ul><li>Gunakan target sentuh minimal <strong>36-44 px</strong> pada layar sentuh.</li>" +
            "<li>Pastikan kontras teks memenuhi standar <strong>WCAG AA</strong> di semua permukaan terang.</li></ul>" +
            "<blockquote>Desain yang konsisten mengurangi beban kognitif mahasiswa saat berpindah dari laptop ke ponsel.</blockquote>",
          timemodified: nowSec - 2 * DAY,
        },
      ],
    },
    booksByCourse: {
      101: [{ id: 801, coursemodule: 2005, course: 101, name: "Buku Modul: Panduan State & Performa UI", intro: "<p>Bahan bacaan terstruktur dalam 3 bab ringkas.</p>", timemodified: nowSec - 5 * DAY }],
    },
    bookChapterHtml: {
      [`${SIM_HOST}/sim-book/801/1/index.html`]: "<h3>Bab 1: Arsitektur Web Modern</h3><p>Aplikasi hybrid modern seperti Tauri menggabungkan UI web ringan dengan bridge native yang terisolasi.</p>",
      [`${SIM_HOST}/sim-book/801/2/index.html`]: "<h3>Bab 2: State & Caching Lokal</h3><p>Pola <em>stale-while-revalidate</em> membuat daftar mata kuliah tampil seketika dari cache lokal sambil menyegarkan data di latar belakang.</p>",
      [`${SIM_HOST}/sim-book/801/3/index.html`]: "<h3>Bab 2.1: Strategi Optimistic UI</h3><p>Tandai progres atau favorit secara langsung di antarmuka, lalu sinkronkan dengan server agar terasa responsif.</p>",
    },
  };
}
