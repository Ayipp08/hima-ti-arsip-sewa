# Cara Deploy ke Netlify (versi MySQL online)

> **Penting**: aplikasi sudah dimigrasi dari SQLite ke **MySQL**. Netlify tidak bisa
> mengakses MySQL yang berjalan di `127.0.0.1` (localhost kamu). Agar web Netlify
> memakai versi terbaru (sistem login umum, tema ikut-sistem, footer tanpa "Masuk
> Admin"), kamu **wajib menyediakan MySQL yang bisa diakses dari internet**
> (host online), lalu isi env `DB_*` di dashboard Netlify.

Isi folder ini:

- `CARA-UPLOAD-NETLIFY.md` — panduan ini.
- `hima-ti-arsip-sewa-netlify.zip` — arsip sumber (tanpa `node_modules`, `.next`, env, unggahan).

---

## 1. Sediakan MySQL online

Netlify butuh endpoint MySQL yang dapat dijangkau dari luar. Pilihan gratis/praktis:

| Layanan | Keterangan |
| --- | --- |
| **Aiven for MySQL (free plan)** | Gratis, URL host + user + password + CA cert. Bisa digunakan curah ke desktop atau Netlify. |
| **Railway / Render** | MySQL dengan endpoint publik + volume persisten. Tapi sasarannya host node, bukan Netlify. |
| **VPS / cPanel** | MySQL di VPS/hosting you dengan host publik + port terbuka. |

Catatan penting: pastikan database MySQL online **sudah dibuat** dan **skema sudah di-import**:

1. Ambil isi `database/skema-mysql-hima-ti.sql`.
2. Import ke database online (via phpMyAdmin / MySQL CLI / GUI).
3. Catat nilai: host, port, user, password, nama_database.

## 2. Isi environment variables di Netlify

Di **Site configuration → Environment variables**, buat variabel berikut:

| Variabel | Contoh | Keterangan |
| --- | --- | --- |
| `DB_HOST` | `mysql-example-aiven.a.aivencloud.com` | Host MySQL online. |
| `DB_PORT` | `16137` | Port MySQL online. |
| `DB_USER` | `avnadmin` | User MySQL online. |
| `DB_PASSWORD` | `****************` | Sandi MySQL online. |
| `DB_NAME` | `himati_hima_ti` | Nama database (harus sudah dibuat). |
| `ADMIN_EMAIL` | `admin@domain.com` | Email akun admin. |
| `ADMIN_PASSWORD` | `password-kuat` | Sandi akun admin (dipakai saat seed). |
| `ADMIN_NAME` | `Admin Rumah Tangga` | Nama admin (opsional). |
| `COOKIE_SECURE` | `true` | Wajib `true` karena Netlify HTTPS. |
| `AUTH_SECRET` | string acak panjang | Dipakai sesi stateless bila relevan. |

Jangan pernah menaruh sandi asli di source/`.env.example` — hanya di dashboard Netlify.

## 3. Build & deploy

`netlify.toml` kini hanya `npm run build` (bukan `db:seed && build`), karena seed MySQL
di-build hanya akan gagal (tidak ada koneksi DB saat build / data online akan di-seed manual).

Opsi deploy:

**a) Lewat GitHub (disarankan)**
1. Pastikan repo `Ayipp08/hima-ti-arsip-sewa` sudah berisi commit terbaru (termasuk `netlify.toml` baru).
2. Netlify: **Add new site → Import an existing project** → pilih repo.
3. Set env di Langkah 2 ke dashboard.
4. Setiap push `main` memicu build & deploy.

**b) Lewat Netlify CLI**
```powershell
npm install
npm run build
npx netlify-cli deploy --build --prod
```

## 4. Seed database (sekali saja, dari komputer kamu)

Setel env `DB_*` + `ADMIN_EMAIL`/`ADMIN_PASSWORD` mengarah ke **MySQL online**, lalu:

```powershell
npm run db:seed
```

Seed hanya mengisi bila tabel data masih kosong (tidak menimpa data produksi) dan
membuat/verifikasi akun admin. Tanpa `ADMIN_EMAIL`/`ADMIN_PASSWORD`, seed melewati bagian admin.

---

## Batasan Netlify yang perlu diketahui

- **Unggahan (foto barang, surat, QRIS)**: Netlify Functions portable hanya bisa menulis
  ke `/tmp` dan isinya hilang saat instance dibuat ulang (cold start/redeploy) serta tidak
  dibagi antar instance. Untuk unggahan + arsip surat yang persisten, gunakan host Node.js
  dengan disk persisten (VPS, Render/Railway dengan volume). Unggahan **bukan** disimpan di MySQL.
- **Data MySQL online persisten & tersinkron** (pengajuan, pembayaran, akun, konten) —
  ini yang membuat login & riwayat tiket berfungsi lintas instance.

## Referensi

- Skema DB: `database/skema-mysql-hima-ti.sql`
- Contoh env: `.env.example`
- Detil deploy di `README.md` → bagian **Catatan Deployment**.
