import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { contactPersons, items } from "@/db/schema";
import { apiError, apiOk, readJsonBody } from "@/lib/api";
import { getSessionAdmin } from "@/lib/auth";
import { cpSchema, zodMessage } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return apiError("ID contact person tidak valid.");

  try {
    const body = await readJsonBody<Record<string, unknown>>(request);
    if (!body) return apiError("Data tidak valid.");
    const parsed = cpSchema.safeParse(body);
    if (!parsed.success) return apiError(zodMessage(parsed.error));
    const data = parsed.data;
    const db = await getDb();
    const existing = await db
      .select({ id: contactPersons.id })
      .from(contactPersons)
      .where(eq(contactPersons.id, id))
      .limit(1);
    if (existing.length === 0) return apiError("Contact person tidak ditemukan.", 404);
    await db
      .update(contactPersons)
      .set({
        nama: data.nama,
        divisi: data.divisi || null,
        noWa: data.noWa,
        kategoriScope: data.kategoriScope,
        aktif: data.aktif,
      })
      .where(eq(contactPersons.id, id));
    return apiOk({ id, message: `CP ${data.nama} berhasil diperbarui.` });
  } catch (error) {
    console.error("[admin:cp:PATCH]", error);
    return apiError("Gagal memperbarui contact person.", 500);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return apiError("ID contact person tidak valid.");

  try {
    const db = await getDb();
    const existing = await db
      .select({ id: contactPersons.id, nama: contactPersons.nama })
      .from(contactPersons)
      .where(eq(contactPersons.id, id))
      .limit(1);
    if (existing.length === 0) return apiError("Contact person tidak ditemukan.", 404);
    const used = await db
      .select({ id: items.id })
      .from(items)
      .where(eq(items.cpId, id))
      .limit(1);
    if (used.length > 0) {
      return apiError(
        `${existing[0].nama} masih terhubung dengan barang di katalog. Nonaktifkan saja agar tidak tampil di halaman publik.`,
        409,
      );
    }
    await db.delete(contactPersons).where(eq(contactPersons.id, id));
    return apiOk({ id, message: `CP ${existing[0].nama} dihapus.` });
  } catch (error) {
    console.error("[admin:cp:DELETE]", error);
    return apiError("Gagal menghapus contact person.", 500);
  }
}
