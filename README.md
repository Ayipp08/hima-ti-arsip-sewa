# Arsip Surat, Peminjaman & Katalog Penyewaan Barang — HIMA TI POLNES

Aplikasi web untuk **Departemen Rumah Tangga HIMA TI POLNES**: katalog penyewaan/peminjaman barang, pengajuan surat masuk, pelacakan status tiket (administrasi surat dan fisik barang dilacak terpisah), panel admin, serta rekap/ekspor CSV.

Dokumen kebutuhan lengkap ada di [`spesifikasi_web_katalog_sewa_arsip_peminjaman.md`](./spesifikasi_web_katalog_sewa_arsip_peminjaman.md).

---

## Fitur Utama

### Publik
> **Pemisahan jalur:** Katalog (`/katalog`), `/ajukan`, dan `/tiket` di situs ini khusus **PENYEWAAN**. **Peminjaman internal** (gratis) **tidak** melalui katalog/keranjang, melainkan lewat formulir native **`/pinjam`**: pilih barang `INTERNAL`/`KEDUANYA`, **unggah surat wajib di web**, lalu bawa **surat fisik asli** ke Sekretariat HIMA TI POLNES saat pengambilan barang. Dua tautan eksternal di `EXTERNAL_LINKS` (`src/config/brand.ts`) — **Form Peminjaman Barang** (`https://forms.gle/3bnP2o1G5zdN4RFq7`) dan **Rekap Surat Masuk** (`https://tinyurl.com/RekapSuratHIMATI`) — tetap tersedia sebagai jalur manual di `/pinjam`, `/alur`, footer, keranjang kosong, dan `/ajukan`.

- **Navigasi multi-halaman (toolbar):** setiap bagian punya halaman terpisah dan hanya diakses lewat toolbar/navbar (8 item: **Beranda, Berita, Agenda, Katalog, Peminjaman, Alur, Cek Tiket, CP**) — tidak ada lagi section yang di-scroll dalam satu homepage. `/` hanya berisi hero + panel sorotan (agenda terdekat & kabar terbaru); Berita di `/berita`, Agenda di `/agenda`, Katalog di `/katalog`, Alur di `/alur`, dan CP di `/cp`. Di layar mobile semua tujuan tersedia di menu hamburger (drawer); item aktif ditandai `aria-current="page"` dan garis aksen.
- **Berita & Agenda:** `/berita` menampilkan berita unggulan + grid berita lain (drawer baca lengkap); `/agenda` menampilkan kartu acara mendatang dengan poster, badge tanggal, hitung mundur H-n, waktu & lokasi, tautan pendaftaran, dan drawer detail. Konten dikelola admin di `/admin/berita`.
- **Katalog penyewaan (`/katalog`)** dengan pencarian, filter kategori (Audio, Visual, Event, Sekretariat), filter ketersediaan, rentang tanggal penggunaan, ketersediaan *real-time* per tanggal, keranjang, dan detail barang. Barang bertipe `INTERNAL` (khusus internal, mis. SEK-001..004) **tidak ditampilkan** di katalog publik; barang `SEWA` dan `KEDUANYA` tampil dengan tarif sewa per hari.
- **Foto barang** tampil di katalog. Barang tanpa foto memakai cover grafis (bukan stok foto palsu). Foto asli diunggah dari panel admin.
- **Formulir `/ajukan` (khusus penyewaan)**: data pemohon, jadwal, ringkasan keranjang multi-barang (tiap barang punya jumlah/qty sendiri) + estimasi biaya (tarif × jumlah × hari inklusif), **tanpa pilihan jenis pengajuan** (selalu `PENYEWAAN`), **surat opsional** (jenis surat masuk hanya wajib bila berkas/foto dilampirkan; unggah berkas dan/atau **hingga 5 foto isi surat**), **metode pembayaran wajib** (**Transfer/QRIS** atau **Tunai (Cash)**; dibayar setelah barang dikembalikan), lalu tiket terbit (`DRT-TAHUN-XXXX`) beserta tautan WhatsApp ke CP. Bila keranjang lama masih berisi barang `INTERNAL`, formulir menampilkan peringatan dan mengarahkan ke Form Peminjaman.
- **Formulir `/pinjam` (peminjaman internal, gratis):** pilih barang `INTERNAL` + `KEDUANYA`, atur tanggal mulai/selesai, pilih jenis surat (`PEMINJAMAN` default atau `UNDANGAN`), lalu **unggah surat wajib** (berkas PDF/JPG/PNG maks. 8 MB atau hingga 5 foto isi surat JPG/PNG). Setelah terkirim tiket terbit (tanpa tagihan pembayaran) dan pemohon diarahkan membawa **surat fisik asli** ke Sekretariat HIMA TI POLNES saat pengambilan barang. Google Form + Rekap Surat Masuk tetap tersedia sebagai jalur manual.
- **`/tiket`**: cek status dengan kode tiket + nama pemohon/no. WhatsApp; dua timeline terpisah (surat & barang) + timeline pembayaran, unggah **surat perbaikan** (berkas atau foto isi surat), lapor pengembalian, cetak bukti pengajuan. Untuk penyewaan: ringkasan biaya sewa, status pembayaran, dan **layar pembayaran QRIS** (tampil setelah barang dikembalikan) dengan tombol **"Saya sudah bayar"** serta pembaruan otomatis saat admin mengonfirmasi LUNAS.
- **Dual theme** Light (biru cerah + putih) dan Dark (biru pekat + hitam), mengikuti preferensi sistem atau pilihan manual; responsif mobile-first dengan target sentuh ≥ 44px dan dukungan `prefers-reduced-motion`.
- **Opsi login pengelola:** tombol ikon **Masuk Admin** di header (kanan, 44×44px, `aria-label="Masuk Admin"`), tombol **Masuk Admin** di footer drawer menu mobile, serta tautan **Masuk Admin** di footer — semuanya menuju `/admin/login`. Halaman login tetap tidak menampilkan kredensial.
- **Tipografi judul multi-baris:** `.display` berada di `@layer components` sehingga utility `leading-*` Tailwind berlaku; judul Anton di mobile memakai jarak antarbaris 1.04–1.12 agar tidak bertabrakan (`.page-title` 0.94, `.section-title` 1).
- **Footer & kontak CP** dengan tautan media sosial resmi (Instagram & TikTok aktif) dan tombol WhatsApp CP. Navigasi halaman hanya lewat toolbar/drawer; footer memuat identitas, CP, tautan eksternal (Google Form/Rekap), jam layanan, dan tautan **Masuk Admin** menuju `/admin/login`.

