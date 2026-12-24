<p align="center">
  <img src="docs/assets/betterlms-brand-icon.png" alt="Better LMS ITK — Pocket Book Buddy" width="112" height="112" />
</p>

<h1 align="center">Better LMS ITK</h1>

<p align="center">
  Client <strong>native multi-platform</strong> (Windows &amp; Android) yang cepat, ringan, dan bebas <em>auto-logout</em> untuk <strong>E-Learning Institut Teknologi Kalimantan (<code>kuliah.itk.ac.id</code>)</strong> — dibalut gaya visual <strong>Classic 2010–2011 Skeuomorphic Light</strong> dengan maskot orisinal <em>Pocket Book Buddy</em> dan UX LMS yang fokus pada produktivitas mahasiswa.
</p>

<p align="center">
  <a href="https://github.com/rifarizqul-itk/better-lms-itk/releases/download/v0.7.0-beta/Better.LMS.ITK_0.7.0_x64-setup.exe">
    <img src="https://img.shields.io/badge/Download_Windows_(.exe)-v0.7.0--beta-3b5998?style=for-the-badge&logo=windows&logoColor=white" alt="Download untuk Windows (.exe)" />
  </a>
  <a href="https://github.com/rifarizqul-itk/better-lms-itk/releases/download/v0.7.0-beta/Better-LMS-ITK-v0.7.0-beta-android-arm64.apk">
    <img src="https://img.shields.io/badge/Download_Android_(.apk)-v0.7.0--beta-2e7d32?style=for-the-badge&logo=android&logoColor=white" alt="Download untuk Android (.apk)" />
  </a>
</p>

<p align="center">
  <sub>
    Juga tersedia: <a href="https://github.com/rifarizqul-itk/better-lms-itk/releases/download/v0.7.0-beta/Better.LMS.ITK_0.7.0_x64_en-US.msi">Windows Installer (.msi)</a> · <a href="https://github.com/rifarizqul-itk/better-lms-itk/releases/tag/v0.7.0-beta">Catatan Rilis v0.7.0-beta</a> · <a href="https://github.com/rifarizqul-itk/better-lms-itk/releases">Semua Rilis</a>
  </sub>
</p>

---

## Kenapa Better LMS ITK?

- **Tanpa Sering Auto-Logout**: Sesi token disimpan lokal di perangkat — buka aplikasi langsung masuk tanpa redirect login berulang.
- **Instan (Smart Cache)**: Menggunakan strategi *stale-while-revalidate* — data matkul, materi, deadline, dan nilai tampil seketika dari cache lokal, lalu sinkron otomatis di background.
- **100% Tanpa Server Pihak Ketiga**: Aplikasi berkomunikasi **langsung** dari perangkatmu ke `https://kuliah.itk.ac.id` (bebas CORS melalui backend Rust Tauri v2). Password **tidak pernah disimpan**.
- **Submit Tugas Native**: Unggah file & kumpulkan tugas (`draft` / `final`) langsung dari aplikasi lengkap dengan validasi ukuran & jumlah file dari Moodle.
- **In-App Browser + Auto-Login**: Kuis, absensi (`attendance`), dan halaman web Moodle lainnya dapat dibuka langsung di **In-App Browser** (atau **External Browser**) dengan *auto-login* otomatis.
- **Dashboard Modular & Settings Komprehensif**: Tambah, hapus, dan atur urutan widget Dashboard, kustomisasi pengingat deadline lokal (H-48 / H-24 / H-6 / H-3 / H-1 jam), kelola file materi offline, atur skala ukuran teks, hingga lebar area konten desktop (`Ramping`, `Standar`, `Lebar`, `Penuh`).

---

## Fitur Utama

