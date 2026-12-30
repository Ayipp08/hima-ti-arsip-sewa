import fs from "node:fs";
import path from "node:path";
import { PAYMENT_INFO } from "@/config/brand";
import { OFFICIAL_QRIS_JPG_BASE64 } from "./qris-image-data";
import { ephemeralRoot, storageRootDir } from "./runtime-env";

/**
 * Aset QRIS resmi "HIMA TI, Konter" (NMID ID1026591366947) yang dibundel di
 * `public/assets/qris-himati.jpg`.
 * - Seed menyalin aset ini ke folder unggahan QRIS (`storage/uploads/qris/`
 *   atau `/tmp/himati/...` di runtime serverless) agar konsisten dengan unggahan
 *   admin (tabel settings: qris_mode=IMAGE, qris_image=qris-himati.jpg).
 * - Modul ini sengaja tidak memakai `server-only`/sharp supaya aman dipanggil
 *   dari CLI seed (`tsx src/db/seed-cli.ts`) maupun runtime Next.js.
 * - Bila berkas publik tidak ikut ter-bundle (mis. Netlify Functions), gambar
 *   diambil dari salinan base64 tertanam (`qris-image-data.ts`).
 */
export function officialQrisAssetPath(): string {
  return path.join(process.cwd(), "public", "assets", PAYMENT_INFO.qris.fileName);
}

export function qrisStorageDir(): string {
  return path.join(storageRootDir(), "uploads", "qris");
}

/** Isi biner QRIS resmi: dari public/assets bila ada, atau decode salinan base64. */
export function officialQrisBuffer(): Buffer {
  const source = officialQrisAssetPath();
  if (fs.existsSync(source)) return fs.readFileSync(source);
  return Buffer.from(OFFICIAL_QRIS_JPG_BASE64, "base64");
}

/**
 * Memastikan gambar QRIS resmi tersedia sebagai berkas nyata di folder unggahan
 * QRIS dan mengembalikan true. Idempoten: tidak menimpa berkas yang sudah ada.
 */
export function ensureOfficialQrisAsset(): boolean {
  const targetDir = qrisStorageDir();
  fs.mkdirSync(targetDir, { recursive: true });
  const target = path.join(targetDir, PAYMENT_INFO.qris.fileName);
  if (!fs.existsSync(target)) {
    const source = officialQrisAssetPath();
    if (fs.existsSync(source)) {
      fs.copyFileSync(source, target);
    } else {
      fs.writeFileSync(target, officialQrisBuffer());
    }
  }
  return true;
}

/**
 * Path berkas QRIS resmi untuk fallback tampilan (mis. folder unggahan QRIS
 * belum terisi): pakai public/assets bila ada; jika tidak (serverless), tulis
 * salinan dari base64 ke folder sementara.
 */
export function officialQrisFallbackPath(): string | null {
  const source = officialQrisAssetPath();
  if (fs.existsSync(source)) return source;
  try {
    const dir = path.join(ephemeralRoot(), "assets");
    fs.mkdirSync(dir, { recursive: true });
    const target = path.join(dir, PAYMENT_INFO.qris.fileName);
    if (!fs.existsSync(target)) fs.writeFileSync(target, officialQrisBuffer());
    return target;
  } catch {
    return null;
  }
}
