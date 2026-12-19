# Arsitektur Teknis — Better LMS ITK

Dokumen ini menjelaskan struktur kode, alur data, dan keputusan teknis utama pada **Better LMS ITK**.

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
- **Efisiensi File Besar**: Upload file tugas (`/webservice/upload.php`, maks 256 MB) dan download file materi offline (`/webservice/pluginfile.php`) dibaca/ditulis langsung oleh Rust tanpa memuat buffer besar ke memori JavaScript.
- **Kompilasi Silang Android**: Menggunakan `rustls-tls` (`default-features = false`) sehingga tidak bergantung pada OpenSSL C headers saat build Android.

---

## 2. Struktur Direktori

```text
better-lms-itk/
├── .codescene/
│   └── custom-quality-gates.json    # Quality gate CodeScene (pay_down_tech_debt)
├── .github/workflows/
│   ├── release.yml                  # Build & publish Windows (.exe/.msi) + Android (.apk) pada tag v*
│   └── android-preview.yml          # Build artifact APK preview side-by-side (branch preview/**)
├── docs/
│   ├── moodle-itk-api-research.md   # Hasil introspeksi 407 wsfunctions kuliah.itk.ac.id
│   ├── functional-gap-analysis.md   # Analisis gap fungsional & status implementasi Fase 1–3
│   └── architecture.md              # Dokumen ini
├── src/
│   ├── main.tsx                     # Entry point dibungkus <MotionConfig reducedMotion="user">
│   ├── App.tsx                      # App Shell 2-Area (Sidebar Desktop + Segmented Bottom Bar Mobile)
│   ├── index.css                    # Classic 2010–2011 Light Design System, tactile motion tokens, safe-area & .moodle-html
│   ├── hooks/
│   │   └── useSmartCache.ts         # Stale-While-Revalidate hook
│   ├── lib/
│   │   ├── types.ts                 # Model data Moodle, AppSettings, & kontrak API Fase 1–3
│   │   ├── moodle.ts                # Wrapper IPC Rust, pagination, invalidtoken listener, & RPC inti
│   │   ├── moodleModules.ts         # Activity view logging, Page, Book, Forum, & Submission Comments
│   │   ├── moodleAcademic.ts        # Quiz, Participants/Groups, & Course Catalog / Self-Enrol
│   │   ├── moodleSocial.ts          # Direct Messaging (core_message) & Full Calendar API
│   │   ├── moodleEcosystem.ts       # Zoom, BigBlueButton, Choice, Journal, Private Files, Badges, Notes
│   │   ├── offlineQueue.ts          # Antrean offline untuk manual activity completion
│   │   ├── storage.ts               # Persistensi sesi, multi-akun, settings, quick links, & cache API
│   │   ├── notifications.ts         # Scheduler notifikasi OS lokal (deduplicated)
│   │   └── utils.ts                 # Format tanggal Indonesia, ukuran file, stripHtml (teks polos)
│   └── components/
│       ├── ClassicIcons.tsx         # Ikon SVG ilustrasi kustom 2010–2011
│       ├── MotionPrimitives.tsx     # Sistem gerak terpadu (ViewTransition, ModalShell, SmoothCollapse, dll.)
│       ├── MoodleHtml.tsx           # Renderer & sanitizer HTML Moodle + gambar internal bertoken
│       ├── LoginView.tsx            # Login NIM/Password, Google SSO ITK, & Token/JSON + Re-auth
│       ├── DashboardView.tsx        # Dashboard Modular (widget dinamis + urutan kustom)
│       ├── CoursesView.tsx          # Daftar matkul lintas semester & akses Katalog Self-Enrol
│       ├── CourseCatalogModal.tsx   # Pencarian katalog matkul & pendaftaran mandiri (enrolment key)
│       ├── CourseDetailView.tsx     # Materi collapsible, batch offline download, & modal host
│       ├── AssignmentModal.tsx      # Detail tugas, feedback file, team meta, & Submit Native
│       ├── AssignmentCommentsSection.tsx # Komentar submission tugas native
│       ├── FolderModal.tsx          # Daftar multi-file folder & unduh semua offline
│       ├── PageBookModal.tsx        # Pembaca native mod_page & mod_book (TOC + navigasi bab)
│       ├── ForumModal.tsx           # Pembaca, pembuat topik, & pembalas mod_forum
│       ├── QuizModal.tsx            # Ringkasan jadwal, riwayat attempt, & review mod_quiz
│       ├── ParticipantsModal.tsx    # Daftar dosen, mahasiswa, grup matkul, & pesan cepat
│       ├── ItkActivityModal.tsx     # Zoom, BigBlueButton, MS Teams, Choice, Journal, Checklist, Cert
│       ├── CourseNotesModal.tsx     # Catatan pribadi per mata kuliah
│       ├── CalendarView.tsx         # Kalender bulanan penuh & manajemen event pribadi
│       ├── MessagesView.tsx         # Direct Messaging (inbox, thread, pencarian kontak)
│       ├── GradesView.tsx           # Rekap, bobot, rentang, HTML feedback, & filter semester
│       ├── NotificationsView.tsx    # Notifikasi (mark-all-read, pagination, & HTML penuh)
│       ├── PersonalHubModal.tsx     # Private Files (kuota 100 MB) & Lencana (Badges)
│       ├── QuickLinksPanel.tsx      # Komponen bersama Quick Links (Sidebar & Dashboard)
│       └── SettingsView.tsx         # Pengaturan komprehensif + manajemen multi-akun
└── src-tauri/
    ├── tauri.conf.json              # Konfigurasi Tauri v2 (devUrl 127.0.0.1:1420)
    ├── capabilities/default.json    # ACL Tauri v2 (opener scope $APPLOCALDATA/offline_files/**)
    └── src/
        ├── lib.rs                   # Registrasi plugin & Tauri commands
        └── moodle.rs                # HTTP, upload/download, fetch_text, timemodified batch check, In-App Browser
```

