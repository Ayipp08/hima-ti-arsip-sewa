import { getDb } from "@/db";
import { contactPersons } from "@/db/schema";
import { apiError, apiOk, readJsonBody } from "@/lib/api";
import { getSessionAdmin } from "@/lib/auth";
import { cpSchema, zodMessage } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);
  try {
    const body = await readJsonBody<Record<string, unknown>>(request);
    if (!body) return apiError("Data tidak valid.");
    const parsed = cpSchema.safeParse(body);
    if (!parsed.success) return apiError(zodMessage(parsed.error));
    const data = parsed.data;
    const db = await getDb();
    const inserted = await db
      .insert(contactPersons)
      .values({
        nama: data.nama,
        divisi: data.divisi || null,
        noWa: data.noWa,
        kategoriScope: data.kategoriScope,
        aktif: data.aktif,
        createdAt: new Date(),
      })
      .$returningId();
    return apiOk({ id: inserted[0].id, message: `CP ${data.nama} berhasil ditambahkan.` }, 201);
  } catch (error) {
    console.error("[admin:cp:POST]", error);
    return apiError("Gagal menambahkan contact person.", 500);
  }
}
