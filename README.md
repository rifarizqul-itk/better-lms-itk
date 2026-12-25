<p align="center">
  <img src="docs/assets/betterlms-brand-icon.png" alt="Better LMS ITK - Pocket Book Buddy" width="112" height="112" />
</p>

<h1 align="center">Better LMS ITK</h1>

<p align="center">
  Aplikasi <strong>E-Learning ITK (<code>kuliah.itk.ac.id</code>)</strong> untuk <strong>Windows &amp; Android</strong>.<br />
  Buka sekali langsung masuk tanpa sering <em>auto-logout</em>, pantau deadline tugas, baca materi secara offline, dan kumpulkan tugas dengan lebih cepat.
</p>

<p align="center">
  <a href="https://github.com/rifarizqul-itk/better-lms-itk/releases/download/v0.8.0-beta/Better.LMS.ITK_0.8.0_x64-setup.exe">
    <img src="https://img.shields.io/badge/Download_Windows_(.exe)-v0.8.0--beta-3b5998?style=for-the-badge&logo=windows&logoColor=white" alt="Download untuk Windows (.exe)" />
  </a>
  <a href="https://github.com/rifarizqul-itk/better-lms-itk/releases/download/v0.8.0-beta/Better-LMS-ITK-v0.8.0-beta-android-arm64.apk">
    <img src="https://img.shields.io/badge/Download_Android_(.apk)-v0.8.0--beta-2e7d32?style=for-the-badge&logo=android&logoColor=white" alt="Download untuk Android (.apk)" />
  </a>
</p>

<p align="center">
  <sub>
    Opsi lain: <a href="https://github.com/rifarizqul-itk/better-lms-itk/releases/download/v0.8.0-beta/Better.LMS.ITK_0.8.0_x64_en-US.msi">Windows Installer (.msi)</a> · <a href="https://github.com/rifarizqul-itk/better-lms-itk/releases/tag/v0.8.0-beta">Catatan Rilis v0.8.0-beta</a> · <a href="https://github.com/rifarizqul-itk/better-lms-itk/releases">Semua Rilis</a>
  </sub>
</p>

---

## Kenapa Memakai Better LMS ITK?

- **Sekali Login, Bebas Auto-Logout:** Tidak perlu login ulang setiap kali ingin mengecek tugas atau materi kuliah.
- **Cepat & Tetap Bisa Dibuka Saat Sinyal Susah:** Daftar matkul, deadline, dan materi yang sudah diunduh tersimpan di perangkatmu sehingga langsung terbuka tanpa menunggu lama.
- **Pengingat Deadline Otomatis:** Dapatkan pengingat tugas di HP Android (tetap bunyi walau aplikasi ditutup) maupun di laptop Windows (tetap aktif ringan di *System Tray*).
- **Kumpulkan Tugas & Baca Materi di Satu Aplikasi:** Unduh slide satu mata kuliah sekaligus, unggah jawaban tugas, baca pengumuman dosen, balas pesan, hingga cek nilai semester tanpa bolak-balik browser.
- **Aman & Langsung ke Server Kampus:** Aplikasi terhubung langsung ke `https://kuliah.itk.ac.id` tanpa server perantara. Password kamu tidak pernah disimpan.

---

## Cara Mengunduh & Memasang

Kamu **tidak perlu paham coding** untuk memakai aplikasi ini. Cukup pilih perangkatmu di bawah lalu ikuti langkah singkatnya:

### Windows (Laptop / PC)
1. Klik tombol biru **Download Windows (.exe)** di bagian atas halaman ini.
2. Buka file **`Better.LMS.ITK_0.8.0_x64-setup.exe`** yang selesai diunduh.
3. **Jika muncul layar biru *"Windows protected your PC"*:**
   - Klik tulisan kecil **"More info"** (Informasi selengkapnya).
   - Klik tombol **"Run anyway"** (Tetap jalankan).
   - *Kenapa muncul?* Peringatan ini hal wajar pada aplikasi gratis & open-source yang belum membeli sertifikat berbayar Microsoft.
4. Ikuti proses instalasi sampai selesai, lalu buka **Better LMS ITK** dari Start Menu atau Desktop.

### Android (HP)
1. Klik tombol hijau **Download Android (.apk)** di bagian atas lewat browser HP (Chrome/lainnya).
2. Jika browser menampilkan peringatan *"File mungkin berbahaya"*, pilih **Tetap download**.
3. Ketuk file **`Better-LMS-ITK-v0.8.0-beta-android-arm64.apk`** untuk mulai memasang.
4. **Jika HP meminta izin pemasangan:**
   - Ketuk **Pengaturan (Settings)** pada pop-up yang muncul.
   - Aktifkan **"Izinkan dari sumber ini"** (*Allow from this source*) untuk browser atau File Manager yang kamu gunakan, lalu tekan kembali dan pilih **Instal**.
5. Buka **Better LMS ITK** dari daftar aplikasi di HP-mu.

