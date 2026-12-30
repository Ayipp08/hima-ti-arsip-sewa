import "server-only";
import QRCode from "qrcode";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import type { PaymentDTO, QrisInfoDTO } from "./types";
import type { JenisLoan, StatusBarang } from "./constants";
import { isPaymentUnlocked, paymentAmount } from "./payment";
import { buildDynamicQris } from "./qris";
import { getPaymentSettings } from "./settings";

type PaymentRow = typeof payments.$inferSelect;

export function mapPaymentRow(row: PaymentRow): PaymentDTO {
  return {
    id: row.id,
    loanId: row.loanId,
    jumlah: row.jumlah,
    metode: row.metode ?? null,
    status: row.status,
    diklaimPada: row.diklaimPada ? row.diklaimPada.getTime() : null,
    dibayarPada: row.dibayarPada ? row.dibayarPada.getTime() : null,
    dikonfirmasiOleh: row.dikonfirmasiOleh ?? null,
    catatan: row.catatan ?? null,
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
  };
}

export interface PaymentLoanSnapshot {
  id: number;
  jenis: JenisLoan;
  tglMulai: string;
  tglSelesai: string;
  items: Array<{ tarifSewa: number; qty: number }>;
  payment: PaymentDTO | null;
}

/**
 * Memastikan transaksi PENYEWAAN memiliki baris tagihan.
 * Dipakai sebagai jaring pengaman untuk data lama yang dibuat sebelum fitur pembayaran ada.
 */
export async function ensurePaymentForLoan(loan: PaymentLoanSnapshot): Promise<PaymentDTO | null> {
  if (loan.jenis !== "PENYEWAAN") return null;
  if (loan.payment) return loan.payment;
  const db = await getDb();
  const now = Date.now();
  const jumlah = paymentAmount(loan.jenis, loan.tglMulai, loan.tglSelesai, loan.items);
  const existingRows = await db
    .select()
    .from(payments)
    .where(eq(payments.loanId, loan.id))
    .limit(1);
  if (existingRows.length > 0) return mapPaymentRow(existingRows[0]);
  await db.insert(payments).values({
    loanId: loan.id,
    jumlah,
    metode: null,
    status: "BELUM_BAYAR",
    createdAt: new Date(now),
    updatedAt: new Date(now),
  });
  const row = await db
    .select()
    .from(payments)
    .where(eq(payments.loanId, loan.id))
    .limit(1);
  return row[0] ? mapPaymentRow(row[0]) : null;
}

/**
 * Info QRIS untuk layar pembayaran di /tiket.
 * QR (dinamis/gambar) hanya dibuat ketika benar-benar dibutuhkan: penyewaan sudah
 * dikembalikan, metode TRANSFER, dan pembayaran belum LUNAS.
 */
export async function buildQrisInfo(params: {
  loanId: number;
  kodeTiket: string;
  jenis: JenisLoan;
  statusBarang: StatusBarang;
  dikembalikanPada: number | null;
  payment: PaymentDTO | null;
  verifikasi: string;
}): Promise<QrisInfoDTO | null> {
  const { loanId, kodeTiket, jenis, statusBarang, dikembalikanPada, payment, verifikasi } = params;
  if (jenis !== "PENYEWAAN" || !payment) return null;
  const settings = await getPaymentSettings();
  const info: QrisInfoDTO = {
    configured: settings.configured,
    demo: settings.demo,
    mode: settings.mode,
    merchant: settings.merchant,
    note: settings.note,
    dataUrl: null,
    imageUrl: null,
  };
  if (!settings.configured) return info;

  const unlocked = isPaymentUnlocked(statusBarang, dikembalikanPada);
  const showQr = unlocked && payment.metode === "TRANSFER" && payment.status !== "LUNAS";
  if (!showQr) return info;

  if (settings.mode === "DYNAMIC") {
    const dynamic = buildDynamicQris(settings.payload, payment.jumlah);
    if (!dynamic) return { ...info, configured: false, mode: "NONE" };
    try {
      info.dataUrl = await QRCode.toDataURL(dynamic, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 380,
        color: { dark: "#000000", light: "#ffffff" },
      });
    } catch (error) {
      console.error("[qris:render]", loanId, error);
      info.dataUrl = null;
    }
  } else if (settings.mode === "IMAGE" && settings.imageFile) {
    const version = settings.updatedAt ?? 0;
    info.imageUrl = `/api/tickets/qris-image?kode=${encodeURIComponent(kodeTiket)}&verifikasi=${encodeURIComponent(verifikasi)}&v=${version}`;
  }
  return info;
}
