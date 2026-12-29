# Arsitektur Teknis - BetterLMS

Dokumen ini menjelaskan struktur kode, alur data, dan keputusan teknis utama pada **BetterLMS** (`com.rifarizqul.betterlms`, client *unofficial* untuk `kuliah.itk.ac.id`).

---

## 1. Gambaran Umum (Tauri v2 + React)

```mermaid
flowchart LR
  UI["React + TypeScript + Tailwind v4\n(src/components/*)"]
  Cache["Smart Cache (SWR)\nuseSmartCache + storage.ts\n(tauri-plugin-store)"]
  Client["Moodle TS Client\n(src/lib/moodle.ts)"]
  Rust["Rust Commands\n(src-tauri/src/moodle.rs)\nreqwest + rustls-tls"]
  Moodle["E-Learning ITK\nhttps://kuliah.itk.ac.id"]
  WebWin["In-App Browser\n(Tauri Secondary WebviewWindow)"]

  UI <--> Cache
  UI --> Client
  Client <--> Rust
  Rust <-->|POST /login/token.php\nPOST /webservice/rest/server.php\nPOST /webservice/upload.php\nGET /webservice/pluginfile.php| Moodle
  Rust -->|open_in_app_browser| WebWin
  WebWin <--> Moodle
```

### Kenapa Memakai Rust Commands (`reqwest`) untuk HTTP?
- **Bebas CORS** di Windows maupun Android tanpa perlu server proxy eksternal.
- **Kontrol `User-Agent`**: Moodle `tool_mobile_get_autologin_key` mensyaratkan substring `MoodleMobile` pada `User-Agent` (terverifikasi pada `kuliah.itk.ac.id`).
- **Connection Pooling & Efisiensi Baterai**: Seluruh command HTTP di `src-tauri/src/moodle.rs` berbagi satu instance `reqwest::Client` statis berbasis `std::sync::OnceLock` (`timeout` 30 detik, `pool_idle_timeout` 45 detik, `pool_max_idle_per_host` 4). Konfigurasi TLS `rustls` dan koneksi *keep-alive* digunakan ulang antar-request (menghindari TCP/TLS *handshake* berulang saat startup dan auto-sync), sementara klien tetap *stateless* tanpa *cookie store* sehingga aman untuk fitur multi-akun.
- **Efisiensi File Besar**: Upload file tugas (`/webservice/upload.php`, batas mengikuti `usermaxuploadfilesize` dari server) dan download file materi offline (`/webservice/pluginfile.php`) dibaca/ditulis langsung oleh Rust tanpa memuat buffer besar ke memori JavaScript.
- **Kompilasi Silang Android**: Menggunakan `rustls-tls` (`default-features = false`) sehingga tidak bergantung pada OpenSSL C headers saat build Android.

---

## 2. Struktur Direktori

