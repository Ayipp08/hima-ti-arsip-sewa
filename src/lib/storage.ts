import "server-only";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp, { type Metadata } from "sharp";
import { PAYMENT_INFO } from "@/config/brand";
import { officialQrisFallbackPath } from "./qris-asset";
import { storageRootDir } from "./runtime-env";

// Di runtime serverless (Netlify Functions) storage diarahkan ke /tmp yang bisa
// ditulis; di host biasa tetap folder `storage/` proyek (persisten).
export const STORAGE_ROOT = storageRootDir();
export const STORAGE_ITEMS_DIR = path.join(STORAGE_ROOT, "uploads", "items");
export const STORAGE_DOCS_DIR = path.join(STORAGE_ROOT, "uploads", "docs");
export const STORAGE_QRIS_DIR = path.join(STORAGE_ROOT, "uploads", "qris");
export const STORAGE_POSTERS_DIR = path.join(STORAGE_ROOT, "uploads", "posters");

export const MAX_ITEM_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_DOCUMENT_BYTES = 8 * 1024 * 1024;
export const MAX_QRIS_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_POSTER_BYTES = 5 * 1024 * 1024;

export class UploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadError";
  }
}

export function ensureUploadDirs(): void {
  fs.mkdirSync(STORAGE_ITEMS_DIR, { recursive: true });
  fs.mkdirSync(STORAGE_DOCS_DIR, { recursive: true });
  fs.mkdirSync(STORAGE_QRIS_DIR, { recursive: true });
  fs.mkdirSync(STORAGE_POSTERS_DIR, { recursive: true });
}

function isSafeFileName(name: string): boolean {
  return /^[a-zA-Z0-9._-]+$/.test(name) && path.basename(name) === name;
}

export function itemPhotoUrl(fileName: string): string {
  return `/api/media/items/${fileName}`;
}

export function fileNameFromItemPhotoUrl(url: string): string | null {
  const prefix = "/api/media/items/";
  if (!url.startsWith(prefix)) return null;
  const name = url.slice(prefix.length);
  return isSafeFileName(name) ? name : null;
}

/**
 * Menyimpan foto barang: validasi gambar asli via sharp, auto-rotate,
 * perkecil hingga 1600px, lalu konversi ke WebP.
 */
export async function saveItemPhoto(file: File): Promise<{ url: string; fileName: string }> {
  if (!file || file.size === 0) throw new UploadError("Pilih file foto terlebih dahulu.");
  if (file.size > MAX_ITEM_PHOTO_BYTES) {
    throw new UploadError("Ukuran foto maksimal 5 MB.");
  }
  if (file.type && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new UploadError("Format foto harus JPG, PNG, atau WebP.");
  }

  ensureUploadDirs();
  const input = Buffer.from(await file.arrayBuffer());
  let metadata: Metadata;
  try {
    metadata = await sharp(input, { failOn: "error" }).metadata();
  } catch {
    throw new UploadError("File tidak dikenali sebagai gambar yang valid.");
  }
  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) {
    throw new UploadError("Format foto harus JPG, PNG, atau WebP.");
  }

  const fileName = `item-${randomUUID()}.webp`;
  const outputPath = path.join(STORAGE_ITEMS_DIR, fileName);
  try {
    await sharp(input, { failOn: "error" })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toFile(outputPath);
  } catch {
    throw new UploadError("Foto gagal diproses. Coba gunakan file lain.");
  }
  return { url: itemPhotoUrl(fileName), fileName };
}

export function deleteItemPhotoByUrl(url: string | null | undefined): void {
  if (!url) return;
  const fileName = fileNameFromItemPhotoUrl(url);
  if (!fileName) return;
  const target = path.join(STORAGE_ITEMS_DIR, fileName);
  try {
    if (fs.existsSync(target)) fs.unlinkSync(target);
  } catch {
    // Penggantian foto tetap berjalan walau file lama gagal dihapus.
  }
}

export function resolveItemPhotoPath(fileName: string): string | null {
  if (!isSafeFileName(fileName)) return null;
  const target = path.join(STORAGE_ITEMS_DIR, fileName);
  if (!fs.existsSync(target)) return null;
  return target;
}

export interface SavedDocument {
  filePath: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

function detectDocumentType(buffer: Buffer): { ext: string; mimeType: string } | null {
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return { ext: "pdf", mimeType: "application/pdf" };
  }
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { ext: "jpg", mimeType: "image/jpeg" };
  }
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return { ext: "png", mimeType: "image/png" };
  }
  return null;
}

export async function saveDocumentFile(
  file: File,
  options?: { prefix?: string; originalName?: string },
): Promise<SavedDocument> {
  if (!file || file.size === 0) throw new UploadError("File dokumen kosong.");
  if (file.size > MAX_DOCUMENT_BYTES) throw new UploadError("Ukuran dokumen maksimal 8 MB.");

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectDocumentType(buffer);
  if (!detected) {
    throw new UploadError("Dokumen harus berformat PDF, JPG, atau PNG.");
  }
  ensureUploadDirs();
  const fileName = `${options?.prefix ?? "doc"}-${randomUUID()}.${detected.ext}`;
  fs.writeFileSync(path.join(STORAGE_DOCS_DIR, fileName), buffer);
  return {
    filePath: fileName,
    originalName: (options?.originalName || file.name || "dokumen").slice(0, 180),
    mimeType: detected.mimeType,
    sizeBytes: file.size,
  };
}

export async function saveDocumentFiles(
  files: File[],
  options?: { prefix?: string },
): Promise<SavedDocument[]> {
  const saved: SavedDocument[] = [];
  for (const file of files) {
    if (!file || file.size === 0) continue;
    saved.push(await saveDocumentFile(file, options));
  }
  return saved;
}

