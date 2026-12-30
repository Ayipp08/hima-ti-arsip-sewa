import { describe, expect, it } from "vitest";
import {
  computeAvailability,
  isLockingStatus,
  katalogStatus,
  rangesOverlap,
} from "./availability";
import { LOCKING_STATUS_BARANG } from "./constants";

describe("rangesOverlap", () => {
  it("menganggap irisan satu hari sebagai bentrok (inklusif)", () => {
    expect(rangesOverlap("2026-01-01", "2026-01-03", "2026-01-03", "2026-01-05")).toBe(true);
  });

  it("menganggap rentang bersebelahan tanpa irisan sebagai tidak bentrok", () => {
    expect(rangesOverlap("2026-01-01", "2026-01-03", "2026-01-04", "2026-01-06")).toBe(false);
  });

  it("mendeteksi rentang yang termuat penuh di dalam rentang lain", () => {
    expect(rangesOverlap("2026-01-01", "2026-01-31", "2026-01-10", "2026-01-12")).toBe(true);
  });
});

describe("isLockingStatus", () => {
  it("hanya status pengunci yang dianggap memakai stok", () => {
    for (const status of LOCKING_STATUS_BARANG) {
      expect(isLockingStatus(status)).toBe(true);
    }
    expect(isLockingStatus("DRAFT_PENGAJUAN")).toBe(false);
    expect(isLockingStatus("SELESAI_DIKEMBALIKAN")).toBe(false);
    expect(isLockingStatus("BERMASALAH")).toBe(false);
  });
});

describe("katalogStatus", () => {
  it("maintenance selalu MAINTENANCE walau stok tersedia", () => {
    expect(katalogStatus("MAINTENANCE", 3)).toBe("MAINTENANCE");
  });

  it("tersedia 0 menjadi DIPINJAM", () => {
    expect(katalogStatus("NORMAL", 0)).toBe("DIPINJAM");
  });

  it("tersedia lebih dari 0 menjadi READY", () => {
    expect(katalogStatus("NORMAL", 2)).toBe("READY");
  });
});

describe("computeAvailability", () => {
  const items = [
    { id: 1, stokTotal: 3, statusFisik: "NORMAL" as const },
    { id: 2, stokTotal: 2, statusFisik: "NORMAL" as const },
    { id: 3, stokTotal: 2, statusFisik: "MAINTENANCE" as const },
  ];
  const bookings = [
    {
      loanId: 10,
      itemId: 1,
      qty: 2,
      statusBarang: "SEDANG_DIPINJAM" as const,
      tglMulai: "2026-02-01",
      tglSelesai: "2026-02-03",
    },
    {
      loanId: 11,
      itemId: 1,
      qty: 1,
      statusBarang: "DISETUJUI_MENUNGGU_AMBIL" as const,
      tglMulai: "2026-02-03",
      tglSelesai: "2026-02-05",
    },
    {
      loanId: 12,
      itemId: 1,
      qty: 1,
      statusBarang: "DRAFT_PENGAJUAN" as const,
      tglMulai: "2026-02-01",
      tglSelesai: "2026-02-03",
    },
    {
      loanId: 13,
      itemId: 2,
      qty: 2,
      statusBarang: "TERLAMBAT" as const,
      tglMulai: "2026-01-20",
      tglSelesai: "2026-01-31",
    },
  ];

  it("mengurangi stok hanya dari transaksi pengunci yang bentrok tanggal", () => {
    const result = computeAvailability(items, bookings, "2026-02-02", "2026-02-04");
    expect(result.get(1)).toEqual({ itemId: 1, tersedia: 0, terpakai: 3, status: "DIPINJAM" });
    expect(result.get(2)).toEqual({ itemId: 2, tersedia: 2, terpakai: 0, status: "READY" });
    expect(result.get(3)).toEqual({
      itemId: 3,
      tersedia: 0,
      terpakai: 0,
      status: "MAINTENANCE",
    });
  });

  it("tidak pernah menghasilkan tersedia negatif", () => {
    const result = computeAvailability(items, bookings, "2026-02-02", "2026-02-04");
    expect(result.get(1)?.tersedia).toBeGreaterThanOrEqual(0);
  });

  it("mengabaikan transaksi yang dikecualikan lewat excludeLoanId", () => {
    const result = computeAvailability(items, bookings, "2026-02-02", "2026-02-04", {
      excludeLoanId: 10,
    });
    expect(result.get(1)).toEqual({ itemId: 1, tersedia: 2, terpakai: 1, status: "READY" });
  });
});
