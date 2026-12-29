# Analisis Gap Fungsional & Cakupan Moodle API — Better LMS ITK

> **Baseline Audit**: `v0.1.1` (commit `f9c2432`, branch `main`)  
> **Status Implementasi Terbaru**: **Fase 1 (P0), Fase 2 (P1), dan Fase 3 (P2) telah selesai diimplementasikan** di working tree dan lolos `npm run build`, `cargo check`, serta quality gate CodeScene.  
> **Target Server**: `https://kuliah.itk.ac.id` — Moodle `4.1.13+ (Build: 20240910)` dengan **407 `wsfunctions` aktif**  
> **Fokus Dokumen**: Evaluasi murni sisi **fungsionalitas & pemanfaatan Moodle Web Services API** (mengesampingkan aspek visual/UI), memetakan apa yang sudah berjalan, celah yang dikerjakan secara native, serta batasan permanen server ITK.

---

## 1. Ringkasan Eksekutif

Pada versi `v0.1.1`, **Better LMS ITK** sudah mencakup alur kerja inti harian mahasiswa (login persisten, katalog matkul lintas semester, deadline mendatang, unduh materi `resource`, submit tugas native, rekap/rincian nilai, notifikasi, dan fallback auto-login web).

Namun, dari **407 `wsfunctions`** yang aktif di `kuliah.itk.ac.id`, aplikasi saat ini baru memanfaatkan **14 `wsfunctions`** (ditambah 3 endpoint HTTP non-REST: `/login/token.php`, `/webservice/upload.php`, dan `/webservice/pluginfile.php`). Masih banyak kapabilitas penting Moodle — seperti *activity view logging*, `mod_folder`, `mod_page`/`mod_book`, `mod_forum`, ringkasan `mod_quiz`, *direct messaging*, peserta/grup matkul, kalender penuh, hingga *self-enrollment* — yang belum dimanfaatkan secara native atau masih melempar pengguna ke browser.

### Peta Cakupan per Domain Fungsional

| Domain Fungsional | Status `v0.1.1` | Celah Utama yang Bisa Native |
|---|---|---|
| **Autentikasi & Sesi** | Sebagian Lengkap | Alur Google OAuth2/SSO otomatis (saat ini paste token manual), multi-akun, deteksi token kedaluwarsa/revoked |
| **Kursus & Struktur Materi** | Sebagian Lengkap | `mod_folder` (multi-file), `mod_page`, `mod_book`, *view logging* (auto-completion), pagination >60 matkul, *self-enrollment* |
| **Tugas (`mod_assign`)** | Hampir Lengkap | Lampiran feedback dosen, komentar submission, manajemen file draft parsial, detail `teamsubmission`, *view logging* |
| **Forum & Pengumuman (`mod_forum`)** | Belum Native (Web) | Baca pengumuman dosen, baca thread & balasan, buat diskusi baru & kirim balasan native |
| **Kuis (`mod_quiz`)** | Belum Native (Web) | Ringkasan jadwal/timer/sisa attempt, nilai terbaik, review hasil kuis (pengerjaan tetap di web) |
| **Pesan & Notifikasi** | Sebagian Lengkap | Direct messaging (`core_message`), mark-all-read notifikasi, pagination notifikasi, render HTML penuh, background reminder OS |
| **Nilai & Progres** | Sebagian Lengkap | Tampilan bobot (`weightformatted`) & rentang nilai (`grademin`/`grademax`), render HTML feedback nilai, status completion otomatis |
| **Kalender & Jadwal** | Dasar | Kalender bulanan/harian penuh (termasuk event non-deadline), buat/edit event pribadi |
| **Peserta, Profil & File Pribadi** | Belum Ada | Daftar dosen & teman sekelas, grup matkul, Private Files (kuota 100 MB), Badges, Notes |
| **Modul Khusus ITK** | Belum Native (Web) | Link langsung `zoom`/`msteams`/`bigbluebuttonbn`, `checklist`, `journal`, `customcert`, `h5pactivity`, `choice`, `feedback` |

---

## 2. Inventaris Endpoint yang Sudah Terimplementasi (`v0.1.1`)

Seluruh panggilan API saat ini terpusat di `src/lib/moodle.ts` dan `src-tauri/src/moodle.rs`.

