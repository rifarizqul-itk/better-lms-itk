# Plan Perbaikan & Fitur dari Feedback Beta v0.7.0 (Android)

> **Sumber**: [catatan.md](../dev-research/test-user-feedback/user1/catatan.md) (Test User 1, 25 Desember 2026, Android `v0.7.0-beta`)
> **Status**: Gelombang 1, Gelombang 2, & Gelombang 3 (Android Hardening) **selesai diimplementasikan & lolos seluruh verifikasi** (`npm run build`, `cargo check`, invariant checks, CodeScene safeguard, dan verifikasi simulator Android & Desktop). Siap diuji lewat build Android Preview APK.

---

## Ringkasan Audit 11 Poin Feedback

| No | Ringkasan Feedback | Kategori | Status / Akar Masalah | Target |
|---|---|---|---|---|
| 1 | Toggle show/hide di field password Login belum ada | UI Polish | Input password di `src/components/LoginView.tsx` masih polos tanpa tombol toggle `Eye`/`EyeOff` | Gelombang 1 |
| 2 | Widget Deadline Urgent hanya muncul saat ada deadline? | Klarifikasi + UX Copy | Memang auto-hide (`if (urgentEvents.length === 0) return null` di `src/components/DashboardView.tsx`). Perlu keterangan singkat di Pengaturan | Gelombang 1 |
| 3 | Scroll ke atas di chat room Android bentrok dengan Pull-to-Refresh | Bug Interaksi | `src/components/PullToRefresh.tsx` hanya cek `<main>.scrollTop`, tidak mengecek inner scroll container chat di `src/components/MessagesView.tsx` | Gelombang 1 |
| 4 | Animasi Splash Screen glitch sepersekian detik di awal | Bug Visual | Conditional early-return di `src/App.tsx` mengubah struktur root JSX saat `booting` berubah `true -> false`, sehingga `BootSplash` ter-unmount & re-mount; `index.html` body background juga `#e5eaf1` | Gelombang 1 |
| 5 | Tombol "Ubah URL Server" di Login membingungkan | UX Cleanup | Aplikasi khusus `kuliah.itk.ac.id`; cukup tampilkan keterangan terhubung langsung ke `kuliah.itk.ac.id` | Gelombang 1 |
| 6 | Tidak ada izin Storage di App Info + error buka file materi + error pilih folder di Android | Bug Kritis Android | Android 10+ Scoped Storage memang tidak butuh izin Storage. Download sebenarnya BERHASIL, tetapi `tauri-plugin-opener` 2.7.3 di Android punya bug `open_path` (mengirim raw String ke Kotlin `OpenArgs` yang mengharapkan object), dan Android 7+ butuh `FileProvider` (`content://`). Selain itu `Folder Unduhan -> Ubah` dan `Buka Folder` masih tampil di Android padahal `dialog` folder picker tidak didukung di mobile | Gelombang 1 (sembunyikan kontrol desktop di Android) + Gelombang 2 (native file open/export) |
| 7 | Gagal buka file materi tetapi badge "Offline" tetap muncul | Bug UX / State | Karena `downloadFileOnly` sukses menulis ke disk sebelum `open_local_path` gagal, file memang sudah ada di cache lokal. Pesan error dan alur buka file perlu dipisahkan | Gelombang 2 |
| 8 | Toast gagal di bawah kiri terpotong keluar layar | Bug UI Mobile | Toast di `src/App.tsx` hanya memakai `fixed right-4` tanpa `left-4`, `max-w-*`, atau `break-words` | Gelombang 1 |
| 9 | Perlu Preview PDF in-app selain opsi download | Fitur Baru | Klik file saat ini langsung download + lempar ke OS; perlu modal preview PDF/gambar/teks di dalam aplikasi | Gelombang 2 |
| 10 | Auto-sync jalan di background? Aman untuk API Moodle? | Klarifikasi + UX Copy | Di Android, `setInterval` hanya jalan saat app terbuka (foreground); background hanya AlarmManager lokal untuk pengingat deadline (0 request jaringan). Aman bagi API Moodle. Perlu sub-label jelas di Pengaturan | Gelombang 1 |
| 11 | Lihat & edit detail profil (foto profil, dll.) via Moodle API | Fitur Baru + Riset API | `session.userpictureurl` sudah ada di `core_webservice_get_site_info`. Perlu verifikasi detail endpoint `core_user_*` (read-only + ganti avatar + fallback Web Auto-Login) via dokumentasi Moodle & server ITK | Gelombang 2 |

---

## Gelombang 1: Hotfix & Polish (`v0.7.1-beta`)

Fokus: perbaikan cepat dengan risiko rendah untuk segera dirilis sebagai APK perbaikan ke beta tester.

