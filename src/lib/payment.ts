import { PAYMENT_INFO } from "@/config/brand";
import type {
  JenisLoan,
  MetodePembayaran,
  StatusBarang,
  StatusPembayaran,
} from "./constants";
import { daysInclusive, estimatedCost, formatRupiah, waLink } from "./utils";

/**
 * Aturan pembayaran penyewaan (pure, aman dipakai di server & klien):
 * - Hanya transaksi PENYEWAAN yang memiliki tagihan; PEMINJAMAN gratis.
 * - Pembayaran selalu dilakukan SETELAH barang dikembalikan
 *   (status barang SELESAI_DIKEMBALIKAN atau BERMASALAH dan waktu kembali tercatat).
 * - Metode: TRANSFER (QRIS di layar tunggu /tiket) atau CASH (tunai saat pengembalian).
 */
export function requiresPayment(jenis: JenisLoan): boolean {
  return jenis === "PENYEWAAN";
}

/** Pembayaran baru terbuka setelah pengembalian barang tercatat. */
export function isPaymentUnlocked(
  statusBarang: StatusBarang,
  dikembalikanPada: number | null | undefined,
): boolean {
  if (!dikembalikanPada) return false;
  return statusBarang === "SELESAI_DIKEMBALIKAN" || statusBarang === "BERMASALAH";
}

/** Nominal tagihan sewa: tarif × qty × jumlah hari inklusif. */
export function paymentAmount(
  jenis: JenisLoan,
  tglMulai: string,
  tglSelesai: string,
  lines: Array<{ tarifSewa: number; qty: number }>,
): number {
  return estimatedCost(jenis, daysInclusive(tglMulai, tglSelesai), lines);
}

export interface PaymentSnapshot {
  metode: MetodePembayaran | null;
  status: StatusPembayaran;
}

export interface PaymentGuard {
  allowed: boolean;
  reason?: string;
}

/** Pemohon boleh mengganti metode selama tagihan belum ditandai sudah dibayar. */
export function canApplicantChangeMethod(payment: PaymentSnapshot): PaymentGuard {
  if (payment.status === "LUNAS") {
    return { allowed: false, reason: "Pembayaran sudah LUNAS; metode tidak dapat diubah." };
  }
  if (payment.status === "MENUNGGU_KONFIRMASI") {
    return {
      allowed: false,
      reason:
        "Pembayaran sedang menunggu konfirmasi admin. Tunggu keputusan admin sebelum mengganti metode.",
    };
  }
  return { allowed: true };
}

/** Admin boleh menetapkan/mengoreksi metode selama pembayaran belum LUNAS. */
export function canAdminChangeMethod(payment: PaymentSnapshot): PaymentGuard {
  if (payment.status === "LUNAS") {
    return { allowed: false, reason: "Pembayaran sudah LUNAS; metode tidak dapat diubah." };
  }
  return { allowed: true };
}

/** Pemohon menandai "Saya sudah bayar" — hanya setelah barang dikembalikan & metode dipilih. */
export function canClaimPaid(payment: PaymentSnapshot, unlocked: boolean): PaymentGuard {
  if (!unlocked) {
    return {
      allowed: false,
      reason:
        "Pembayaran dilakukan setelah barang dikembalikan. Selesaikan pengembalian barang terlebih dahulu.",
    };
  }
  if (!payment.metode) {
    return { allowed: false, reason: "Pilih metode pembayaran terlebih dahulu: Transfer/QRIS atau Tunai." };
  }
  if (payment.status === "LUNAS") {
    return { allowed: false, reason: "Pembayaran sudah LUNAS." };
  }
  return { allowed: true };
}

/** Admin mengonfirmasi pembayaran LUNAS — hanya setelah barang dikembalikan & metode dipilih. */
export function canConfirmPaid(payment: PaymentSnapshot, unlocked: boolean): PaymentGuard {
  if (!unlocked) {
    return {
      allowed: false,
      reason: "Pembayaran baru dapat dikonfirmasi setelah barang dikembalikan.",
    };
  }
  if (!payment.metode) {
    return { allowed: false, reason: "Tetapkan metode pembayaran terlebih dahulu: Transfer/QRIS atau Tunai." };
  }
  if (payment.status === "LUNAS") {
    return { allowed: false, reason: "Pembayaran sudah berstatus LUNAS." };
  }
  return { allowed: true };
}

/** Admin menolak klaim "sudah bayar" — hanya saat status MENUNGGU_KONFIRMASI. */
export function canRejectClaim(payment: PaymentSnapshot): PaymentGuard {
  if (payment.status !== "MENUNGGU_KONFIRMASI") {
    return { allowed: false, reason: "Tidak ada konfirmasi pembayaran yang menunggu." };
  }
  return { allowed: true };
}

/** Token QRIS dinamis: nominal integer rupiah positif. */
export function normalizeQrisAmount(amount: number): number | null {
  if (!Number.isFinite(amount)) return null;
  const rounded = Math.round(amount);
  if (rounded <= 0) return null;
  return rounded;
}

export interface TransferConfirmParams {
  kodeTiket: string;
  /** Nominal tagihan (Rp) yang ditransfer. */
  nominal: number;
  namaPemohon?: string | null;
}

/**
 * Pesan WhatsApp konfirmasi pembayaran transfer/QRIS yang sudah terisi kode
 * tiket, nama pemohon, dan nominal tagihan. Dikirim ke nomor konfirmasi resmi
 * (`PAYMENT_INFO.confirmWa`).
 */
export function buildTransferConfirmMessage(params: TransferConfirmParams): string {
  const lines = [
    "Halo Admin Rumah Tangga HIMA TI POLNES, saya ingin konfirmasi pembayaran penyewaan barang.",
    "",
    `Kode tiket: ${String(params.kodeTiket || "").trim()}`,
  ];
  const nama = String(params.namaPemohon || "").trim();
  if (nama) lines.push(`Nama pemohon: ${nama}`);
  lines.push(`Nominal pembayaran: ${formatRupiah(params.nominal)}`);
  lines.push(
    `Tujuan: ${PAYMENT_INFO.transfer.bank} a.n. ${PAYMENT_INFO.transfer.accountName} (${PAYMENT_INFO.transfer.accountNumber}) / QRIS ${PAYMENT_INFO.qris.merchant}`,
  );
  lines.push("");
  lines.push(
    "Bukti transfer/QRIS saya lampirkan di chat ini. Mohon dicek dan dikonfirmasi. Terima kasih.",
  );
  return lines.join("\n");
}

/** Tautan wa.me ke nomor konfirmasi pembayaran resmi dengan pesan terisi. */
export function transferConfirmWaUrl(params: TransferConfirmParams): string {
  return waLink(PAYMENT_INFO.confirmWa, buildTransferConfirmMessage(params));
}
