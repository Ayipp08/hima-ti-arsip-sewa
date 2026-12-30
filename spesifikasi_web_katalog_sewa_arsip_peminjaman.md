# Spesifikasi Sistem: Katalog Sewa, Persuratan & Arsip Peminjaman Organisasi

Dokumen ini disusun sebagai acuan implementasi (siap dipakai untuk prompt/konteks AI coding seperti OpenCode) bagi web administrasi organisasi yang menggabungkan:
1. **Katalog barang & penyewaan** (cek ketersediaan & rute kontak CP/WhatsApp).
2. **Alur persuratan peminjaman/penyewaan** (status masuk, verifikasi, revisi, arsip).
3. **Pelacakan status barang** (keluar, jatuh tempo, kembali, kondisi fisik, audit log).

## 1. Dual Theme System (Light & Dark Mode)

Gaya visual mempertahankan karakter *editorial / neo-zine / brutalist* (judul display tebal, grid rapat, *border* tegas, pembatas sobekan kertas/aksen *sticker* secukupnya pada area publik), dengan palet adaptif:
* **Light Mode (Biru Cerah + Putih):** fokus pada kejelasan katalog & dokumen.
* **Dark Mode (Biru Pekat + Hitam):** fokus pada kontras tinggi & kenyamanan mata.

### CSS Tokens (`data-theme="light" | "dark"`)
```css
:root,
[data-theme="light"] {
  --bg: #f7faff;
  --surface: #ffffff;
  --surface-alt: #eef4ff;
  --border: #cbd8ec;
  --text: #0b1324;
  --muted: #475569;
  --accent: #0066ff;
  --accent-strong: #1d4ed8;
  --accent-contrast: #ffffff;
  --ripped: #dbeafe;
  --shadow-hard: 4px 4px 0px #0b1324;
}

[data-theme="dark"] {
  --bg: #070b12;
  --surface: #0f1724;
  --surface-alt: #132033;
  --border: #1e2e47;
  --text: #f1f5f9;
  --muted: #94a3b8;
  --accent: #3b82f6;
  --accent-strong: #1e3a8a;
  --accent-contrast: #070b12;
  --ripped: #172554;
  --shadow-hard: 4px 4px 0px #1e3a8a;
}
```

### Tipografi & Badge Status
* **Display / Heading:** `Anton` atau `Bebas Neue` (uppercase, *tight tracking*) untuk judul halaman & *section*.
* **Body / Tabel / Form:** `Plus Jakarta Sans` atau `Inter` + `JetBrains Mono` untuk kode tiket (`DRT-2026-XXXX`).
* **Status Badge:**
  * `TERSEDIA` / `SELESAI_DIKEMBALIKAN`: hijau/cyan (`#0ea5e9` / `#22c55e`)
  * `MENUNGGU_VERIFIKASI`: kuning (`#eab308`)
  * `SEDANG_DIPINJAM`: biru (`#3b82f6`)
  * `SURAT_PERLU_REVISI` / `TERLAMBAT`: merah (`#ef4444`)

### Branding, Logo & Media Sosial Organisasi Dinamis
Karena file logo organisasi akan diletakkan langsung di folder kerja, web harus mengambil aset logo dan tautan media sosial secara terpusat dari satu lokasi konfigurasi (mudah diganti tanpa mengedit banyak komponen):
* **Lokasi Aset yang Direkomendasikan:**
  * `public/assets/logo-org.png` (atau `.svg` / `.webp`) sebagai logo utama.
  * *Opsional:* `public/assets/logo-org-dark.png` jika memiliki varian khusus warna terang untuk latar gelap.
  * Konfigurasi terpusat di file config/env (misal `BRAND_LOGO_PATH=/assets/logo-org.png` dan `BRAND_NAME="HIMA TI POLNES"`).
