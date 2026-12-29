// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

export const MODULE_LABELS: Record<string, string> = {
  assign: "Tugas",
  resource: "File",
  page: "Halaman",
  book: "Buku",
  folder: "Folder",
  url: "Tautan",
  forum: "Forum",
  quiz: "Kuis",
  attendance: "Presensi",
  choice: "Polling",
  journal: "Jurnal",
  checklist: "Checklist",
  customcert: "Sertifikat",
  publication: "Publikasi",
  zoom: "Zoom",
  msteams: "Teams",
  bigbluebuttonbn: "Kelas Virtual",
  googlemeet: "Meet",
  lesson: "Pelajaran",
  glossary: "Glosarium",
  wiki: "Wiki",
  workshop: "Workshop",
  feedback: "Survei",
  survey: "Survei",
  questionnaire: "Kuesioner",
  chat: "Obrolan",
  data: "Basis Data",
  imscp: "Paket IMS",
  lti: "Eksternal",
  scorm: "SCORM",
  h5pactivity: "H5P",
  hvp: "H5P",
};

const EVENT_TYPE_LABELS: Record<string, string> = {
  course: "Mata Kuliah",
  user: "Pribadi",
  site: "Kampus",
  due: "Tenggat",
  close: "Ditutup",
  open: "Dibuka",
  group: "Grup",
  category: "Kategori",
  gradingdue: "Penilaian",
  expectcompletionon: "Target Selesai",
};

const QUIZ_STATUS_LABELS: Record<string, string> = {
  correct: "Benar",
  incorrect: "Salah",
  "partially correct": "Sebagian benar",
  "not answered": "Belum dijawab",
  "not yet answered": "Belum dijawab",
  complete: "Selesai",
  "answer saved": "Tersimpan",
  "requires grading": "Menunggu penilaian",
};

const FILETYPE_GROUP_LABELS: Record<string, string> = {
  document: "Dokumen",
  image: "Gambar",
  web_image: "Gambar",
  archive: "Arsip",
  spreadsheet: "Spreadsheet",
  presentation: "Presentasi",
  audio: "Audio",
  video: "Video",
  sourcecode: "Kode Sumber",
};

export function formatModuleLabel(modname?: string, fallback = "Aktivitas"): string {
  if (!modname) return fallback;
  return MODULE_LABELS[modname.toLowerCase()] ?? fallback;
}

export function formatEventTypeLabel(eventtype?: string): string {
  if (!eventtype) return "Agenda";
  return EVENT_TYPE_LABELS[eventtype.toLowerCase()] ?? "Agenda";
}

export function formatQuizReviewStatus(status?: string): string | null {
  if (!status) return null;
  const trimmed = status.trim();
  if (!trimmed) return null;
  return QUIZ_STATUS_LABELS[trimmed.toLowerCase()] ?? trimmed;
}

export function formatParticipantRoleLabel(
  roles?: Array<{ shortname?: string; name?: string }>
): string {
  if (!roles || roles.length === 0) return "Mahasiswa";
  const shortnames = roles.map((r) => (r.shortname ?? "").toLowerCase());
  if (shortnames.some((s) => s.includes("teacher"))) return "Dosen";
  if (shortnames.includes("manager")) return "Pengelola";
  if (shortnames.includes("student")) return "Mahasiswa";
  return "Mahasiswa";
}

export function formatAllowedFileTypes(raw?: string): string {
  if (!raw) return "";
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const part of raw.split(/[\s,;]+/)) {
    const cleaned = part.trim();
    if (!cleaned) continue;
    const mapped = FILETYPE_GROUP_LABELS[cleaned.toLowerCase()] ?? cleaned;
    const key = mapped.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      labels.push(mapped);
    }
  }
  return labels.join(", ");
}
