import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { apiError, readJsonBody } from "@/lib/api";
import {
  createSession,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { registerSchema, zodMessage } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody<Record<string, unknown>>(request);
    if (!body) return apiError("Data registrasi tidak valid.");
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) return apiError(zodMessage(parsed.error));

    const db = await getDb();
    const email = parsed.data.email.trim().toLowerCase();
    const existingRows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existingRows.length > 0) {
      return apiError("Alamat email sudah terdaftar. Silakan masuk.", 409);
    }

    const now = new Date();
    const inserted = await db
      .insert(users)
      .values({
        nama: parsed.data.nama,
        email,
        passwordHash: await hashPassword(parsed.data.password),
        noWa: parsed.data.noWa || null,
        instansi: parsed.data.instansi || null,
        peran: "PUBLIK",
        aktif: 1,
        createdAt: now,
        updatedAt: now,
      })
      .$returningId();

    // Langsung buat sesi setelah daftar.
    const { token, maxAge } = await createSession(inserted[0].id);
    const response = NextResponse.json({ ok: true, peran: "PUBLIK" }, { status: 201 });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(maxAge));
    return response;
  } catch (error) {
    console.error("[auth:register]", error);
    return apiError("Pendaftaran gagal diproses. Coba lagi.", 500);
  }
}
