# Riset Moodle Web Services API — E-Learning ITK (`kuliah.itk.ac.id`)

> Dokumen referensi teknis hasil introspeksi langsung endpoint Moodle Web Services di `https://kuliah.itk.ac.id`. Disimpan sebagai memori & panduan arsitektur untuk project `better-lms-itk`. (Tidak mengandung token atau data pribadi.)

---

## 1. Profil Server & Konfigurasi Custom ITK

| Parameter | Nilai | Implikasi untuk `better-lms-itk` |
|---|---|---|
| **Base URL** | `https://kuliah.itk.ac.id` | — |
| **REST Endpoint** | `/webservice/rest/server.php` | Semua RPC dipanggil via `POST` (`wstoken`, `wsfunction`, `moodlewsrestformat=json`) |
| **Token Endpoint** | `/login/token.php` | `service=moodle_mobile_app` mengembalikan `token` + `privatetoken` |
| **File Upload Endpoint** | `/webservice/upload.php` | Multipart upload ke draft area (`itemid=0` → return `itemid` untuk `mod_assign_save_submission`) |
| **File Download Endpoint** | `/webservice/pluginfile.php/...` | Lampirkan `?token=<wstoken>` untuk download/preview materi & lampiran tugas |
| **Moodle Release** | `4.1.13+ (Build: 20240910)` (`version: 2022112813.02`) | Kompatibel penuh dengan spesifikasi Moodle 4.1 Mobile API |
| **Theme** | `moove` (conecti.me) | Hanya memengaruhi web UI |
| **Total `wsfunctions`** | **407 fungsi aktif** | Hampir seluruh Mobile Web Service aktif |
| **`tool_mobile_disabledfeatures`** | *(kosong)* | Admin ITK tidak menonaktifkan fitur mobile apa pun |
| **`typeoflogin`** | `1` (In-app login) | Login username/password di dalam app diizinkan resmi |
| **Identity Providers** | Google OAuth2 (`auth/oauth2/login.php?id=7`) | Beberapa mahasiswa mungkin terbiasa login via Google SSO; perlu sediakan fallback **Paste Token Manual** (atau OAuth launch flow) |
| **`downloadfiles` / `uploadfiles`** | `1` / `1` | Download materi & upload tugas native aktif |
| **`usermaxuploadfilesize`** | `268435456` (**256 MB**) | Batas maksimal upload per file |
| **`userquota`** | `104857600` (**100 MB**) | Kuota private files |
| **`limitconcurrentlogins`** | `0` (unlimited) | Sesi app **tidak** akan menendang sesi browser web user |

### Fitur Lanjutan (`advancedfeatures`) Aktif
- `enablecompletion = 1` (Activity completion & progress tracking aktif)
- `messaging = 1` (Messaging aktif, `messagingallusers = 0`)
- `usecomments = 1`, `enablenotes = 1`, `enablebadges = 1`, `usetags = 1`, `enableblogs = 1`

---

## 2. Temuan Kritis & Gotchas (Wajib Diperhatikan!)

1. **Auto-Login Web Wajib Header `User-Agent: MoodleMobile`**
   - Endpoint `tool_mobile_get_autologin_key` (membutuhkan `privatetoken`) akan menolak request dengan error `apprequired` jika `User-Agent` bukan Moodle Mobile.
   - Dengan `User-Agent: Mozilla/5.0 MoodleMobile 4.4.0`, endpoint **BERHASIL** mengembalikan `key` (32 char) + `autologinurl` (`https://kuliah.itk.ac.id/admin/tool/mobile/autologin.php`).
   - Cara buka URL terautentikasi di browser sistem:
     `https://kuliah.itk.ac.id/admin/tool/mobile/autologin.php?userid=<UID>&key=<KEY>&urltogo=<ENCODED_TARGET_URL>`
   - **Rate limit bawaan Moodle**: `tool_mobile_get_autologin_key` hanya bisa dipanggil **1x per 6 menit** per user. Jangan dipanggil otomatis di background; panggil hanya saat user mengklik **"Buka di Web (Auto-Login)"** dan tampilkan pesan ramah jika terkena rate limit (`autologinkeygenerationlockout`).

2. **Modul Custom / Third-Party yang Terpasang di ITK**
   - **Punya API (bisa ditangani native/sebagian)**:
     - `mod_bigbluebuttonbn` (10 fn), `mod_msteams` (2 fn), `mod_zoom` (2 fn) — link kelas daring
     - `mod_h5pactivity` (7 fn), `mod_checklist` (1 fn), `mod_journal` (2 fn), `mod_customcert` (1 fn), `mod_externalcontent` (2 fn)
   - **TIDAK punya `wsfunction` (wajib fallback ke Web Auto-Login)**:
     - `attendance` (`mod_attendance` — presensi/absensi)
     - `publication` (`mod_publication` — folder publikasi mahasiswa)
   - **Disarankan fallback Web Auto-Login untuk keamanan/UX**:
     - `quiz` (`mod_quiz`) — walaupun ada 18 fungsi API, mengerjakan kuis dengan timer/proctoring/beragam tipe soal paling aman tetap di web Moodle via Auto-Login (di app tampilkan info jadwal, status, dan nilai kuis).