```text
better-lms-itk/
├── .codescene/
│   └── custom-quality-gates.json    # Quality gate CodeScene (pay_down_tech_debt)
├── .github/workflows/
│   ├── release.yml                  # Build & publish Windows (.exe/.msi + .sig + latest.json) + Android (.apk) pada tag v*
│   └── android-preview.yml          # Build artifact APK preview side-by-side (branch preview/**)
├── LICENSE                          # Lisensi proyek (LicenseRef-MPL-2.0NA-1.3)
├── NOTICE                           # Atribusi hak cipta, provenance lisensi, & trademark notice
├── docs/
│   ├── assets/
│   │   └── betterlms-brand-icon.png # Ikon brand Pocket Book Buddy untuk README
│   ├── moodle-itk-api-research.md   # Hasil introspeksi 407 wsfunctions kuliah.itk.ac.id
│   ├── moodle-api-audit-log.md      # Log audit live API, bug server ITK, & perbaikan skema
│   ├── functional-gap-analysis.md   # Analisis gap fungsional & status implementasi Fase 1-3
│   ├── skeuomorphism-design-notes.md # Prinsip craft skeuomorfisme autentik & keputusan desain UI
│   └── architecture.md              # Dokumen ini
├── sim/                             # Isolated Browser UI Simulator Studio (dev-only, port 1425, nol koneksi Moodle)
│   ├── simulator.html               # Host Studio (Win + And, Android Trio, 17 model Android, 3-button nav, KB, Font OS)
│   ├── sim-app.html                 # Entry app terisolasi per-frame (zero-reload postMessage env bridge)
│   ├── appEntry.tsx & simConfig.ts  # Bootstrap window.__TAURI_INTERNALS__, overlay safe-area/touch, & native event toast
│   ├── mockData/                    # Dataset fiktif ITK stateful (rich, login, empty, stress)
│   └── tauri-mock/                  # Mock @tauri-apps/* & router ~45 Moodle RPC (via alias vite.simulator.config.ts)
├── vite.simulator.config.ts         # Konfigurasi Vite khusus simulator (`npm run sim`, 127.0.0.1:1425)
├── src/
│   ├── main.tsx                     # Entry point dibungkus <MotionConfig reducedMotion="user">
│   ├── vite-env.d.ts                # Deklarasi tipe asset Vite (?url untuk pdf.worker.min.mjs)
│   ├── App.tsx                      # Root router, tab history, deep-link dispatch, Ctrl+K shortcut, Root Zoom, & Toast
│   ├── index.css                    # Classic 2010-2011 Light Design System, tactile motion tokens, safe-area, IME keyboard rules, & .moodle-html
│   ├── hooks/
│   │   ├── useSmartCache.ts         # Stale-While-Revalidate hook (dengan in-flight deduplication per cacheKey)
│   │   └── useAppUpdater.ts         # Auto-check (opt-out 12 jam) & manual check state untuk in-app updater
│   ├── lib/
│   │   ├── types.ts                 # Model data Moodle (UserProfile, CourseAnnouncement, TrackedAssignmentItem, OfflineFileEntry), AppSettings, & kontrak API
│   │   ├── moodle.ts                # Wrapper IPC Rust, pagination (kursus & deadline hingga 300 event), invalidtoken listener, in-flight dedup, & RPC inti
│   │   ├── moodleLabels.ts          # Kamus tunggal label Bahasa Indonesia (MODULE_LABELS, eventtype, role, status kuis, tipe file)
│   │   ├── moodleModules.ts         # Activity view logging, Page, Book, Forum, Pengumuman Terbaru (14 hari batch), & Submission Comments
│   │   ├── moodleAcademic.ts        # Quiz, Participants/Groups, Course Catalog / Self-Enrol, & Pelacak Tugas lintas matkul
│   │   ├── moodleSocial.ts          # Direct Messaging (core_message) & Full Calendar API
│   │   ├── moodleEcosystem.ts       # Zoom (get_state), BigBlueButton, Choice, Journal, Private Files, Badges, & User Profile
│   │   ├── moodleDeepLink.ts        # Parser URL & event Moodle untuk deep-link native langsung ke matkul/aktivitas/thread
│   │   ├── icsExport.ts             # Generator file kalender standar RFC 5545 (.ics) murni client-side
│   │   ├── filePreview.ts           # Deteksi tipe preview, pembacaan byte lokal, list/hapus file offline, ekspor Downloads & teks (.ics)
│   │   ├── updater.ts               # Klien updater lintas platform (Windows tauri-plugin-updater + Android APK via Rust)
│   │   ├── backNavigation.ts        # Stack LIFO tombol/gestur Back Android (native onBackButtonPress + double-back exit(0) + fallback popstate)
│   │   ├── offlineQueue.ts          # Antrean offline untuk manual activity completion (in-flight dedup per userId)
│   │   ├── storage.ts               # Persistensi sesi, multi-akun, settings (migrasi v2), quick links, cache API, & pembaca indeks modul cache lokal
│   │   ├── notifications.ts         # Scheduler notifikasi OS lokal (serialized & deduplicated)
│   │   └── utils.ts                 # Format tanggal Indonesia, ukuran file, stripHtml, & copyTextToClipboard (dengan fallback)
│   └── components/
│       ├── AppShellChrome.tsx       # Chrome navigasi utama (AppTopBar + tombol Cari Ctrl+K, DesktopSidebar, MobileBottomNav)
│       ├── BootSplash.tsx           # Animasi boot-up ala Threads (SVG pathLength trace + materialisasi 3D skeuomorfik)
│       ├── BrandMascot.tsx          # Maskot brand orisinal Pocket Book Buddy (SVG vektor via useId & MASCOT_PATHS)
│       ├── ClassicIcons.tsx         # Ikon SVG ilustrasi kustom 2010-2011 (gradasi unik via React useId)
│       ├── MotionPrimitives.tsx     # Sistem gerak terpadu (ViewTransition, ModalShell + Back handler, SmoothCollapse, dll.)
│       ├── PullToRefresh.tsx        # Classic 2010-2011 recessed Pull-to-Refresh mobile (anti-konflik nested scroll)
│       ├── SkeuoControls.tsx        # Primitif kontrol taktil (SkeuoToggle, SkeuoSegmentedControl, SkeuoCheckMedal)
│       ├── MoodleHtml.tsx           # Renderer & sanitizer HTML Moodle + gambar internal bertoken
│       ├── FilePreviewModal.tsx     # Context & modal In-App Preview (PDF lazy, gambar, teks; dukung localPath 100% offline) + Simpan / Buka Eksternal
│       ├── PdfPreviewPane.tsx       # Lazy-loaded PDF.js canvas viewer (navigasi halaman + zoom HiDPI, 100% offline)
│       ├── GlobalSearchModal.tsx    # Pencarian Cepat Global (Ctrl+K) 0ms dari cache lokal + tombol pintas Katalog ITK
│       ├── OfflineFilesModal.tsx    # Manajer File Offline per mata kuliah (preview, ekspor Downloads, hapus per file)
│       ├── AssignmentTrackerPanel.tsx # Panel Daftar Tugas lintas matkul aktif (status nyata: Belum/Draft/Terlambat/Terkumpul/Dinilai)
│       ├── ProfileModal.tsx         # UserAvatar & modal Profil Mahasiswa (read-only detail, Ganti Foto, Edit di Web)
│       ├── LoginView.tsx            # Login NIM/Password (show/hide), Google SSO ITK (auto deep-link), & Token/JSON + Re-auth (responsif keyboard)
│       ├── DashboardView.tsx        # Dashboard Modular (Urgent, Pengumuman Terbaru 14 hari scrollable, Deadline, Progres, dll.)
│       ├── CoursesView.tsx          # Daftar matkul lintas semester & akses Katalog Self-Enrol
│       ├── CourseCatalogModal.tsx   # Pencarian katalog matkul & pendaftaran mandiri (enrolment key)
│       ├── CourseDetailView.tsx     # Materi collapsible (default Topik 0 terbuka), deep-link auto-open modal, batch download, & modal host
│       ├── AssignmentModal.tsx      # Detail tugas, feedback file, team meta, & Submit Native (termasuk Android content://)
│       ├── AssignmentCommentsSection.tsx # Komentar submission tugas native
│       ├── FolderModal.tsx          # Daftar multi-file folder, in-app preview, & unduh semua offline
│       ├── PageBookModal.tsx        # Pembaca native mod_page & mod_book (TOC + navigasi bab)
│       ├── ForumModal.tsx           # Pembaca (dukung initialDiscussionId + Back sub-halaman), pembuat topik, & pembalas mod_forum
│       ├── QuizModal.tsx            # Ringkasan jadwal, riwayat attempt, & review mod_quiz (dengan Back sub-halaman)
│       ├── ParticipantsModal.tsx    # Daftar dosen, mahasiswa, grup matkul, & pesan cepat
│       ├── ItkActivityModal.tsx     # Zoom, BigBlueButton, MS Teams, Choice, Journal, Checklist, Cert
│       ├── CalendarView.tsx         # Mode segmented Kalender | Tugas, agenda bulanan penuh, ekspor .ics, & deep-link agenda
│       ├── MessagesView.tsx         # Direct Messaging (inbox + thread data-ptr-ignore, auto-refresh 12 dtk, pencarian kontak)
│       ├── GradesView.tsx           # Rekap, bobot, rentang, HTML feedback, & filter semester
│       ├── NotificationsView.tsx    # Notifikasi (mark-all-read, pagination, HTML penuh, & deep-link in-app)
│       ├── PersonalHubModal.tsx     # File Pribadi (kuota 100 MB) & Lencana
│       ├── QuickLinksPanel.tsx      # Komponen bersama Tautan Cepat (Sidebar & Dashboard mobile)
│       ├── UpdateModal.tsx          # Modal pembaruan in-app (catatan rilis, progress bar, izin Android, lewati versi)
│       └── SettingsView.tsx         # Pengaturan komprehensif, multi-akun, tombol Kelola File Offline, cek pembaruan opt-out, & kontrol adaptif
└── src-tauri/
    ├── tauri.conf.json              # Konfigurasi Tauri v2 (devUrl 127.0.0.1:1420, createUpdaterArtifacts, updater pubkey/endpoints)
    ├── capabilities/
    │   ├── default.json             # ACL lintas platform (core:app:allow-exit & opener scope $APPLOCALDATA/offline_files/**)
    │   └── desktop.json             # ACL khusus desktop (updater:default, process:default; terpisah agar build Android aman)
    ├── icons/                       # Ikon Desktop (.ico/.png), Play Store 512px, brand SVG, & overlay Android Adaptive/Dev
    ├── plugins/
    │   └── local-file-opener/       # Plugin Android lokal: IME Insets edge-to-edge + .blms-keyboard-open, FileProvider ACTION_VIEW & installApk, MediaStore.Downloads, SAF staging, & SsoCallbackActivity
    └── src/
        ├── lib.rs                   # Registrasi plugin (termasuk updater/process desktop & local-file-opener) & startup cleanup
        ├── local_files.rs           # open_local_path, read_local_file_bytes (50 MB), list/delete_offline_file, export_offline_file, export_text_to_downloads (.ics), SAF resolve, & take_pending_deep_link
        ├── moodle.rs                # Shared pooled HTTP client, upload/download, fetch_text, timemodified batch check, In-App Browser
        ├── tray.rs                  # Desktop System Tray & runtime platform/notification action bridge
        └── updater.rs               # Cek GitHub Releases Android, streaming download APK, & cleanup otomatis installer Windows/Android
```

