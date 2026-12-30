import { getDb } from "@/db";
import { posts } from "@/db/schema";
import { apiError, apiOk } from "@/lib/api";
import { getSessionAdmin } from "@/lib/auth";
import { postRowValues } from "@/lib/post-server";
import { deletePosterFile, savePoster, UploadError } from "@/lib/storage";
import { parsePostFormData } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Tambah berita atau acara baru (multipart FormData, poster opsional). */
export async function POST(request: Request) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);

  let uploadedPoster: string | null = null;
  try {
    const formData = await request.formData();
    const parsed = parsePostFormData(formData);
    if (!parsed.ok) return apiError(parsed.error);
    const data = parsed.data;

    const posterField = formData.get("poster");
    if (posterField instanceof File && posterField.size > 0) {
      const saved = await savePoster(posterField);
      uploadedPoster = saved.fileName;
    }

    const db = await getDb();
    const now = Date.now();
    const inserted = await db
      .insert(posts)
      .values({
        ...postRowValues(data),
        posterFile: uploadedPoster,
        createdAt: new Date(now),
        updatedAt: new Date(now),
      })
      .$returningId();

    const label = data.jenis === "EVENT" ? "Acara" : "Berita";
    return apiOk(
      { id: inserted[0].id, message: `${label} "${data.judul}" berhasil ditambahkan.` },
      201,
    );
  } catch (error) {
    if (uploadedPoster) deletePosterFile(uploadedPoster);
    if (error instanceof UploadError) return apiError(error.message, 400);
    console.error("[admin:posts:POST]", error);
    return apiError("Gagal menyimpan konten. Coba lagi.", 500);
  }
}
