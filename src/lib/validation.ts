import { z } from "zod";
import {
  JENIS_LOAN_LIST,
  JENIS_POST_LIST,
  JENIS_SURAT_MASUK_LIST,
  KATEGORI_LIST,
  METODE_PEMBAYARAN_LIST,
  STATUS_FISIK_LIST,
  TIPE_LAYANAN_LIST,
  type JenisLoan,
} from "./constants";
import { isValidISODate, isValidWa, normalizeWa } from "./utils";

/**
 * Aturan surat: peminjaman wajib melampirkan surat (berkas atau foto isi surat),
 * sedangkan penyewaan tidak diwajibkan surat (boleh melampirkan bila ada).
 */
export function requiresLetter(jenis: JenisLoan): boolean {
  return jenis === "PEMINJAMAN";
}

export const submitLoanSchema = z
  .object({
    jenis: z.enum(JENIS_LOAN_LIST),
    namaPemohon: z
      .string()
      .trim()
      .min(2, "Nama pemohon minimal 2 karakter.")
      .max(150, "Nama pemohon maksimal 150 karakter."),
    instansiDivisi: z.string().trim().max(150, "Instansi/divisi maksimal 150 karakter.").optional().default(""),
    kontakWa: z
      .string()
      .trim()
      .refine((value) => isValidWa(value), "Nomor WhatsApp tidak valid. Contoh: 0812xxxxxxx."),
    tglMulai: z.string().refine((value) => isValidISODate(value), "Tanggal mulai tidak valid."),
    tglSelesai: z.string().refine((value) => isValidISODate(value), "Tanggal selesai tidak valid."),
    jenisSurat: z
      .enum(JENIS_SURAT_MASUK_LIST, {
        message: "Jenis surat masuk harus Surat Undangan atau Surat Peminjaman.",
      })
      .nullable()
      .optional(),
    /** Wajib untuk PENYEWAAN (TF/QRIS atau CASH); diabaikan untuk PEMINJAMAN. */
    metodePembayaran: z
      .enum(METODE_PEMBAYARAN_LIST, {
        message: "Metode pembayaran harus Transfer/QRIS atau Tunai (Cash).",
      })
      .nullable()
      .optional(),
    items: z
      .array(
        z.object({
          itemId: z.number().int().positive(),
          qty: z.number().int().min(1).max(999),
        }),
      )
      .min(1, "Keranjang masih kosong."),
  })
  .refine((data) => data.tglSelesai >= data.tglMulai, {
    message: "Tanggal selesai tidak boleh sebelum tanggal mulai.",
    path: ["tglSelesai"],
  })
  .refine((data) => !requiresLetter(data.jenis) || Boolean(data.jenisSurat), {
    message:
      "Peminjaman wajib melampirkan surat: pilih jenis surat masuk (Surat Undangan atau Surat Peminjaman) lalu unggah berkas atau minimal satu foto isi surat.",
    path: ["jenisSurat"],
  })
  .refine((data) => data.jenis !== "PENYEWAAN" || Boolean(data.metodePembayaran), {
    message: "Penyewaan wajib memilih metode pembayaran: Transfer/QRIS atau Tunai (Cash).",
    path: ["metodePembayaran"],
  });

export type SubmitLoanInput = z.infer<typeof submitLoanSchema>;

export const itemFormSchema = z.object({
  kode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{1,39}$/, "Kode hanya boleh huruf, angka, dan tanda hubung (2–40 karakter)."),
  nama: z.string().trim().min(2, "Nama barang minimal 2 karakter.").max(160, "Nama barang maksimal 160 karakter."),
  kategori: z.enum(KATEGORI_LIST, { message: "Kategori tidak valid." }),
  tipeLayanan: z.enum(TIPE_LAYANAN_LIST, { message: "Tipe layanan tidak valid." }),
  tarifSewa: z.coerce.number().int().min(0, "Tarif tidak boleh negatif.").max(1_000_000_000),
  stokTotal: z.coerce.number().int().min(1, "Stok minimal 1.").max(9999),
  statusFisik: z.enum(STATUS_FISIK_LIST),
  cpId: z
    .union([z.coerce.number().int().positive(), z.literal(""), z.null()])
    .optional()
    .transform((value) => (value === "" || value === null || value === undefined ? null : Number(value))),
  deskripsi: z.string().trim().max(2000, "Deskripsi maksimal 2000 karakter.").optional().default(""),
  kelengkapan: z.string().trim().max(2000, "Kelengkapan maksimal 2000 karakter.").optional().default(""),
});