---

## 3. Alur Fitur Penting

### Smart Cache (*Stale-While-Revalidate*) & Proteksi Konkurensi
1. Saat komponen mount, `useSmartCache` membaca key `cache:<nama>` dari `tauri-plugin-store` (`betterlms.json`) dalam `< 50 ms` dan langsung merender UI.
2. Di background, `fetcher()` memanggil Moodle API. Jika berhasil, state & cache lokal diperbarui otomatis. Jika offline, data cache tetap tampil tanpa crash.
3. **In-Flight Deduplication & Serialisasi:**
   - `useSmartCache` (`inFlightCacheFetches` per `cacheKey`), `downloadFileOnly` (`inFlightDownloads`), `flushOfflineQueue` (`inFlightFlushes` per `userId`), `openInWebAutologin` (`inFlightWebOpens` untuk mencegah double-click terkena cooldown autologin 6 menit), dan `checkForAppUpdate` (`inFlightUpdateFetch`) menggabungkan panggilan async identik yang berjalan bersamaan.
   - `syncDeadlineReminders` (`deadlineSyncChain` + *latest-wins* sequence) dan `notifyNewMoodleUpdates` (`moodleNotifChains` per `userId`) diserialisasi agar `cancelAll()`/`batch()` Android dan `seenIds` notifikasi tidak pernah saling bertabrakan atau memunculkan pop-up ganda.

