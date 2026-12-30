import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { contactPersons, items } from "@/db/schema";
import { apiError, apiOk } from "@/lib/api";
import { getSessionAdmin } from "@/lib/auth";
import {
  deleteItemPhotoByUrl,
  saveItemPhoto,
  UploadError,
} from "@/lib/storage";
import { parseItemFormData } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function isUniqueError(error: unknown): boolean {
  const code = (error as { code?: string })?.code || "";
  if (code === "ER_DUP_ENTRY" || code.includes("ER_DUP_ENTRY")) return true;
  return code.includes("CONSTRAINT") && String(error).includes("UNIQUE");
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);

  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return apiError("ID barang tidak valid.");

  let uploadedUrl: string | null = null;
  try {
    const db = await getDb();
    const existingRows = await db.select().from(items).where(eq(items.id, id)).limit(1);
    const existing = existingRows[0];
    if (!existing) return apiError("Barang tidak ditemukan.", 404);

    const formData = await request.formData();
    const parsed = parseItemFormData(formData);
    if (!parsed.ok) return apiError(parsed.error);
    const data = parsed.data;

    if (data.cpId) {
      const cp = await db
        .select({ id: contactPersons.id })
        .from(contactPersons)
        .where(eq(contactPersons.id, data.cpId))
        .limit(1);
      if (cp.length === 0) return apiError("Contact person yang dipilih tidak ditemukan.");
    }

    const photoField = formData.get("foto");
    const hasNewPhoto = photoField instanceof File && photoField.size > 0;
    const removePhoto = String(formData.get("removePhoto") || "") === "true";
    let nextFotoUrl: string | null = existing.fotoUrl ?? null;
    if (hasNewPhoto) {
      const saved = await saveItemPhoto(photoField);
      uploadedUrl = saved.url;
      nextFotoUrl = saved.url;
    } else if (removePhoto) {
      nextFotoUrl = null;
    }

    try {
      await db
        .update(items)
        .set({
          kode: data.kode,
          nama: data.nama,
          kategori: data.kategori,
          tipeLayanan: data.tipeLayanan,
          tarifSewa: data.tipeLayanan === "INTERNAL" ? 0 : data.tarifSewa,
          stokTotal: data.stokTotal,
          statusFisik: data.statusFisik,
          deskripsi: data.deskripsi || null,
          kelengkapan: data.kelengkapan || null,
          fotoUrl: nextFotoUrl,
          cpId: data.cpId,
        })
        .where(eq(items.id, id));
    } catch (error) {
      if (uploadedUrl) deleteItemPhotoByUrl(uploadedUrl);
      if (isUniqueError(error)) {
        return apiError(`Kode barang "${data.kode}" sudah dipakai. Gunakan kode lain.`, 409);
      }
      throw error;
    }

    if (existing.fotoUrl && existing.fotoUrl !== nextFotoUrl) {
      deleteItemPhotoByUrl(existing.fotoUrl);
    }
    return apiOk({ id, message: `Barang ${data.nama} berhasil diperbarui.` });
  } catch (error) {
    if (uploadedUrl) deleteItemPhotoByUrl(uploadedUrl);
    if (error instanceof UploadError) return apiError(error.message, 400);
    console.error("[admin:items:PATCH]", error);
    return apiError("Gagal memperbarui barang. Coba lagi.", 500);
  }
}

/** Arsipkan barang (soft delete) — riwayat transaksi tetap utuh. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return apiError("ID barang tidak valid.");

  try {
    const db = await getDb();
    const existingRows = await db
      .select({ id: items.id, nama: items.nama })
      .from(items)
      .where(eq(items.id, id))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return apiError("Barang tidak ditemukan.", 404);
    await db.update(items).set({ archivedAt: new Date() }).where(eq(items.id, id));
    return apiOk({ id, message: `${existing.nama} diarsipkan dari katalog.` });
  } catch (error) {
    console.error("[admin:items:DELETE]", error);
    return apiError("Gagal mengarsipkan barang.", 500);
  }
}

/** Pulihkan barang dari arsip. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return apiError("ID barang tidak valid.");

  try {
    const db = await getDb();
    const existingRows = await db
      .select({ id: items.id, nama: items.nama })
      .from(items)
      .where(eq(items.id, id))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return apiError("Barang tidak ditemukan.", 404);
    await db.update(items).set({ archivedAt: null }).where(eq(items.id, id));
    return apiOk({ id, message: `${existing.nama} dikembalikan ke katalog.` });
  } catch (error) {
    console.error("[admin:items:POST restore]", error);
    return apiError("Gagal memulihkan barang.", 500);
  }
}
