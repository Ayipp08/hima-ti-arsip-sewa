import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { posts } from "@/db/schema";
import { apiError, apiOk } from "@/lib/api";
import { getSessionAdmin } from "@/lib/auth";
import { postRowValues } from "@/lib/post-server";
import { deletePosterFile, savePoster, UploadError } from "@/lib/storage";
import { parsePostFormData } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Perbarui berita/acara, termasuk mengganti atau menghapus poster/pamflet. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);

  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return apiError("ID konten tidak valid.");

  let uploadedPoster: string | null = null;
  try {
    const db = await getDb();
    const existingRows = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
    const existing = existingRows[0];
    if (!existing) return apiError("Konten tidak ditemukan.", 404);

    const formData = await request.formData();
    const parsed = parsePostFormData(formData);
    if (!parsed.ok) return apiError(parsed.error);
    const data = parsed.data;

    const posterField = formData.get("poster");
    const hasNewPoster = posterField instanceof File && posterField.size > 0;
    const removePoster = String(formData.get("removePoster") || "") === "true";
    let nextPosterFile: string | null = existing.posterFile ?? null;
    if (hasNewPoster) {
      const saved = await savePoster(posterField);
      uploadedPoster = saved.fileName;
      nextPosterFile = saved.fileName;
    } else if (removePoster) {
      nextPosterFile = null;
    }

    await db
      .update(posts)
      .set({
        ...postRowValues(data),
        posterFile: nextPosterFile,
        updatedAt: new Date(),
      })
      .where(eq(posts.id, id));

    if (existing.posterFile && existing.posterFile !== nextPosterFile) {
      deletePosterFile(existing.posterFile);
    }
    const label = data.jenis === "EVENT" ? "Acara" : "Berita";
    return apiOk({ id, message: `${label} "${data.judul}" berhasil diperbarui.` });
  } catch (error) {
    if (uploadedPoster) deletePosterFile(uploadedPoster);
    if (error instanceof UploadError) return apiError(error.message, 400);
    console.error("[admin:posts:PATCH]", error);
    return apiError("Gagal memperbarui konten. Coba lagi.", 500);
  }
}

/** Hapus berita/acara beserta poster/pamfletnya. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);

  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return apiError("ID konten tidak valid.");

  try {
    const db = await getDb();
    const existing = await db
      .select({ id: posts.id, judul: posts.judul, posterFile: posts.posterFile })
      .from(posts)
      .where(eq(posts.id, id))
      .limit(1);
    if (existing.length === 0) return apiError("Konten tidak ditemukan.", 404);

    await db.delete(posts).where(eq(posts.id, id));
    deletePosterFile(existing[0].posterFile);
    return apiOk({ id, message: `"${existing[0].judul}" berhasil dihapus.` });
  } catch (error) {
    console.error("[admin:posts:DELETE]", error);
    return apiError("Gagal menghapus konten.", 500);
  }
}
