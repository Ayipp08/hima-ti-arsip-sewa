import "server-only";
import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { settings } from "@/db/schema";
import { DEFAULT_QRIS_NOTE, SETTING_KEYS } from "./qris";

export { DEFAULT_QRIS_NOTE, SETTING_KEYS };

export const ALL_SETTING_KEYS: string[] = Object.values(SETTING_KEYS);

export type QrisMode = "DYNAMIC" | "IMAGE" | "NONE";

export interface PaymentSettings {
  /** DYNAMIC = QR dibuat dari payload QRIS merchant; IMAGE = gambar QRIS statis unggahan admin. */
  mode: QrisMode;
  merchant: string;
  note: string;
  payload: string;
  imageFile: string | null;
  /** true bila konfigurasi masih berisi contoh (demo) dari seed. */
  demo: boolean;
  configured: boolean;
  updatedAt: number | null;
}

export function parsePaymentSettings(entries: Record<string, string>): PaymentSettings {
  const modeRaw = entries[SETTING_KEYS.mode];
  const mode: QrisMode = modeRaw === "DYNAMIC" || modeRaw === "IMAGE" ? modeRaw : "NONE";
  const payload = entries[SETTING_KEYS.payload] ?? "";
  const imageFile = entries[SETTING_KEYS.image] ?? null;
  const merchant = entries[SETTING_KEYS.merchant] || "HIMATI POLNES";
  const note = entries[SETTING_KEYS.note] || DEFAULT_QRIS_NOTE;
  const demo = entries[SETTING_KEYS.demo] === "1";
  const updatedRaw = Number(entries[SETTING_KEYS.updatedAt] ?? "");
  const updatedAt = Number.isFinite(updatedRaw) && updatedRaw > 0 ? updatedRaw : null;
  const configured =
    (mode === "DYNAMIC" && payload.trim().length > 0) || (mode === "IMAGE" && Boolean(imageFile));
  return {
    mode: configured ? mode : "NONE",
    merchant,
    note,
    payload,
    imageFile,
    demo: configured ? demo : false,
    configured,
    updatedAt,
  };
}

export async function getPaymentSettings(): Promise<PaymentSettings> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(settings)
    .where(inArray(settings.key, ALL_SETTING_KEYS));
  const entries: Record<string, string> = {};
  for (const row of rows) entries[row.key] = row.value;
  return parsePaymentSettings(entries);
}

/** Menyimpan beberapa key sekaligus (upsert) dalam satu transaksi. */
export async function saveSettingEntries(entries: Record<string, string>): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.transaction(async (tx) => {
    for (const [key, value] of Object.entries(entries)) {
      await tx
        .insert(settings)
        .values({ key, value, updatedAt: new Date(now) })
        .onDuplicateKeyUpdate({ set: { value, updatedAt: new Date(now) } });
    }
  });
}