### In-App Updater & Pembersihan Installer Otomatis (`updater.rs`, `updater.ts`, `useAppUpdater.ts`, `UpdateModal.tsx`)
- **Windows Desktop:** Menggunakan `tauri-plugin-updater` + `tauri-plugin-process` dengan ACL terisolasi di `src-tauri/capabilities/desktop.json`. Memeriksa `latest.json` dari GitHub Releases, memverifikasi signature kriptografi (minisign `pubkey` di `tauri.conf.json`), mengunduh dengan progress bar, dan memasang secara pasif (`installMode: "passive"`) lalu memulai ulang aplikasi.
- **Android Mobile:** `src-tauri/src/updater.rs` mengecek `releases/latest` GitHub API (perbandingan semver + validasi host HTTPS GitHub resmi), mengunduh APK secara streaming ke `<app_cache_dir>/app_updates/` dengan event progress `app-update-progress`, lalu memicu installer sistem melalui `LocalFileOpenerPlugin.installApk` (`FileProvider` + `REQUEST_INSTALL_PACKAGES`). Jika izin *Install unknown apps* belum aktif, aplikasi membuka Pengaturan Android dan menyimpan APK sementara agar percobaan pasang berikutnya tidak perlu mengunduh ulang.
- **Opt-Out & UX:** Cek pembaruan otomatis aktif secara default (`settings.autoCheckUpdates`, throttle 12 jam, mendukung *Lewati versi ini*) dan dapat dimatikan lewat toggle **Cek Pembaruan Otomatis** di `SettingsView.tsx` (cek manual tetap tersedia lewat tombol **Cek Pembaruan**).
- **Pembersihan Installer Otomatis:** Pada setiap startup (`schedule_startup_installer_cleanup`, jeda 3 detik agar installer NSIS Windows selesai menutup handle), Rust membersihkan `<app_cache_dir>/app_updates/`, sisa `.apk` di `shared_preview/`, serta folder temp installer Windows `%TEMP%\betterlms-*-updater-*` (plus pola lama `better-lms-itk-*-updater-*` / `Better LMS ITK-*-updater-*`). Unduhan parsial/gagal dan APK saat modal dibatalkan juga langsung dibersihkan.