> **Info Pembaruan (Upgrade):** Mulai **`v0.8.0-beta`**, pembaruan di Windows maupun Android bisa dilakukan **langsung di dalam aplikasi** tanpa bolak-balik ke GitHub (cek otomatis tiap 12 jam yang dapat dimatikan di Pengaturan, atau cek manual lewat **Pengaturan → Cek Pembaruan**; file installer sementara dibersihkan otomatis). Untuk upgrade manual dari versi sebelumnya (`v0.1.1` ke atas), cukup pasang versi terbaru tanpa menghapus aplikasi lama—data login, pengaturan, dan file offline tetap aman. *(Khusus pengguna `v0.1.0` paling awal di Android, hapus instalasi lama sekali terlebih dahulu.)*

---

## Cara Login Pertama Kali

1. **Pakai NIM & Password (Paling Mudah):**
   - Buka aplikasi, masukkan **NIM** dan **Password** E-Learning ITK kamu, lalu klik **Masuk**.
2. **Pakai Google SSO ITK:**
   - Pilih tab **Google SSO**, klik **Buka Login Google SSO ITK**, dan selesaikan login di browser. Di Android kamu akan diarahkan kembali otomatis ke aplikasi (atau salin tautan callback/token ke kolom yang tersedia jika tidak otomatis).

Punya lebih dari satu akun? Kamu bisa menambah dan berpindah akun kapan saja lewat menu **Pengaturan**.

---

## Fitur Utama

| Menu | Yang Bisa Kamu Lakukan |
|---|---|
| **Dashboard** | Lihat tugas yang paling mepet (*Deadline Urgent*), daftar tenggat mendatang, progres semester, matkul favorit, dan tautan cepat. Susunan widget bisa diubah dengan menggeser pegangan `≡` di Pengaturan. |
| **Mata Kuliah & Materi** | Cari matkul lintas semester (`Aktif`, `Favorit`, `Lampau`, `Semua`), daftar matkul baru lewat **Katalog**, baca halaman & buku materi, buka folder multi-file, **preview PDF, gambar, dan teks langsung di dalam aplikasi** (atau simpan ke folder Downloads), lihat daftar dosen/teman sekelas, dan **Unduh Semua** materi untuk dibaca offline. |
| **Tugas & Kuis** | Baca soal & unduh lampiran, unggah file jawaban (*Simpan Draft* atau *Kumpulkan Final*), baca komentar & file koreksi dosen, serta cek jadwal, skor terbaik, dan review hasil kuis (pengerjaan kuis tetap dibuka aman di browser). |
| **Kalender, Forum & Pesan** | Lihat agenda bulanan + tambah pengingat pribadi, baca/balas pengumuman dan forum diskusi kelas, serta kirim pesan langsung ke dosen atau teman sekelas. |
| **Nilai & Notifikasi** | Cek rekap nilai akhir, rincian bobot, rentang nilai, dan feedback dosen per semester; baca seluruh notifikasi Moodle; serta terima pop-up pengingat deadline (`48 jam` s.d. `1 jam` sebelum tenggat) dan notifikasi baru. |
| **Pengaturan & Hub Pribadi** | Lihat **Profil Mahasiswa** & ganti foto profil, kelola **File Pribadi** (kuota 100 MB) & **Lencana**, perbarui aplikasi langsung di dalam app (**Cek Pembaruan** & toggle otomatis opt-out), atur ukuran tampilan (*Zoom*), pilih buka tautan di *In-App* (Chrome Custom Tabs di Android) atau *Browser OS*, atur *System Tray* (Windows), serta kelola file materi offline. |

---

## Pertanyaan Umum (FAQ)

<details>
<summary><strong>Apakah akun dan password saya aman?</strong></summary>

Ya. Aplikasi ini berkomunikasi **langsung** dari perangkatmu ke `https://kuliah.itk.ac.id` tanpa server pihak ketiga. Password hanya dipakai sekali saat masuk untuk menukar token resmi Moodle, lalu tidak pernah disimpan. Seluruh kode program juga terbuka di halaman ini untuk diperiksa siapa saja.
</details>

<details>
<summary><strong>Kenapa muncul peringatan Windows SmartScreen atau Android "Sumber Tidak Dikenal"?</strong></summary>

Karena aplikasi ini dibuat secara mandiri oleh mahasiswa (gratis & open-source) dan belum didaftarkan ke Microsoft Store maupun Google Play Store. Peringatan tersebut muncul otomatis untuk semua aplikasi di luar toko resmi.
</details>

<details>
<summary><strong>Kenapa saat membuka kuis atau absensi di browser kadang tetap diminta login?</strong></summary>

Server Moodle ITK secara bawaan membatasi fitur *auto-login* maksimal **1 kali setiap 6 menit**. Jika kamu membuka halaman web kedua kalinya dalam rentang 6 menit, aplikasi tetap membuka halaman tujuan secara normal dan kamu bisa login manual di browser tersebut.
</details>

<details>
<summary><strong>Di HP Android, kenapa pengingat deadline kadang muncul agak terlambat?</strong></summary>

