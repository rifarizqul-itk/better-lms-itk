# Log Audit Live Konektivitas, Skema API, & Bug Server Moodle ITK

> **Tanggal Audit**: 21 Desember 2026  
> **Target Server**: `https://kuliah.itk.ac.id` — Moodle `4.1.13+ (Build: 20240910)` (`407 wsfunctions` aktif)  
> **Cakupan**: Verifikasi *live read-only* seluruh endpoint Moodle Web Services yang digunakan oleh Better LMS ITK (tidak mengandung token, kredensial, maupun PII).

---

## 1. Prinsip Desain yang Ditetapkan dari Audit Ini

- **Single Source of Truth (Data Asli LMS)**: Better LMS ITK menyajikan data asli yang memang tersedia bagi akun mahasiswa di `kuliah.itk.ac.id`. Aplikasi **tidak** membuat penyimpanan lokal tiruan untuk fitur Moodle yang tidak diizinkan bagi mahasiswa (seperti `core_notes_*`) agar tidak timbul inkonsistensi dengan web LMS asli.
- **Transparansi Error & Fallback Jujur**: Fallback hanya dipakai jika berasal dari sumber data Moodle yang sama (mis. `gradereport_user_get_grades_table` sebagai fallback `gradereport_user_get_grade_items`), dan UI tidak boleh menyembunyikan kegagalan API di balik pesan *"belum ada data"*.

---

## 2. Temuan Bug / Miskonfigurasi Server `kuliah.itk.ac.id` (Sisi ITK)

| ID | Endpoint / Area | Error Server Live | Status & Penanganan di BetterLMS |
|---|---|---|---|
| **S1** | `core_message_get_user_notification_preferences` *(satu akar masalah dengan `core_message_send_*`)* | PHP Fatal Error: `Call to a member function load_data() on null` | Akar masalah sama dengan bug chat (`force_process_messages() on null`): salah satu *message/notification output processor* di `mdl_message_processors` server ITK korup/null (`core_message_get_user_message_preferences` hanya mengembalikan `email` & `airnotifier`). Pengiriman pesan memakai *post-commit recovery* di `src/lib/moodleSocial.ts`; preferensi notifikasi tidak dipanggil. |
| **S2** | `gradereport_user_get_grade_items` | `[invalidresponse] Invalid response value detected` pada **11 dari 35 matkul (31%)** lintas semester (`A2425`–`A2627`) | Terverifikasi 1-ke-1 identik dengan `gradereport_user_get_grades_table` (keduanya membaca kelas `grade_report_user` Moodle yang sama; `get_grades_table` lulus 100% pada matkul yang gagal). Diterapkan fallback otomatis di `src/lib/moodle.ts` + penanganan error jujur & tautan **"Lihat Rincian di Web"** di `src/components/GradesView.tsx`. |
| **S3** | `mod_msteams_get_msteams_by_courses` | `[invalidresponse] Invalid response value detected` | Tetap diarahkan ke fallback Web Auto-Login di `src/components/ItkActivityModal.tsx`. |

---

## 3. Perbaikan Mismatch Frontend ↔ Moodle API yang Diterapkan