* **Aturan Penyesuaian Otomatis (Light/Dark Mode & Kontainer):**
  * **Aspect Ratio & Framing:** selalu gunakan `object-contain` agar logo tidak terpotong atau gepeng.
  * **Ukuran Adaptif:** Navbar `height: 36px–44px` (mobile `32px`), Footer `height: 56px–72px`, Favicon `<link rel="icon">` menggunakan file yang sama.
  * **Kontras Latar:** jika hanya ada 1 file logo berwarna gelap/penuh, beri *badge* atau *container* latar kontras tipis (`background: var(--surface); border: 2px solid var(--border); padding: 4px;`) saat **Dark Mode** agar logo tetap jelas terbaca tanpa merusak warna aslinya.
  * **Fallback:** jika file logo belum ditemukan, tampilkan *wordmark* teks `--accent` dengan tipografi display agar layout tidak rusak.

* **Slot Media Sosial Organisasi (`SOCIAL_LINKS`) + Wajib Logo Tiap Kanal:**
  Simpan daftar medsos dalam satu objek/array konfigurasi agar mudah diupdate atau ditambah kanal baru. **Setiap kanal wajib menampilkan ikon/logo resmi platformnya** (dari *icon library* seperti `lucide-react` / `react-icons` / `simple-icons` atau SVG inline bersih) bersanding dengan nama kanal dan *handle*-nya agar pengunjung langsung tahu akun tersebut berasal dari media sosial apa.
```ts
export const SOCIAL_LINKS = [
  {
    name: "Instagram",
    handle: "@himatipolnes",
    url: "https://instagram.com/himatipolnes",
    icon: "instagram", // gunakan logo resmi Instagram (SVG / Simple Icons)
    brandColor: "#E4405F",
    active: true,
  },
  {
    name: "TikTok",
    handle: "@himatipolnes", // sesuaikan jika berbeda
    url: "https://tiktok.com/@himatipolnes",
    icon: "tiktok", // gunakan logo resmi TikTok (SVG / Simple Icons)
    brandColor: "#00F2EA",
    active: true,
  },
  {
    name: "YouTube",
    handle: "HIMA TI POLNES",
    url: "", // isi link jika sudah ada
    icon: "youtube", // gunakan logo resmi YouTube (SVG / Simple Icons)
    brandColor: "#FF0000",
    active: false,
  },
  {
    name: "Email / Website",
    handle: "",
    url: "",
    icon: "globe", // ikon Mail/Globe sesuai jenis kontak
    brandColor: "#3B82F6",
    active: false,
  },
];
```
* **Aturan Tampilan Logo Medsos:**
  * Gunakan format **badge/stiker kotak brutalist** (`display: inline-flex; align-items: center; gap: 8px; border: 2px solid var(--border);`) dengan **ukuran ikon `18px–20px`** di sebelah kiri teks *handle* (misal `[Logo IG] @himatipolnes`, `[Logo TikTok] @himatipolnes`).
  * Tambahkan `aria-label` dan *tooltip* nama platform (misal `Instagram @himatipolnes`) agar jelas saat *icon-only* di layar mobile kecil.
  * Secara *default*, ikon mengikuti warna `currentColor` (`--text`) agar tetap harmonis dengan tema **Biru–Putih / Biru Pekat–Hitam**; saat *hover*, boleh memunculkan aksen `brandColor` atau `--accent` beserta efek `--shadow-hard`.
  * Tampilkan di **Footer**, halaman **Kontak/CP**, dan opsional di menu *mobile*.

```css
.brand-logo {
  height: 40px;
  width: auto;
  object-fit: contain;
  display: block;
}

/* Opsional: bingkai halus saat dark mode jika logo punya elemen gelap */
[data-theme="dark"] .brand-logo--framed {
  background: #f1f5f9;
  padding: 4px 6px;
  border-radius: 2px;
  border: 2px solid var(--border);
}

.social-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border: 2px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-weight: 600;
  transition: transform 160ms var(--ease-pop), box-shadow 160ms var(--ease-pop), border-color 160ms ease;
}
.social-chip svg {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}
.social-chip:hover {
  transform: translate(-2px, -2px);
  box-shadow: var(--shadow-hard);
  border-color: var(--accent);
}
```