### Penyimpanan, Validasi Revisi, In-App Preview & File Native Android
- File materi (`resource` dan `folder`) diunduh ke `$APPLOCALDATA/offline_files/` dengan nama tersanitasi `c<courseId>_m<cmid>_<filename>` (serta prefix subpath untuk folder).
- `moodle_check_cached_file` dan `moodle_check_cached_files_batch` di `src-tauri/src/moodle.rs` membandingkan `mtime` file lokal terhadap `timemodified` dari Moodle sehingga file yang direvisi dosen otomatis diunduh ulang.
- **In-App File Preview (`FilePreviewModal.tsx` & `PdfPreviewPane.tsx`):** Ketuk materi/lampiran membuka preview langsung di dalam aplikasi (PDF via `pdfjs-dist` worker lokal yang di-*lazy-load*, gambar via Blob URL, dan teks/kode) setelah file tersimpan offline — membaca byte secara aman via `read_local_file_bytes` di `src-tauri/src/local_files.rs` (dibatasi ke direktori offline terkanonisasi, maks 50 MB). Aksi **Unduh offline** dan **Buka preview** dipisahkan di `CourseDetailView`.
- **Android Native File Handling (`src-tauri/plugins/local-file-opener/`):**
  - Membuka file ke aplikasi eksternal di Android memakai `FileProvider` (`${applicationId}.betterlms.fileprovider`, otomatis staging dari `app_local_data_dir` ke `cacheDir/shared_preview` agar bebas `FileUriExposedException` dan menghindari bug `OpenArgs` di `tauri-plugin-opener` 2.7.3).
  - Tombol **Simpan** mengekspor file ke folder publik `Downloads/BetterLMS/` via `MediaStore.Downloads` (Android 10+, tanpa izin Storage).
  - Unggah file tugas, Private Files, dan foto profil di Android men-stage Android SAF `content://` URI dari `tauri-plugin-dialog` melalui `stageContentUri` (`contentResolver.openInputStream` + `OpenableColumns.DISPLAY_NAME`) ke `cacheDir/staged_uploads/<uuid>/<filename>` lalu membersihkannya pasca-upload.
- `CourseDetailView` dan `FolderModal` mendukung **Batch Download** per mata kuliah maupun per topik/folder dengan badge status `Offline`.
- Centang manual *completion* yang gagal saat offline disimpan ke `src/lib/offlineQueue.ts` dan disinkronkan otomatis ketika koneksi pulih.
- Izin buka file desktop diatur eksplisit di `src-tauri/capabilities/default.json` via `opener:allow-open-path` (`$APPLOCALDATA/offline_files/**`).

### Autentikasi, Multi-Akun, Profil & Deteksi `invalidtoken`
- `LoginView.tsx` mengunci koneksi langsung ke `https://kuliah.itk.ac.id` dan mendukung login NIM/Password (dengan toggle show/hide password), alur Google SSO ITK (`/admin/tool/mobile/launch.php` + deep-link otomatis `betterlms://` di Android melalui `SsoCallbackActivity` dan `take_pending_deep_link`, plus fallback tempel manual), serta input Token/JSON manual.
- `ProfileModal.tsx` dan `UserAvatar` menampilkan foto profil (`resolveMoodleAvatarUrl`), detail akun read-only (`core_user_get_users_by_field`), ganti foto profil (`core_user_update_picture`), dan tautan **Edit Profil di Web** (`/user/edit.php` via Auto-Login). Di Desktop diakses dari header Sidebar; di Mobile melalui tombol `Profil` (`md:hidden`) di `SettingsView`.
- `src/lib/moodle.ts` memantau respons error `invalidtoken` / `accessexception` secara global dan memicu banner re-auth non-destruktif di `App.tsx` tanpa menghapus cache lokal.
- `src/lib/storage.ts` mengelola daftar akun tersimpan (`saved_accounts`) agar pengguna dapat beralih akun dengan cepat dari `SettingsView.tsx`.

### In-App Browser vs External Browser
- Dikontrol lewat `settings.webOpenMode` (`"in-app"` | `"external"`).
- Mode `"in-app"` memanggil command Rust `open_in_app_browser`: di Desktop membuat/memfokuskan `WebviewWindow` sekunder berlabel `"in-app-browser"`; di Android membuka **Chrome Custom Tabs** (`app.opener().open_url(url, Some("inAppBrowser"))`).
- Jika `settings.useAutologin` aktif dan `privatetoken` tersedia, URL dibungkus terlebih dahulu melalui `tool_mobile_get_autologin_key`.