---

## 3. Alur Fitur Penting

### Smart Cache (*Stale-While-Revalidate*)
1. Saat komponen mount, `useSmartCache` membaca key `cache:<nama>` dari `tauri-plugin-store` (`better-lms-itk.json`) dalam `< 50 ms` dan langsung merender UI.
2. Di background, `fetcher()` memanggil Moodle API. Jika berhasil, state & cache lokal diperbarui otomatis. Jika offline, data cache tetap tampil tanpa crash.

### Penyimpanan, Validasi Revisi & Antrean Offline
- File materi (`resource` dan `folder`) diunduh ke `$APPLOCALDATA/offline_files/` dengan nama tersanitasi `c<courseId>_m<cmid>_<filename>` (serta prefix subpath untuk folder).
- `moodle_check_cached_file` dan `moodle_check_cached_files_batch` di `src-tauri/src/moodle.rs` membandingkan `mtime` file lokal terhadap `timemodified` dari Moodle sehingga file yang direvisi dosen otomatis diunduh ulang.
- `CourseDetailView` dan `FolderModal` mendukung **Batch Download** per mata kuliah maupun per topik/folder dengan badge status `Offline`.
- Centang manual *completion* yang gagal saat offline disimpan ke `src/lib/offlineQueue.ts` dan disinkronkan otomatis ketika koneksi pulih.
- Izin buka file diatur eksplisit di `src-tauri/capabilities/default.json` via `opener:allow-open-path` (`$APPLOCALDATA/offline_files/**`).

### Autentikasi, Multi-Akun & Deteksi `invalidtoken`
- `LoginView.tsx` mendukung login NIM/Password, alur Google SSO ITK (`/admin/tool/mobile/launch.php` + parser callback `betterlms://token=<base64>`), serta input Token/JSON manual.
- `src/lib/moodle.ts` memantau respons error `invalidtoken` / `accessexception` secara global dan memicu banner re-auth non-destruktif di `App.tsx` tanpa menghapus cache lokal.
- `src/lib/storage.ts` mengelola daftar akun tersimpan (`saved_accounts`) agar pengguna dapat beralih akun dengan cepat dari `SettingsView.tsx`.

### In-App Browser vs External Browser
- Dikontrol lewat `settings.webOpenMode` (`"in-app"` | `"external"`).
- Mode `"in-app"` memanggil command Rust `open_in_app_browser` yang membuat/memfokuskan `WebviewWindow` sekunder berlabel `"in-app-browser"`.
- Jika `settings.useAutologin` aktif dan `privatetoken` tersedia, URL dibungkus terlebih dahulu melalui `tool_mobile_get_autologin_key`.

