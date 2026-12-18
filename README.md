# Better LMS ITK

Client **native multi-platform** (Windows & Android) yang cepat, ringan, dan bebas *auto-logout* untuk **E-Learning Institut Teknologi Kalimantan (`kuliah.itk.ac.id`)** — dibalut gaya visual **Classic 2010–2011 Skeuomorphic Light** dengan UX LMS yang fokus pada produktivitas mahasiswa.

---

## Kenapa Better LMS ITK?

- **Tanpa Sering Auto-Logout**: Sesi token disimpan lokal di perangkat — buka aplikasi langsung masuk tanpa redirect login berulang.
- **Instan (Smart Cache)**: Menggunakan strategi *stale-while-revalidate* — data matkul, materi, deadline, dan nilai tampil seketika dari cache lokal, lalu sinkron otomatis di background.
- **100% Tanpa Server Pihak Ketiga**: Aplikasi berkomunikasi **langsung** dari perangkatmu ke `https://kuliah.itk.ac.id` (bebas CORS melalui backend Rust Tauri v2). Password **tidak pernah disimpan**.
- **Submit Tugas Native**: Unggah file & kumpulkan tugas (`draft` / `final`) langsung dari aplikasi lengkap dengan validasi ukuran & jumlah file dari Moodle.
- **In-App Browser + Auto-Login**: Kuis, absensi (`attendance`), dan halaman web Moodle lainnya dapat dibuka langsung di **In-App Browser** (atau **External Browser**) dengan *auto-login* otomatis.
- **Dashboard Modular & Settings Komprehensif**: Tambah, hapus, dan atur urutan widget Dashboard, kustomisasi pengingat deadline lokal (H-48 / H-24 / H-6 / H-3 / H-1 jam), kelola file materi offline, atur skala ukuran teks, hingga lebar area konten desktop (`Ramping`, `Standar`, `Lebar`, `Penuh`).

---

## Fitur Utama (v0.1.1)

| Area | Fitur |
|---|---|
| **Autentikasi** | Login NIM & Password langsung ke `/login/token.php`, atau tempel Token/JSON manual (mendukung pengguna Google SSO). |
| **Dashboard Modular** | Banner Deadline Urgent, Deadline Mendatang, Ringkasan Progres Semester, Matkul Favorit, Grid Matkul Aktif, dan Quick Links — semua bisa dinyalakan/matikan & diurutkan ulang. |
| **Mata Kuliah** | Filter `Semester Aktif`, `Favorit`, `Lampau`, `Semua` + pencarian cepat, dikelompokkan otomatis berdasarkan kode semester (mis. `A2627`, `A2526`). |
| **Detail Matkul** | Tampilan kronologis dengan **Collapse/Expand per section**, **render rich HTML Moodle** (list, bold, heading, tabel, & tautan yang bisa diklik), pencarian materi instan, **download & buka file offline** (PDF/PPT/dokumen), centang *completion* manual, dan modal **Submit Tugas Native**. |
| **Nilai & Notifikasi** | Rekap nilai seluruh matkul (`gradereport_overview`) + rincian item nilai per matkul, notifikasi E-Learning dengan *mark as read*, dan pengingat OS lokal sebelum deadline. |
| **Pengaturan** | Kontrol Dashboard Modular, In-App vs External Browser, Auto-Login, jadwal pengingat, manajemen file offline & cache API, ukuran teks & lebar area konten desktop, tes koneksi/token, dan *copy* info diagnostik. |

---

## Tech Stack

- **Desktop & Mobile Shell**: [Tauri v2](https://v2.tauri.app/) (Rust + `reqwest` with `rustls-tls`)
- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons + Custom Classic 2010–2011 SVG Icons
- **Plugins**: `tauri-plugin-store`, `tauri-plugin-opener`, `tauri-plugin-dialog`, `tauri-plugin-notification`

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
- **Info Diagnostik Aman**: Tombol *Salin Info Diagnostik* di halaman Pengaturan tidak pernah menyertakan token, NIM, maupun data pribadi.

---

## Dokumentasi Tambahan

- [Riset Moodle Web Services API (`kuliah.itk.ac.id`)](docs/moodle-itk-api-research.md)
- [Arsitektur Aplikasi](docs/architecture.md)
- [Panduan Kontribusi](CONTRIBUTING.md)

---

## Lisensi & Disclaimer

Project ini adalah client pihak ketiga tidak resmi (*unofficial*) yang dibuat oleh mahasiswa untuk meningkatkan pengalaman belajar menggunakan API resmi Moodle Mobile Web Services milik E-Learning ITK. Gunakan secara bertanggung jawab sesuai ketentuan kampus.