### Direct Messaging & *Workaround* Server Moodle (`moodleSocial.ts` & `moodle.ts`)
- `MessagesView.tsx` menggunakan `core_message_*` untuk inbox percakapan, riwayat pesan, pencarian kontak, dan kirim pesan baru/balasan.
- Server `kuliah.itk.ac.id` memiliki bug PHP pada *message/notification output processor* yang korup/null:
  - `core_message_send_messages_to_conversation` & `core_message_send_instant_messages` kadang melempar `Call to a member function force_process_messages() on null` **setelah** pesan sebenarnya sudah tersimpan di database. `sendConversationMessage` dan `sendInstantMessage` di `src/lib/moodleSocial.ts` mendeteksi error spesifik tersebut lalu memverifikasi pesan terbaru di server (`limitNum: 5` dalam jendela waktu 2 menit) agar UI menampilkan gelembung pesan tanpa toast error palsu.
  - `core_message_get_user_notification_preferences` melempar `Call to a member function load_data() on null` (terdokumentasi, tidak dipanggil oleh aplikasi).
- Pada modul Nilai, `gradereport_user_get_grade_items` gagal `[invalidresponse]` di ~31% matkul `kuliah.itk.ac.id`; `getCourseGradeItems` di `src/lib/moodle.ts` otomatis melakukan fallback ke `gradereport_user_get_grades_table` (sumber tabel `grade_report_user` Moodle yang sama) dan `GradesView.tsx` menyediakan tautan langsung ke halaman nilai web asli.

### Render Rich HTML Moodle (`MoodleHtml.tsx`)
- Konten `section.summary`, `label`, `assignment.intro`, `page`, `book`, `forum`, feedback nilai, dan notifikasi dari Moodle dirender melalui `MoodleHtml`.
- `MoodleHtml` menyaring HTML memakai `DOMParser` dengan *allowlist* tag aman (`p`, `ul`, `ol`, `li`, `strong`, `a`, `img`, `h1`–`h6`, `table`, `blockquote`, `code`, `pre`, dll.) dan membuang elemen berbahaya (`script`, `style`, `iframe`, `form`, `object`, dll.).
- URL gambar internal Moodle (`/pluginfile.php` / `/webservice/pluginfile.php`) otomatis diarahkan ke endpoint `/webservice/pluginfile.php` dengan parameter `token`, sementara klik pada `<a>` dicegat dan diteruskan ke `onOpenWeb`.
- Styling tipografi dikelola melalui kelas `.moodle-html` di `src/index.css`. `stripHtml()` di `src/lib/utils.ts` tetap dipertahankan khusus untuk pencarian/deteksi teks kosong.

### Sistem Motion, Skeuomorphic Craft & Interaksi UI (`MotionPrimitives.tsx`, `SkeuoControls.tsx`, `BootSplash.tsx`, `PullToRefresh.tsx`)
- Mengusung karakter gerak **Fluid & Expressive** (200-300 ms dengan kurva `cubic-bezier(0.22, 1, 0.36, 1)` & *spring physics* ringan) di atas estetika **Classic 2010-2011 Light Skeuomorphic** (detail prinsip & keputusan desain dicatat di `docs/skeuomorphism-design-notes.md`), menggunakan `motion` (`motion/react`) dan transisi CSS GPU-composited (`transform`, `opacity`, `scaleX`) tanpa *layout shift*.
- `src/main.tsx` membungkus seluruh aplikasi dengan `<MotionConfig reducedMotion="user">`, dipadukan media query `@media (prefers-reduced-motion: reduce)` di `src/index.css`.
- **Boot-Up Animation (`BootSplash.tsx`):** Animasi peluncuran ala Threads dengan `motion.path` `pathLength` trace pada `MASCOT_PATHS`, materialisasi 3D tile maskot glossy + kilauan kaca diagonal, wordmark `betterlms`, serta transisi keluar mulus begitu data awal selesai dimuat (otomatis dipersingkat pada `prefers-reduced-motion`).
- **Pull-to-Refresh Mobile (`PullToRefresh.tsx`):** Pada mobile (`< md`), tombol `Sinkron` di top bar disembunyikan dan diganti *recessed* Pull-to-Refresh klasik (koin ikon silver bevel + timestamp sinkron singkat, mendukung sentuh di Android dan *mouse-drag* di simulator). Di desktop (`>= md`), tombol `Sinkron` tetap berada di top bar.
- **Root `rem` Zoom (`uiScale` 75%-130%):** Kontrol Zoom bergaya Chrome (`[-] 100% [+]`, klik angka untuk reset, serta shortcut `Ctrl +`/`-`/`0`) di `SettingsView.tsx` mengubah `document.documentElement.style.fontSize` berbasis persentase. Seluruh tipografi UI di `src/` memakai satuan `rem` (`0` kelas `text-[Npx]`) agar seluruh elemen berskala proporsional tanpa merusak `100dvh`, safe-area, atau animasi `motion/react`.
- **Skeuomorphic Controls (`SkeuoControls.tsx` & `index.css`):** `SkeuoToggle` (pill toggle switch iOS 4), `SkeuoSegmentedControl` (rel tombol pilihan menyatu di `CoursesView` & `SettingsView`), `SkeuoCheckMedal` (medali centang progres hijau glossy di `CourseDetailView`), Aqua glossy `AnimatedProgressBar`, ubin kalender embossed + titik marble (`CalendarView`), balon chat glossy (`MessagesView`), serta **Classic Silver Bottom Tab Bar** (`.fb-mobile-tab-bar`) dengan 5 ikon penuh warna `ClassicIcons` (`useId()` per-instance agar gradasi SVG tidak bentrok saat sidebar desktop tersembunyi). Kanvas utama (`#e5eaf1`) dan ruang chat (`#f7f9fc`) sengaja dipertahankan polos tanpa pinstripe demi keterbacaan akademik.