| # | Endpoint / `wsfunction` | Kegunaan di `v0.1.1` | Catatan / Batasan Implementasi Saat Ini |
|---|---|---|---|
| 1 | `POST /login/token.php` | Login NIM & Password (`service=moodle_mobile_app`) | Mengembalikan `token` & `privatetoken`; pengguna Google SSO harus paste token manual |
| 2 | `POST /webservice/upload.php` | Upload file ke draft area tugas | Upload satu per satu; saat revisi draft selalu membuat `draftItemId` baru (menimpa draft lama) |
| 3 | `GET /webservice/pluginfile.php` | Download file materi & lampiran tugas | Hanya dipakai untuk `resource` (`contents[0]`) dan lampiran tugas; belum dipakai untuk `folder` atau feedback file |
| 4 | `core_webservice_get_site_info` | Ambil profil user, `userid`, & batas upload | Dipakai saat login dan tes koneksi |
| 5 | `core_course_get_enrolled_courses_by_timeline_classification` | Daftar matkul (`inprogress`, `favourites`, `past`, `all`) | `limit: 60, offset: 0` hardcoded — tidak mem-fetch matkul ke-61 dst. |
| 6 | `core_course_set_favourite_courses` | Pin / unpin matkul favorit | Sudah sinkron 2 arah dengan Moodle |
| 7 | `core_calendar_get_action_events_by_timesort` | Daftar deadline tugas/kuis (7 hari lalu + mendatang) | `limitnum: 25` hardcoded; tidak mencakup event kalender non-action |
| 8 | `core_course_get_contents` | Section & modul dalam satu matkul | Sudah menerima `contents[]` untuk `folder`, tetapi UI hanya merender `resource` (`contents[0]`) |
| 9 | `core_completion_update_activity_completion_status_manually` | Centang manual selesai/belum | Hanya untuk completion manual (`completion === 1`); auto-completion berbasis *view* belum terpicu |
| 10 | `mod_assign_get_assignments` | Metadata semua tugas di matkul | `cutoffdate` & `allowsubmissionsfromdate` sudah di-fetch tapi belum sepenuhnya ditampilkan/divalidasi |
| 11 | `mod_assign_get_submission_status` | Status pengumpulan & feedback teks tugas | Belum membaca `feedback.plugins[].fileareas` (file koreksi dosen) maupun detail anggota tim |
| 12 | `mod_assign_save_submission` | Simpan draft/submission file & online text | Berfungsi baik untuk upload baru |
| 13 | `mod_assign_submit_for_grading` | Finalisasi pengumpulan tugas (`acceptsubmissionstatement=1`) | Berfungsi baik |
| 14 | `gradereport_overview_get_course_grades` | Rekap nilai akhir seluruh matkul | Berfungsi baik |
| 15 | `gradereport_user_get_grade_items` | Rincian item nilai per matkul | `weightformatted`, `grademin`, `grademax` sudah ada di `types.ts` namun belum ditampilkan di `GradesView.tsx` |
| 16 | `message_popup_get_popup_notifications` | Daftar notifikasi & `unreadcount` | `limit: 25, offset: 0` hardcoded; isi memakai `stripHtml` bukan `fullmessagehtml` |
| 17 | `core_message_mark_notification_read` | Tandai 1 notifikasi sudah dibaca | Belum ada tombol "Tandai semua dibaca" |
| 18 | `tool_mobile_get_autologin_key` | Auto-login ke In-App / External Browser | Cooldown bawaan Moodle 1× per 6 menit (sudah ada fallback ramah) |

---

## 3. Analisis Gap Fungsional Lengkap

Gap dikelompokkan ke dalam 3 tingkatan prioritas berdasarkan **dampak langsung terhadap pengalaman belajar mahasiswa** dan **kemudahan integrasi dengan arsitektur yang sudah ada**.

### Prioritas P0 — Dampak Tinggi & *Quick Wins* (Celah Alur Utama)

#### 3.1 Activity View Logging (Auto-Completion)
- **Kondisi Saat Ini**: Ketika mahasiswa membuka materi `resource`, tautan `url`, halaman `page`, atau detail tugas `assign` di Better LMS ITK, aplikasi tidak melapor ke Moodle bahwa aktivitas tersebut telah dilihat. Akibatnya, aktivitas dengan aturan *automatic completion ("Student must view this activity to complete it")* tetap berstatus belum selesai, dan progress bar matkul tidak naik.
- **Moodle `wsfunctions`**:
  - `mod_resource_view_resource` (`resourceid`)
  - `mod_url_view_url` (`urlid`)
  - `mod_page_view_page` (`pageid`)
  - `mod_folder_view_folder` (`folderid`)
  - `mod_assign_view_assign` (`assignid`) *(catatan: nama fungsi resmi Moodle 4.1 adalah `view_assign`, bukan `view_assignment`)*
  - `core_course_view_course` (`courseid`) — agar daftar "Recently accessed courses" di Moodle ikut terbarui
- **Catatan Implementasi**: Panggil secara *fire-and-forget* saat user membuka modul, lalu refresh status completion lokal jika modul tersebut bertipe automatic completion.

