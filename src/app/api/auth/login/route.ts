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
import { verifyPassword } from "@/lib/password";
import { loginSchema, zodMessage } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody<{ email?: string; password?: string }>(request);
    if (!body) return apiError("Data login tidak valid.");
    const parsed = loginSchema.safeParse({
      email: body.email || "",
      password: body.password || "",
    });
    if (!parsed.success) return apiError(zodMessage(parsed.error));

    const db = await getDb();
    const admin = await db
      .select()
      .from(users)
      .where(eq(users.email, parsed.data.email.toLowerCase()))
      .limit(1);
    const adminRow = admin[0];
    if (!adminRow || !(await verifyPassword(parsed.data.password, adminRow.passwordHash))) {
      return apiError("Email atau kata sandi salah.", 401);
    }

    const { token, maxAge } = await createSession(adminRow.id);
    const response = NextResponse.json({
      ok: true,
      admin: { id: adminRow.id, nama: adminRow.nama, email: adminRow.email, peran: adminRow.peran },
    });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(maxAge));
    return response;
  } catch (error) {
    console.error("[auth:login]", error);
    return apiError("Login gagal diproses. Coba lagi.", 500);
  }
}