## 2. Layout UI per Halaman

### A. Halaman Publik — Katalog & Sewa (`/`)
1. **Top Navbar:**
   * Kiri: Logo organisasi dinamis (`brand-logo`) + nama sistem.
   * Tengah: `CATALOG`, `ALUR`, `CEK TIKET`, `CP`.
   * Kanan: Tombol *toggle* `LIGHT / DARK`, *drawer* keranjang item (`N`), CTA `AJUKAN`.
2. **Hero Header:**
   * Judul raksasa `CATALOG` (warna `--accent` + *hard shadow*).
   * Ringkasan aturan singkat + *search bar* + *date range picker* (filter ketersediaan).
3. **Filter Bar:**
   * Kategori (`ALL`, `AUDIO`, `VISUAL`, `EVENT`, `SEKRETARIAT`) + tipe (`INTERNAL`, `SEWA`).
4. **Grid Katalog (4 kolom desktop, 2 kolom mobile):**
   * Kartu rasio `3:4` / `4:5` dengan *border* tajam.
   * Badge kecil di pojok atas (`READY`, `DIPINJAM`, `MAINTENANCE`).
   * Footer kartu: nama barang + harga sewa/label internal + aksi cepat (`Detail`, `+ Keranjang`).
5. **Ripped-Paper Footer:**
   * Pembatas sobekan kertas (`--ripped`), logo organisasi, daftar CP per kategori, **slot tautan media sosial organisasi lengkap dengan logo resmi tiap kanal** (Instagram `@himatipolnes`, TikTok, dan kanal lain yang aktif dari `SOCIAL_LINKS`), jam layanan, dan *wordmark* besar organisasi.

### B. Drawer / Modal Keranjang & Form Pengajuan (`/ajukan`)
* Daftar barang terpilih + input jumlah per item.
* Form pemohon: nama, instansi/divisi, nomor WA, tanggal mulai & kembali, jenis (`PEMINJAMAN` | `PENYEWAAN`).
* Upload berkas surat (PDF/JPG/PNG, opsional/wajib sesuai kebijakan).
* Output submit: **Kode Tiket**, ringkasan pengajuan, dan tombol **Hubungi CP via WhatsApp** (`https://wa.me/<no>?text=...` terisi otomatis dengan kode tiket & item).

### C. Halaman Cek Status Tiket (`/tiket`)
* Input Kode Tiket + kontak/nama verifikasi ringan.
* Menampilkan **2 timeline terpisah**:
  1. Status Administrasi Surat (masuk, dicek, revisi, terarsip).
  2. Status Fisik Barang (menunggu ambil, dipinjam, cek balik, selesai).
* Tombol unduh/lihat bukti pengajuan & tautan cepat ke CP.

### D. Dashboard Admin / Staff (`/admin`)
* Tetap memakai token warna & *border* tajam, **tanpa** dekorasi miring/sobekan berlebih agar tabel mudah dipindai.
* **Sidebar / Header Admin:** menampilkan logo organisasi dinamis + nama panel.
* **KPI Cards:** `Surat Perlu Dicek`, `Barang Sedang Keluar`, `Jatuh Tempo Hari Ini`, `Selesai Diarsipkan`.
* **Tabel Transaksi:** filter cepat status surat & barang, *search* kode tiket/pemohon, aksi `Preview Surat`, `Setujui/Revisi`, `Catat Keluar`, `Catat Kembali`.
* **Drawer Detail Transaksi:** preview dokumen, checklist kelengkapan, input kondisi keluar/masuk + foto, catatan admin, dan riwayat audit log.
* **Master Data:** CRUD Barang (`items`), CRUD CP (`contact_persons`), export CSV/rekap LPJ.