#### 3.2 Modul Folder (`mod_folder`) Native
- **Kondisi Saat Ini**: Di `CourseDetailView.tsx`, hanya `mod.modname === "resource"` yang memiliki aksi download offline dan hanya membaca `mod.contents?.[0]`. Ketika dosen mengunggah beberapa file dalam satu modul `folder` (misalnya paket slide 1 semester atau kumpulan dataset), klik modul langsung melempar user ke web browser.
- **Moodle `wsfunctions`**:
  - Data file sebenarnya **sudah tersedia** di `mod.contents[]` dari `core_course_get_contents` (tidak perlu request tambahan untuk daftar file!).
  - Opsional: `mod_folder_get_folders_by_courses` untuk intro/metadata tambahan + `mod_folder_view_folder` untuk completion.
- **Fungsionalitas yang Dibutuhkan**: Expand/modal daftar seluruh file di dalam folder (lengkap dengan subfolder `filepath`, ukuran file, unduh per file, dan opsi "Unduh Semua").

#### 3.3 Modul Halaman (`mod_page`) & Buku (`mod_book`) Native
- **Kondisi Saat Ini**: Modul `page` dan `book` masih dilempar ke browser, padahal komponen sanitizer & renderer `src/components/MoodleHtml.tsx` sudah tersedia.
- **Moodle `wsfunctions`**:
  - `mod_page_get_pages_by_courses` (`courseids[]`) + `mod_page_view_page` (`pageid`)
  - `mod_book_get_books_by_courses` (`courseids[]`) + `mod_book_view_book` (`bookid`, `chapterid`) — bab-bab buku juga dikirim melalui `mod.contents[]` (`structure` + file HTML per chapter).
- **Catatan Implementasi**: Gambar internal Moodle di dalam HTML (`@@PLUGINFILE@@` / `/webservice/pluginfile.php`) perlu dilampiri `?token=<wstoken>` agar tampil tanpa login web.

#### 3.4 Forum & Pengumuman Matkul (`mod_forum`) Native
- **Kondisi Saat Ini**: Pengumuman dosen (*Announcements* / forum berita) dan forum diskusi matkul tidak bisa dibaca di dalam app — selalu membuka browser. Ini adalah salah satu aktivitas paling sering diakses mahasiswa.
- **Moodle `wsfunctions`**:
  - `mod_forum_get_forums_by_courses` (`courseids[]`) — daftar forum per matkul (termasuk tipe `news` / Announcements).
  - `mod_forum_get_forum_discussions` (`forumid`, `sortorder`, `page`, `perpage`) — daftar topik diskusi.
  - `mod_forum_get_discussion_posts` (`discussionid`) — isi postingan & struktur balasan bersarang (*nested replies*) beserta lampiran file.
  - `mod_forum_add_discussion` (`forumid`, `subject`, `message`, `options`) — buat topik diskusi baru (jika izin mahasiswa aktif).
  - `mod_forum_add_discussion_post` (`postid`, `subject`, `message`, `options`) — balas postingan.
  - `mod_forum_view_forum` & `mod_forum_view_forum_discussion` — logging *view* untuk auto-completion.
- **Nilai Tambah**: Pengumuman terbaru dari semua matkul aktif bahkan bisa dijadikan widget opsional di Dashboard.

#### 3.5 Penyempurnaan Tugas (`mod_assign`)
- **Kondisi Saat Ini**: `AssignmentModal.tsx` sudah mendukung baca soal, unduh lampiran soal, upload file baru, online text, simpan draft, dan final submit. Namun masih ada celah penting:
  1. **Lampiran Feedback Dosen tidak tampil**: `SubmissionStatus.feedback.plugins` saat ini hanya membaca teks (`editorfields`), belum membaca `fileareas` (mis. PDF hasil koreksi/anotasi atau file feedback dari dosen).
  2. **Komentar Submission tidak ada**: Mahasiswa tidak bisa melihat atau membalas *Submission comments* pada tugas.
     - API: `core_comment_get_comments` & `core_comment_add_comments` (`contextlevel=module`, `instanceid=<cmid>`, `component=assignsubmission_comments`, `area=submission_comments`, `itemid=<submissionid>`).
  3. **Revisi Draft Menimpa File Lama**: Saat mahasiswa ingin menambah/mengganti 1 file pada draft yang sudah berisi beberapa file, `uploadSelectedDraftFiles` memulai dengan `itemid=0` baru. Idealnya gunakan `core_files_get_unused_draft_itemid` atau `mod_assign_copy_previous_attempt` / kelola daftar file draft secara eksplisit.
  4. **Validasi & Informasi Tanggal Lengkap**: Tampilkan `allowsubmissionsfromdate` (kapan mulai dibuka), `cutoffdate` (batas keras terlambat), dan `lastattempt.extensionduedate` (perpanjangan khusus dari dosen); lakukan validasi ukuran (`maxBytes`) dan ekstensi (`allowedTypes`) di sisi klien sebelum upload.
  5. **Detail Tugas Kelompok (`teamsubmission`)**: Tampilkan nama grup dan siapa anggota tim yang terakhir mengunggah/mengonfirmasi submission dari `lastattempt.teamsubmission`.

