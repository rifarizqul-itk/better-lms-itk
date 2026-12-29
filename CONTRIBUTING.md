# Panduan Kontribusi — BetterLMS

Terima kasih sudah tertarik berkontribusi ke **BetterLMS**! Baik laporan bug, usulan fitur, maupun Pull Request sangat diterima.

---

## Melaporkan Bug

1. Buka aplikasi → masuk ke menu **Pengaturan** → gulir ke **Tentang & Diagnostik** → klik **Salin Diagnostik**.
   - Info diagnostik ini **aman dibagikan** (tidak mengandung token, password, maupun NIM).
2. Buka GitHub Issue baru dan sertakan:
   - Langkah reproduksi bug
   - Screenshot (pastikan tidak ada token atau data sensitif yang terlihat)
   - Tempel hasil **Info Diagnostik**

---

## Setup Development Lokal

```powershell
npm install
npm run tauri dev
```

Untuk verifikasi sebelum membuat Pull Request:
```powershell
# 1. Cek TypeScript & build frontend
npm run build

# 2. Cek kompilasi Rust backend
cargo check --manifest-path src-tauri/Cargo.toml
```

---

## Konvensi Kode & Desain

1. **Styling Classic 2010–2011 Light Only & Sistem Motion**:
   - Aplikasi ini sengaja menggunakan tema **Light Only** bergaya Classic 2010–2011 (`#3B5998`, `#E5EAF1`, `#EDEFF4`, `#D8DFEA`).
   - **Jangan** menambahkan kelas `dark:*` Tailwind — pada Tailwind v4 tanpa `@custom-variant dark`, kelas `dark:*` akan otomatis aktif mengikuti OS Dark Mode dan merusak kontras.
   - Pastikan rasio kontras teks memenuhi standar keterbacaan (gunakan `#1c1e21` / `#1a305e` untuk teks utama & header, dan `#475569` untuk teks sekunder).
   - Gunakan primitif di `src/components/MotionPrimitives.tsx` (`ModalShell`, `SmoothCollapse`, `AnimatedProgressBar`, `ViewTransition`, dll.) serta kelas taktil di `src/index.css` agar seluruh animasi tetap GPU-composited, bebas *layout shift*, dan otomatis menghormati `prefers-reduced-motion`.
2. **Bebas CORS via Rust Commands**:
   - Semua panggilan HTTP ke `kuliah.itk.ac.id` harus melewati command Rust di `src-tauri/src/moodle.rs` (bukan `fetch()` langsung dari browser) agar bebas CORS dan mengirim `User-Agent` `MoodleMobile` yang valid.
3. **Keamanan & Privasi**:
   - Jangan pernah menaruh token, password, atau `env.local` di dalam commit atau screenshot PR.
   - Selalu gunakan `docs/moodle-itk-api-research.md` sebagai referensi `wsfunctions` yang aktif di `kuliah.itk.ac.id`.
   - Gunakan komponen `src/components/MoodleHtml.tsx` saat merender konten HTML dari Moodle — jangan memakai `dangerouslySetInnerHTML` langsung tanpa sanitasi.
4. **Responsivitas Multi-Platform (Desktop & Mobile Tauri v2) & Copywriting UI**:
   - Gunakan `100dvh` (`h-dvh`), `interactive-widget=resizes-content`, serta isolasi scroll (`overscroll-behavior-y: contain`) agar WebView mobile tidak mengalami *rubber-banding* atau terpotong keyboard virtual.
   - Seluruh modal wajib menggunakan pola **bottom-sheet di mobile** (`items-end rounded-t-lg max-h-[90dvh] sm:items-center sm:p-4 sm:rounded-lg`) dengan `.safe-top` pada backdrop dan `.safe-bottom` pada panel (bukan `.safe-top` di dalam header modal).
   - Jaga copywriting UI tetap ringkas dalam Bahasa Indonesia tanpa subjudul tautologis, instruksi pasif, jargon internal (`privatetoken`, `(Auto-Login)`), maupun `modname` mentah Moodle.
   - Lebar area konten desktop dikontrol melalui `settings.contentWidth` di `src/App.tsx` (disembunyikan di mobile).
5. **Kualitas Kode (CodeScene)**:
   - Repository menggunakan quality gate `pay_down_tech_debt` di `.codescene/custom-quality-gates.json`. Pecah komponen React atau fungsi besar menjadi sub-komponen/helper kecil agar skor Code Health tetap berada di zona Green/Optimal (`9.0–10.0`).

---

## Alur Pull Request

1. Fork repository ini dan buat branch baru (`feat/nama-fitur` atau `fix/nama-bug`).
2. Pastikan `npm run build` dan `cargo check` lulus tanpa error.
3. Jelaskan perubahan yang dibuat (sertakan screenshot jika menyentuh UI). Untuk menguji build Android sebelum merge tanpa membuat rilis publik, push ke branch `preview/*` agar GitHub Actions menghasilkan artifact APK *side-by-side*.
4. Dengan mengirimkan Pull Request, kontribusi Anda tunduk pada lisensi proyek di [LICENSE](LICENSE) (`LicenseRef-MPL-2.0NA-1.3`, termasuk ketentuan adendum NA-1.3) dan [NOTICE](NOTICE). Untuk berkas kode sumber baru (`.ts`, `.tsx`, `.rs`, `.kt`), sertakan header berikut di baris paling atas:
   ```text
   // Copyright (c) 2026 BetterLMS Authors
   // SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3
   ```
