import { getDb } from "@/db";
import { loans } from "@/db/schema";
import { asc, like } from "drizzle-orm";
import { normalizeWa, todayISO } from "./utils";

/** Verifikasi ringan: nama pemohon (case-insensitive) atau nomor WhatsApp. */
export function verifyTicketIdentity(
  loan: { namaPemohon: string; kontakWa: string },
  verifikasi: string,
): boolean {
  const input = String(verifikasi || "").trim();
  if (!input) return false;
  const byName = input.toLowerCase() === loan.namaPemohon.trim().toLowerCase();
  const inputDigits = normalizeWa(input);
  const byContact = /^\d{10,16}$/.test(inputDigits) && inputDigits === normalizeWa(loan.kontakWa);
  return byName || byContact;
}

/**
 * Membuat kode tiket berurutan per tahun, format DRT-YYYY-XXXX.
 * Unik di database; bila bentrok karena balapan, pemanggil dapat mencoba ulang.
 */
export async function generateTicketCode(): Promise<string> {
  const year = todayISO().slice(0, 4);
  const db = await getDb();
  const rows = await db
    .select({ kodeTiket: loans.kodeTiket })
    .from(loans)
    .where(like(loans.kodeTiket, `DRT-${year}-%`))
    .orderBy(asc(loans.kodeTiket));
  let max = 0;
  for (const row of rows) {
    const match = /^DRT-\d{4}-(\d+)$/.exec(row.kodeTiket);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `DRT-${year}-${String(max + 1).padStart(4, "0")}`;
}