| ID | File Terdampak | Masalah yang Ditemukan saat Audit Live | Perbaikan yang Diterapkan |
|---|---|---|---|
| **M1a** | `src/lib/moodleModules.ts` | `mod_assign_view_assignment` tidak ada di server (`invalidrecord`), sehingga auto-completion berbasis *view* untuk Tugas diam-diam gagal. | Diperbaiki ke `mod_assign_view_assign` (`assignid`) — terverifikasi PASS. |
| **M1b** | `src/lib/moodleEcosystem.ts`, `src/components/ItkActivityModal.tsx`, `src/lib/types.ts` | `mod_zoom_get_zoom_by_courses` tidak ada di server ITK; hanya ada `mod_zoom_get_state`. | Diganti ke `getZoomState(session, cmid)` (`mod_zoom_get_state` dengan `zoomid = cmid`), menampilkan hanya metadata real (`start_time`, `duration`, `status`, `haspassword`) dan tombol gabung diarahkan ke Web Auto-Login. |
| **M1c** | `src/lib/moodleEcosystem.ts`, `src/components/ItkActivityModal.tsx` | `mod_journal_set_entry` tidak ada di server (`invalidrecord`); fungsi asli adalah `mod_journal_set_text`. | Diperbaiki ke `mod_journal_set_text` + parameter `cmid` serta tampilan pesan error jujur & fallback Web Auto-Login jika akses ditolak server. *(Menunggu verifikasi lebih lanjut saat ada aktivitas jurnal aktif di masa testing beta.)* |
| **M2** | `src/lib/moodleAcademic.ts` | Filter kategori katalog memakai `core_course_search_courses` dengan `criterianame="category"` yang ditolak Moodle (`[invalidparameter]`). | Diganti ke `core_course_get_courses_by_field` (`field="category"`) — terverifikasi PASS. |
| **M3** | `src/lib/moodleAcademic.ts` | Akses kuis memanggil `mod_quiz_get_attempt_access_information`, padahal UI membutuhkan field `canattempt`, `canreviewmyattempts`, dan `preventaccessreasons`. | Diganti ke `mod_quiz_get_quiz_access_information` — terverifikasi PASS. |
| **M4** | `src/components/CalendarView.tsx` | Header kolom hari di-hardcode mulai Senin (`Sen`–`Min`), padahal `kuliah.itk.ac.id` mengirim grid kalender mulai Minggu (`dayno: 0`, `Sun`–`Sat`) sehingga seluruh tanggal geser 1 hari. | Header kolom kini dirender dinamis dari `monthData.daynames` dengan default `Min`–`Sab`. |
| **M5** | `src/components/CourseNotesModal.tsx` *(dihapus)*, `src/components/CourseDetailView.tsx`, `src/lib/moodleEcosystem.ts`, `src/lib/types.ts` | `core_notes_get_course_notes` ditolak `[nopermissions] (View notes)` bagi akun mahasiswa (capability khusus Dosen/Admin). | Fitur Catatan Matkul dihapus dari UI & API client agar 100% konsisten dengan kapabilitas mahasiswa di LMS asli. |
| **T1–T5** | `src/lib/types.ts`, `src/lib/utils.ts`, `src/components/QuizModal.tsx`, `src/components/CourseCatalogModal.tsx`, `src/components/ItkActivityModal.tsx`, `src/components/CourseDetailView.tsx`, `src/lib/moodleEcosystem.ts` | Tipe `QuizAttemptReview.grade` (`number \| string`) menyembunyikan skor `0`; `EnrolmentMethod.status` / `SelfEnrolInstanceInfo.status` bertipe `boolean \| string`; `BbbMeetingInfo.statusrunning` & `tabledata` Moodle 4.1; `&ndash;` di rentang nilai; modul `googlemeet` tanpa API; `usermaxuploadfilesize` kini `5 MB` (dinamis). | Seluruh tipe, parser, cek `info.status === true`, render nilai `0`, decode `&ndash;`/`&mdash;`, dan daftar `WEB_ONLY_MODNAMES` (`attendance`, `publication`, `googlemeet`) sudah diselaraskan. |

---

## 4. Hasil Verifikasi Pasca-Perbaikan

- **Ketersediaan `wsfunctions`**: **73 / 73** fungsi yang direferensikan di `src/lib/*.ts` terverifikasi aktif di `kuliah.itk.ac.id` (`missing: []`).
- **Build Produksi**: `npm run build` (`tsc && vite build`) **PASS**.
- **Invarian UI Light-Only**: `0` kemunculan kelas Tailwind `dark:` di `src/`.
- **CodeScene Code Health**: `pre_commit_code_health_safeguard` **PASSED** pada seluruh 13 file *code-health eligible* (`GradesView.tsx` naik status menjadi *improved*).
