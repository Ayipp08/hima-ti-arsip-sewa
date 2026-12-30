import { PAYMENT_INFO } from "@/config/brand";
import { normalizeQrisAmount } from "./payment";
import { formatWaDisplay } from "./utils";

/** Key tabel settings untuk konfigurasi QRIS merchant. */
export const SETTING_KEYS = {
  mode: "qris_mode",
  payload: "qris_payload",
  image: "qris_image",
  merchant: "qris_merchant",
  note: "qris_note",
  demo: "qris_demo",
  updatedAt: "qris_updated_at",
} as const;

/**
 * Catatan bawaan yang tampil di layar pembayaran pemohon.
 * Memuat dua kanal pembayaran resmi: QRIS "HIMA TI, Konter" dan transfer
 * Bank Mandiri, plus nomor WhatsApp konfirmasi pembayaran.
 */
export const DEFAULT_QRIS_NOTE = `Scan QRIS resmi ${PAYMENT_INFO.qris.merchant} (NMID ${PAYMENT_INFO.qris.nmid}) dengan nominal sesuai tagihan, atau transfer ke ${PAYMENT_INFO.transfer.bank} a.n. ${PAYMENT_INFO.transfer.accountName} No. ${PAYMENT_INFO.transfer.accountNumber}. Konfirmasi pembayaran via WhatsApp ${formatWaDisplay(PAYMENT_INFO.confirmWa)}, lalu tekan "Saya sudah bayar". Layar ini diperbarui otomatis setelah admin mengonfirmasi pembayaran.`;

/**
 * Utilitas QRIS (Quick Response Code Indonesian Standard) berbasis TLV:
 * - Payload QRIS adalah rangkaian tag (2 digit) + panjang (2 digit) + value.
 * - Tag 54 = nominal transaksi (dinamis), Tag 63 = CRC16-CCITT (poly 0x1021, init 0xFFFF).
 * Pure & teruji; dipakai server untuk membuat QRIS dinamis dari payload merchant.
 */
export interface QrisTlv {
  tag: string;
  value: string;
}

/** CRC16-CCITT (FALSE): poly 0x1021, init 0xFFFF, tanpa refleksi, xorout 0x0000. */
export function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let index = 0; index < input.length; index += 1) {
    crc ^= input.charCodeAt(index) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Memecah payload QRIS menjadi field TLV; null bila struktur rusak. */
export function parseQrisTlv(payload: string): QrisTlv[] | null {
  const fields: QrisTlv[] = [];
  let index = 0;
  while (index < payload.length) {
    if (index + 4 > payload.length) return null;
    const tag = payload.slice(index, index + 2);
    const lengthText = payload.slice(index + 2, index + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lengthText)) return null;
    const length = Number(lengthText);
    const start = index + 4;
    const end = start + length;
    if (end > payload.length) return null;
    fields.push({ tag, value: payload.slice(start, end) });
    index = end;
  }
  return fields;
}

export function serializeQrisTlv(fields: QrisTlv[]): string {
  return fields
    .map((field) => `${field.tag}${String(field.value.length).padStart(2, "0")}${field.value}`)
    .join("");
}

export interface QrisValidation {
  ok: boolean;
  error?: string;
}

/** Validasi payload QRIS statis merchant (format TLV, negara ID, data merchant, CRC benar). */
export function validateQrisPayload(raw: string): QrisValidation {
  const payload = String(raw || "").trim();
  if (!payload) return { ok: false, error: "Payload QRIS kosong." };
  if (payload.length > 1200) return { ok: false, error: "Payload QRIS terlalu panjang." };
  if (!/^[\x20-\x7E]+$/.test(payload)) {
    return { ok: false, error: "Payload QRIS hanya boleh berisi karakter ASCII." };
  }
  const fields = parseQrisTlv(payload);
  if (!fields || fields.length < 6) {
    return { ok: false, error: "Struktur TLV payload QRIS tidak valid." };
  }
  const get = (tag: string) => fields.find((field) => field.tag === tag)?.value ?? "";
  if (get("00") !== "01") {
    return { ok: false, error: "Payload QRIS harus diawali tag 00 bernilai 01." };
  }
  if (get("53") !== "360") {
    return { ok: false, error: "Mata uang payload QRIS harus IDR (tag 53 = 360)." };
  }
  if (!get("58")) {
    return { ok: false, error: "Kode negara (tag 58) tidak ditemukan pada payload QRIS." };
  }
  if (!get("59") || !get("60")) {
    return { ok: false, error: "Nama merchant (tag 59) dan kota (tag 60) wajib ada pada payload QRIS." };
  }
  const hasMerchantAccount = fields.some((field) => {
    const numeric = Number(field.tag);
    return (numeric >= 26 && numeric <= 45) || numeric === 51;
  });
  if (!hasMerchantAccount) {
    return { ok: false, error: "Informasi merchant (tag 26–45 atau 51) tidak ditemukan pada payload QRIS." };
  }
  const last = fields[fields.length - 1];
  if (!last || last.tag !== "63" || !/^[0-9A-Fa-f]{4}$/.test(last.value)) {
    return { ok: false, error: "Tag 63 (CRC16) harus berada di akhir payload QRIS." };
  }
  const expected = crc16Ccitt(payload.slice(0, -4));
  if (expected !== last.value.toUpperCase()) {
    return { ok: false, error: "CRC16 payload QRIS tidak cocok. Pastikan payload disalin lengkap." };
  }
  return { ok: true };
}

