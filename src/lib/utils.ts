export function cn(
  ...classes: Array<string | number | false | null | undefined>
): string {
  return classes.filter(Boolean).join(" ");
}

export function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return `Rp ${new Intl.NumberFormat("id-ID").format(safe)}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("id-ID").format(value);
}

const WITA_TIME_ZONE = "Asia/Makassar";

/** Tanggal hari ini (YYYY-MM-DD) menurut WITA, zona waktu Samarinda. */
export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: WITA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function isValidISODate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return false;
  return date.toISOString().slice(0, 10) === value;
}

export function addDaysISO(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Jumlah hari inklusif, mis. 2026-01-01 s.d. 2026-01-03 = 3 hari. */
export function daysInclusive(startISO: string, endISO: string): number {
  const start = Date.parse(`${startISO}T00:00:00Z`);
  const end = Date.parse(`${endISO}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.round((end - start) / 86_400_000) + 1;
}

export function formatDateID(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatDateLongID(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatDateRangeID(startISO: string, endISO: string): string {
  if (startISO === endISO) return formatDateID(startISO);
  return `${formatDateID(startISO)} – ${formatDateID(endISO)}`;
}

export function formatDateTime(ms: number | null | undefined): string {
  if (!ms) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: WITA_TIME_ZONE,
    hour12: false,
  }).format(new Date(ms));
}

export function formatDateOnlyFromMs(ms: number | null | undefined): string {
  if (!ms) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: WITA_TIME_ZONE,
  }).format(new Date(ms));
}

/** Normalisasi nomor WhatsApp Indonesia ke format internasional tanpa '+'. */
export function normalizeWa(input: string): string {
  let digits = String(input || "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) digits = `62${digits}`;
  return digits;
}

export function isValidWa(input: string): boolean {
  const digits = normalizeWa(input);
  return /^62\d{8,13}$/.test(digits);
}

export function formatWaDisplay(input: string): string {
  const digits = normalizeWa(input);
  if (!digits) return "-";
  const local = digits.startsWith("62") ? digits.slice(2) : digits;
  // Format umum Indonesia: 3-4-sisa, mis. 812-6848-7626.
  const groups = [local.slice(0, 3), local.slice(3, 7), local.slice(7)].filter(Boolean).join("-");
  return `+62 ${groups}`;
}

export function waLink(number: string, message: string): string {
  const digits = normalizeWa(number);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function initials(name: string): string {
  return (
    String(name || "")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? "")
      .join("") || "HT"
  );
}

export function safeOriginalName(name: string): string {
  return (
    String(name || "berkas")
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
      .trim()
      .slice(0, 160) || "berkas"
  );
}

export function fileSizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Estimasi biaya sewa inklusif (hari). Peminjaman internal = Rp 0. */
export function estimatedCost(
  jenis: string,
  days: number,
  lines: Array<{ tarifSewa: number; qty: number }>,
): number {
  if (jenis !== "PENYEWAAN") return 0;
  const perDay = lines.reduce((total, line) => total + line.tarifSewa * line.qty, 0);
  return perDay * Math.max(1, days);
}

export function truncate(text: string, max = 80): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}
