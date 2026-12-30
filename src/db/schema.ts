import { datetime, int, mysqlTable, text } from "drizzle-orm/mysql-core";
import type {
  JenisLoan,
  JenisPost,
  JenisSuratMasuk,
  Kategori,
  MetodePembayaran,
  StatusBarang,
  StatusFisik,
  StatusPembayaran,
  StatusSurat,
  TipeDokumen,
  TipeLayanan,
} from "@/lib/constants";

function now(): Date {
  return new Date();
}

export const contactPersons = mysqlTable("contact_persons", {
  id: int("id").autoincrement().primaryKey(),
  nama: text("nama").notNull(),
  divisi: text("divisi"),
  noWa: text("no_wa").notNull(),
  kategoriScope: text("kategori_scope"),
  aktif: int("aktif").$type<boolean>().notNull().default(true),
  createdAt: datetime("created_at", { mode: "date" }).notNull().$defaultFn(now),
});

export const items = mysqlTable("items", {
  id: int("id").autoincrement().primaryKey(),
  kode: text("kode").notNull(),
  nama: text("nama").notNull(),
  kategori: text("kategori").$type<Kategori>().notNull(),
  tipeLayanan: text("tipe_layanan").$type<TipeLayanan>().notNull().default("KEDUANYA"),
  tarifSewa: int("tarif_sewa").notNull().default(0),
  stokTotal: int("stok_total").notNull().default(1),
  statusFisik: text("status_fisik").$type<StatusFisik>().notNull().default("NORMAL"),
  deskripsi: text("deskripsi"),
  kelengkapan: text("kelengkapan"),
  fotoUrl: text("foto_url"),
  cpId: int("cp_id").references(() => contactPersons.id, { onDelete: "set null" }),
  archivedAt: datetime("archived_at", { mode: "date" }),
  createdAt: datetime("created_at", { mode: "date" }).notNull().$defaultFn(now),
});

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  nama: text("nama").notNull(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  noWa: text("no_wa"),
  instansi: text("instansi"),
  peran: text("peran").notNull().default("PUBLIK"),
  aktif: int("aktif").notNull().default(1),
  createdAt: datetime("created_at", { mode: "date" }).notNull().$defaultFn(now),
  updatedAt: datetime("updated_at", { mode: "date" }).notNull().$defaultFn(now),
});

export const sessions = mysqlTable("sessions", {
  id: text("id").primaryKey(),
  userId: int("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: datetime("expires_at", { mode: "date" }).notNull(),
  createdAt: datetime("created_at", { mode: "date" }).notNull().$defaultFn(now),
});

export const loans = mysqlTable("loans", {
  id: int("id").autoincrement().primaryKey(),
  kodeTiket: text("kode_tiket").notNull(),
  jenis: text("jenis").$type<JenisLoan>().notNull(),
  userId: int("user_id").references(() => users.id, { onDelete: "set null" }),
  namaPemohon: text("nama_pemohon").notNull(),
  instansiDivisi: text("instansi_divisi"),
  kontakWa: text("kontak_wa").notNull(),
  tglMulai: text("tgl_mulai").notNull(),
  tglSelesai: text("tgl_selesai").notNull(),
  statusSurat: text("status_surat").$type<StatusSurat>().notNull().default("MENUNGGU_VERIFIKASI"),
  statusBarang: text("status_barang").$type<StatusBarang>().notNull().default("DRAFT_PENGAJUAN"),
  catatanAdmin: text("catatan_admin"),
  checklistKeluar: text("checklist_keluar").notNull().default("[]"),
  checklistKembali: text("checklist_kembali").notNull().default("[]"),
  createdAt: datetime("created_at", { mode: "date" }).notNull().$defaultFn(now),
  updatedAt: datetime("updated_at", { mode: "date" }).notNull().$defaultFn(now),
  diserahkanPada: datetime("diserahkan_pada", { mode: "date" }),
  dikembalikanPada: datetime("dikembalikan_pada", { mode: "date" }),
});

export const loanItems = mysqlTable("loan_items", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
  itemId: int("item_id").notNull().references(() => items.id),
  qty: int("qty").notNull().default(1),
  kondisiKeluar: text("kondisi_keluar"),
  kondisiMasuk: text("kondisi_masuk"),
});

export const documents = mysqlTable("documents", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
  tipeDokumen: text("tipe_dokumen").$type<TipeDokumen>().notNull(),
  /** Khusus surat masuk: UNDANGAN atau PEMINJAMAN. */
  jenisSurat: text("jenis_surat").$type<JenisSuratMasuk | null>(),
  filePath: text("file_path").notNull(),
  statusVerifikasi: text("status_verifikasi")
    .$type<"PENDING" | "VALID" | "REVISI">()
    .notNull()
    .default("PENDING"),
  originalName: text("original_name"),
  mimeType: text("mime_type"),
  sizeBytes: int("size_bytes"),
  fase: text("fase").$type<"KELUAR" | "KEMBALI" | null>(),
  uploadedAt: datetime("uploaded_at", { mode: "date" }).notNull().$defaultFn(now),
});

export const loanLogs = mysqlTable("loan_logs", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
  aksi: text("aksi").notNull(),
  aktor: text("aktor").notNull(),
  catatan: text("catatan"),
  track: text("track").$type<"SURAT" | "BARANG" | "PEMBAYARAN" | "SISTEM">().notNull().default("SISTEM"),
  createdAt: datetime("created_at", { mode: "date" }).notNull().$defaultFn(now),
});

export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  loanId: int("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
  jumlah: int("jumlah").notNull().default(0),
  metode: text("metode").$type<MetodePembayaran | null>(),
  status: text("status").$type<StatusPembayaran>().notNull().default("BELUM_BAYAR"),
  diklaimPada: datetime("diklaim_pada", { mode: "date" }),
  dibayarPada: datetime("dibayar_pada", { mode: "date" }),
  dikonfirmasiOleh: text("dikonfirmasi_oleh"),
  catatan: text("catatan"),
  createdAt: datetime("created_at", { mode: "date" }).notNull().$defaultFn(now),
  updatedAt: datetime("updated_at", { mode: "date" }).notNull().$defaultFn(now),
});

export const posts = mysqlTable("posts", {
  id: int("id").autoincrement().primaryKey(),
  jenis: text("jenis").$type<JenisPost>().notNull().default("BERITA"),
  judul: text("judul").notNull(),
  kategori: text("kategori"),
  ringkasan: text("ringkasan").notNull().default(""),
  konten: text("konten"),
  posterFile: text("poster_file"),
  tanggalMulai: text("tanggal_mulai").notNull(),
  tanggalSelesai: text("tanggal_selesai"),
  waktu: text("waktu"),
  lokasi: text("lokasi"),
  tautanPendaftaran: text("tautan_pendaftaran"),
  penulis: text("penulis"),
  published: int("published").$type<boolean>().notNull().default(true),
  createdAt: datetime("created_at", { mode: "date" }).notNull().$defaultFn(now),
  updatedAt: datetime("updated_at", { mode: "date" }).notNull().$defaultFn(now),
});

export const settings = mysqlTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: datetime("updated_at", { mode: "date" }).notNull().$defaultFn(now),
});