### 1. LoginView (`src/components/LoginView.tsx`)
- **#1 Show/Hide Password**: Tambahkan tombol toggle mata (`Eye` / `EyeOff`, dengan `inline-flex shrink-0 items-center justify-center`) di sebelah kanan input password pada mode `NIM & Password`.
- **#5 Hapus "Ubah URL Server"**: Hapus tombol "Ubah URL Server" dan input URL server dari UI login utama; pusatkan indikator `"Terhubung langsung ke kuliah.itk.ac.id"` (tetap pertahankan `DEFAULT_BASE_URL` di kode).

### 2. Pull-to-Refresh vs Nested Scroll (`src/components/PullToRefresh.tsx`, `src/components/MessagesView.tsx`)
- **#3 Cegah Konflik Sentuh**:
  - Di `PullToRefresh.tsx`, perbarui `canStartPull` agar memeriksa ancestor dari `event.target` hingga `containerRef.current`:
    - Tolak gestur pull jika berada di dalam elemen `[data-ptr-ignore="true"]`.
    - Tolak gestur pull jika ada ancestor scrollable (`overflow-y: auto|scroll` dan `scrollHeight > clientHeight`) yang `scrollTop > 0`.
  - Di `MessagesView.tsx`, beri atribut `data-ptr-ignore="true"` pada container scroll ruang chat (`ThreadMessagesList`) agar scroll membaca chat lama tidak pernah memicu Pull-to-Refresh.

### 3. Splash Screen Stabil (`src/App.tsx`, `src/components/BootSplash.tsx`, `index.html`)
- **#4 Hilangkan Glitch Awal**:
  - Di `src/App.tsx`, jaga posisi render `{splashOverlay}` agar **tidak pernah berubah posisi di React tree** saat transisi `booting: true -> false` (render satu root container/fragment yang selalu menempatkan `<AnimatePresence>{showBootSplash && <BootSplash ... />}</AnimatePresence>` di posisi yang sama).
  - Pastikan tidak ada flash warna terang di awal boot (evaluasi background awal atau transisi masuk `BootSplash`).

### 4. Toast Responsif Mobile (`src/App.tsx`)
- **#8 Fix Overflow Toast**:
  - Ubah class toast menjadi responsif: `safe-toast-bottom fixed right-4 left-4 z-50 break-words sm:left-auto sm:max-w-md ...`.
  - Pastikan pesan error tidak menumpahkan raw exception/stack trace terlalu panjang ke toast.

### 5. Settings Mobile & Kejelasan Copy (`src/components/SettingsView.tsx`)
- **#6 Sembunyikan Kontrol Desktop di Mobile**:
  - Bungkus blok `Folder Unduhan (Ubah)` dan tombol `Buka Folder` dengan `!isMobile` (sama seperti `Tetap di System Tray`). Di mobile cukup tampilkan info jumlah & ukuran `File Materi Offline` + tombol `Hapus`.
- **#2 & #10 Keterangan Singkat**:
  - Di bagian **Batas Deadline Urgent**: tambahkan keterangan singkat (`Tampil saat ada deadline mendesak`).
  - Di bagian **Sinkronisasi Otomatis**: tambahkan keterangan singkat saat mobile (`Aktif saat aplikasi dibuka; pengingat deadline tetap jalan lokal`).

---

## Gelombang 2: File Handling Android, In-App Preview, & Profil Mahasiswa

Fokus: memperbaiki pengalaman materi offline di Android secara menyeluruh serta menambah 2 fitur penting.

### 1. In-App File Preview Modal (#9) + Pemisahan Status Download vs Open (#6, #7)
- **In-App Preview**:
  - Buat modal preview in-app (`FilePreviewModal.tsx`) untuk:
    - **PDF**: render menggunakan `pdfjs-dist` (canvas/halaman dengan kontrol zoom & pindah halaman, tetap ringan di Android WebView & Desktop).
    - **Gambar** (`png`, `jpg`, `jpeg`, `webp`, `gif`, `svg`): tampilkan langsung dengan zoom/fit.
    - **Teks/Kode** (`txt`, `md`, `json`, `csv`, dll.): tampilkan dalam panel monospace scrollable.
  - Sediakan tombol aksi di header/footer modal: **Unduh / Tersimpan Offline** dan **Buka di Aplikasi Lain** (atau Ekspor/Share di Android).