/**
 * Membersihkan payload QRIS hasil tempel TANPA merusak spasi di dalam nilai
 * (mis. nama merchant "HIMATI POLNES" pada tag 59):
 * - baris baru & tab dibuang (tidak pernah sah di payload QRIS);
 * - spasi di posisi batas antar-field TLV dibuang dengan menelusuri struktur TLV,
 *   sedangkan spasi di dalam nilai field dipertahankan;
 * - bila struktur tidak dapat ditelusuri, kembalikan versi tanpa baris baru agar
 *   pesan validasi tetap jelas.
 */
export function normalizeQrisPayloadInput(raw: string): string {
  const cleaned = String(raw || "").replace(/[\r\n\t]+/g, "").trim();
  if (!cleaned) return "";
  if (validateQrisPayload(cleaned).ok) return cleaned;

  let result = "";
  let index = 0;
  let structured = true;
  while (index < cleaned.length) {
    while (index < cleaned.length && cleaned[index] === " ") index += 1;
    if (index >= cleaned.length) break;
    if (index + 4 > cleaned.length) {
      structured = false;
      break;
    }
    const tag = cleaned.slice(index, index + 2);
    const lengthText = cleaned.slice(index + 2, index + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lengthText)) {
      structured = false;
      break;
    }
    const end = index + 4 + Number(lengthText);
    if (end > cleaned.length) {
      structured = false;
      break;
    }
    result += cleaned.slice(index, end);
    index = end;
  }
  return structured && result ? result : cleaned;
}

/**
 * Mengubah payload QRIS statis milik merchant menjadi QRIS dinamis:
 * - tag 01 diubah ke "12" (dynamic),
 * - tag 54 diisi nominal tagihan (menimpa bila sudah ada),
 * - tag 63 dihitung ulang dan diletakkan paling akhir.
 * Mengembalikan null bila payload tidak valid atau nominal bukan bilangan bulat positif.
 */
export function buildDynamicQris(payload: string, amount: number): string | null {
  const nominal = normalizeQrisAmount(amount);
  if (nominal === null) return null;
  const validation = validateQrisPayload(payload);
  if (!validation.ok) return null;
  const original = String(payload).trim();
  const parsed = parseQrisTlv(original);
  if (!parsed) return null;

  const amountText = String(nominal);
  if (amountText.length > 99) return null;

  const fields: QrisTlv[] = [];
  for (const field of parsed) {
    if (field.tag === "54" || field.tag === "63") continue;
    if (field.tag === "01") {
      fields.push({ tag: "01", value: "12" });
      continue;
    }
    fields.push({ ...field });
  }
  const amountField: QrisTlv = { tag: "54", value: amountText };
  const countryIndex = fields.findIndex((field) => field.tag === "58");
  if (countryIndex >= 0) {
    fields.splice(countryIndex, 0, amountField);
  } else {
    fields.push(amountField);
  }

  const body = serializeQrisTlv(fields);
  return `${body}6304${crc16Ccitt(`${body}6304`)}`;
}

function tlv(tag: string, value: string): string {
  return `${tag}${String(value.length).padStart(2, "0")}${value}`;
}

/**
 * Payload QRIS CONTOH (demo) berformat valid untuk keperluan pengujian unit.
 * NMID/merchant ID di bawah fiktif dan TIDAK dipakai lagi oleh seed — seed kini
 * memakai QRIS resmi "HIMA TI, Konter" (mode gambar, lihat PAYMENT_INFO).
 */
export function buildDemoQrisPayload(merchant = "HIMATI POLNES", city = "SAMARINDA"): string {
  const merchantAccount = [
    tlv("00", "ID.CO.QRIS.WWW"),
    tlv("01", "936000000000000001"),
    tlv("02", "ID1234567890123"),
    tlv("03", "UMI"),
  ].join("");
  const body = [
    tlv("00", "01"),
    tlv("01", "11"),
    tlv("26", merchantAccount),
    tlv("52", "8999"),
    tlv("53", "360"),
    tlv("58", "ID"),
    tlv("59", merchant.slice(0, 25).toUpperCase()),
    tlv("60", city.slice(0, 15).toUpperCase()),
    tlv("61", "75111"),
  ].join("");
  return `${body}6304${crc16Ccitt(`${body}6304`)}`;
}
