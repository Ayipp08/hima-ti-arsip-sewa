import { formatDateLongID, formatDateRangeID } from "./utils";

const BULAN_SINGKAT = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MEI",
  "JUN",
  "JUL",
  "AGU",
  "SEP",
  "OKT",
  "NOV",
  "DES",
] as const;

export interface DateBadgeParts {
  day: string;
  month: string;
  year: string;
}

/** Memecah tanggal ISO (YYYY-MM-DD) menjadi badge tanggal: 28 / DES / 2026. */
export function dateBadgeParts(iso: string): DateBadgeParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return { day: "--", month: "---", year: "" };
  const monthIndex = Number(match[2]) - 1;
  return {
    day: String(Number(match[3])),
    month: BULAN_SINGKAT[monthIndex] ?? "---",
    year: match[1],
  };
}

/** Selisih hari kalender (to - from); negatif bila tanggal `to` sudah lewat. */
export function daysBetweenISO(fromISO: string, toISO: string): number {
  const from = Date.parse(`${fromISO}T00:00:00Z`);
  const to = Date.parse(`${toISO}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to)) return 0;
  return Math.round((to - from) / 86_400_000);
}

export interface CountdownInfo {
  label: string;
  tone: "amber" | "green" | "neutral";
}

/**
 * Label hitung mundur agenda untuk badge kartu:
 * "H-n", "Besok", "Hari ini", "Berlangsung" (sedang berlangsung), atau "Selesai".
 */
export function eventCountdown(
  today: string,
  mulai: string,
  selesai?: string | null,
): CountdownInfo {
  const end = selesai && selesai >= mulai ? selesai : mulai;
  if (today > end) return { label: "Selesai", tone: "neutral" };
  if (today >= mulai) return { label: "Berlangsung", tone: "green" };
  const days = daysBetweenISO(today, mulai);
  if (days === 0) return { label: "Hari ini", tone: "amber" };
  if (days === 1) return { label: "Besok", tone: "amber" };
  return { label: `H-${days}`, tone: "amber" };
}

/** Rentang tanggal acara versi ringkas, mis. "4 Jan 2027 – 5 Jan 2027". */
export function eventDateLabel(mulai: string, selesai?: string | null): string {
  return formatDateRangeID(mulai, selesai && selesai !== mulai ? selesai : mulai);
}

/** Rentang tanggal acara versi panjang, mis. "Senin, 4 Januari 2027". */
export function eventDateLongLabel(mulai: string, selesai?: string | null): string {
  if (!selesai || selesai === mulai) return formatDateLongID(mulai);
  return `${formatDateLongID(mulai)} – ${formatDateLongID(selesai)}`;
}

/** Memecah isi konten menjadi paragraf (satu baris baru = paragraf baru). */
export function splitParagraphs(konten: string): string[] {
  return String(konten || "")
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}