#### 3.6 Penyempurnaan Notifikasi, Nilai & Batas Pagination
- **Notifikasi (`NotificationsView.tsx`)**:
  - Tambahkan **"Tandai Semua Dibaca"** via `core_message_mark_all_notifications_as_read` (`useridto`).
  - Tambahkan **pagination** (`offset += 25`) agar notifikasi lebih lama dari 25 item terakhir tetap bisa diakses.
  - Render isi notifikasi lengkap (`fullmessagehtml`) dengan `MoodleHtml` saat item diklik/diperluas (bukan hanya potongan 3 baris `stripHtml`).
- **Nilai (`GradesView.tsx`)**:
  - Tampilkan **bobot (`weightformatted`)**, **rentang (`grademin`–`grademax`)**, dan **peringkat (`rank`)** jika disediakan dosen.
  - Render `it.feedback` memakai `MoodleHtml` agar format/tautan komentar nilai tidak hilang.
  - Pertimbangkan filter nilai per semester agar tidak tercampur antara matkul aktif dan matkul semester lampau.
- **Batas 60 Matkul (`src/lib/moodle.ts`)**:
  - `getEnrolledCourses` saat ini menggunakan `limit: 60, offset: 0`. Mahasiswa tingkat akhir (semester 6–8) sangat mungkin memiliki >60 matkul total (`classification="all"`). Perlu loop pagination hingga `nextoffset` habis atau `courses.length < limit`.
- **Batas 25 Event Deadline (`getUpcomingEvents`)**:
  - Di minggu sibuk (UTS/UAS), 25 action events bisa terpotong; perlu dukungan `aftereventid` untuk memuat sisa deadline.

---

### Prioritas P1 — Produktivitas Akademik & Komunikasi Utama

#### 3.7 Ringkasan, Status & Review Kuis (`mod_quiz`) Native
- **Kondisi Saat Ini**: Klik kuis langsung membuka browser. Meski **pengerjaan kuis** sebaiknya tetap di web (karena keragaman tipe soal, timer, dan keamanan), mahasiswa sering hanya ingin mengecek jadwal, durasi, atau nilai kuis tanpa harus login web.
- **Moodle `wsfunctions`**:
  - `mod_quiz_get_quizzes_by_courses` (`courseids[]`) — jadwal `timeopen`, `timeclose`, `timelimit`, `attempts` (batas percobaan), `grade`, dan deskripsi `intro`.
  - `mod_quiz_get_user_attempts` (`quizid`, `status=all`) — riwayat percobaan (`inprogress`, `finished`), waktu mulai/selesai, dan skor mentah.
  - `mod_quiz_get_user_best_grade` (`quizid`) — nilai terbaik yang tercatat.
  - `mod_quiz_get_quiz_access_information` (`quizid`) — alasan jika kuis belum bisa dimulai (`preventaccessreasons`, `canattempt`, `canreviewmyattempts`, mis. butuh password atau di luar jadwal). *(Jangan tertukar dengan `mod_quiz_get_attempt_access_information`.)*
  - `mod_quiz_get_attempt_review` (`attemptid`) — menampilkan review jawaban & feedback jika dosen mengaktifkan opsi review setelah kuis selesai.

#### 3.8 Direct Messaging / Chat Moodle (`core_message`)
- **Kondisi Saat Ini**: Di server ITK, fitur `messaging = 1` aktif (meski `messagingallusers = 0`, artinya bisa berkirim pesan dengan kontak/peserta satu matkul). Saat ini tidak ada halaman Pesan/Chat di aplikasi.
- **Moodle `wsfunctions`**:
  - `core_message_get_conversations` (`userid`, `limitfrom`, `limitnum`) — daftar percakapan (pribadi, grup, starred).
  - `core_message_get_conversation_messages` (`currentuserid`, `convid`, `limitfrom`, `limitnum`) — riwayat pesan dalam 1 percakapan.
  - `core_message_send_messages_to_conversation` (`conversationid`, `messages[]`) — kirim balasan pesan.
  - `core_message_send_instant_messages` — kirim pesan baru ke user tertentu.
  - `core_message_mark_all_conversation_messages_as_read` — tandai percakapan sudah dibaca.
  - `core_message_get_unread_conversations_count` — badge angka pesan belum dibaca.
  - `core_message_search_contacts` / `core_message_get_user_contacts` — cari kontak dosen/mahasiswa.

