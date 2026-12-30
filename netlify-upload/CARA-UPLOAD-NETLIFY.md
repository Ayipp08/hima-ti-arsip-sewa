# Cara Upload ke Netlify

Isi folder ini:

- `hima-ti-arsip-sewa-netlify.zip` — arsip sumber project (tanpa `node_modules`, `.next`, database lokal, dan berkas unggahan) yang sudah berisi `netlify.toml`.

## Peringatan penting: Netlify Drop tidak bisa dipakai untuk zip ini

Netlify Drop hanya menerima **situs statis** (zip/folder yang di dalamnya langsung ada `index.html`).
Project ini adalah aplikasi **Next.js + server + SQLite**, jadi zip sumber di atas tidak akan jalan
kalau di-drag-and-drop ke Netlify Drop (akan muncul *"File index.html tidak ditemukan di folder utama"* / `site-not-found`).

## Cara yang bisa dipakai

1. **Lewat GitHub (disarankan untuk Netlify)**
   - Ekstrak zip ke folder repo, lalu push ke GitHub (repo: `Ayipp08/hima-ti-arsip-sewa`).
   - Di Netlify: **Add new site → Import an existing project** → pilih repo tersebut.
   - Netlify membaca `netlify.toml` (build: `npm run db:seed && npm run build`, publish `.next`, plugin `@netlify/plugin-nextjs`, env `HIMATI_EPHEMERAL=1`).
   - Setiap push ke branch `main` akan memicu build & deploy otomatis.

2. **Lewat Netlify CLI**
   ```powershell
   # ekstrak zip ke satu folder, lalu di folder itu:
   npm install
   npm run db:seed
   npx netlify-cli deploy --build --prod
   ```

## Mode ephemeral di Netlify (demo)

Netlify Functions hanya bisa menulis ke `/tmp` dan isinya sementara. Karena itu aplikasi otomatis
mendeteksi runtime serverless (`HIMATI_EPHEMERAL=1` di `netlify.toml` / env Lambda) dan:

- Menyimpan SQLite di `/tmp/himati/data/app.db` (migrasi + seed otomatis saat cold start).
- Menyimpan unggahan (foto barang, surat, QRIS) di `/tmp/himati/storage/`.
- Memakai QRIS resmi dari salinan base64 tertanam bila `public/assets` tidak ikut ter-bundle.
- Memakai cookie sesi admin stateless (HMAC) agar login tetap jalan antar instance.

Dengan mode ini situs Netlify (mis. `https://himatipolnes.netlify.app`) bisa dibuka untuk **demo/pratinjau**.

## Batasan Netlify untuk aplikasi ini

- Data di `/tmp` **tidak persisten dan tidak dibagi antar instance Functions**: pengajuan, pembayaran,
  perubahan admin, dan unggahan bisa hilang saat function dibuat ulang (cold start/redeploy) atau
  tidak terlihat di instance lain. Jangan dipakai untuk data produksi.
- Environment variables yang disarankan di Netlify (Site configuration → Environment variables):
  `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, dan `AUTH_SECRET` (string acak panjang).
- Untuk pemakaian nyata (data pengajuan, pembayaran, arsip surat tersimpan), gunakan hosting Node.js
  dengan disk persisten (VPS, Render/Railway dengan volume, dsb.) — lihat bagian **Catatan Deployment**
  di `README.md`. Jangan pakai data/QRIS contoh untuk transaksi sungguhan; ganti password admin default.