| Area | Fitur |
|---|---|
| **Autentikasi & Multi-Akun** | Login NIM & Password (`/login/token.php`), alur **Google SSO ITK** (`/admin/tool/mobile/launch.php` + callback `betterlms://token=...`), tempel Token/JSON manual, **multi-akun** (tambah/ganti/hapus), serta deteksi `invalidtoken` otomatis dengan banner re-auth non-destruktif. |
| **Dashboard Modular** | Banner Deadline Urgent, Deadline Mendatang, Ringkasan Progres Semester, Matkul Favorit, Grid Matkul Aktif, dan Quick Links — semua bisa dinyalakan/matikan & diurutkan ulang. |
| **Mata Kuliah & Katalog** | Filter `Semester Aktif`, `Favorit`, `Lampau`, `Semua` dengan pagination penuh (>60 matkul), pencarian cepat, pengelompokan otomatis per kode semester, serta modal **Cari & Daftar Matkul** (*self-enrollment* dengan *enrolment key*). |
| **Detail Matkul & Offline** | Section collapsible, render **rich HTML Moodle + gambar internal bertoken**, **activity view logging** (memicu auto-completion), modal native **`mod_folder`** (multi-file), **`mod_page`**, **`mod_book`** (daftar isi & navigasi bab), **`mod_forum`** (baca, buat topik, balas), **`mod_quiz`** (jadwal, skor, riwayat & review attempt), **Peserta & Grup**, serta **Batch Download Offline** per matkul/section dengan validasi `timemodified` dan antrean *completion* offline. |
| **Tugas (`mod_assign`)** | Baca instruksi, unduh lampiran soal & **file feedback dosen**, **komentar submission**, validasi ukuran/ekstensi/tanggal (`cutoffdate`, `extensionduedate`), info **tugas kelompok (`teamsubmission`)**, dan Submit Tugas Native (`draft` / `final`). |
| **Modul Khusus ITK** | Modal native untuk **Zoom** (jadwal & status via `mod_zoom_get_state` + gabung via Web Auto-Login), **BigBlueButton** (status ruang, tombol gabung, daftar rekaman), **Choice** (voting native), **Journal** (editor refleksi + fallback Web), **Checklist**, dan **CustomCert**, serta fallback Web Auto-Login untuk **Attendance**, **Publication**, **MS Teams**, dan **Google Meet**. |
| **Kalender, Pesan, Nilai & Notifikasi** | **Kalender Bulanan Penuh** (termasuk buat/hapus event pribadi), **Direct Messaging** (inbox, thread, cari kontak, kirim pesan + *auto-recovery* bug `force_process_messages()` server ITK), **Nilai** (rekap, bobot, rentang, HTML feedback, filter semester, *fallback* `gradereport_user_get_grades_table`, & tautan verifikasi ke web), serta **Notifikasi** (tandai semua dibaca, pagination, render HTML penuh, dan pengingat OS lokal). |
| **Pengaturan & Hub Pribadi** | **Private Files** (kuota 100 MB) & **Badges**, kontrol Widget Dashboard, In-App vs Browser OS, Auto-Login, jadwal pengingat, manajemen file offline & cache data, ukuran teks & lebar konten desktop, preview token (icon-only + peringatan kerahasiaan), tes koneksi, dan **Salin Diagnostik** aman. |

---

## Tech Stack