## 3. Tata Letak Responsif (Laptop/Desktop & Handphone/Mobile)

Web wajib dirancang **mobile-first** agar nyaman diakses baik dari **laptop/desktop** (terutama admin yang mengecek surat & mengelola arsip) maupun **handphone** (peminjam yang melihat katalog, upload foto surat, atau langsung klik WA CP).

### Breakpoint Referensi
* **Mobile (`< 640px` / default):** fokus 1–2 kolom, navigasi ramah jempol, *touch target* minimal `44px × 44px`.
* **Tablet (`640px – 1023px`):** jembatan layout (grid 3 kolom, form 2 kolom).
* **Desktop / Laptop (`≥ 1024px`):** pengalaman editorial penuh (grid 4 kolom, sidebar admin, tabel penuh, *side drawer*).

### Matriks Adaptasi Layout per Komponen

| Komponen / Halaman | Laptop / Desktop (`≥ 1024px`) | Handphone / Mobile (`< 640px`) |
| :--- | :--- | :--- |
| **Navbar Utama** | Logo + 4 menu tengah + toggle tema + keranjang + tombol `AJUKAN` dalam 1 baris | Logo + toggle tema + keranjang + tombol **menu hamburger** (slide drawer) atau *bottom bar* ringkas |
| **Hero `CATALOG` & Search** | Judul raksasa di kiri, deskripsi + *search bar* + *date range* sejajar di kanan | Tumpuk vertikal (`flex-col`); judul `clamp(2.8rem, 12vw, 4.5rem)` + *search bar* `width: 100%` |
| **Filter Kategori** | Baris horizontal penuh dengan tombol `FILTER` di ujung kanan | *Horizontal scroll* (`overflow-x: auto; white-space: nowrap`) tanpa *scrollbar* tebal + tombol filter membuka *bottom sheet* |
| **Grid Katalog Barang** | **4 kolom** (tablet: 3 kolom), gap `20px–24px`, efek *hover pop-out* aktif | **2 kolom** rapat (`gap: 12px`), teks ringkas agar 2 kartu tetap rapi dalam 1 layar |
| **Keranjang & Detail Barang** | *Side Drawer* meluncur dari kanan (`width: 420px–480px`) | *Bottom Sheet* / layar penuh dari bawah (`height: 85vh–95vh`) dengan tombol aksi *sticky* di bawah |
| **Form Pengajuan (`/ajukan`)** | 2 kolom (ringkasan barang di kanan, form pemohon & upload surat di kiri) | 1 kolom vertikal; *upload* surat mendukung kamera/galeri HP (`accept="image/*,application/pdf"`) |
| **Dashboard Admin (`/admin`)** | **Sidebar kiri tetap** + 4 KPI cards sejajar + **Tabel data penuh** + *side drawer* preview PDF | Sidebar menjadi **drawer toggle**, KPI cards **grid 2×2**, tabel berubah menjadi **stacked card list** (tiap transaksi 1 kartu ringkas) atau *horizontal scroll* dengan kolom `KODE` *sticky* |
| **Footer & Social Links** | Multi-kolom (Logo & info, CP per kategori, `SOCIAL_LINKS` sejajar) | Tumpuk vertikal rapi; `.social-chip` boleh membungkus (`flex-wrap`) atau tampil *grid 2 kolom* |

### Aturan Teknis & Performa Lintas Perangkat
* **Fluid Sizing:** gunakan `clamp()` untuk ukuran judul besar dan `min-h-[100dvh]` (bukan `100vh`) agar tidak terpotong oleh *address bar* browser mobile.
* **Safe Area & Overflow:** hindari `overflow-x` bocor pada `body` (`overflow-x: clip`) akibat efek `rotate` atau *hard shadow* kartu.
* **Touch vs Hover:** bungkus efek *hover pop-out* di dalam `@media (hover: hover) and (pointer: fine)` supaya tidak "nyangkut" saat kartu disentuh di HP.

