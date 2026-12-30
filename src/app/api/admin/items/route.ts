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

function isUniqueError(error: unknown): boolean {
  const code = (error as { code?: string })?.code || "";
  if (code === "ER_DUP_ENTRY" || code.includes("ER_DUP_ENTRY")) return true;
  return code.includes("CONSTRAINT") && String(error).includes("UNIQUE");
}

export async function POST(request: Request) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);

  let uploadedUrl: string | null = null;
  try {
    const formData = await request.formData();
    const parsed = parseItemFormData(formData);
    if (!parsed.ok) return apiError(parsed.error);
    const data = parsed.data;

    const db = await getDb();
    if (data.cpId) {
      const cp = await db
        .select({ id: contactPersons.id })
        .from(contactPersons)
        .where(eq(contactPersons.id, data.cpId))
        .limit(1);
      if (cp.length === 0) return apiError("Contact person yang dipilih tidak ditemukan.");
    }

    const photoField = formData.get("foto");
    if (photoField instanceof File && photoField.size > 0) {
      const saved = await saveItemPhoto(photoField);
      uploadedUrl = saved.url;
    }

    const now = Date.now();
    try {
      const inserted = await db
        .insert(items)
        .values({
          kode: data.kode,
          nama: data.nama,
          kategori: data.kategori,
          tipeLayanan: data.tipeLayanan,
          tarifSewa: data.tipeLayanan === "INTERNAL" ? 0 : data.tarifSewa,
          stokTotal: data.stokTotal,
          statusFisik: data.statusFisik,
          deskripsi: data.deskripsi || null,
          kelengkapan: data.kelengkapan || null,
          fotoUrl: uploadedUrl,
          cpId: data.cpId,
          archivedAt: null,
          createdAt: new Date(now),
        })
        .$returningId();
      return apiOk({ id: inserted[0].id, message: `Barang ${data.nama} berhasil ditambahkan.` }, 201);
    } catch (error) {
      if (isUniqueError(error)) {
        if (uploadedUrl) deleteItemPhotoByUrl(uploadedUrl);
        return apiError(`Kode barang "${data.kode}" sudah dipakai. Gunakan kode lain.`, 409);
      }
      throw error;
    }
  } catch (error) {
    if (uploadedUrl) deleteItemPhotoByUrl(uploadedUrl);
    if (error instanceof UploadError) return apiError(error.message, 400);
    console.error("[admin:items:POST]", error);
    return apiError("Gagal menyimpan barang. Coba lagi.", 500);
  }
}
