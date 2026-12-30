import { describe, expect, it } from "vitest";
import {
  cpSchema,
  jenisSuratMasukSchema,
  parseItemFormData,
  requiresLetter,
  submitLoanSchema,
} from "./validation";

describe("requiresLetter", () => {
  it("hanya peminjaman yang diwajibkan melampirkan surat", () => {
    expect(requiresLetter("PEMINJAMAN")).toBe(true);
    expect(requiresLetter("PENYEWAAN")).toBe(false);
  });
});

describe("submitLoanSchema", () => {
  const multiItems = [
    { itemId: 1, qty: 3 },
    { itemId: 2, qty: 2 },
    { itemId: 3, qty: 1 },
    { itemId: 4, qty: 3 },
  ];
  const base = {
    jenis: "PENYEWAAN",
    namaPemohon: "Raka Pratama",
    instansiDivisi: "HIMA TI",
    kontakWa: "081234567890",
    tglMulai: "2026-03-01",
    tglSelesai: "2026-03-03",
    metodePembayaran: "TRANSFER",
    items: multiItems,
  };

  it("menerima pengajuan penyewaan tanpa surat dengan banyak barang dan jumlah", () => {
    const parsed = submitLoanSchema.safeParse({ ...base, jenisSurat: null });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.items).toEqual(multiItems);
      expect(parsed.data.metodePembayaran).toBe("TRANSFER");
    }
  });

  it("mewajibkan metode pembayaran untuk penyewaan (TRANSFER atau CASH)", () => {
    const { metodePembayaran: _omitted, ...withoutMethod } = base;
    void _omitted;
    expect(submitLoanSchema.safeParse(withoutMethod).success).toBe(false);
    expect(submitLoanSchema.safeParse({ ...base, metodePembayaran: null }).success).toBe(false);
    expect(submitLoanSchema.safeParse({ ...base, metodePembayaran: "TRANSFER" }).success).toBe(true);
    expect(submitLoanSchema.safeParse({ ...base, metodePembayaran: "CASH" }).success).toBe(true);
    expect(submitLoanSchema.safeParse({ ...base, metodePembayaran: "QRIS" }).success).toBe(false);
    const parsed = submitLoanSchema.parse({ ...base, metodePembayaran: "CASH" });
    expect(parsed.metodePembayaran).toBe("CASH");
  });

  it("peminjaman tidak membutuhkan metode pembayaran meski dikirim null", () => {
    expect(
      submitLoanSchema.safeParse({
        ...base,
        jenis: "PEMINJAMAN",
        jenisSurat: "UNDANGAN",
        metodePembayaran: null,
      }).success,
    ).toBe(true);
  });

  it("mewajibkan jenis surat untuk peminjaman (surat wajib)", () => {
    expect(submitLoanSchema.safeParse({ ...base, jenis: "PEMINJAMAN" }).success).toBe(false);
    expect(
      submitLoanSchema.safeParse({ ...base, jenis: "PEMINJAMAN", jenisSurat: null }).success,
    ).toBe(false);
    expect(
      submitLoanSchema.safeParse({ ...base, jenis: "PEMINJAMAN", jenisSurat: "UNDANGAN" })
        .success,
    ).toBe(true);
    expect(
      submitLoanSchema.safeParse({ ...base, jenis: "PEMINJAMAN", jenisSurat: "PEMINJAMAN" })
        .success,
    ).toBe(true);
  });

  it("menerima penyewaan dengan surat opsional dan menolak jenis surat tidak dikenal", () => {
    expect(
      submitLoanSchema.safeParse({ ...base, jenis: "PENYEWAAN", jenisSurat: "UNDANGAN" })
        .success,
    ).toBe(true);
    expect(
      submitLoanSchema.safeParse({ ...base, jenis: "PENYEWAAN", jenisSurat: "LAINNYA" }).success,
    ).toBe(false);
  });

  it("menolak tanggal selesai sebelum tanggal mulai", () => {
    const parsed = submitLoanSchema.safeParse({ ...base, tglSelesai: "2026-02-28" });
    expect(parsed.success).toBe(false);
  });

  it("menolak keranjang kosong, qty nol, dan nomor WA tidak valid", () => {
    expect(submitLoanSchema.safeParse({ ...base, items: [] }).success).toBe(false);
    expect(
      submitLoanSchema.safeParse({ ...base, items: [{ itemId: 1, qty: 0 }] }).success,
    ).toBe(false);
    expect(submitLoanSchema.safeParse({ ...base, kontakWa: "123" }).success).toBe(false);
  });
});

describe("jenisSuratMasukSchema", () => {
  it("hanya menerima dua jenis surat masuk", () => {
    expect(jenisSuratMasukSchema.safeParse("UNDANGAN").success).toBe(true);
    expect(jenisSuratMasukSchema.safeParse("PEMINJAMAN").success).toBe(true);
    expect(jenisSuratMasukSchema.safeParse("").success).toBe(false);
    expect(jenisSuratMasukSchema.safeParse("SURAT_LAIN").success).toBe(false);
  });
});

describe("cpSchema", () => {
  it("menormalisasi nomor WA dan memakai aktif default true", () => {
    const parsed = cpSchema.parse({
      nama: "Admin Rumah Tangga",
      divisi: "Rumah Tangga",
      noWa: "0812-6848-7626",
      kategoriScope: "UMUM",
    });
    expect(parsed.noWa).toBe("6281268487626");
    expect(parsed.aktif).toBe(true);
  });

  it("menolak cakupan kategori yang tidak dikenal", () => {
    const parsed = cpSchema.safeParse({
      nama: "Admin",
      noWa: "081200000001",
      kategoriScope: "LAINNYA",
    });
    expect(parsed.success).toBe(false);
  });
});

describe("parseItemFormData", () => {
  function buildForm(overrides: Record<string, string> = {}): FormData {
    const form = new FormData();
    const values: Record<string, string> = {
      kode: "aud-spk-01",
      nama: "Speaker Aktif",
      kategori: "AUDIO",
      tipeLayanan: "SEWA",
      tarifSewa: "75000",
      stokTotal: "2",
      statusFisik: "NORMAL",
      cpId: "1",
      deskripsi: "Speaker aktif 12 inci",
      kelengkapan: "Unit speaker\nKabel power",
      ...overrides,
    };
    for (const [key, value] of Object.entries(values)) form.set(key, value);
    return form;
  }

  it("mengubah kode menjadi huruf besar dan mempertahankan tarif sewa", () => {
    const result = parseItemFormData(buildForm());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.kode).toBe("AUD-SPK-01");
      expect(result.data.tarifSewa).toBe(75_000);
      expect(result.data.cpId).toBe(1);
    }
  });

  it("memaksa tarif menjadi 0 untuk layanan internal", () => {
    const result = parseItemFormData(buildForm({ tipeLayanan: "INTERNAL", tarifSewa: "50000" }));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.tarifSewa).toBe(0);
  });

  it("menolak kode dengan karakter tidak diizinkan", () => {
    const result = parseItemFormData(buildForm({ kode: "spasi tidak boleh!" }));
    expect(result.ok).toBe(false);
  });
});
