import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";

export const SESSION_COOKIE = "himati_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface AdminSession {
  id: number;
  nama: string;
  email: string;
  peran: "ADMIN" | "PUBLIK";
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function createSession(userId: number): Promise<{ token: string; maxAge: number }> {
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  const db = await getDb();
  const token = randomBytes(32).toString("hex");
  await db.insert(sessions).values({
    id: hashToken(token),
    userId,
    expiresAt: new Date(expiresAt),
    createdAt: new Date(now),
  });
  // Bersihkan sesi kedaluwarsa secara oportunistik.
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date(now)));
  return { token, maxAge: Math.floor(SESSION_TTL_MS / 1000) };
}

export async function getSessionUser(): Promise<AdminSession | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const now = Date.now();
  const row = await db
    .select({ id: users.id, nama: users.nama, email: users.email, peran: users.peran })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date(now))))
    .limit(1);
  const rown = row[0];
  if (!rown) return null;
  return {
    id: rown.id,
    nama: rown.nama,
    email: rown.email,
    peran: rown.peran === "ADMIN" ? "ADMIN" : "PUBLIK",
  } as AdminSession;
}

/** Alias semantik untuk membaca sesi (kompatibilitas dengan kode lama). */
export async function getSessionAdmin(): Promise<AdminSession | null> {
  return getSessionUser();
}

export async function destroyCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return;
  const db = await getDb();
  await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
}
