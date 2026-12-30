import { describe, expect, it } from "vitest";
import {
  buildTransferConfirmMessage,
  canAdminChangeMethod,
  canApplicantChangeMethod,
  canClaimPaid,
  canConfirmPaid,
  canRejectClaim,
  isPaymentUnlocked,
  normalizeQrisAmount,
  paymentAmount,
  requiresPayment,
  transferConfirmWaUrl,
} from "./payment";

describe("aturan pembayaran penyewaan", () => {
  it("hanya penyewaan yang memiliki tagihan", () => {
    expect(requiresPayment("PENYEWAAN")).toBe(true);
    expect(requiresPayment("PEMINJAMAN")).toBe(false);
  });

  it("pembayaran terkunci sampai barang dikembalikan", () => {
    expect(isPaymentUnlocked("SELESAI_DIKEMBALIKAN", 1_700_000_000_000)).toBe(true);
    expect(isPaymentUnlocked("BERMASALAH", 1_700_000_000_000)).toBe(true);
    expect(isPaymentUnlocked("SELESAI_DIKEMBALIKAN", null)).toBe(false);
    expect(isPaymentUnlocked("SEDANG_DIPINJAM", 1_700_000_000_000)).toBe(false);
    expect(isPaymentUnlocked("TERLAMBAT", null)).toBe(false);
    expect(isPaymentUnlocked("DRAFT_PENGAJUAN", null)).toBe(false);
  });

  it("menghitung nominal sewa: tarif x qty x hari inklusif", () => {
    const lines = [
      { tarifSewa: 150_000, qty: 2 },
      { tarifSewa: 50_000, qty: 1 },
    ];
    expect(paymentAmount("PENYEWAAN", "2026-03-01", "2026-03-03", lines)).toBe(350_000 * 3);
    expect(paymentAmount("PEMINJAMAN", "2026-03-01", "2026-03-03", lines)).toBe(0);
  });

  it("pemohon hanya bisa klaim bayar setelah kembali & metode dipilih", () => {
    expect(canClaimPaid({ metode: "TRANSFER", status: "BELUM_BAYAR" }, false).allowed).toBe(false);
    expect(canClaimPaid({ metode: null, status: "BELUM_BAYAR" }, true).allowed).toBe(false);
    expect(canClaimPaid({ metode: "TRANSFER", status: "BELUM_BAYAR" }, true).allowed).toBe(true);
    expect(canClaimPaid({ metode: "CASH", status: "MENUNGGU_KONFIRMASI" }, true).allowed).toBe(true);
    expect(canClaimPaid({ metode: "CASH", status: "LUNAS" }, true).allowed).toBe(false);
  });

  it("admin hanya bisa konfirmasi lunas setelah kembali & metode dipilih", () => {
    expect(canConfirmPaid({ metode: "CASH", status: "BELUM_BAYAR" }, false).allowed).toBe(false);
    expect(canConfirmPaid({ metode: null, status: "BELUM_BAYAR" }, true).allowed).toBe(false);
    expect(canConfirmPaid({ metode: "CASH", status: "BELUM_BAYAR" }, true).allowed).toBe(true);
    expect(canConfirmPaid({ metode: "TRANSFER", status: "MENUNGGU_KONFIRMASI" }, true).allowed).toBe(true);
    expect(canConfirmPaid({ metode: "TRANSFER", status: "LUNAS" }, true).allowed).toBe(false);
  });

  it("penolakan klaim hanya saat menunggu konfirmasi", () => {
    expect(canRejectClaim({ metode: "TRANSFER", status: "MENUNGGU_KONFIRMASI" }).allowed).toBe(true);
    expect(canRejectClaim({ metode: "TRANSFER", status: "BELUM_BAYAR" }).allowed).toBe(false);
    expect(canRejectClaim({ metode: "TRANSFER", status: "LUNAS" }).allowed).toBe(false);
  });

  it("ganti metode: pemohon terkunci saat menunggu konfirmasi, admin boleh sampai lunas", () => {
    expect(canApplicantChangeMethod({ metode: "TRANSFER", status: "BELUM_BAYAR" }).allowed).toBe(true);
    expect(canApplicantChangeMethod({ metode: "TRANSFER", status: "MENUNGGU_KONFIRMASI" }).allowed).toBe(false);
    expect(canApplicantChangeMethod({ metode: "TRANSFER", status: "LUNAS" }).allowed).toBe(false);
    expect(canAdminChangeMethod({ metode: "TRANSFER", status: "MENUNGGU_KONFIRMASI" }).allowed).toBe(true);
    expect(canAdminChangeMethod({ metode: "TRANSFER", status: "LUNAS" }).allowed).toBe(false);
  });

  it("normalisasi nominal QRIS harus bilangan bulat positif", () => {
    expect(normalizeQrisAmount(150_000)).toBe(150_000);
    expect(normalizeQrisAmount(150_000.4)).toBe(150_000);
    expect(normalizeQrisAmount(0)).toBeNull();
    expect(normalizeQrisAmount(-5)).toBeNull();
    expect(normalizeQrisAmount(Number.NaN)).toBeNull();
  });

  it("pesan & tautan konfirmasi pembayaran transfer memuat tiket, nominal, rekening, dan nomor WA resmi", () => {
    const message = buildTransferConfirmMessage({
      kodeTiket: "DRT-2026-0008",
      namaPemohon: "Yoga Prasetya",
      nominal: 275_000,
    });
    expect(message).toContain("DRT-2026-0008");
    expect(message).toContain("Yoga Prasetya");
    expect(message).toContain("Rp 275.000");
    expect(message).toContain("Bank Mandiri");
    expect(message).toContain("1480026059579");
    expect(message).toContain("SITI FATONAH");
    expect(message).toContain("HIMA TI, Konter");

    const url = transferConfirmWaUrl({
      kodeTiket: "DRT-2026-0008",
      namaPemohon: "Yoga Prasetya",
      nominal: 275_000,
    });
    expect(url.startsWith("https://wa.me/6283813416348?text=")).toBe(true);
    expect(decodeURIComponent(url.split("?text=")[1])).toBe(message);
  });
});