### Admin (`/admin`)
- **Dashboard** KPI (surat perlu dicek, barang sedang keluar, jatuh tempo hari ini, selesai diarsipkan) + daftar transaksi dengan filter status surat, status barang, dan **status pembayaran** (`BELUM_BAYAR` / `MENUNGGU_KONFIRMASI` / `LUNAS`), kolom/badge pembayaran (nominal · metode), serta shortcut ke menu **Surat Masuk**.
- **Surat Masuk** (`/admin/surat`): daftar seluruh dokumen surat (`SURAT_MASUK` + `FOTO_ISI_SURAT`) dari semua pengajuan, diurutkan dari unggahan terbaru. KPI sekaligus filter cepat (`ALL` / `PENDING` / `VALID` / `REVISI`), filter cari (kode tiket, pemohon, instansi), jenis surat (`UNDANGAN` / `PEMINJAMAN`), status surat, dan jenis berkas. Tombol **Lacak** membuka drawer detail transaksi untuk verifikasi, tombol **Buka** membuka berkas asli di tab baru. Tabel di desktop, kartu di mobile.
- **Pembayaran** (`/admin/pembayaran`): ringkasan tagihan penyewaan (belum dibayar / menunggu konfirmasi / lunas), **pengaturan QRIS merchant** — mode **QRIS Dinamis** (tempel payload QRIS statis, validasi TLV + CRC16 langsung, sistem membuat QR berisi nominal tiap tagihan) atau **Gambar QRIS Statis** (unggah PNG/JPG maks. 2 MB) — nama merchant, catatan pembayaran, pratinjau QR, dan peringatan bila QRIS masih data contoh (demo).
- **Detail transaksi**: verifikasi surat (setujui / minta revisi / tolak), catat serah terima barang (kondisi + checklist kelengkapan + foto opsional), catat pengembalian (baik & lengkap / bermasalah; untuk penyewaan tunai tersedia centang **"Uang tunai Rp … sudah diterima"**), selesaikan transaksi bermasalah, **panel Pembayaran** (catat/ubah metode, konfirmasi LUNAS, tolak klaim bayar dengan catatan), pratinjau surat & foto, audit log, tautan WhatsApp pemohon.
- **Barang**: CRUD barang, unggah/ganti/hapus foto, arsipkan & pulihkan, filter AKTIF/ARSIP/SEMUA, status fisik NORMAL/MAINTENANCE, pemilihan CP per barang.
- **Berita & Acara** (`/admin/berita`): CRUD konten `BERITA` dan `EVENT` (judul, kategori, ringkasan, konten, poster/pamflet opsional JPG/PNG/WebP maks. 5 MB yang dikonversi ke WebP, tanggal, waktu, lokasi, tautan pendaftaran, draf/terbit). Berita terbit tampil di `/berita`; acara mendatang tampil di `/agenda` dan panel sorotan Beranda, sedangkan acara yang tanggal selesainya sudah lewat otomatis disembunyikan dari `/agenda`.
- **Contact Person**: CRUD CP dengan cakupan kategori (`AUDIO`, `VISUAL`, `EVENT`, `SEKRETARIAT`, `UMUM`), peringatan bila nomor WA masih placeholder, tolak hapus CP yang masih dipakai barang.
- **Rekap & CSV**: filter rentang tanggal mulai dan status barang, ringkasan angka (transaksi, unit barang, tagihan sewa, sudah lunas), tabel dengan kolom biaya sewa & pembayaran, unduh CSV (`;` delimiter + BOM UTF-8) termasuk kolom jumlah tagihan, metode, status pembayaran, dan tanggal dibayar untuk arsip LPJ.

---

## Tech Stack

