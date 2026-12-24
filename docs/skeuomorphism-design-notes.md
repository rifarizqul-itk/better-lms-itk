# Skeuomorphism Design Notes & Enhancement Backlog (Better LMS ITK)

Catatan riset dan daftar ide peningkatan visual/interaksi Classic 2010-2011 Light Skeuomorphism untuk menjaga keunikan (*novelty* + *light nostalgia*) Better LMS ITK sekaligus menghindari estetika generik ("AI slop").

---

## 1. Kenapa User Modern Kangen dengan UI/UX Era Skeuomorfisme?

1. **Flat Design Fatigue ("Sea of Sameness"):**
   Setelah lebih dari satu dekade dominasi desain flat minimalis, hampir semua aplikasi, dashboard, dan situs kampus terlihat seragam, dingin, dan kehilangan karakter. Skeuomorfisme memberi kepribadian visual yang langsung dikenali.
2. **Affordance yang Jelas (Tanpa Tebak-Tebakan):**
   Di UI flat, teks biasa, badge, dan tombol sering tampak sama sehingga memicu *cognitive friction*. Pada skeuomorfisme, tombol tampak terangkat (*raised bevel*), area input tampak cekung (*inset well*), dan elemen aktif tampak tertekan (*pressed-in*) sehingga fungsinya langsung terbaca secara naluriah.
3. **Materialitas & Kepuasan Taktil:**
   Manusia terbiasa merespons kedalaman, pantulan cahaya, dan bobot fisik. Bayangan bertingkat, highlight 1px, dan reaksi pegas (*spring / rubber-band*) membuat interaksi terasa nyata saat disentuh atau diklik.
4. **Kehangatan & Nostalgia Craftsmanship:**
   Era 2007-2013 (iOS 4-6, Mac OS X Aqua/Snow Leopard, early Facebook/iHomework/Edmodo) mengingatkan pengguna pada masa ketika perangkat lunak terasa dibuat dengan ketelitian tangan (*craft*), bukan template korporat.

---

## 2. Prinsip Implementasi Autentik vs "AI Slop" UI

### Ciri "AI Slop" yang Wajib Dihindari
- **Glass-Neumorphic Klise:** kartu transparan `backdrop-filter: blur` berlebihan + border neon ungu/cyan di atas gradasi mesh acak.
- **Neumorphism Monokrom Kontras Rendah:** elemen sewarna background yang hanya mengandalkan bayangan lembut kiri-kanan (sering gagal kontras WCAG AA di layar ponsel).
- **Sumber Cahaya Acak:** sebagian komponen tampak disinari dari kiri, sebagian dari bawah, sebagian punya glow acak tanpa logika fisik.
- **Tekstur Berat yang Mengganggu Baca:** tekstur kulit (*leather stitching*), kayu (*wood grain*), atau kertas sobek yang menurunkan keterbacaan materi akademik dan membebani performa.

### 6 Aturan Craft Skeuomorfisme Autentik (Light Only, Pure CSS/SVG)
1. **Satu Sumber Cahaya Tunggal (Pukul 12.00 / Top-Down):**
   Semua komponen disinari konsisten dari atas. Tepi atas selalu lebih terang (*highlight*), tepi bawah lebih teduh (*shadow*).
2. **Ilusi Tepi 1px (*The 1px Bevel Rule*):**
   Gunakan `inset 0 1px 0 rgba(255,255,255,...)` pada tepi atas dalam dan garis batas bawah yang sedikit lebih gelap agar permukaan terasa memiliki ketebalan fisik, bukan gradasi datar yang keruh.
3. **Gradasi Multi-Stop (*Specular Bulge*):**
   Permukaan glossy (navbar navy, tombol biru/perak, badge merah) memakai 3-4 stop warna dengan transisi tajam di sekitar 50% untuk meniru pantulan cahaya pada kaca/gel lengkung.
4. **Bayangan Bertingkat (*Contact + Ambient Shadow*):**
   Gabungkan bayangan kontak tipis tajam (`0 1px 2px`) tepat di tepi objek + bayangan ambien lembut (`0 4px 10px`) untuk memisahkan kartu dari kanvas secara realistis.
5. **Inversi Fisik Saat Ditekan (*Pressed State Reversal*):**
   Saat tombol ditekan (`:active`) atau tab aktif, *top highlight* menghilang, *inner shadow* masuk ke dalam (`inset`), dan bayangan luar menipis seolah tombol masuk ke permukaan.
6. **Letterpress & Pemisahan Material Tinggi Kontras:**
   - Teks gelap di atas perak/biru-muda diberi bayangan putih `0 1px 0 rgba(255,255,255,0.8)` (efek *debossed*).
   - Teks putih di atas navy/merah diberi bayangan gelap `0 -1px 0 rgba(0,0,0,0.45)` (efek *embossed*).
   - Kontras tetap wajib memenuhi standar WCAG AA (`#1a305e` / `#475569` pada permukaan terang).

---

## 3. Backlog Ide Peningkatan Skeuomorfisme Better LMS ITK

Disimpan untuk dieksekusi bertahap sesuai prioritas:

1. **Latar Belakang Pinstripe *(Dibatalkan / Dipilih Polos)*:**
   Kanvas `<main>` dan ruang chat dipertahankan polos (`#e5eaf1` / `#f7f9fc`) agar keterbacaan akademik tetap bersih dan fokus jatuh pada kedalaman kartu `.fb-panel` serta kontrol skeuomorfik.
2. **Classic Glossy Pill Toggle Switch & Medali Centang Progres (`ihomework-2010-05.jpg`):**
   - Ganti `<input type="checkbox">` standar di `SettingsView` menjadi pill toggle switch klasik (jalur cekung biru glossy ON / perak cekung OFF + kenop bundar silver bevel).
   - Ganti indikator *completion* materi di `CourseDetailView` menjadi lingkaran cekung embossed -> medali hijau glossy bercentang putih.
3. **Joined Beveled Segmented Control (`ihomework-2010-02.jpg`):**
   Satukan grup tombol pilihan (`CoursesView`: Aktif | Favorit | Lampau | Semua; `SettingsView`: opsi tab/sinkron) dalam satu rel berbingkai dengan pemisah tipis dan state aktif cekung.
4. **Aqua / Glossy Gel Progress Bar:**
   Tambahkan kilap kaca horizontal (*top 50% specular sheen*) dan *recessed track shadow* pada `AnimatedProgressBar`.
5. **Ubin Kalender Embossed & Glossy Today Tile (`ihomework-2010-03.jpg`):**
   Sel tanggal di `CalendarView` diberi bevel ubin halus, hari ini berupa ubin biru navy glossy cekung, dan indikator event berupa titik *marble* glossy kecil.
6. **Glossy Speech Bubbles di Chat Room (`MessagesView`):**
   Balon pesan bergaya iOS 4 Messages dengan kilap kaca halus di atas dan ekor balon kecil (biru klasik untuk pesan sendiri, perak terang untuk lawan bicara).