## 4. Sistem Animasi UI (Comic-Book Motion System)

Seluruh interaksi dirancang terasa seperti **membalik halaman komik, menggeser panel, dan menempel stiker**—cepat, *snappy*, dan tegas (tanpa efek *blur* lambat).

### A. Prinsip & Token Gerak
* **Easing Utama (Comic Snap):** `cubic-bezier(0.22, 1, 0.36, 1)` untuk masuk panel, dan `cubic-bezier(0.34, 1.56, 0.64, 1)` untuk efek *pop* stiker/tombol.
* **Durasi:** mikro-interaksi `140–220ms`, panel/drawer `280–360ms`, *page turn* `380–480ms`.
* **Perspektif:** gunakan `perspective: 1200px` dan `transform-origin` di sisi kiri (layaknya jilid komik) untuk transisi halaman.
* **Aksesibilitas & Admin:** wajib mendukung `@media (prefers-reduced-motion: reduce)` dan menonaktifkan animasi *page-flip* penuh di tabel `/admin` agar proses verifikasi surat tetap cepat.

### B. Pemetaan Animasi per Elemen

| Elemen / Aksi | Gaya Gerak (Comic Metaphor) | Detail Teknis |
| :--- | :--- | :--- |
| **Pindah Halaman (`CATALOG` → `ALUR` → `CEK TIKET`)** | *Page Turn / Flip* lembar komik | Halaman keluar sedikit miring & membalik (`rotateY(-14deg) translateX(-6%)`), halaman baru masuk dari kanan seperti lembar berikutnya (`rotateY(10deg)` → `0deg`) |
| **Card Katalog (Hover & Klik)** | *Pop-out Panel* + *Hard Shadow* | Saat *hover* (desktop): `translate(-3px, -3px)` dengan `--shadow-hard` menebal; saat *click/active*: `translate(2px, 2px)` seperti ditekan |
| **Load Grid Katalog** | *Staggered Panel Reveal* | Kartu muncul berurutan (`stagger 45ms`) dari `opacity: 0; translateY(18px) rotate(-1deg)` ke posisi rata |
| **Drawer Keranjang & Detail Barang** | *Comic Strip Slide-in* | Desktop: meluncur dari kanan; Mobile: *bottom sheet* meluncur dari bawah dengan pantulan halus |
| **Badge / Stiker Status (`READY`, `BARU`, `TERVERIFIKASI`)** | *Stamp / Sticker Slap* | Muncul cepat dengan `scale(1.25) rotate(-6deg)` → `scale(1) rotate(-2deg)` saat status berubah |
| **Toggle `LIGHT / DARK`** | *Wipe / Halftone Curtain* | Transisi diagonal cepat (`clip-path`) antara tema Biru–Putih dan Biru Pekat–Hitam |
| **Filter Kategori** | *Active Tab Snap* | Indikator blok biru meluncur (*shared layout / spring*) antar tab tanpa berkedip |