export type ItemFormInput = z.infer<typeof itemFormSchema>;

export const cpSchema = z.object({
  nama: z.string().trim().min(2, "Nama CP minimal 2 karakter.").max(120, "Nama CP maksimal 120 karakter."),
  divisi: z.string().trim().max(120, "Divisi maksimal 120 karakter.").optional().default(""),
  noWa: z
    .string()
    .trim()
    .refine((value) => isValidWa(value), "Nomor WhatsApp tidak valid. Contoh: 0812xxxxxxx.")
    .transform((value) => normalizeWa(value)),
  kategoriScope: z.enum([...KATEGORI_LIST, "UMUM"], { message: "Cakupan kategori tidak valid." }),
  aktif: z.boolean().optional().default(true),
});

export type CpInput = z.infer<typeof cpSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

export const registerSchema = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 karakter.").max(160, "Nama maksimal 160 karakter."),
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(8, "Kata sandi minimal 8 karakter.").max(200),
  noWa: z
    .string()
    .trim()
    .max(40, "Nomor WhatsApp maksimal 40 karakter.")
    .optional()
    .default(""),
  instansi: z
    .string()
    .trim()
    .max(255, "Instansi/divisi maksimal 255 karakter.")
    .optional()
    .default(""),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const verifyActionSchema = z.object({
  action: z.enum(["approve", "revision", "reject", "resolve"]),
  note: z.string().trim().max(1000, "Catatan maksimal 1000 karakter.").optional().default(""),
});

export const ticketQuerySchema = z.object({
  kode: z.string().trim().min(4, "Kode tiket tidak valid.").max(40),
  verifikasi: z.string().trim().min(2, "Isi nama pemohon atau nomor WhatsApp.").max(150),
});

/** Pengaturan QRIS merchant di panel admin. */
export const paymentSettingsSchema = z.object({
  mode: z.enum(["DYNAMIC", "IMAGE"], {
    message: "Mode QRIS harus Dinamis (payload) atau Gambar statis.",
  }),
  merchant: z
    .string()
    .trim()
    .max(60, "Nama merchant maksimal 60 karakter.")
    .optional()
    .default(""),
  note: z.string().trim().max(600, "Catatan pembayaran maksimal 600 karakter.").optional().default(""),
  payload: z.string().trim().optional().default(""),
});

export type PaymentSettingsInput = z.infer<typeof paymentSettingsSchema>;

export const jenisSuratMasukSchema = z.enum(JENIS_SURAT_MASUK_LIST, {
  message: "Pilih jenis surat masuk: Surat Undangan atau Surat Peminjaman.",
});

/** Batas jumlah foto isi surat per pengajuan/revisi. */
export const MAX_FOTO_ISI_SURAT = 5;

export function zodMessage(error: z.ZodError): string {
  return error.issues[0]?.message || "Data yang dikirim tidak valid.";
}

/* ---------- Berita & Agenda (konten homepage) ---------- */