#### 3.9 Daftar Peserta, Dosen Pengampu & Grup Matkul
- **Kondisi Saat Ini**: Tidak ada cara melihat siapa dosen pengampu, siapa saja teman sekelas, atau mahasiswa masuk ke kelompok mana di dalam suatu matkul.
- **Moodle `wsfunctions`**:
  - `core_enrol_get_enrolled_users` (`courseid`) — daftar seluruh peserta lengkap dengan `roles` (mis. `editingteacher`, `teacher`, `student`), foto profil, email (jika publik), `lastaccess`, dan `groups`.
  - `core_group_get_course_user_groups` (`courseid`, `userid`) — grup/kelompok milik mahasiswa pada matkul tersebut.

#### 3.10 Kalender Akademik Penuh (Bulanan & Harian)
- **Kondisi Saat Ini**: Hanya ada daftar *action events* (deadline) terbatas. Event kursus non-action (mis. jadwal kuliah pengganti, pengumuman ujian, agenda kampus) atau event pribadi tidak terlihat.
- **Moodle `wsfunctions`**:
  - `core_calendar_get_calendar_monthly_view` (`year`, `month`, `courseid?`)
  - `core_calendar_get_calendar_day_view` (`year`, `month`, `day`)
  - `core_calendar_get_calendar_upcoming_view`
  - `core_calendar_create_calendar_events` / `core_calendar_delete_calendar_events` — memungkinkan mahasiswa menambah pengingat/event pribadi yang sinkron ke kalender Moodle.

#### 3.11 Pencarian Matkul Global & *Self-Enrollment*
- **Kondisi Saat Ini**: Di awal semester, mahasiswa tetap harus membuka browser untuk mencari matkul baru dan memasukkan *enrollment key*.
- **Moodle `wsfunctions`**:
  - `core_course_search_courses` (`criterianame=search`, `criteriavalue=<query>`, `page`, `perpage`) — cari matkul di seluruh katalog ITK.
  - `core_course_get_categories` — telusuri kategori fakultas/prodi/semester.
  - `core_enrol_get_course_enrolment_methods` (`courseid`) — cek apakah matkul mendukung *self-enrolment*.
  - `enrol_self_get_instance_info` (`instanceid`) — cek apakah butuh *enrollment key* (password).
  - `enrol_self_enrol_user` (`courseid`, `password?`, `instanceid?`) — daftar ke matkul langsung dari aplikasi.

#### 3.12 Pengalaman Offline Lanjutan & Batch Download
- **Kondisi Saat Ini**: File materi hanya bisa diunduh satu per satu saat diklik, dan dibuka memakai aplikasi OS eksternal.
- **Peningkatan Fungsional**:
  - **Batch Download**: Unduh semua file (`resource` + `folder`) dalam 1 section atau 1 matkul sekaligus, dengan indikator progres & deteksi file yang sudah ada di cache lokal (`checkCachedFile`) sebelum diklik.
  - **Cek Pembaruan File (`timemodified`)**: Saat ini `moodle_check_cached_file` hanya mengecek apakah file ada di disk; jika dosen mengunggah versi revisi dengan nama file sama, file lama tetap dibuka. Bandingkan `timemodified` dari Moodle dengan metadata lokal agar file revisi otomatis terunduh ulang.
  - **Aksi Offline**: Antrean (*queue*) untuk aksi ringan saat offline (mis. centang completion manual) agar otomatis tersinkronisasi saat koneksi kembali.

---

### Prioritas P2 — Modul Khusus ITK, Ekosistem Moodle & Platform

#### 3.13 Modul Kelas Daring (`zoom`, `msteams`, `bigbluebuttonbn`)
- **Kondisi Saat Ini**: Tampil sebagai tautan generik yang membuka halaman web Moodle terlebih dahulu.
- **Moodle `wsfunctions`** (terverifikasi aktif di `kuliah.itk.ac.id`):
  - `mod_zoom` (2 fn) — info jadwal & tautan meeting Zoom.
  - `mod_msteams` (2 fn) — tautan kelas MS Teams.
  - `mod_bigbluebuttonbn` (10 fn) — status ruang aktif, daftar rekaman (*recordings*), dan URL join sesi.

#### 3.14 Modul Aktivitas Tambahan yang Aktif di ITK
- **Modul Custom/Third-Party di ITK**:
  - `mod_checklist` (1 fn) — daftar periksa tugas/progres terstruktur dari dosen.
  - `mod_journal` (2 fn) — baca & isi jurnal refleksi/logbook matkul.
  - `mod_customcert` (1 fn) — unduh sertifikat kursus/kegiatan langsung.
  - `mod_h5pactivity` (7 fn) — lihat status & nilai aktivitas interaktif H5P.
  - `mod_externalcontent` (2 fn) — konten eksternal terintegrasi.