### Isolated Browser UI Simulator (`npm run sim`, port `1425`)
- Untuk mengecek konsistensi UI Windows Desktop dan Android Mobile secara cepat tanpa perlu bolak-balik build APK/installer, tersedia simulator terisolasi di folder `sim/` dengan konfigurasi `vite.simulator.config.ts` (`http://127.0.0.1:1425/`).
- Menggunakan alias Vite untuk menggantikan seluruh `@tauri-apps/*` dengan mock lokal di `sim/tauri-mock/` dan state Moodle fiktif di `sim/mockData/` (`0` request ke `kuliah.itk.ac.id`, `0` perubahan pada kode produksi `src/`).
- Mendukung mode **Win + And**, **Android Trio** (Galaxy A15 + Redmi Note 13 + Pixel 9), **17 preset model Android** (budget 320-360dp, mid-range 384-412dp, flagship, foldable, tablet), switch **Gesture vs 3-Button Bar (48dp)**, simulasi **Keyboard Virtual (`KB`)**, skala **Font OS**, skenario data (`rich`, `login`, `empty`, `stress`), serta update environment *zero-reload* via `postMessage`.

### Mobile/Desktop Multi-Platform, Safe-Area Insets, Back Stack & Code-Splitting
- `index.html` memakai `viewport-fit=cover, interactive-widget=resizes-content` agar Tauri v2 Android/iOS *edge-to-edge* dan keyboard virtual menyesuaikan ruang konten dengan rapi; root shell & login menggunakan `100dvh` (`h-dvh`) dengan `overscroll-behavior: none` di root dan scroll terisolasi (`overscroll-behavior-y: contain`) di kontainer dalam.
- `src/index.css` menyediakan `.safe-top`, `.safe-bottom`, `.safe-bottom-main`, dan `.safe-toast-bottom` berbasis `env(safe-area-inset-*)`, background `#root:empty` bernuansa gradien splash untuk mencegah *flash* awal boot, `touch-action: manipulation`, `-webkit-tap-highlight-color: transparent`, scroll horizontal pada `.moodle-html table`, serta target sentuh adaptif melalui `@media (pointer: coarse)` tanpa mengubah kepadatan desktop.
- Seluruh 11 modal diseragamkan ke pola **bottom-sheet di mobile** (`items-end rounded-t-lg max-h-[90dvh]`) dengan `.safe-top` pada backdrop, `.safe-bottom` pada panel, `overscroll-y-contain` pada kontainer scroll, dan beralih ke dialog tengah pada `sm:items-center`.
- **Android Native Back Navigation & Tab History (`src/lib/backNavigation.ts`, `src/App.tsx`):** Pada Android, `useAndroidBackNavigation` menggunakan listener native Tauri v2 `onBackButtonPress` dan `exit(0)` (`core:app:allow-exit`) dengan stack LIFO yang mencakup `ModalShell`, sub-halaman internal `ForumModal` (thread -> daftar topik) & `QuizModal` (review -> ringkasan), `MessagesView`, `CourseDetailView`, dan riwayat perpindahan tab (`tabHistory`). Saat berada di root (`Dashboard` / `LoginView`), tekan Back pertama memunculkan toast `"Tekan kembali sekali lagi untuk keluar"` dan tekan kedua dalam 2 detik menutup aplikasi secara bersih (`activity.finishAffinity()`).
- **Android Edge-to-Edge Soft Keyboard & Bottom Bar (`LocalFileOpenerPlugin.kt`, `src/index.css`, `LoginView.tsx`):** Pada Android 15/16 (`targetSdk 36`), `LocalFileOpenerPlugin.load(webView)` memasang `ViewCompat.setOnApplyWindowInsetsListener` pada `android.R.id.content` untuk menerapkan `paddingBottom` sebesar `WindowInsetsCompat.Type.ime()` (dengan kompensasi agar tidak double-padding di Android <= 14) serta menyinkronkan kelas `.blms-keyboard-open` pada `<html>` untuk menyembunyikan `.fb-mobile-tab-bar` sementara keyboard terbuka. `LoginView` memakai `my-auto`, mode header kompak `@media (max-height: 580px)`, dan auto-`scrollIntoView` saat input fokus.
- **Deep-Link In-App, Pencarian Cepat Lokal, Pengumuman Terbaru, Pelacak Tugas, Manajer Offline & Ekspor `.ics`:**
  - `src/lib/moodleDeepLink.ts` mem-parsing URL & metadata event Moodle sehingga klik deadline di Dashboard, tombol `Buka` di Kalender, atau tautan di Notifikasi langsung membuka mata kuliah, membentangkan topiknya, dan membuka modal aktivitas/thread terkait di dalam aplikasi.
  - `GlobalSearchModal.tsx` (`Ctrl+K` / tombol `Cari` di TopBar) mencari secara instan (0 request API) dari cache lokal (`readCachedCourseModules` + matkul, deadline, dan pengumuman) dengan pintasan ke `CourseCatalogModal`.
  - Widget `Pengumuman Terbaru` (`getRecentAnnouncements`) mengagregasi forum `type: "news"` lintas matkul aktif dalam 14 hari terakhir (tanpa batas jumlah, kontainer scrollable `data-ptr-ignore="true"`).
  - `CalendarView.tsx` menyediakan switch penuh `Kalender | Tugas` di strip `.fb-silver-bar` atas `.fb-panel` (`AssignmentTrackerPanel` menampilkan status nyata `Belum/Draft/Terlambat/Terkumpul/Dinilai` lintas matkul) serta tombol `Ekspor .ics` (`src/lib/icsExport.ts` + `export_text_to_downloads`).
  - `OfflineFilesModal.tsx` (`list_offline_files` & `delete_offline_file` di Rust) diakses dari tombol `Kelola` di Pengaturan untuk preview 100% offline (`localPath`), ekspor, dan hapus file per item.