### C. Snippet CSS Keyframes Referensi
```css
:root {
  --ease-comic: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-pop: cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes comic-page-in {
  0% {
    opacity: 0;
    transform: perspective(1200px) rotateY(10deg) translateX(28px);
    transform-origin: left center;
  }
  100% {
    opacity: 1;
    transform: perspective(1200px) rotateY(0deg) translateX(0);
    transform-origin: left center;
  }
}

@keyframes sticker-slap {
  0% {
    opacity: 0;
    transform: scale(1.28) rotate(-8deg);
  }
  100% {
    opacity: 1;
    transform: scale(1) rotate(-2deg);
  }
}

.comic-card {
  transition: transform 160ms var(--ease-pop), box-shadow 160ms var(--ease-pop);
}
@media (hover: hover) and (pointer: fine) {
  .comic-card:hover {
    transform: translate(-3px, -3px);
    box-shadow: 6px 6px 0 var(--accent-strong);
  }
}
.comic-card:active {
  transform: translate(2px, 2px);
  box-shadow: 1px 1px 0 var(--accent-strong);
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

## 5. Alur Logika Kerja & State Machine

Prinsip utama: **jangan menggabungkan status surat dan status barang ke satu kolom tunggal**, agar selalu jelas apakah surat sudah masuk dan apakah barang sudah kembali.

### Status Administrasi Surat (`status_surat`)
* `BELUM_ADA_SURAT` — pengajuan sewa/form tanpa lampiran (jika diizinkan).
* `MENUNGGU_VERIFIKASI` — berkas sudah diunggah, belum diperiksa admin.
* `PERLU_REVISI` — ada kekurangan/salah format; admin isi catatan revisi.
* `TERVERIFIKASI` — surat valid & siap diarsipkan.
* `DITOLAK` — pengajuan ditolak admin.

### Status Transaksi & Fisik Barang (`status_barang`)
* `DRAFT_PENGAJUAN` — baru masuk, belum mengunci stok permanen.
* `DISETUJUI_MENUNGGU_AMBIL` — stok dikunci untuk rentang tanggal terkait.
* `SEDANG_DIPINJAM` — serah terima dilakukan; kondisi keluar tercatat.
* `MENUNGGU_KONFIRMASI_BALIK` — laporan kembali masuk, menunggu cek fisik admin.
* `SELESAI_DIKEMBALIKAN` — kondisi masuk tercatat; stok dilepas & masuk arsip.
* `TERLAMBAT` — melewati `tgl_selesai` dan belum `SELESAI_DIKEMBALIKAN`.
* `BERMASALAH` — rusak/hilang/kurang kelengkapan; perlu tindak lanjut CP.

### Aturan Logika Penting
1. **Cek Bentrok Stok & Tanggal:**
   * Saat menghitung ketersediaan `item` pada `[tgl_mulai, tgl_selesai]`, jumlah terpakai dihitung dari transaksi yang overlap dan berstatus `DISETUJUI_MENUNGGU_AMBIL`, `SEDANG_DIPINJAM`, `MENUNGGU_KONFIRMASI_BALIK`, atau `TERLAMBAT`.
   * `stok_tersedia = stok_total - qty_terpakai_overlap` (jika `status_operasional == 'maintenance'`, anggap `0`).
2. **Transisi Aman:**
   * Tidak bisa mengubah ke `SEDANG_DIPINJAM` jika `status_surat` masih `PERLU_REVISI` atau `DITOLAK` (kecuali ada *override* eksplisit admin dengan catatan audit).
   * Setiap perubahan status wajib menulis baris baru ke `loan_logs`.
3. **Soft Delete / Arsip:**
   * Jangan hapus permanen transaksi atau dokumen yang sudah terverifikasi agar rekap LPJ tetap utuh.

## 6. Skema Database Referensi (SQL / ERD)

```sql
CREATE TABLE contact_persons (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  nama VARCHAR(120) NOT NULL,
  divisi VARCHAR(120),
  no_wa VARCHAR(25) NOT NULL, -- format internasional tanpa '+', misal 62812xxxx
  kategori_scope VARCHAR(80),
  aktif BOOLEAN DEFAULT TRUE
);

CREATE TABLE items (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  kode VARCHAR(40) UNIQUE NOT NULL,
  nama VARCHAR(160) NOT NULL,
  kategori VARCHAR(80) NOT NULL,
  tipe_layanan ENUM('INTERNAL', 'SEWA', 'KEDUANYA') DEFAULT 'KEDUANYA',
  tarif_sewa DECIMAL(12,2) DEFAULT 0,
  stok_total INT NOT NULL DEFAULT 1,
  status_fisik ENUM('NORMAL', 'MAINTENANCE') DEFAULT 'NORMAL',
  deskripsi TEXT,
  kelengkapan TEXT,
  foto_url VARCHAR(255),
  cp_id BIGINT,
  archived_at TIMESTAMP NULL,
  FOREIGN KEY (cp_id) REFERENCES contact_persons(id)
);