export const postFormSchema = z
  .object({
    jenis: z.enum(JENIS_POST_LIST, { message: "Jenis konten harus Berita atau Acara." }),
    judul: z
      .string()
      .trim()
      .min(4, "Judul minimal 4 karakter.")
      .max(160, "Judul maksimal 160 karakter."),
    kategori: z.string().trim().max(40, "Kategori maksimal 40 karakter.").optional().default(""),
    ringkasan: z
      .string()
      .trim()
      .max(320, "Ringkasan maksimal 320 karakter.")
      .optional()
      .default(""),
    konten: z.string().trim().max(12000, "Isi konten maksimal 12.000 karakter.").optional().default(""),
    tanggalMulai: z.string().refine((value) => isValidISODate(value), "Tanggal tidak valid."),
    tanggalSelesai: z.string().trim().optional().default(""),
    waktu: z.string().trim().max(80, "Waktu maksimal 80 karakter.").optional().default(""),
    lokasi: z.string().trim().max(180, "Lokasi maksimal 180 karakter.").optional().default(""),
    tautanPendaftaran: z
      .string()
      .trim()
      .max(500, "Tautan pendaftaran maksimal 500 karakter.")
      .optional()
      .default(""),
    penulis: z.string().trim().max(100, "Penulis maksimal 100 karakter.").optional().default(""),
    published: z.boolean().optional().default(true),
  })
  .refine((data) => !data.tanggalSelesai || isValidISODate(data.tanggalSelesai), {
    message: "Tanggal selesai tidak valid.",
    path: ["tanggalSelesai"],
  })
  .refine((data) => !data.tanggalSelesai || data.tanggalSelesai >= data.tanggalMulai, {
    message: "Tanggal selesai tidak boleh sebelum tanggal mulai.",
    path: ["tanggalSelesai"],
  })
  .refine((data) => !data.tautanPendaftaran || /^https?:\/\/\S+$/i.test(data.tautanPendaftaran), {
    message: "Tautan pendaftaran harus diawali http:// atau https://.",
    path: ["tautanPendaftaran"],
  });

export type PostFormInput = z.infer<typeof postFormSchema>;

/** Membaca field teks FormData berita/acara lalu memvalidasinya dengan Zod. */
export function parsePostFormData(
  formData: FormData,
): { ok: true; data: PostFormInput } | { ok: false; error: string } {
  const publishedRaw = formData.get("published");
  const published =
    publishedRaw === null
      ? true
      : ["true", "1", "on", "yes"].includes(String(publishedRaw).toLowerCase());
  const parsed = postFormSchema.safeParse({
    jenis: String(formData.get("jenis") ?? ""),
    judul: String(formData.get("judul") ?? ""),
    kategori: String(formData.get("kategori") ?? ""),
    ringkasan: String(formData.get("ringkasan") ?? ""),
    konten: String(formData.get("konten") ?? ""),
    tanggalMulai: String(formData.get("tanggalMulai") ?? ""),
    tanggalSelesai: String(formData.get("tanggalSelesai") ?? ""),
    waktu: String(formData.get("waktu") ?? ""),
    lokasi: String(formData.get("lokasi") ?? ""),
    tautanPendaftaran: String(formData.get("tautanPendaftaran") ?? ""),
    penulis: String(formData.get("penulis") ?? ""),
    published,
  });
  if (!parsed.success) return { ok: false, error: zodMessage(parsed.error) };
  const data = parsed.data;
  // Kolom khusus acara tidak disimpan untuk berita (dan sebaliknya tanggal
  // selesai dikosongkan untuk berita agar tidak dianggap acara berlangsung).
  if (data.jenis === "BERITA") {
    data.tanggalSelesai = "";
    data.waktu = "";
    data.lokasi = "";
    data.tautanPendaftaran = "";
  }
  return { ok: true, data };
}

/** Membaca field teks FormData barang lalu memvalidasinya dengan Zod. */
export function parseItemFormData(
  formData: FormData,
): { ok: true; data: ItemFormInput } | { ok: false; error: string } {
  const parsed = itemFormSchema.safeParse({
    kode: String(formData.get("kode") ?? ""),
    nama: String(formData.get("nama") ?? ""),
    kategori: String(formData.get("kategori") ?? ""),
    tipeLayanan: String(formData.get("tipeLayanan") ?? ""),
    tarifSewa: String(formData.get("tarifSewa") ?? "0"),
    stokTotal: String(formData.get("stokTotal") ?? "1"),
    statusFisik: String(formData.get("statusFisik") ?? "NORMAL"),
    cpId: String(formData.get("cpId") ?? ""),
    deskripsi: String(formData.get("deskripsi") ?? ""),
    kelengkapan: String(formData.get("kelengkapan") ?? ""),
  });
  if (!parsed.success) return { ok: false, error: zodMessage(parsed.error) };
  const data = parsed.data;
  if (data.tipeLayanan === "INTERNAL") data.tarifSewa = 0;
  return { ok: true, data };
}