export function resolveDocumentPath(fileName: string): string | null {
  if (!isSafeFileName(fileName)) return null;
  const target = path.join(STORAGE_DOCS_DIR, fileName);
  if (!fs.existsSync(target)) return null;
  return target;
}

export function deleteDocumentFile(fileName: string): void {
  if (!isSafeFileName(fileName)) return;
  const target = path.join(STORAGE_DOCS_DIR, fileName);
  try {
    if (fs.existsSync(target)) fs.unlinkSync(target);
  } catch {
    // abaikan
  }
}

export function mimeTypeFromFileName(fileName: string, fallback?: string | null): string {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return fallback || "application/octet-stream";
}

/* ---------- Poster / pamflet berita & acara ---------- */

export function posterUrl(fileName: string): string {
  return `/api/media/posters/${fileName}`;
}

/**
 * Menyimpan poster/pamflet (berita atau acara): validasi gambar asli via sharp,
 * auto-rotate, perkecil hingga 1600x2000 (rasio dipertahankan, tanpa crop),
 * lalu konversi ke WebP agar ringan dimuat di homepage.
 */
export async function savePoster(file: File): Promise<{ fileName: string; url: string }> {
  if (!file || file.size === 0) throw new UploadError("Pilih file poster/pamflet terlebih dahulu.");
  if (file.size > MAX_POSTER_BYTES) {
    throw new UploadError("Ukuran poster maksimal 5 MB.");
  }
  if (file.type && !["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) {
    throw new UploadError("Format poster harus JPG, PNG, atau WebP.");
  }

  ensureUploadDirs();
  const input = Buffer.from(await file.arrayBuffer());
  let metadata: Metadata;
  try {
    metadata = await sharp(input, { failOn: "error" }).metadata();
  } catch {
    throw new UploadError("File tidak dikenali sebagai gambar yang valid.");
  }
  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) {
    throw new UploadError("Format poster harus JPG, PNG, atau WebP.");
  }

  const fileName = `poster-${randomUUID()}.webp`;
  const outputPath = path.join(STORAGE_POSTERS_DIR, fileName);
  try {
    await sharp(input, { failOn: "error" })
      .rotate()
      .resize({ width: 1600, height: 2000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86 })
      .toFile(outputPath);
  } catch {
    throw new UploadError("Poster gagal diproses. Coba gunakan file lain.");
  }
  return { fileName, url: posterUrl(fileName) };
}

export function deletePosterFile(fileName: string | null | undefined): void {
  if (!fileName || !isSafeFileName(fileName)) return;
  const target = path.join(STORAGE_POSTERS_DIR, fileName);
  try {
    if (fs.existsSync(target)) fs.unlinkSync(target);
  } catch {
    // Penggantian/penghapusan konten tetap berjalan walau file lama gagal dihapus.
  }
}

export function resolvePosterPath(fileName: string): string | null {
  if (!isSafeFileName(fileName)) return null;
  const target = path.join(STORAGE_POSTERS_DIR, fileName);
  if (!fs.existsSync(target)) return null;
  return target;
}

/* ---------- Gambar QRIS merchant (statis) ---------- */

export async function saveQrisImage(file: File): Promise<{ fileName: string; mimeType: string }> {
  if (!file || file.size === 0) throw new UploadError("Pilih gambar QRIS terlebih dahulu.");
  if (file.size > MAX_QRIS_IMAGE_BYTES) throw new UploadError("Ukuran gambar QRIS maksimal 2 MB.");
  if (file.type && !["image/png", "image/jpeg", "image/jpg"].includes(file.type)) {
    throw new UploadError("Format gambar QRIS harus PNG atau JPG.");
  }
  const input = Buffer.from(await file.arrayBuffer());
  let metadata: Metadata;
  try {
    metadata = await sharp(input, { failOn: "error" }).metadata();
  } catch {
    throw new UploadError("File tidak dikenali sebagai gambar yang valid.");
  }
  if (!metadata.format || !["png", "jpeg"].includes(metadata.format)) {
    throw new UploadError("Format gambar QRIS harus PNG atau JPG.");
  }
  if ((metadata.width ?? 0) > 4000 || (metadata.height ?? 0) > 4000) {
    throw new UploadError("Dimensi gambar QRIS maksimal 4000 x 4000 piksel.");
  }
  fs.mkdirSync(STORAGE_QRIS_DIR, { recursive: true });
  const ext = metadata.format === "png" ? "png" : "jpg";
  const fileName = `qris-${randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(STORAGE_QRIS_DIR, fileName), input);
  return { fileName, mimeType: metadata.format === "png" ? "image/png" : "image/jpeg" };
}

export function resolveQrisImagePath(fileName: string): string | null {
  if (!isSafeFileName(fileName)) return null;
  const target = path.join(STORAGE_QRIS_DIR, fileName);
  if (fs.existsSync(target)) return target;
  // Fallback aset QRIS resmi bawaan (public/assets atau salinan base64 di /tmp):
  // tetap tampil walau folder unggahan belum terisi, mis. setelah reset data,
  // seed di lingkungan baru, atau runtime serverless yang read-only.
  if (fileName === PAYMENT_INFO.qris.fileName) {
    return officialQrisFallbackPath();
  }
  return null;
}

export function deleteQrisImage(fileName: string | null | undefined): void {
  if (!fileName || !isSafeFileName(fileName)) return;
  const target = path.join(STORAGE_QRIS_DIR, fileName);
  try {
    if (fs.existsSync(target)) fs.unlinkSync(target);
  } catch {
    // abaikan
  }
}