- **Modul Standar Moodle 4.1 Lainnya** (jika digunakan dosen tertentu):
  - `mod_choice` (`mod_choice_get_choices_by_courses`, `mod_choice_submit_choice_response`) — polling/pemilihan kelompok/jadwal cepat di kelas.
  - `mod_feedback` (`mod_feedback_get_feedbacks_by_courses`, `mod_feedback_process_page`) — pengisian kuesioner/evaluasi.
  - `mod_glossary`, `mod_wiki`, `mod_lesson`, `mod_workshop`, `mod_data` (database aktivitas), `mod_survey`.

#### 3.15 Private Files, Badges, Notes & Profil Lengkap
Berdasarkan `advancedfeatures` pada `kuliah.itk.ac.id`, seluruh fitur berikut **aktif** di server:
- **Private Files** (`userquota = 100 MB`): `core_user_get_private_files_info`, `core_files_get_files`, `core_user_add_user_private_files` — penyimpanan cloud pribadi bawaan Moodle.
- **Badges** (`enablebadges = 1`): `core_badges_get_user_badges` — melihat lencana/pencapaian kursus.
- **Notes** (`enablenotes = 1`): `core_notes_get_course_notes`, `core_notes_create_notes` — *(terverifikasi khusus Dosen/Admin: akun Mahasiswa ditolak `[nopermissions] (View notes)`, sehingga tidak digunakan di BetterLMS)*.
- **Profil & Preferensi**: `core_user_get_users_by_field` (detail profil mahasiswa); `core_message_get_user_notification_preferences` *(terverifikasi rusak di server ITK dengan PHP Fatal Error `Call to a member function load_data() on null`, sehingga tidak digunakan)*.

#### 3.16 Autentikasi & Kapabilitas Platform (Windows & Android)
- **Google OAuth2 / SSO Otomatis**: Saat ini mahasiswa yang akunnya terikat Google SSO harus menyalin token manual. Dapat diotomatisasi lewat alur *Moodle Mobile SSO launch* (`/admin/tool/mobile/launch.php?service=moodle_mobile_app&passport=<random>&urlscheme=...`) dengan menangkap callback deep-link / WebviewWindow di Tauri.
- **Deteksi Sesi/Token Tidak Valid (`invalidtoken`)**: Jika token dicabut server atau password berubah, tampilkan prompt *re-authenticate* yang bersih tanpa menghapus pengaturan & file offline lokal.
- **Background Notification Scheduler**: Saat ini `checkAndNotifyDeadlines` di `src/lib/notifications.ts` hanya berjalan ketika aplikasi terbuka. Untuk pengingat H-24/H-3 yang benar-benar andal saat aplikasi ditutup, perlu mekanisme background sync (mis. system tray + interval di Windows, atau *scheduled local notifications* / WorkManager di Android).
- **Multi-Akun**: Dukungan menyimpan lebih dari satu sesi (berguna bagi asisten praktikum/dosen atau mahasiswa dengan akun uji coba).

---

## 4. Batasan Permanen (Tidak Bisa / Tidak Disarankan Native)

Bagian ini mendokumentasikan fitur yang **secara sadar tetap menggunakan fallback In-App/External Browser + Auto-Login** (bukan kekurangan aplikasi, melainkan batasan server atau risiko keamanan/akademik):

