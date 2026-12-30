import { describe, expect, it } from "vitest";
import {
  addDaysISO,
  daysInclusive,
  estimatedCost,
  formatRupiah,
  formatWaDisplay,
  initials,
  isValidISODate,
  isValidWa,
  normalizeWa,
  safeOriginalName,
} from "./utils";

describe("normalisasi & validasi WhatsApp", () => {
  it("mengubah awalan 0 dan 8 menjadi 62", () => {
    expect(normalizeWa("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeWa("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalizeWa("81234567890")).toBe("6281234567890");
  });

  it("memvalidasi nomor Indonesia yang wajar", () => {
    expect(isValidWa("081234567890")).toBe(true);
    expect(isValidWa("6281234567890")).toBe(true);
    expect(isValidWa("12345")).toBe(false);
    expect(isValidWa("bukan nomor")).toBe(false);
  });

  it("memformat nomor untuk tampilan", () => {
    expect(formatWaDisplay("6281234567890")).toBe("+62 812-3456-7890");
    expect(formatWaDisplay("6281268487626")).toBe("+62 812-6848-7626");
    expect(formatWaDisplay("6289644956677")).toBe("+62 896-4495-6677");
    expect(formatWaDisplay("")).toBe("-");
  });
});

describe("tanggal & durasi", () => {
  it("memvalidasi tanggal ISO dengan benar (menolak tanggal mustahil)", () => {
    expect(isValidISODate("2026-02-28")).toBe(true);
    expect(isValidISODate("2026-02-30")).toBe(false);
    expect(isValidISODate("28-02-2026")).toBe(false);
    expect(isValidISODate("")).toBe(false);
  });

  it("menambah hari melewati batas bulan", () => {
    expect(addDaysISO("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDaysISO("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("menghitung hari inklusif dan mengembalikan 0 untuk rentang terbalik", () => {
    expect(daysInclusive("2026-02-01", "2026-02-01")).toBe(1);
    expect(daysInclusive("2026-02-01", "2026-02-03")).toBe(3);
    expect(daysInclusive("2026-02-03", "2026-02-01")).toBe(0);
  });
});

describe("estimasi biaya", () => {
  const lines = [
    { tarifSewa: 50_000, qty: 2 },
    { tarifSewa: 10_000, qty: 1 },
  ];

  it("peminjaman internal selalu gratis", () => {
    expect(estimatedCost("PEMINJAMAN", 3, lines)).toBe(0);
  });

  it("penyewaan = total tarif × qty × hari inklusif", () => {
    expect(estimatedCost("PENYEWAAN", 2, lines)).toBe(220_000);
  });

  it("durasi minimal dihitung satu hari", () => {
    expect(estimatedCost("PENYEWAAN", 0, lines)).toBe(110_000);
  });
});

describe("format & util lain", () => {
  it("memformat rupiah gaya Indonesia", () => {
    expect(formatRupiah(150_000)).toBe("Rp 150.000");
    expect(formatRupiah(0)).toBe("Rp 0");
    expect(formatRupiah(Number.NaN)).toBe("Rp 0");
  });

  it("mengambil inisial nama maksimal dua huruf", () => {
    expect(initials("Raka Pratama")).toBe("RP");
    expect(initials("")).toBe("HT");
  });

  it("membersihkan nama berkas berbahaya", () => {
    expect(safeOriginalName('surat:"akhir".pdf')).toBe("surat__akhir_.pdf");
    expect(safeOriginalName("")).toBe("berkas");
  });
});