- [Next.js 16](https://nextjs.org) (App Router, Route Handlers, Turbopack) + React 19 + TypeScript
- Tailwind CSS v4 + CSS kustom (`src/app/globals.css`)
- SQLite (`better-sqlite3`) + Drizzle ORM — skema & migrasi otomatis di `src/db`
- `sharp` untuk konversi foto barang ke WebP
- `qrcode` untuk merender QRIS dinamis menjadi PNG di server
- Motion untuk animasi halaman publik (admin tanpa flip/rotasi)
- `lucide-react`, `react-icons` (ikon media sosial resmi), `zod`
- Vitest untuk unit test

---

## Prasyarat

- **Node.js 20.9+** (disarankan versi LTS terbaru; proyek ini dikembangkan dengan Node 26)
- **npm**
- Windows, Linux, atau macOS. `better-sqlite3` dan `sharp` memakai berkas native (biasanya tersedia sebagai prebuilt; bila tidak, perlu build tools).

---

## Menjalankan Lokal

```bash
# 1. Install dependency
npm install

# 2. Siapkan environment (opsional, ada nilai default)
#    Windows PowerShell: Copy-Item .env.example .env
cp .env.example .env

# 3. Siapkan database + data contoh (idempoten)
npm run db:seed

# 4. Jalankan mode pengembangan
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Panel admin: [http://localhost:3000/admin](http://localhost:3000/admin).

> Database otomatis dibuat, dimigrasi, dan diisi data awal saat pertama kali diakses, jadi `npm run db:seed` sebenarnya opsional. Skrip itu berguna untuk menyiapkan DB secara eksplisit sebelum build/start.

### Mode Produksi

```bash
npm run build
npm run start
```

### Akun Admin

Akun admin **tidak** punya nilai default lagi. Tetapkan lewat environment `ADMIN_EMAIL` dan `ADMIN_PASSWORD` **sebelum** menjalankan `npm run db:seed` pertama kali:

| Variabel | Keterangan |
| --- | --- |
| `ADMIN_EMAIL` | Email akun admin awal (wajib). |
| `ADMIN_PASSWORD` | Kata sandi akun admin awal (wajib, min. 8 karakter). |
| `ADMIN_NAME` | Nama admin yang tampil di audit log (opsional). |

Fed ke database saat `db:seed`. Jika variabel tidak diset, seed **melewati** pembuatan admin dan mencetak peringatan. Kredensial admin asli **tidak** ditampilkan di halaman login; petunjuk akun demo bersifat opsional lewat `NEXT_PUBLIC_SHOW_DEMO_HINT=true` + `NEXT_PUBLIC_DEMO_EMAIL` + `NEXT_PUBLIC_DEMO_PASSWORD` (default nonaktif).

---

## Environment Variables

Lihat [`.env.example`](./.env.example).

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `DB_HOST` | `127.0.0.1` | Host server MySQL. |
| `DB_PORT` | `3306` | Port MySQL. |
| `DB_USER` | `root` | User MySQL. |
| `DB_PASSWORD` | _(kosong)_ | Sandi MySQL. |
| `DB_NAME` | `himati_hima_ti` | Nama database MySQL. |
| `ADMIN_EMAIL` | _(wajib)_ | Email akun admin awal. |
| `ADMIN_PASSWORD` | _(wajib)_ | Kata sandi akun admin awal. |
| `ADMIN_NAME` | `Admin Rumah Tangga` | Nama admin yang tampil di audit log. |
| `COOKIE_SECURE` | `false` | Set `true` bila aplikasi diakses lewat HTTPS. |
| `NEXT_PUBLIC_BRAND_LOGO_PATH` | `/assets/logo-himati.png` | Path logo organisasi. |
| `NEXT_PUBLIC_SHOW_DEMO_HINT` | `false` | Tampilkan petunjuk akun demo di halaman login (hanya bila `NEXT_PUBLIC_DEMO_EMAIL` & `NEXT_PUBLIC_DEMO_PASSWORD` diisi). |
| `NEXT_PUBLIC_DEMO_EMAIL` | _(kosong)_ | Email contoh untuk petunjuk akun demo (opsional). |
| `NEXT_PUBLIC_DEMO_PASSWORD` | _(kosong)_ | Sandi contoh untuk petunjuk akun demo (opsional). |

---

## Scripts npm

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan Next.js. |
| `npm run build` | Build produksi. |
| `npm run start` | Menjalankan hasil build produksi. |
| `npm run lint` | ESLint. |
| `npm run typecheck` | Pemeriksaan tipe TypeScript (`tsc --noEmit`). |
| `npm test` | Unit test Vitest (`src/**/*.test.ts`). |
| `npm run db:seed` | Membuat/memigrasi DB, admin, CP, barang, transaksi, dan dokumen contoh. |

---

## Halaman

| Route | Akses | Keterangan |
| --- | --- | --- |
| `/` | Publik | **Beranda**: hero + panel sorotan (agenda terdekat, kabar terbaru, statistik singkat) dan tautan ke halaman lain. |
| `/berita` | Publik | Berita unggulan + daftar berita terbaru (drawer baca). |
| `/agenda` | Publik | Agenda acara mendatang (poster, hitung mundur, detail, pendaftaran). |
| `/katalog` | Publik | Katalog penyewaan: pencarian, filter, rentang tanggal, ketersediaan, keranjang. |
| `/pinjam` | Publik | Formulir peminjaman internal (gratis) dengan unggah surat wajib. |
| `/alur` | Publik | Alur pengajuan & penjelasan dua jalur status (surat dan barang). |
| `/cp` | Publik | Contact person per kategori, media sosial, jam layanan, dan lokasi. |
| `/ajukan` | Publik | Formulir pengajuan **penyewaan** dari keranjang (surat opsional, metode pembayaran wajib). |
| `/tiket` | Publik | Cek tiket, timeline surat & barang, revisi surat, lapor kembali, pembayaran QRIS, cetak. |
| `/admin/login` | Publik | Login admin. |
| `/admin` | Admin | Dashboard & daftar transaksi. |
| `/admin/surat` | Admin | Surat Masuk: daftar, filter, lacak, dan buka berkas surat/foto isi surat. |
| `/admin/pembayaran` | Admin | Ringkasan tagihan sewa, pengaturan QRIS merchant, pratinjau QR. |
| `/admin/barang` | Admin | Kelola katalog barang & foto. |
| `/admin/berita` | Admin | Kelola Berita & Acara (CRUD + unggah poster/pamflet). |
| `/admin/cp` | Admin | Kelola Contact Person. |
| `/admin/rekap` | Admin | Rekap transaksi & unduh CSV. |

Halaman admin dilindungi cookie sesi `himati_session` (httpOnly, tersimpan di tabel `sessions`).

---

## Alur Status (State Machine)

Status surat dan status barang **tidak pernah digabung**. Aturan transisi ada di `src/lib/state-machine.ts`.

### Status surat (`statusSurat`)
`BELUM_ADA_SURAT` → `MENUNGGU_VERIFIKASI` → `TERVERIFIKASI` / `PERLU_REVISI` / `DITOLAK`

- Pengajuan dengan surat/berkas atau foto isi surat masuk ke `MENUNGGU_VERIFIKASI`; pengajuan **PENYEWAAN** yang dikirim tanpa surat (surat opsional) masuk ke `BELUM_ADA_SURAT` (label UI "TANPA SURAT") dan tetap bisa disetujui admin. Pengajuan **PEMINJAMAN** tidak bisa dikirim tanpa surat (ditolak validasi klien & server `422`).
- Admin dapat **Minta Revisi** (wajib catatan) → `PERLU_REVISI`. Pemohon mengunggah perbaikan lewat `/tiket` → kembali `MENUNGGU_VERIFIKASI` dan catatan revisi lama dibersihkan.
- **Setujui** menandai surat & dokumen terkait `TERVERIFIKASI/VALID`; **Tolak** mengakhiri pengajuan.

### Status barang (`statusBarang`)
`DRAFT_PENGAJUAN` → `DISETUJUI_MENUNGGU_AMBIL` → `SEDANG_DIPINJAM` → `MENUNGGU_KONFIRMASI_BALIK` → `SELESAI_DIKEMBALIKAN`

Status lain: `TERLAMBAT` (otomatis bila melewati tanggal selesai) dan `BERMASALAH` (pengembalian tidak lengkap/rusak; dapat diselesaikan admin ke `SELESAI_DIKEMBALIKAN`).

- Stok **tidak** dikunci saat pengajuan dibuat. Stok dikunci saat admin menyetujui (sistem mengecek ulang ketersediaan dan menolak bila bentrok).
- Status pengunci stok: `DISETUJUI_MENUNGGU_AMBIL`, `SEDANG_DIPINJAM`, `MENUNGGU_KONFIRMASI_BALIK`, `TERLAMBAT`.
- Pemohon dapat melapor kembali dari `/tiket` (`SEDANG_DIPINJAM`/`TERLAMBAT` → `MENUNGGU_KONFIRMASI_BALIK`); admin lalu mencatat hasil pengecekan fisik.
- Ketersediaan dihitung dari rentang tanggal inklusif (zona waktu WITA) dan bisa dicek lewat `GET /api/availability?start=YYYY-MM-DD&end=YYYY-MM-DD` (maks. 90 hari).

---

## Surat Masuk & Foto Isi Surat

- **Jenis surat masuk** (`documents.jenis_surat`) hanya dua:
  - `UNDANGAN` — Surat Undangan
  - `PEMINJAMAN` — Surat Peminjaman
- Jenis surat **wajib dipilih** bila pengajuan/revisi melampirkan surat (validasi klien dan server `422`). Untuk `PENYEWAAN` tanpa surat, `jenisSurat` boleh `null`.
- **Catatan pemisahan jalur:** formulir publik `/ajukan` **hanya membuat `PENYEWAAN`**; peminjaman internal diajukan lewat formulir native `/pinjam` (mengirim `PEMINJAMAN` ke `POST /api/loans`: wajib surat + `jenisSurat`, tanpa `metodePembayaran`; Google Form + Rekap Surat Masuk tetap jadi jalur manual). Backend `POST /api/loans` dan validasi menerima `PEMINJAMAN` maupun `PENYEWAAN`; seed memuat 4 transaksi `PEMINJAMAN`.
- **Aturan lampiran (fungsi `requiresLetter(jenis)` di `src/lib/validation.ts`):**
  - `PENYEWAAN` — **tidak wajib surat**. Surat boleh dilampirkan (berkas dan/atau foto isi surat) bila ada; tanpa surat pun pengajuan diterima (`BELUM_ADA_SURAT`, label "TANPA SURAT").
  - `PEMINJAMAN` — **wajib surat**: minimal satu berkas (`surat`) **atau** minimal satu foto isi surat (`fotoIsi`), dan `jenisSurat` wajib dipilih. Tanpa itu ditolak di klien dan server `422` dengan pesan *"Peminjaman wajib melampirkan surat..."*.
- **Berkas surat** (`surat`): PDF, JPG, atau PNG; maksimal **8 MB** per berkas. Format dideteksi dari isi berkas, bukan ekstensi.
- **Foto isi surat** (`fotoIsi`, field multipart berulang): hanya gambar JPG/PNG, maksimal **5 foto** per pengajuan/revisi, masing-masing maksimal **8 MB**. Disimpan sebagai dokumen bertipe `FOTO_ISI_SURAT` dan ditampilkan di detail admin.
- Saat unggahan gagal di tengah proses, berkas yang sudah tersimpan langsung dibersihkan.

---

## Pembayaran Penyewaan (Transfer/QRIS & Tunai)

Aturan pure ada di `src/lib/payment.ts` (dipakai server & klien) dan utilitas QRIS TLV/CRC16 ada di `src/lib/qris.ts`.

### Info pembayaran resmi (metode Transfer/QRIS)

Satu sumber data di `src/config/brand.ts` → `PAYMENT_INFO` (dipakai di `/tiket`, `/ajukan`, `/admin/pembayaran`, dan panel Pembayaran admin):

| Kanal | Detail |
| --- | --- |
| **Transfer bank (TF)** | **Bank Mandiri** · No. Rekening **`1480026059579`** · a.n. **SITI FATONAH** |
| **QRIS resmi** | Merchant **HIMA TI, Konter** · NMID **`ID1026591366947`** (A01) — gambar `public/assets/qris-himati.jpg` |
| **Konfirmasi pembayaran** | WhatsApp **+62 838-1341-6348** (`wa.me/6283813416348`) — tombol konfirmasi otomatis mengisi kode tiket, nama pemohon, dan nominal tagihan |

- Di `/tiket` (metode TRANSFER, belum LUNAS): setelah pengembalian tercatat tampil **QRIS resmi** + blok **Transfer Bank Mandiri** (nomor rekening + tombol salin) + tombol **Konfirmasi Pembayaran via WhatsApp**; blok rekening tetap tampil sebelum pengembalian sebagai persiapan.
- Di `/ajukan`: langkah 03 (Metode pembayaran) dan layar sukses setelah tiket terbit menampilkan rekening Bank Mandiri, QRIS resmi (gambar + NMID), dan tombol konfirmasi WhatsApp yang sudah terisi kode tiket.
- Di `/admin/pembayaran`: panel **Info Pembayaran TF** merangkum bank, nomor rekening, a.n., nomor WhatsApp konfirmasi, dan QRIS resmi sebagai acuan pengecekan mutasi; panel Pembayaran pada drawer transaksi admin juga menampilkan referensi yang sama.

- **Hanya `PENYEWAAN`** yang memiliki tagihan; `PEMINJAMAN` gratis. Nominal tagihan (`payments.jumlah`) dibekukan saat pengajuan dibuat: **tarif × qty × jumlah hari inklusif**.
- **Metode wajib dipilih saat pengajuan**: `TRANSFER` (Transfer/QRIS) atau `CASH` (Tunai (Cash)). Di formulir `/ajukan`, `TRANSFER` terpilih otomatis sehingga metode selalu terisi; bila payload dikirim tanpa metode, server menolak `400` dengan pesan *"Penyewaan wajib memilih metode pembayaran: Transfer/QRIS atau Tunai (Cash)."*.
- **Pembayaran selalu dilakukan setelah barang dikembalikan** (`isPaymentUnlocked`): status barang `SELESAI_DIKEMBALIKAN` atau `BERMASALAH` **dan** waktu pengembalian (`dikembalikanPada`) tercatat. Sebelum itu layar pembayaran berstatus terkunci.
- **Status pembayaran** (`payments.status`): `BELUM_BAYAR` → `MENUNGGU_KONFIRMASI` → `LUNAS`.
  - **Transfer/QRIS**: setelah pengembalian tercatat, `/tiket` menampilkan **QRIS resmi "HIMA TI, Konter"** (mode gambar statis — pemohon memasukkan nominal tagihan sendiri) beserta **rekening Bank Mandiri a.n. SITI FATONAH**, catatan pembayaran, dan tombol **Konfirmasi Pembayaran via WhatsApp +62 838-1341-6348**. Pemohon menekan **"Saya sudah bayar"** → `MENUNGGU_KONFIRMASI`, layar mem-polling otomatis. Admin mengecek mutasi lalu **Konfirmasi LUNAS** (atau **Tolak klaim** dengan catatan → kembali `BELUM_BAYAR`).
  - **Tunai (Cash)**: dibayar bersamaan saat pengembalian. Admin mencentang **"Uang tunai Rp … sudah diterima"** pada panel pengembalian → pembayaran langsung `LUNAS` dan tercatat di log. Bila belum diterima, tagihan tetap `BELUM_BAYAR` dan admin dapat menandai lunas dari panel Pembayaran di drawer transaksi.
- **Ganti metode**: pemohon hanya dapat mengganti metode saat `BELUM_BAYAR` (dari `/tiket`); admin dapat mengganti metode selama belum `LUNAS` (status direset ke `BELUM_BAYAR`).
- **QRIS merchant** diatur di `/admin/pembayaran` (tabel `settings`):
  - `DYNAMIC` — tempel payload QRIS statis merchant (diawali `000201`, tag CRC `6304`); server memvalidasi TLV + CRC16-CCITT, menyisipkan nominal pada tag `54`, menghitung ulang CRC, lalu merender QR PNG via `qrcode`.
  - `IMAGE` — unggah gambar/screenshot QRIS statis (PNG/JPG, maks. 2 MB) ke `storage/uploads/qris/`; pemohon memasukkan nominal sendiri. **Seed kini memakai mode ini** dengan QRIS resmi "HIMA TI, Konter" (`qris_image=qris-himati.jpg`, `qris_demo=0`): `ensureOfficialQrisSettings()` di `src/db/seed.ts` menyalin `public/assets/qris-himati.jpg` ke `storage/uploads/qris/` dan mengganti konfigurasi demo lama (`qris_demo=1`) tanpa menimpa QRIS yang sudah diatur admin (`qris_demo=0`). Bila file di folder unggahan hilang, `resolveQrisImagePath()` memakai aset bawaan di `public/assets/` sebagai fallback.
  - QR hanya dibuat/ditampilkan bila `jenis=PENYEWAAN`, `metode=TRANSFER`, status belum `LUNAS`, dan pembayaran sudah terbuka.
  - Catatan QRIS bawaan (`DEFAULT_QRIS_NOTE`) sudah memuat QRIS resmi, rekening Bank Mandiri, dan nomor WhatsApp konfirmasi. Bila admin mengganti QRIS lewat `/admin/pembayaran`, peringatan "QRIS contoh (demo)" tidak muncul lagi selama `qris_demo=0`.
- Log audit transaksi memakai track `PEMBAYARAN` (dibuat, klaim bayar, LUNAS, tolak klaim, ganti metode, tunai diterima) dan tampil di timeline `/tiket` serta drawer admin.

---

## Kontak CP, Media Sosial & Logo

- **Contact Person** dikelola dari `/admin/cp`. Data awal berisi **2 CP** dengan cakupan `UMUM`:
  - **Ayip** — `+62 812-6848-7626` (`6281268487626`), menangani barang Audio & Visual.
  - **Dika** — `+62 896-4495-6677` (`6289644956677`), menangani barang Event & Sekretariat.
  - Masing-masing terhubung ke 8 barang contoh. Tombol WhatsApp di halaman publik memakai CP barang terkait atau CP pertama yang aktif. Panel admin tetap menampilkan peringatan bila nomor placeholder lama (`6281200000001`–`6281200000002`) dipakai kembali.
- **Media sosial** diatur terpusat di `src/config/brand.ts` (`SOCIAL_LINKS`): Instagram `@himatipolnes` dan TikTok `@HIMATIPOLNES` aktif; YouTube dan Email/Website nonaktif. Ikon memakai `react-icons` resmi platform.
- **Logo** memakai `public/assets/logo-himati.png` (satu-satunya logo resmi yang dipakai). Logo selalu ditampilkan dalam bingkai (border) dengan `object-fit: contain` agar rasio asli tidak gepeng/pecah; di dark mode bingkai memakai border biru terang. Bila file logo tidak ditemukan, tampil fallback wordmark `HIMA TI`.

---

## Upload & Penyimpanan Berkas

| Jenis | Lokasi | Akses URL | Aturan |
| --- | --- | --- | --- |
| Foto barang | `storage/uploads/items/` | `/api/media/items/[fileName]` (publik) | JPG/PNG/WebP, maks. 5 MB, auto-rotate, di-resize maks. 1600px, dikonversi ke WebP. |
| Dokumen surat & foto isi | `storage/uploads/docs/` | `/api/media/docs/[id]` (hanya admin) | PDF/JPG/PNG, maks. 8 MB per berkas; foto isi maks. 5 berkas. |
| Poster/pamflet berita & acara | `storage/uploads/posters/` | `/api/media/posters/[fileName]` (publik) | JPG/PNG/WebP, maks. 5 MB, di-resize maks. 1600×2000 & dikonversi ke WebP (poster seed PNG disimpan apa adanya). |
| Gambar QRIS statis | `storage/uploads/qris/` (fallback: `public/assets/qris-himati.jpg`) | `/api/tickets/qris-image?kode=&verifikasi=` (pemohon terverifikasi) & `/api/media/qris` (admin) | PNG/JPG, maks. 2 MB. |

- Foto barang baru dapat diunggah lewat **Edit barang** di `/admin/barang`; setelah disimpan, foto langsung tampil di katalog.
- Gambar QRIS diunggah lewat **Admin → Pembayaran** (mode Gambar QRIS Statis). QRIS resmi bawaan ada di `public/assets/qris-himati.jpg` (juga tampil publik di `/assets/qris-himati.jpg` untuk pratinjau di `/ajukan`).
- Folder `data/`, `storage/uploads/`, dan `.env` sudah masuk `.gitignore`. **Backup** `data/app.db` dan folder `storage/` secara bersamaan.

---

## Ringkasan API

Semua respons JSON memakai bentuk `{ ok: true, ... }` atau `{ ok: false, error }`. Endpoint admin membutuhkan sesi login (cookie `himati_session`).

### Publik
| Method & Path | Keterangan |
| --- | --- |
| `GET /api/availability?start=&end=` | Ketersediaan barang per rentang tanggal (maks. 90 hari). |
| `POST /api/loans` | Buat pengajuan. `multipart/form-data`: `payload` (JSON: `jenis`, `namaPemohon`, `instansiDivisi`, `kontakWa`, `tglMulai`, `tglSelesai`, `jenisSurat`, `metodePembayaran` — wajib untuk `PENYEWAAN`: `TRANSFER`/`CASH`, `items[{itemId, qty}]`), `surat` (wajib untuk `PEMINJAMAN` bila tanpa `fotoIsi`; opsional untuk `PENYEWAAN`), `fotoIsi` (opsional, berulang, maks. 5; wajib untuk `PEMINJAMAN` bila tanpa `surat`). `PEMINJAMAN` tanpa surat ditolak `422`; `PENYEWAAN` tanpa metode pembayaran ditolak `400`. |
| `GET /api/tickets?kode=&verifikasi=` | Cek tiket; `verifikasi` = nama pemohon atau nomor WhatsApp. Menyertakan `payment` (status, nominal, metode) dan `qris` hanya saat QRIS boleh tampil (`PENYEWAAN` + `TRANSFER` + belum `LUNAS` + sudah dikembalikan). |
| `POST /api/tickets/revision` | Unggah revisi. `multipart/form-data`: `kode`, `verifikasi`, `jenisSurat`, `surat` dan/atau `fotoIsi` (berulang). |
| `POST /api/tickets/return` | Lapor pengembalian. JSON `{ kode, verifikasi }`. |
| `POST /api/tickets/payment` | Aksi pembayaran pemohon. JSON `{ kode, verifikasi, action }`: `claim_paid` ("Saya sudah bayar" → `MENUNGGU_KONFIRMASI`) atau `set_method` (+ `metode`: `TRANSFER`/`CASH`, hanya saat `BELUM_BAYAR`). |
| `GET /api/tickets/qris-image?kode=&verifikasi=` | Ambil gambar QRIS statis untuk pemohon terverifikasi (mode Gambar). |
| `GET /api/media/items/[fileName]` | Ambil foto barang (publik). |
| `GET /api/media/posters/[fileName]` | Ambil poster/pamflet berita & acara (publik). |
| `GET /api/media/docs/[id]` | Ambil dokumen surat/foto isi (admin). |

### Auth
| Method & Path | Keterangan |
| --- | --- |
| `POST /api/auth/login` | JSON `{ email, password }`; menyetel cookie sesi. |
| `POST /api/auth/logout` | Mengakhiri sesi. |

### Admin
| Method & Path | Keterangan |
| --- | --- |
| `POST /api/admin/items` | Tambah barang. `multipart/form-data`: `kode`, `nama`, `kategori`, `tipeLayanan`, `tarifSewa`, `stokTotal`, `statusFisik`, `cpId`, `deskripsi`, `kelengkapan`, `foto` (opsional). |
| `PATCH /api/admin/items/[id]` | Perbarui barang (field sama + `removePhoto=true` untuk menghapus foto). |
| `DELETE /api/admin/items/[id]` | Arsipkan barang dari katalog. |
| `POST /api/admin/items/[id]` | Pulihkan barang dari arsip. |
| `POST /api/admin/cp` | Tambah CP. JSON `{ nama, divisi, noWa, kategoriScope, aktif }`. |
| `PATCH /api/admin/cp/[id]` | Perbarui CP. |
| `DELETE /api/admin/cp/[id]` | Hapus CP (ditolak `409` bila masih dipakai barang). |
| `POST /api/admin/loans/[id]/action` | JSON `{ action: "approve" \| "revision" \| "reject" \| "resolve", note }`. |
| `POST /api/admin/loans/[id]/pickup` | Catat serah terima. `multipart/form-data`: `conditions` (JSON per item), `checklist` (JSON array), `note`, `photos` (opsional, berulang), `override`, `overrideNote`. |
| `POST /api/admin/loans/[id]/return` | Catat pengembalian. `multipart/form-data`: `outcome` (`SELESAI_DIKEMBALIKAN`/`BERMASALAH`), `conditions`, `checklist`, `note`, `photos` (opsional), `terimaTunai=true` (penyewaan tunai: uang sudah diterima → pembayaran langsung `LUNAS`). |
| `POST /api/admin/loans/[id]/payment` | Aksi pembayaran admin. JSON `{ action, note?, metode? }`: `confirm` (konfirmasi LUNAS), `reject` (tolak klaim, `note` wajib ≥ 3 karakter), `set_method` (ganti metode selama belum LUNAS → reset `BELUM_BAYAR`). Pembayaran tunai dicatat lewat `terimaTunai=true` pada endpoint pengembalian. |
| `POST /api/admin/settings/qris` | Simpan pengaturan QRIS. `multipart/form-data`: `mode` (`DYNAMIC`/`IMAGE`), `merchant`, `note`, `payload` (wajib & valid untuk `DYNAMIC`), `image` (PNG/JPG maks. 2 MB, untuk `IMAGE`). |
| `GET /api/media/qris` | Ambil gambar QRIS statis tersimpan (admin). |
| `GET /api/admin/posts` / `POST /api/admin/posts` | Daftar & buat konten Berita/Acara (`multipart/form-data`: `jenis` `BERITA`/`EVENT`, `judul`, `kategori`, `ringkasan`, `konten`, `tanggalMulai`, `tanggalSelesai`, `waktu`, `lokasi`, `tautanPendaftaran`, `penulis`, `published`, `poster` opsional). |
| `PATCH /api/admin/posts/[id]` / `DELETE /api/admin/posts/[id]` | Perbarui (termasuk ganti poster atau `removePoster=true`) / hapus konten beserta berkas posternya. |
| `GET /api/admin/export/loans?from=&to=&status=` | Ekspor rekap CSV (`;` + BOM UTF-8). Filter tanggal berdasarkan `tglMulai`; `status` = `ALL` atau status barang. Kolom pembayaran: Jumlah Tagihan (Rp), Metode Pembayaran, Status Pembayaran, Dibayar Pada. |

---

## Struktur Folder

```text
.
├─ data/                         # SQLite (app.db) — dibuat otomatis, di-gitignore
├─ public/assets/logo-himati.png # Logo resmi HIMA TI POLNES
├─ referensi/                    # Gambar referensi visual (tidak dipakai runtime)
├─ spesifikasi_web_katalog_sewa_arsip_peminjaman.md
├─ src/
│  ├─ app/
│  │  ├─ (public)/               # /, /berita, /agenda, /katalog, /pinjam, /alur, /cp, /ajukan, /tiket (Navbar, Footer, transisi)
│  │  ├─ admin/                  # login, dashboard, surat, pembayaran, barang, cp, rekap
│  │  ├─ api/                    # Route handlers publik & admin
│  │  ├─ globals.css             # Token tema, komponen, animasi, print, reduced motion
│  │  ├─ layout.tsx              # Font, metadata, ThemeProvider, CartProvider
│  │  └─ not-found.tsx           # Halaman 404
│  ├─ components/
│  │  ├─ public/                 # Navbar, Footer, CatalogExperience, AjukanForm, TicketLookup, dll.
│  │  ├─ admin/                  # AdminShell, AdminDashboard, AdminLetters, AdminPaymentSettings, AdminItems, AdminContacts, AdminRekap, drawer & panel aksi
│  │  ├─ brand/                  # BrandLogo
│  │  ├─ providers/              # ThemeProvider, CartProvider
│  │  └─ ui/                     # Drawer, ThemeToggle, PageTransition, RippleEdge, dll.
│  ├─ config/brand.ts            # Identitas, logo, SOCIAL_LINKS, EXTERNAL_LINKS (Form Peminjaman & Rekap Surat Masuk)
│  ├─ db/                        # schema, migrate, seed, koneksi SQLite
│  └─ lib/                       # constants, queries, state-machine, payment, qris, settings, storage, validation, utils, checklist, dll.
├─ storage/uploads/{items,docs,posters,qris}/ # Berkas unggahan — di-gitignore
└─ vitest.config.mts
```

---

## Testing & Pemeriksaan

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Unit test saat ini mencakup validasi form (pengajuan multi-barang dengan qty, aturan surat `requiresLetter` — peminjaman wajib `jenisSurat`, penyewaan opsional —, metode pembayaran wajib untuk penyewaan, `jenisSuratMasukSchema`, pengaturan QRIS, CP, form barang), state machine, checklist kelengkapan, aturan pembayaran (`src/lib/payment.test.ts`: tagihan, kunci pembayaran setelah pengembalian, klaim/konfirmasi/tolak, ganti metode), utilitas QRIS TLV & CRC16 (`src/lib/qris.test.ts`), utilitas tanggal/biaya/WhatsApp, dan helper tiket.

Checklist manual yang sudah diverifikasi di browser:

- Navigasi multi-halaman: navbar desktop 8 item muat rapi di 1280/1366/1440/1536/1920px tanpa tumpang tindih; setiap rute (`/`, `/berita`, `/agenda`, `/katalog`, `/pinjam`, `/alur`, `/tiket`, `/cp`) dapat dituju dari toolbar, menandai item aktif, dan memuat satu `h1`; Beranda hanya berisi hero (tanpa section berita/agenda/katalog); drawer mobile berisi 8 tautan; tidak ada tautan `/#...` tersisa.
- `/berita` & `/agenda`: 4 berita (3 poster + 1 fallback grafis) dan 3 acara mendatang dengan poster termuat, drawer detail buka/tutup; `/katalog` menampilkan 12 barang sewa (tanpa kode `SEK-xxx`), filter & keranjang berfungsi; `/alur` 5 langkah + panel dua jalur status; `/cp` kartu CP + WhatsApp; `/pinjam` formulir + unggah surat; `/ajukan` & `/tiket` tetap berfungsi.
- `/admin/berita`: daftar 7 konten seed, filter Semua/Berita/Acara, tambah berita + poster (pratinjau blob), edit & hapus poster (fallback grafis), hapus konten; berita/acara baru langsung tampil di `/berita`, `/agenda`, dan panel sorotan Beranda.
- Tema gelap & terang, tampilan mobile ±390px (2 kolom) & desktop 1440px (4 kolom), tanpa overflow horizontal.
- Alur penuh: tambah keranjang multi-barang (qty per barang) → `/ajukan` → tiket terbit → verifikasi → serah terima → pengembalian → selesai diarsipkan.
- `/ajukan` aturan surat: PENYEWAAN tanpa surat berhasil (`BELUM_ADA_SURAT` / "TANPA SURAT") dan bisa disetujui admin; PEMINJAMAN tanpa surat ditolak (klien & server `422`); PEMINJAMAN multi-barang + surat berhasil (`MENUNGGU_VERIFIKASI`).
- Revisi surat dari `/tiket` (jenis surat ter-prefill, unggah foto isi tanpa berkas utama) → status kembali `MENUNGGU_VERIFIKASI` dan catatan revisi lama hilang.
- `/admin/surat` mobile 390px & desktop 1440px: KPI filter, filter cari/jenis/status/jenis berkas, tombol **Lacak** (drawer + aksi verifikasi), tombol **Buka** (`/api/media/docs/[id]`), tanpa overflow horizontal, target sentuh ≥ 44px.
- Upload foto barang di admin → tampil di katalog dan disajikan `image/webp`.
- CRUD CP (termasuk `409` saat CP masih dipakai), arsip/pulihkan barang, rekap + unduh CSV, halaman 404.
- `/admin/pembayaran`: ringkasan tagihan, panel **Info Pembayaran TF** (Bank Mandiri, 1480026059579, SITI FATONAH, WA +62 838-1341-6348, QRIS HIMA TI, Konter), simpan mode QRIS Dinamis (validasi payload + pratinjau QR) & mode Gambar (unggah PNG), status QRIS resmi (tanpa peringatan demo pada seed baru).
- Alur pembayaran penyewaan: `/tiket` terkunci sebelum barang dikembalikan (blok rekening TF sudah tampil untuk persiapan) → QRIS resmi "HIMA TI, Konter" + rekening Bank Mandiri + tombol konfirmasi WhatsApp tampil di layar tunggu (tiket seed `DRT-2026-0008`, Rp 275.000) → "Saya sudah bayar" (`MENUNGGU_KONFIRMASI`, polling) → admin "Konfirmasi LUNAS" → `/tiket` otomatis `LUNAS`; tolak klaim dengan catatan; ganti metode; tunai diterima saat pengembalian → langsung `LUNAS`; filter status pembayaran di dashboard; kolom pembayaran di rekap & CSV.

---

## Catatan Deployment

- Jalankan sebagai proses Node.js biasa (`npm run build` lalu `npm run start`), bukan static export/edge, karena memakai `better-sqlite3`, `sharp`, dan filesystem.
- **Netlify**: folder `netlify-upload/` berisi `hima-ti-arsip-sewa-netlify.zip` (sumber bersih + `netlify.toml` dengan `@netlify/plugin-nextjs`) dan panduan singkat. Netlify Drop **tidak** bisa menjalankan proyek ini karena butuh build Next.js dan server, bukan sekadar berkas statis — deploy harus lewat GitHub (**Import an existing project**) atau Netlify CLI.
  - **Mode serverless/ephemeral (otomatis di Netlify Functions)**: karena folder proyek Netlify Functions read-only, `src/lib/runtime-env.ts` mendeteksi runtime serverless (`AWS_LAMBDA_FUNCTION_NAME`/`LAMBDA_TASK_ROOT`/`NETLIFY=true` atau env `HIMATI_EPHEMERAL=1`) lalu mengarahkan SQLite ke `/tmp/himati/data/app.db` dan unggahan ke `/tmp/himati/storage/`. Database dimigrasi + di-seed otomatis saat cold start (termasuk QRIS resmi dari salinan base64 di `src/lib/qris-image-data.ts` bila aset publik tidak ter-bundle), dan sesi admin memakai cookie bertanda tangan HMAC (`AUTH_SECRET`/`ADMIN_PASSWORD`) agar tidak bergantung pada tabel `sessions` di `/tmp`. Dengan begitu situs Netlify bisa dibuka untuk **demo/pratinjau**.
  - **Batasan Netlify**: data di `/tmp` **tidak persisten dan tidak dibagi antar instance Functions** — pengajuan/pembayaran/perubahan admin bisa hilang saat cold start/redeploy atau tidak terlihat di instance lain, dan unggahan foto/surat ikut hilang. Untuk penggunaan nyata dengan database & unggahan, pakai host Node.js dengan disk persisten (VPS, Render/Railway dengan volume, dsb.). Di Netlify, set env `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, dan `AUTH_SECRET` (nilai acak panjang) lewat Site configuration → Environment variables.
- Di balik reverse proxy HTTPS, set `COOKIE_SECURE=true` dan naikkan batas ukuran body (mis. Nginx `client_max_body_size 50m`) agar unggahan 5 foto × 8 MB tidak ditolak proxy.
- Pastikan direktori `data/` dan `storage/uploads/` dapat ditulis dan ikut dipersistenkan/di-backup.
- Dibangun untuk **MySQL permanen** (Laragon / host online / VPS dengan disk persisten). Konfigurasi lewat `DB_*` (`src/db/index.ts`).
- Sebelum publikasi: pastikan `ADMIN_EMAIL`/`ADMIN_PASSWORD` sudah diset (tidak ada default di source), periksa kembali rekening/QRIS/nomor WhatsApp konfirmasi di `PAYMENT_INFO` (`src/config/brand.ts`) dan nomor WhatsApp kedua CP di menu **Contact Person**, serta unggah foto asli barang lewat panel admin.
- Pembayaran bersifat **verifikasi manual** oleh admin (tidak ada webhook payment gateway): pemohon transfer ke Bank Mandiri / scan QRIS lalu konfirmasi via WhatsApp dan menandai sudah bayar; admin mengecek mutasi rekening/QRIS/tunai lalu mengonfirmasi LUNAS.

---

## Batasan & Data Placeholder Saat Ini

- Foto barang asli belum tersedia → barang tanpa foto memakai cover grafis; unggah lewat **Admin → Barang → Edit**.
- YouTube dan Email/Website sengaja nonaktif sampai akun/tautannya tersedia.
- **QRIS di data seed sudah QRIS resmi "HIMA TI, Konter"** (NMID `ID1026591366947`, mode gambar statis dari `public/assets/qris-himati.jpg`) dan informasi transfer Bank Mandiri a.n. SITI FATONAH (`1480026059579`) + konfirmasi WhatsApp `+62 838-1341-6348` sudah terpasang di `/tiket`, `/ajukan`, dan `/admin/pembayaran`. Karena QRIS statis, pemohon wajib memasukkan nominal tagihan secara manual di aplikasi pembayaran. Bila QRIS berganti, unggah gambar/payload baru lewat `/admin/pembayaran`.
- Basis data contoh (`npm run db:seed`) berisi 16 barang, **8 transaksi** dengan berbagai status (termasuk `0005` & `0007` peminjaman multi-barang, `0006` penyewaan tanpa surat, serta `0008` penyewaan selesai dikembalikan dengan tagihan QRIS Rp 275.000 yang siap diuji di `/tiket`), **6 dokumen** surat (2 `PENDING`, 3 `VALID`, 1 `REVISI`), **4 tagihan pembayaran** (`0001`, `0003`, `0006`, `0008` — semua `BELUM_BAYAR`), 2 CP (Ayip & Dika), serta **7 konten** Berita & Acara (4 berita + 3 acara mendatang dengan 6 poster PNG 1080×1350).