CREATE TABLE loans (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  kode_tiket VARCHAR(40) UNIQUE NOT NULL,
  jenis ENUM('PEMINJAMAN', 'PENYEWAAN') NOT NULL,
  nama_pemohon VARCHAR(150) NOT NULL,
  instansi_divisi VARCHAR(150),
  kontak_wa VARCHAR(25) NOT NULL,
  tgl_mulai DATE NOT NULL,
  tgl_selesai DATE NOT NULL,
  status_surat ENUM(
    'BELUM_ADA_SURAT',
    'MENUNGGU_VERIFIKASI',
    'PERLU_REVISI',
    'TERVERIFIKASI',
    'DITOLAK'
  ) DEFAULT 'MENUNGGU_VERIFIKASI',
  status_barang ENUM(
    'DRAFT_PENGAJUAN',
    'DISETUJUI_MENUNGGU_AMBIL',
    'SEDANG_DIPINJAM',
    'MENUNGGU_KONFIRMASI_BALIK',
    'SELESAI_DIKEMBALIKAN',
    'TERLAMBAT',
    'BERMASALAH'
  ) DEFAULT 'DRAFT_PENGAJUAN',
  catatan_admin TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE loan_items (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  loan_id BIGINT NOT NULL,
  item_id BIGINT NOT NULL,
  qty INT NOT NULL DEFAULT 1,
  kondisi_keluar VARCHAR(255),
  kondisi_masuk VARCHAR(255),
  FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE,
  FOREIGN KEY (item_id) REFERENCES items(id)
);

CREATE TABLE documents (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  loan_id BIGINT NOT NULL,
  tipe_dokumen ENUM('SURAT_MASUK', 'SURAT_BALASAN', 'BA_SERAH_TERIMA', 'BUKTI_KONDISI') NOT NULL,
  file_path VARCHAR(255) NOT NULL,
  status_verifikasi ENUM('PENDING', 'VALID', 'REVISI') DEFAULT 'PENDING',
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE
);

CREATE TABLE loan_logs (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  loan_id BIGINT NOT NULL,
  aksi VARCHAR(100) NOT NULL,
  aktor VARCHAR(120) NOT NULL,
  catatan TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE
);
```

## 7. Checklist Prompt Lanjutan untuk OpenCode
* Bangun *scaffold* proyek (pilih stack sesuai kebutuhan: Next.js/Node + PostgreSQL atau PHP/Laravel + MySQL).
* Pastikan seluruh halaman bersifat **mobile-first & responsif** untuk Laptop/Desktop (`≥ 1024px`) dan Handphone (`< 640px`): grid katalog 4 → 2 kolom, drawer kanan → bottom sheet, tabel admin → stacked card list di mobile, dan *touch target* minimal `44px`.
* Deteksi dan hubungkan file logo organisasi yang ada di folder kerja ke konfigurasi terpusat (Navbar, Footer, Header Admin, dan Favicon) lengkap dengan penyesuaian kontras Light/Dark Mode.
* Tambahkan komponen **Social Links** dinamis dari `SOCIAL_LINKS` (Instagram `@himatipolnes`, TikTok, YouTube, dll.) yang **wajib menampilkan logo/ikon resmi tiap platform** bersanding dengan *handle*-nya pada Footer dan halaman Kontak/CP dengan gaya stiker kotak brutalist.
* Implementasikan endpoint/query pengecekan ketersediaan barang berdasarkan rentang tanggal.
* Buat komponen *theme switcher* `light`/`dark` dengan token CSS dan *halftone/wipe transition*.
* Terapkan `comic-page-in`, `sticker-slap`, dan efek *pop-out* kartu menggunakan CSS keyframes atau Framer Motion.
* Bangun halaman Katalog, Drawer Keranjang, Cek Tiket, dan Dashboard Admin lengkap dengan *audit log*.