Beberapa merek HP (seperti Xiaomi/HyperOS, Oppo, Realme, Vivo, dan Samsung) memiliki penghemat baterai agresif yang menunda pengingat aplikasi yang lama tidak dibuka. Jika ingin lebih tepat waktu, buka **Pengaturan HP > Aplikasi > Better LMS ITK > Baterai**, lalu pilih **Tidak dibatasi (Unrestricted)**.
</details>

<details>
<summary><strong>Saya menemukan bug atau punya saran fitur, lapor ke mana?</strong></summary>

Silakan buat laporan di halaman **[GitHub Issues](https://github.com/rifarizqul-itk/better-lms-itk/issues)**. Jika perlu melampirkan info teknis, kamu bisa klik tombol **Salin Diagnostik** di menu *Pengaturan* (aman, tidak menyertakan token maupun data pribadi).
</details>

---

## Untuk Developer & Kontributor

<details>
<summary><strong>Lihat Tech Stack, Cara Menjalankan Lokal, Build, & Dokumentasi Teknis</strong></summary>

### Tech Stack
- **Desktop & Mobile Shell:** [Tauri v2](https://v2.tauri.app/) (Rust + `reqwest` with `rustls-tls`)
- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Motion (`motion/react`), PDF.js (`pdfjs-dist`), Lucide Icons + Custom Classic 2010-2011 SVG Icons
- **Plugins:** `tauri-plugin-store`, `tauri-plugin-opener`, `tauri-plugin-dialog`, `tauri-plugin-notification`, `tauri-plugin-single-instance` / `tauri-plugin-updater` / `tauri-plugin-process` (Desktop), `tauri-plugin-local-file-opener` (lokal Android: `FileProvider` preview & `installApk`, `MediaStore.Downloads`, SAF `content://` staging, & deep-link `betterlms://`)

### Prasyarat
- **Node.js** 20+ & `npm`
- **Rust** (`rustup`, `cargo`) + Windows MSVC Build Tools (untuk Windows)
- **WebView2 Runtime** (bawaan Windows 11)

### Menjalankan Secara Lokal
```powershell
git clone https://github.com/rifarizqul-itk/better-lms-itk.git
cd better-lms-itk
npm install
npm run tauri dev
```

> **Catatan Windows:** Jalankan `npm run tauri dev` dari Windows Terminal / PowerShell reguler (bukan terminal embedded IDE). Untuk inspeksi cepat UI Windows & Android secara terisolasi tanpa build native maupun koneksi ke server kampus, gunakan **Browser UI Simulator**:
> ```powershell
> npm run sim
> ```

### Build Produksi
```powershell
# Windows (.exe & .msi)
npm run tauri build

# Android (.apk arm64 - membutuhkan Android SDK, NDK, JDK 17, dan target aarch64-linux-android)
npm run tauri android init
npm run tauri android build
```

> **CI / GitHub Actions:** Push tag `v*` memicu `.github/workflows/release.yml` untuk membangun installer Windows & APK Android bertanda tangan permanen. Push ke branch `preview/*` memicu `.github/workflows/android-preview.yml` untuk APK uji coba *side-by-side* (`Better LMS Dev`).

### Dokumentasi Teknis
- [Riset Moodle Web Services API (`kuliah.itk.ac.id`)](docs/moodle-itk-api-research.md)
- [Log Audit & Perbaikan API Moodle](docs/moodle-api-audit-log.md)
- [Analisis Gap Fungsional & Status Implementasi](docs/functional-gap-analysis.md)
- [Arsitektur Aplikasi](docs/architecture.md)
- [Plan & Catatan Perbaikan Beta v0.7.0 (Gelombang 1-3)](docs/beta-feedback-v0.7.0-plan.md)
- [Catatan Desain Skeuomorfisme](docs/skeuomorphism-design-notes.md)
- [Panduan Kontribusi](CONTRIBUTING.md)

</details>

---

## Lisensi & Disclaimer

- **Lisensi Proyek:** Copyright © 2026 `rifarizqul-itk`. Proyek ini dilisensikan di bawah **Apache License 2.0 + NO ANTHROPIC License (`LicenseRef-Apache-2.0NA-1.3`)**, lisensi *source-available* khusus berbasis Apache-2.0 (bukan Apache-2.0 standar/OSI) yang menambahkan ketentuan adendum NA-1.3. Lihat berkas [LICENSE](LICENSE) dan [NOTICE](NOTICE) untuk teks lengkapnya.
- **Merek & Dependensi:** Nama **Better LMS ITK** dan maskot orisinal *Pocket Book Buddy* dilindungi oleh ketentuan *Trademarks* (Bagian 6 lisensi). Seluruh dependensi pihak ketiga tetap tunduk pada lisensi *upstream* masing-masing.
- **Disclaimer:** Project ini adalah client pihak ketiga tidak resmi (*unofficial*) yang dibuat oleh mahasiswa untuk meningkatkan pengalaman belajar menggunakan API resmi Moodle Mobile Web Services milik E-Learning ITK. Gunakan secara bertanggung jawab sesuai ketentuan kampus.