- **Pull-to-Refresh & Toast Mobile:** `PullToRefresh.tsx` memeriksa ancestor scrollable (`scrollTop > 0`) dan zona `[data-ptr-ignore="true"]` (ruang & daftar chat, pengumuman, viewer preview) agar tidak bentrok dengan scroll vertikal. `ToastBanner` di `App.tsx` dirender di root (tampil juga di `LoginView`), responsif (`left-4 right-4 break-words sm:left-auto sm:max-w-md`), membedakan warna & durasi toast error (`5.5 dtk`) vs info (`3.5 dtk`), dan memiliki tombol tutup `X`.
- `vite.config.ts` memecah vendor bundle melalui `manualChunks` (`vendor-react`, `vendor-icons`, `vendor-tauri`, `vendor-sanitize`), sementara `PdfPreviewPane` (`pdfjs-dist`) di-*lazy-load* agar bundle utama (`index`) tetap ramping (< 450 kB).

### CI/CD, Identitas Brand & Penandatanganan APK Android
- Paket ikon brand orisinal **Pocket Book Buddy** disimpan di `src-tauri/icons/` (`play_store_icon.png` 512×512 *full-bleed*, `icon.ico` multi-resolusi Windows, sumber vektor SVG di `src-tauri/icons/brand/`, serta overlay resource Android Adaptive + Android 13+ Monochrome di `src-tauri/icons/android/release/` dan varian badge `DEV` di `src-tauri/icons/android/dev/`).
- `.github/workflows/release.yml` berjalan pada push tag `v*` (atau `workflow_dispatch`) untuk membangun installer Windows (`.exe`/`.msi`), menandatangani artefak updater Windows (`.exe.sig`) dengan secret `TAURI_SIGNING_PRIVATE_KEY` serta menghasilkan `latest.json`, dan membangun APK Android `arm64`, menyalin resource Android Adaptive & Monochrome setelah `tauri android init --ci`, serta menandatangani APK dengan keystore permanen dari GitHub Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) agar upgrade antar-rilis tidak memicu *package conflict*.
- `.github/workflows/android-preview.yml` berjalan pada push ke `preview/**` (atau `workflow_dispatch`), otomatis mengubah `identifier` menjadi `com.rifarizqul.betterlms.dev` (**BetterLMS Dev**) dan menerapkan overlay ikon ber-badge `DEV` sehingga APK preview mudah dibedakan saat diinstal berdampingan dengan versi rilis.