- **Perbaikan Buka File Eksternal di Android (#6)**:
  - Mengganti ketergantungan pada `tauri-plugin-opener::open_path` (yang rusak di `2.7.3` mobile karena bug `OpenArgs` + tidak mendukung `FileProvider`) dengan mekanisme Android yang proper:
    - Opsi A: Upgrade/cek plugin opener atau pakai Tauri Android plugin/command native yang mengonversi path ke `FileProvider` `content://` URI dengan `Intent.FLAG_GRANT_READ_URI_PERMISSION` + MIME type yang benar.
    - Opsi B: Tambahkan fitur **"Simpan ke Downloads"** (via `MediaStore` di Android 10+) agar user juga bisa menemukan file materi di File Manager HP mereka.
- **Pemisahan Feedback Download vs Open (#7)**:
  - Jika file berhasil disimpan ke disk namun gagal membuka viewer eksternal, tetap tandai `Offline` secara eksplisit dan tampilkan toast yang akurat (mis. `"File tersimpan offline, tetapi gagal dibuka di aplikasi eksternal."`), bukan pesan seolah download gagal.

### 2. Profil Mahasiswa & Foto Profil (#11)
- **Riset & Verifikasi API Moodle** *(sebelum implementasi)*:
  - Cek dokumentasi Moodle 4.1 (`moodle-mcp`) dan tes live read-only ke `kuliah.itk.ac.id` untuk:
    - `core_user_get_users_by_field` (field `id`, value `session.userid`)
    - `core_user_get_course_user_profiles`
    - `core_user_update_picture` (cek apakah diizinkan untuk mahasiswa di ITK)
    - Pastikan apakah ada fungsi edit profil lain yang tersedia untuk role mahasiswa (umumnya `core_user_update_users` khusus admin `moodle/user:update`).
- **Desain UI**:
  - Tampilkan foto profil mahasiswa (`session.userpictureurl`, dengan fallback inisial) di Sidebar / kartu Akun Pengaturan.
  - Sediakan **Modal Profil** (read-only detail: nama lengkap, NIM, email, departemen/prodi, deskripsi, foto profil) + tombol **"Edit Profil di Web"** (Auto-Login ke `/user/edit.php`), serta tombol **Ganti Foto Profil** jika server ITK mengizinkan `core_user_update_picture`.

---

## Gelombang 3: Android Hardening (Temuan Audit Proaktif)

Fokus: menutup bug dan gap tersembunyi pada runtime Android yang belum sempat tersentuh pada sesi tes pertama.

1. **Upload `content://` URI di Android (`AssignmentModal`, `PersonalHubModal`, `ProfileModal`)**:
   - Menambahkan `stageContentUri` di `LocalFileOpenerPlugin.kt` (`contentResolver.openInputStream` + `OpenableColumns.DISPLAY_NAME` ke `cacheDir/staged_uploads/<uuid>/<filename>`) dan `resolve_upload_file` di `src-tauri/src/local_files.rs` agar `get_local_files_metadata` dan `moodle_upload_file` bekerja penuh untuk Android SAF URI (plus pembersihan file staging setelah unggah).
2. **Intercept Tombol / Gestur Back Sistem Android**:
   - Menambahkan stack LIFO berbasis `history.pushState` / `popstate` di `src/lib/backNavigation.ts`, terintegrasi ke `ModalShell` (otomatis untuk seluruh 11 modal), `MessagesView`, dan navigasi utama `App.tsx` (`CourseDetailView`, tab non-Home, dan `authOverlay`).
3. **Browser In-App Android via Chrome Custom Tabs**:
   - Mengubah `open_in_app_browser` (`#[cfg(mobile)]`) di `src-tauri/src/moodle.rs` dari `None` ke `Some("inAppBrowser")` agar opsi `In-App` benar-benar membuka Android Chrome Custom Tabs.
4. **Deep-Link Callback `betterlms://` Google SSO di Android**:
   - Menambahkan `SsoCallbackActivity` (`android:exported="true"`, `<data android:scheme="betterlms" />`) di `AndroidManifest.xml` plugin lokal + `takePendingDeepLink` (`local_files.rs`, `moodle.ts`, `LoginView.tsx`) untuk login otomatis saat kembali dari browser Google SSO.
5. **Isolasi Scroll Modal (`overscroll-y-contain`)**:
   - Menambahkan `overscroll-y-contain` pada seluruh 9 modal tersisa (`AssignmentModal`, `CourseCatalogModal`, `FolderModal`, `ForumModal`, `ItkActivityModal`, `PageBookModal`, `ParticipantsModal`, `PersonalHubModal`, `QuizModal`).
6. **Fallback Clipboard WebView & Toast Pintar**:
   - Menambahkan `copyTextToClipboard` dengan fallback `execCommand("copy")` di `src/lib/utils.ts` untuk `SettingsView.tsx`.
   - Memperbarui `ToastBanner` di `src/App.tsx` dengan pembeda visual warna merah & ikon peringatan untuk error, durasi 5.5 detik untuk error (3.5 detik untuk info), dan tombol tutup `X`.

---

## Catatan Verifikasi Sebelum Rilis Setiap Gelombang
- Jalankan `npm run build` dan cek visual di simulator (`npm run sim`) untuk viewport Desktop & Android.
- Pastikan **0 kelas Tailwind `dark:`** di `src/` dan **0 karakter em-dash/en-dash** di UI copy.
- Jalankan CodeScene `pre_commit_code_health_safeguard` sebelum commit.
- Build Android Preview APK via `.github/workflows/android-preview.yml` untuk dites ulang oleh beta tester.
