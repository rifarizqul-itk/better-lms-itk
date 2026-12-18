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
│   └── architecture.md              # Dokumen ini
├── src/
│   ├── App.tsx                      # App Shell 2-Area (Sidebar Desktop + Segmented Bottom Bar Mobile)
│   ├── index.css                    # Classic 2010–2011 Light Design System, safe-area & .moodle-html
│   ├── hooks/
│   │   └── useSmartCache.ts         # Stale-While-Revalidate hook
│   ├── lib/
│   │   ├── types.ts                 # Model data Moodle & AppSettings (termasuk contentWidth)
│   │   ├── moodle.ts                # Wrapper IPC ke Rust commands & helper Moodle RPC
│   │   ├── storage.ts               # Persistensi sesi, settings, quick links, & cache API
│   │   ├── notifications.ts         # Scheduler notifikasi OS lokal (deduplicated)
│   │   └── utils.ts                 # Format tanggal Indonesia, ukuran file, stripHtml (teks polos)
│   └── components/
│       ├── ClassicIcons.tsx         # Ikon SVG ilustrasi kustom 2010–2011
│       ├── MoodleHtml.tsx           # Renderer & sanitizer HTML Moodle aman (DOMParser allowlist)
│       ├── LoginView.tsx            # Login NIM/Password & fallback Token/JSON manual
│       ├── DashboardView.tsx        # Dashboard Modular (widget dinamis + urutan kustom)
│       ├── CoursesView.tsx          # Daftar & pencarian matkul lintas semester
│       ├── CourseDetailView.tsx     # Materi kronologis collapsible + pencarian + offline download
│       ├── AssignmentModal.tsx      # Detail tugas & Submit Tugas Native (draft/final)
│       ├── GradesView.tsx           # Rekap & rincian komponen nilai
│       ├── NotificationsView.tsx    # Daftar notifikasi & mark-as-read
│       ├── QuickLinksPanel.tsx      # Komponen bersama Quick Links (Sidebar & Dashboard)
│       └── SettingsView.tsx         # Pengaturan komprehensif (7 kategori)
└── src-tauri/
    ├── tauri.conf.json              # Konfigurasi Tauri v2 (devUrl 127.0.0.1:1420)
    ├── capabilities/default.json    # ACL Tauri v2 (opener scope $APPLOCALDATA/offline_files/**)
    └── src/
        ├── lib.rs                   # Registrasi plugin & Tauri commands
        └── moodle.rs                # Implementasi HTTP, upload/download, offline stats, In-App Browser
```

---

## 3. Alur Fitur Penting

### Smart Cache (*Stale-While-Revalidate*)
1. Saat komponen mount, `useSmartCache` membaca key `cache:<nama>` dari `tauri-plugin-store` (`better-lms-itk.json`) dalam `< 50 ms` dan langsung merender UI.
2. Di background, `fetcher()` memanggil Moodle API. Jika berhasil, state & cache lokal diperbarui otomatis. Jika offline, data cache tetap tampil tanpa crash.

### Penyimpanan & Pembukaan File Offline
- File materi diunduh ke `$APPLOCALDATA/offline_files/` dengan nama tersanitasi `c<courseId>_m<cmid>_<filename>`.
- Klik ulang file yang sama langsung membuka salinan lokal tanpa mengunduh ulang.
- Izin buka file diatur eksplisit di `src-tauri/capabilities/default.json` via `opener:allow-open-path` (`$APPLOCALDATA/offline_files/**`).

### In-App Browser vs External Browser
- Dikontrol lewat `settings.webOpenMode` (`"in-app"` | `"external"`).
- Mode `"in-app"` memanggil command Rust `open_in_app_browser` yang membuat/memfokuskan `WebviewWindow` sekunder berlabel `"in-app-browser"`.
- Jika `settings.useAutologin` aktif dan `privatetoken` tersedia, URL dibungkus terlebih dahulu melalui `tool_mobile_get_autologin_key`.

### Render Rich HTML Moodle (`MoodleHtml.tsx`)
- Konten `section.summary`, modul `label` (`mod.description`), dan `assignment.intro` dari Moodle berbentuk HTML.
- `MoodleHtml` menyaring HTML memakai `DOMParser` dengan *allowlist* tag pemformatan aman (`p`, `ul`, `ol`, `li`, `strong`, `a`, `h1`–`h6`, `table`, `blockquote`, `code`, `pre`, dll.) dan membuang elemen berbahaya (`script`, `style`, `iframe`, `form`, `object`, dll.).
- URL relatif diselesaikan terhadap `session.baseUrl`, dan klik pada `<a>` dicegat (*event delegation*) agar diteruskan ke `onOpenWeb` (tidak menavigasi jendela utama Tauri keluar dari aplikasi).
- Styling tipografi dikelola melalui kelas `.moodle-html` di `src/index.css`. `stripHtml()` di `src/lib/utils.ts` tetap dipertahankan khusus untuk pencarian/deteksi teks kosong.

### Android Edge-to-Edge & Safe-Area Insets
- Karena `index.html` memakai `viewport-fit=cover` dan Tauri v2 Android berjalan *edge-to-edge*, `src/index.css` menyediakan utility `.safe-top`, `.safe-bottom`, `.safe-bottom-main`, dan `.safe-toast-bottom` berbasis `env(safe-area-inset-*)`.
- Header utama (`AppTopBar`), `LoginView`, dan `AssignmentModal` menggunakan `.safe-top` agar tidak bertabrakan dengan status bar / punch-hole kamera.
- Bottom tab bar mobile (`MobileBottomNav`) memakai `.safe-bottom` dengan background solid `#2d467c` agar konten scroll tidak bocor di belakang garis gesture swipe Android.

### CI/CD & Penandatanganan APK Android
- `.github/workflows/release.yml` berjalan pada push tag `v*` (atau `workflow_dispatch`) untuk membangun installer Windows (`.exe`/`.msi`) dan APK Android `arm64`. APK ditandatangani dengan keystore permanen yang disimpan di GitHub Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) agar upgrade antar-rilis tidak memicu *package conflict*.
- `.github/workflows/android-preview.yml` berjalan pada push ke `preview/**` (atau `workflow_dispatch`) dan otomatis mengubah `identifier` menjadi `id.ac.itk.betterlms.dev` (**Better LMS Dev**) sehingga APK preview dapat diinstal berdampingan dengan versi rilis.