### Direct Messaging & *Workaround* Server Moodle (`moodleSocial.ts`)
- `MessagesView.tsx` menggunakan `core_message_*` untuk inbox percakapan, riwayat pesan, pencarian kontak, dan kirim pesan baru/balasan.
- Server `kuliah.itk.ac.id` memiliki bug PHP pada *message output processor* (`Call to a member function force_process_messages() on null`) yang kadang muncul **setelah** pesan sebenarnya sudah tersimpan di database.
- `sendConversationMessage` dan `sendInstantMessage` di `src/lib/moodleSocial.ts` mendeteksi error spesifik tersebut lalu memverifikasi pesan terbaru di server (`limitNum: 5` dalam jendela waktu 2 menit). Jika pesan terbukti sudah tersimpan, UI langsung menampilkan gelembung pesan tanpa toast error palsu.

### Render Rich HTML Moodle (`MoodleHtml.tsx`)
- Konten `section.summary`, `label`, `assignment.intro`, `page`, `book`, `forum`, feedback nilai, dan notifikasi dari Moodle dirender melalui `MoodleHtml`.
- `MoodleHtml` menyaring HTML memakai `DOMParser` dengan *allowlist* tag aman (`p`, `ul`, `ol`, `li`, `strong`, `a`, `img`, `h1`–`h6`, `table`, `blockquote`, `code`, `pre`, dll.) dan membuang elemen berbahaya (`script`, `style`, `iframe`, `form`, `object`, dll.).
- URL gambar internal Moodle (`/pluginfile.php` / `/webservice/pluginfile.php`) otomatis diarahkan ke endpoint `/webservice/pluginfile.php` dengan parameter `token`, sementara klik pada `<a>` dicegat dan diteruskan ke `onOpenWeb`.
- Styling tipografi dikelola melalui kelas `.moodle-html` di `src/index.css`. `stripHtml()` di `src/lib/utils.ts` tetap dipertahankan khusus untuk pencarian/deteksi teks kosong.

### Sistem Motion & Interaksi UI (`MotionPrimitives.tsx` & `index.css`)
- Mengusung karakter gerak **Fluid & Expressive** (200–300 ms dengan kurva `cubic-bezier(0.22, 1, 0.36, 1)` & *spring physics* ringan) di atas estetika **Classic 2010–2011 Light Skeuomorphic**, menggunakan `motion` (`motion/react`) dan transisi CSS GPU-composited (`transform`, `opacity`, `scaleX`) tanpa *layout shift*.
- `src/main.tsx` membungkus seluruh aplikasi dengan `<MotionConfig reducedMotion="user">`, dipadukan media query `@media (prefers-reduced-motion: reduce)` di `src/index.css`.
- `src/components/MotionPrimitives.tsx` memusatkan primitif lintas halaman: `ViewTransition` (perpindahan tab & *drill-down* matkul), `ModalShell` (animasi *spring* masuk/keluar pada seluruh 10 modal + tutup via `Esc` & klik backdrop), `SmoothCollapse` (accordion topik, rincian nilai, detail notifikasi, & form inline), `AnimatedProgressBar` (`scaleX`), `PopBadge`, `InteractiveChevron`, dan `StaggerItem`.
- `src/index.css` menyediakan micro-interaction taktil pada seluruh tombol `.fb-*`, kartu (`.fb-card-interactive`), baris daftar (`.fb-row-interactive` + `.fb-chevron-nudge`), *focus-visible ring*, serta shimmer loading `.fb-skeleton`.

### Android Edge-to-Edge, Safe-Area Insets & Code-Splitting
- Karena `index.html` memakai `viewport-fit=cover` dan Tauri v2 Android berjalan *edge-to-edge*, `src/index.css` menyediakan utility `.safe-top`, `.safe-bottom`, `.safe-bottom-main`, dan `.safe-toast-bottom` berbasis `env(safe-area-inset-*)` pada top bar, bottom nav, dan seluruh modal.
- `vite.config.ts` memecah vendor bundle melalui `manualChunks` (`vendor-react`, `vendor-icons`, `vendor-tauri`, `vendor-sanitize`) untuk menjaga ukuran chunk produksi tetap di bawah 500 kB.

### CI/CD & Penandatanganan APK Android
- `.github/workflows/release.yml` berjalan pada push tag `v*` (atau `workflow_dispatch`) untuk membangun installer Windows (`.exe`/`.msi`) dan APK Android `arm64`. APK ditandatangani dengan keystore permanen yang disimpan di GitHub Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) agar upgrade antar-rilis tidak memicu *package conflict*.
- `.github/workflows/android-preview.yml` berjalan pada push ke `preview/**` (atau `workflow_dispatch`) dan otomatis mengubah `identifier` menjadi `id.ac.itk.betterlms.dev` (**Better LMS Dev**) sehingga APK preview dapat diinstal berdampingan dengan versi rilis.