| Fitur / Modul | Alasan | Strategi Saat Ini & Rekomendasi |
|---|---|---|
| **`mod_attendance` (Presensi/Absensi)** | Tidak memiliki `wsfunction` sama sekali di server `kuliah.itk.ac.id` | Wajib fallback ke Web Auto-Login; pertahankan badge `Web` yang jelas |
| **`mod_publication`** | Tidak memiliki `wsfunction` di server `kuliah.itk.ac.id` | Wajib fallback ke Web Auto-Login |
| **`mod_googlemeet`** | Tidak memiliki `wsfunction` di server `kuliah.itk.ac.id` | Wajib fallback ke Web Auto-Login (terdaftar di `WEB_ONLY_MODNAMES`) |
| **`mod_msteams`** | `mod_msteams_get_msteams_by_courses` gagal `[invalidresponse]` di server ITK | Fallback ke Web Auto-Login |
| **`mod_zoom`** | Server ITK hanya menyediakan `mod_zoom_get_state` (tanpa `join_url`/`meeting_id`) | Tampilkan jadwal/status real dari `mod_zoom_get_state`, tombol gabung diarahkan ke Web Auto-Login |
| **Catatan Matkul (`core_notes_*`)** | Capability `moodle/notes:view` & `moodle/notes:manage` hanya untuk Dosen/Admin; akun Mahasiswa ditolak `[nopermissions]` | Tidak ditampilkan di BetterLMS (tidak membuat penyimpanan lokal palsu agar 100% selaras dengan data asli LMS mahasiswa) |
| **Pengerjaan Soal `mod_quiz`** | Meskipun ada 18 `wsfunctions`, pengerjaan kuis berisiko tinggi (variasi tipe soal drag-and-drop/formula/plugin, timer ketat, proctoring, *Safe Exam Browser*) | Tampilkan **info & review** secara native (P1) menggunakan `mod_quiz_get_quiz_access_information`, tetapi tombol **"Kerjakan di Web"** tetap diarahkan ke Web Auto-Login |
| **Cooldown Auto-Login (6 menit)** | Pembatasan bawaan Moodle pada `tool_mobile_get_autologin_key` (`autologinkeygenerationlockout`) | Jangan pernah panggil otomatis di background; simpan timestamp cooldown di klien agar bisa memberi estimasi sisa waktu atau fallback mulus |
| **`core_grades_get_course_grades`** | Dinonaktifkan di server ITK | Gunakan `gradereport_overview_get_course_grades` + `gradereport_user_get_grade_items` dengan fallback `gradereport_user_get_grades_table` |
| **Error `[invalidresponse]` pada `gradereport_user_get_grade_items`** | Gagal pada ~31% matkul (11/35 matkul uji) karena validator skema PHP server ITK menolak respons item nilai tertentu | Fallback otomatis ke `gradereport_user_get_grades_table` (sumber `grade_report_user` Moodle yang sama) + tautan "Buka di Web" untuk verifikasi langsung |
| **Error `force_process_messages()` & `load_data()` pada `core_message`** | Bug PHP plugin *message/notification output processor* yang korup/null di server `kuliah.itk.ac.id` (`core_message_send_*` melempar `force_process_messages() on null`; `core_message_get_user_notification_preferences` melempar `load_data() on null`) | Pengiriman pesan ditangani lewat *post-commit recovery* di `src/lib/moodleSocial.ts`; preferensi notifikasi tidak dipanggil sampai server ITK diperbaiki |

---

## 5. Roadmap & Status Implementasi

Seluruh 3 fase penutupan gap telah diimplementasikan dengan menjaga standar **CodeScene Code Health (9.0–10.0)** dan tanpa regresi:

1. **Fase 1 (`v0.2.0`) — *Complete Native Course Experience*** *(P0 — Selesai)*
   - [x] Auto-completion *view logging* (`resource`, `url`, `page`, `folder`, `assign`, `course`) di `src/lib/moodleModules.ts`.
   - [x] Dukungan native `mod_folder` (`FolderModal.tsx`), `mod_page` & `mod_book` (`PageBookModal.tsx`), serta gambar bertoken di `MoodleHtml.tsx`.
   - [x] Pembaca, pembuat topik, & pembalas `mod_forum` (`ForumModal.tsx`).
   - [x] Penyempurnaan `AssignmentModal.tsx` + `AssignmentCommentsSection.tsx` (file feedback dosen, komentar submission, validasi file/tanggal, info tim), `NotificationsView.tsx` (mark-all-read, pagination, HTML penuh), `GradesView.tsx` (bobot, rentang, HTML feedback, filter semester), serta pagination >60 matkul di `src/lib/moodle.ts`.
2. **Fase 2 (`v0.3.0`) — *Academic Productivity & Communication*** *(P1 — Selesai)*
   - [x] Ringkasan, riwayat attempt, dan review `mod_quiz` (`QuizModal.tsx`, `src/lib/moodleAcademic.ts`).
   - [x] Inbox, thread, pencarian kontak, & kirim pesan `core_message` (`MessagesView.tsx`, `src/lib/moodleSocial.ts`), termasuk *auto-recovery* untuk bug server `force_process_messages()`.
   - [x] Modal Peserta, Dosen, Grup & pesan cepat (`ParticipantsModal.tsx`).
   - [x] Kalender bulanan penuh + buat/hapus event pribadi (`CalendarView.tsx`) & Katalog Matkul / *self-enrollment* (`CourseCatalogModal.tsx`).
   - [x] Batch download materi offline per matkul/section, pengecekan `timemodified` (`moodle_check_cached_files_batch` di Rust), dan antrean *completion* offline (`src/lib/offlineQueue.ts`).