3. **Fungsi Nilai yang Benar**
   - `core_grades_get_course_grades` **TIDAK AKTIF** (`False`).
   - Gunakan:
     - `gradereport_overview_get_course_grades` → Rekap nilai akhir seluruh matkul dalam 1 request.
     - `gradereport_user_get_grade_items` (`courseid`, `userid`) → Rincian item nilai & bobot per matkul.

4. **Struktur Semester di ITK**
   - `coursecategory` mengikuti kode semester/tahun ajaran (contoh: `A2425`, `A2526`, `A2627`).
   - `core_course_get_enrolled_courses_by_timeline_classification` (`classification=inprogress`) secara akurat langsung memfilter hanya mata kuliah semester berjalan (misal 8 matkul aktif dari total 35 matkul terdaftar).

---

## 3. Pemetaan Endpoint API Inti untuk `better-lms-itk` v1

### A. Autentikasi & Profil
- `POST /login/token.php` (`username`, `password`, `service=moodle_mobile_app`) → `{ token, privatetoken }`
- `core_webservice_get_site_info` → `userid`, `fullname`, `username`, `userpictureurl`, `usermaxuploadfilesize`
- `tool_mobile_get_autologin_key` (`privatetoken`, header `User-Agent: ...MoodleMobile...`) → `{ key, autologinurl }`

### B. Dashboard & Deadline
- `core_calendar_get_action_events_by_timesort` (`timesortfrom`, `timesortto`, `limitnum`) → Daftar deadline tugas/kuis terurut waktu (`timesort`, `overdue`, `course`, `action.url`, `modulename`)
- `core_course_get_enrolled_courses_by_timeline_classification` (`classification`: `inprogress` | `past` | `future` | `favourites` | `all`) → Daftar matkul + `progress`, `coursecategory`, `isfavourite`, `courseimage`
- `core_course_set_favourite_courses` → Sinkronisasi pin/favorit langsung dengan Moodle!

### C. Detail Mata Kuliah & Materi
- `core_course_get_contents` (`courseid`) → Array sections & modules (`id`, `cmid`, `modname`, `name`, `description`, `url`, `contents[]`, `completiondata`)
- `core_completion_get_activities_completion_status` (`courseid`, `userid`) → Status centang semua aktivitas
- `core_completion_update_activity_completion_status_manually` (`cmid`, `completed`: `0|1`) → Toggle centang manual
- `mod_resource_view_resource` / `mod_url_view_url` / `mod_page_view_page` → Log "viewed" agar otomatis memenuhi *completion* berbasis *view*!

### D. Tugas (`mod_assign`) & Submit Native
- `mod_assign_get_assignments` (`courseids[]`) → Detail semua tugas: `duedate`, `cutoffdate`, `intro`, `introattachments`, `submissiondrafts`, `teamsubmission`, serta `configs` (`assignsubmission`: `file.enabled`, `file.maxfilesubmissions`, `file.maxsubmissionsizebytes`, `file.filetypeslist`, `onlinetext.enabled`)
- `mod_assign_get_submission_status` (`assignid`) → Status aktual (`lastattempt.canedit`, `cansubmit`, `locked`, `graded`, `submission.status`: `new|draft|submitted`, file yang sudah diupload, dan `feedback` nilai/komentar dosen)
- **Alur Upload & Submit File Native**:
  1. Validasi lokal terhadap `maxfilesubmissions`, `maxsubmissionsizebytes`, dan `filetypeslist`.
  2. Upload file ke `POST /webservice/upload.php?token=<wstoken>&filearea=draft&itemid=<0_atau_draft_itemid>` → dapatkan `itemid`.
  3. Panggil `mod_assign_save_submission` (`assignmentid`, `plugindata[files_filemanager]=<itemid>`, dan/atau `plugindata[onlinetext_editor][text]=...`).
  4. Jika `submissiondrafts == 1` dan user memilih **Final Submit** (setelah dialog konfirmasi): panggil `mod_assign_submit_for_grading` (`assignmentid`, `acceptsubmissionstatement=1`).

### E. Nilai & Notifikasi
- `gradereport_overview_get_course_grades` → Ringkasan nilai semua matkul
- `gradereport_user_get_grade_items` (`courseid`, `userid`) → Rincian nilai per komponen matkul
- `message_popup_get_popup_notifications` (`useridto`, `limit`, `offset`) → Notifikasi + `unreadcount`
- `core_message_mark_notification_read` (`notificationid`) → Tandai notifikasi sudah dibaca