- **Desktop & Mobile Shell**: [Tauri v2](https://v2.tauri.app/) (Rust + `reqwest` with `rustls-tls`)
- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Motion (`motion/react`), Lucide Icons + Custom Classic 2010–2011 SVG Icons
- **Plugins**: `tauri-plugin-store`, `tauri-plugin-opener`, `tauri-plugin-dialog`, `tauri-plugin-notification`, `tauri-plugin-single-instance` (Desktop)

---

## Instalasi & Menjalankan Lokal (Development)

### Prasyarat
- **Node.js** 20+ & `npm`
- **Rust** (`rustup`, `cargo`) + Windows MSVC Build Tools (untuk Windows)
- **WebView2 Runtime** (sudah bawaan di Windows 11)

### Langkah Menjalankan
```powershell
git clone https://github.com/rifarizqul-itk/better-lms-itk.git
cd better-lms-itk
npm install
npm run tauri dev
```

> **Catatan untuk Windows**: Jalankan `npm run tauri dev` dari **Windows Terminal / PowerShell reguler** (bukan terminal embedded yang berjalan di desktop tersembunyi). Pastikan hanya 1 instance `better-lms-itk.exe` yang berjalan agar folder cache WebView2 tidak terkena lock (`0x800700AA`).

### Build Produksi (Windows Installer `.exe` / `.msi`)
```powershell
npm run tauri build
```

### Build Android (`.apk`)
Membutuhkan Android SDK, Android NDK, JDK 17, dan Rust Android targets (`rustup target add aarch64-linux-android`):
```powershell
npm run tauri android init
npm run tauri android build
```

> **Build via GitHub Actions**: Rilis resmi (`v*`) dibangun otomatis lewat `.github/workflows/release.yml` menggunakan **permanent Android keystore** dari GitHub Secrets. Untuk uji coba tanpa merilis publik, push ke branch `preview/*` agar `.github/workflows/android-preview.yml` membangun APK *side-by-side* (`id.ac.itk.betterlms.dev` / **Better LMS Dev**). *(Catatan: jika meng-upgrade dari `v0.1.0` ke `v0.1.1+`, uninstall `v0.1.0` 1 kali terlebih dahulu karena versi awal masih memakai ephemeral keystore.)*

---

## Keamanan & Privasi

- **Tidak ada backend / server proxy**: Semua request dikirim langsung dari perangkat pengguna ke `https://kuliah.itk.ac.id`.
- **Password tidak disimpan**: Password hanya dipakai sekali saat menukar token di `/login/token.php`, setelah itu hanya `token` & `privatetoken` yang disimpan di penyimpanan lokal aplikasi.
- **Auto-Login Cooldown**: Moodle secara bawaan membatasi `tool_mobile_get_autologin_key` menjadi 1× per 6 menit. Jika terkena cooldown, aplikasi otomatis membuka URL target secara normal.
- **Sanitasi HTML Moodle**: Konten HTML dari deskripsi/label matkul dan instruksi tugas disanitasi di `src/components/MoodleHtml.tsx` memakai `DOMParser` *allowlist* (menghapus `<script>`, `<iframe>`, dan protokol non-`http`/`https`/`mailto`), serta membuka tautan melalui handler `onOpenWeb`.
- **Info Diagnostik Aman**: Tombol *Salin Diagnostik* di halaman Pengaturan tidak pernah menyertakan token, NIM, maupun data pribadi.

---

## Dokumentasi Tambahan

- [Riset Moodle Web Services API (`kuliah.itk.ac.id`)](docs/moodle-itk-api-research.md)
- [Log Audit & Perbaikan API Moodle](docs/moodle-api-audit-log.md)
- [Analisis Gap Fungsional & Status Implementasi](docs/functional-gap-analysis.md)
- [Arsitektur Aplikasi](docs/architecture.md)
- [Panduan Kontribusi](CONTRIBUTING.md)

---

## Lisensi & Disclaimer

- **Lisensi Proyek:** Copyright © 2026 `rifarizqul-itk`. Proyek ini dilisensikan di bawah **Apache License 2.0 + NO ANTHROPIC License (`LicenseRef-Apache-2.0NA-1.3`)** — lisensi *source-available* khusus berbasis Apache-2.0 (bukan Apache-2.0 standar/OSI) yang menambahkan ketentuan adendum NA-1.3. Lihat berkas [LICENSE](LICENSE) dan [NOTICE](NOTICE) untuk teks lengkapnya.
- **Merek & Dependensi:** Nama **Better LMS ITK** dan maskot orisinal *Pocket Book Buddy* dilindungi oleh ketentuan *Trademarks* (Bagian 6 lisensi). Seluruh dependensi pihak ketiga tetap tunduk pada lisensi *upstream* masing-masing.
- **Disclaimer:** Project ini adalah client pihak ketiga tidak resmi (*unofficial*) yang dibuat oleh mahasiswa untuk meningkatkan pengalaman belajar menggunakan API resmi Moodle Mobile Web Services milik E-Learning ITK. Gunakan secara bertanggung jawab sesuai ketentuan kampus.