3. **Fase 3 (`v0.4.0`) — *ITK Ecosystem & Platform Polish*** *(P2 — Selesai)*
   - [x] Integrasi native kelas daring (`zoom` via `mod_zoom_get_state`, `bigbluebuttonbn`, fallback Web untuk `msteams`/`googlemeet`) & modul custom ITK (`choice`, `journal` via `mod_journal_set_text` + fallback Web, `checklist`, `customcert`) di `ItkActivityModal.tsx` & `src/lib/moodleEcosystem.ts`.
   - [x] Private Files (100 MB) & Badges (`PersonalHubModal.tsx`). *(Catatan: `core_notes_*` dihapus setelah audit live membuktikan mahasiswa ditolak `[nopermissions]` oleh server ITK).*
   - [x] Google SSO launch flow (`LoginView.tsx`), deteksi `invalidtoken` dengan banner re-auth non-destruktif (`App.tsx`), manajemen multi-akun (`storage.ts`, `SettingsView.tsx`), dan pengecekan ulang pengingat deadline saat *visibility change*.
4. **Rilis `v0.5.0-beta` — *Live API Audit, Mobile/Desktop Polish, Shared HTTP Pool & Original Brand Identity*** *(Selesai)*
   - [x] Perbaikan hasil audit live `kuliah.itk.ac.id` (`docs/moodle-api-audit-log.md`), fallback `gradereport_user_get_grades_table`, label modul berbahasa Indonesia, dan penyelarasan UX mobile/desktop (bottom-sheet modal, safe-area insets, touch ergonomics).
   - [x] Shared pooled `reqwest::Client` berbasis `OnceLock` di `src-tauri/src/moodle.rs` untuk efisiensi TCP/TLS *keep-alive*.
   - [x] Identitas brand orisinal **Pocket Book Buddy** (`BrandMascot.tsx`), paket icon Play Store 512×512, Windows `.ico`, Android Adaptive + Android 13+ Monochrome, serta varian badge `DEV` di CI.
5. **Rilis `v0.6.0-beta` — *Visual Polish (Edmodo/iHomework), Mobile TopBar Ergonomics & Licensing*** *(Selesai)*
   - [x] Pembersihan TopBar mobile (`App.tsx`) tanpa judul tengah yang terpotong serta penjajaran simetris tombol aksi (`justify-center`), dan pemindahan tombol `Atur Widget` ke footer tengah di bawah daftar widget (`DashboardView.tsx`).
   - [x] Peningkatan keterbacaan visual: strip warna vertikal deadline & label modul Bahasa Indonesia (`DashboardView.tsx`), sel aktif *glossy navy* + *dot* agenda berwarna (`CalendarView.tsx`), lencana skor emerald (`GradesView.tsx`), serta chip lampiran file biru muda (`CourseDetailView.tsx`).
   - [x] Adopsi lisensi *source-available* (awal `LicenseRef-Apache-2.0NA-1.3`, diperbarui ke `LicenseRef-MPL-2.0NA-1.3` di `LICENSE`, `NOTICE`, & header SPDX).
6. **Rilis `v0.9.0-beta` - *Native Android Ergonomics, Deep-Linking & Daily Productivity*** *(Siap Rilis)*
   - [x] **Navigasi Back Android Native & Riwayat Tab**: Listener native Tauri v2 `onBackButtonPress` + `exit(0)`, riwayat tab sebelumnya (`tabHistory`), dukungan Back sub-halaman di `ForumModal` & `QuizModal`, serta konfirmasi tekan Back 2x untuk keluar.
   - [x] **Keyboard Android Edge-to-Edge & Auto-Hide Bottom Bar**: Penanganan `WindowInsetsCompat.Type.ime()` di `LocalFileOpenerPlugin.kt`, auto-hide `MobileBottomNav` (`.blms-keyboard-open`), tata letak responsif `LoginView.tsx`, serta `data-ptr-ignore` & auto-refresh 12 detik di `MessagesView.tsx`.
   - [x] **Lipat Topik Otomatis Default ON**: `defaultCourseSectionsCollapsed: true` (dengan migrasi satu kali v2), menyisakan Topik 0 (`section === 0`) terbuka layaknya Moodle ITK asli.
   - [x] **Deep-Link In-App & Pagination Deadline**: Klik deadline Dashboard, agenda Kalender, dan tautan Notifikasi langsung membuka matkul + modal aktivitas/thread terkait (`src/lib/moodleDeepLink.ts`); kapasitas `getUpcomingEvents` ditingkatkan hingga 300 event.
   - [x] **Fitur Baru**: Widget `Pengumuman Terbaru` (14 hari terakhir, scrollable), Pencarian Cepat Global (`Ctrl+K` / tombol `Cari`, 0ms dari cache lokal), Manajer File Offline per mata kuliah (`OfflineFilesModal` di Pengaturan), mode segmented `Kalender | Tugas` (`AssignmentTrackerPanel` status pengumpulan lintas matkul), dan ekspor agenda ke `.ics` (`src/lib/icsExport.ts` + `export_text_to_downloads`).
