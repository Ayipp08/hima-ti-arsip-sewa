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
} from "./constants";

export interface ContactDTO {
  id: number;
  nama: string;
  divisi: string;
  noWa: string;
  kategoriScope: string;
  aktif: boolean;
}

export interface ItemDTO {
  id: number;
  kode: string;
  nama: string;
  kategori: Kategori;
  tipeLayanan: TipeLayanan;
  tarifSewa: number;
  stokTotal: number;
  statusFisik: StatusFisik;
  deskripsi: string;
  kelengkapan: string[];
  fotoUrl: string | null;
  cpId: number | null;
  cp: ContactDTO | null;
  archivedAt: number | null;
  createdAt: number;
}

export type KatalogStatus = "READY" | "DIPINJAM" | "MAINTENANCE";

export interface AvailabilityDTO {
  itemId: number;
  tersedia: number;
  terpakai: number;
  status: KatalogStatus;
}

export interface CatalogItemDTO extends ItemDTO {
  tersedia: number;
  statusKatalog: KatalogStatus;
}

export interface LoanItemDTO {
  id: number;
  itemId: number;
  kode: string;
  nama: string;
  kategori: Kategori;
  fotoUrl: string | null;
  tarifSewa: number;
  tipeLayanan: TipeLayanan;
  qty: number;
  kondisiKeluar: string | null;
  kondisiMasuk: string | null;
  kelengkapan: string[];
}

export interface DocumentDTO {
  id: number;
  loanId: number;
  tipeDokumen: TipeDokumen;
  jenisSurat: JenisSuratMasuk | null;
  statusVerifikasi: "PENDING" | "VALID" | "REVISI";
  originalName: string;
  mimeType: string;
  sizeBytes: number | null;
  fase: "KELUAR" | "KEMBALI" | null;
  uploadedAt: number;
}

export type LoanLogTrack = "SURAT" | "BARANG" | "PEMBAYARAN" | "SISTEM";

export interface LoanLogDTO {
  id: number;
  loanId: number;
  aksi: string;
  aktor: string;
  catatan: string | null;
  track: LoanLogTrack;
  createdAt: number;
}

/** Tagihan pembayaran penyewaan (1 baris per transaksi PENYEWAAN). */
export interface PaymentDTO {
  id: number;
  loanId: number;
  jumlah: number;
  metode: MetodePembayaran | null;
  status: StatusPembayaran;
  diklaimPada: number | null;
  dibayarPada: number | null;
  dikonfirmasiOleh: string | null;
  catatan: string | null;
  createdAt: number;
  updatedAt: number;
}

/** Info QRIS untuk layar pembayaran di halaman Cek Tiket. */
export interface QrisInfoDTO {
  configured: boolean;
  demo: boolean;
  mode: "DYNAMIC" | "IMAGE" | "NONE";
  merchant: string;
  note: string;
  /** Data URL PNG QRIS dinamis (nominal sudah tertanam) — hanya saat metode TRANSFER & belum lunas. */
  dataUrl: string | null;
  /** URL gambar QRIS statis — hanya saat mode gambar & metode TRANSFER & belum lunas. */
  imageUrl: string | null;
}

export interface LoanDTO {
  id: number;
  kodeTiket: string;
  jenis: JenisLoan;
  namaPemohon: string;
  instansiDivisi: string;
  kontakWa: string;
  tglMulai: string;
  tglSelesai: string;
  statusSurat: StatusSurat;
  statusBarang: StatusBarang;
  catatanAdmin: string | null;
  checklistKeluar: string[];
  checklistKembali: string[];
  createdAt: number;
  updatedAt: number;
  diserahkanPada: number | null;
  dikembalikanPada: number | null;
  items: LoanItemDTO[];
  documents: DocumentDTO[];
  logs: LoanLogDTO[];
  /** Tagihan pembayaran; hanya ada untuk transaksi PENYEWAAN. */
  payment: PaymentDTO | null;
}

/**
 * Konten homepage: berita (kabar terbaru) atau acara/agenda mendatang,
 * lengkap dengan poster/pamflet yang diunggah admin.
 */
export interface PostDTO {
  id: number;
  jenis: JenisPost;
  judul: string;
  kategori: string;
  ringkasan: string;
  konten: string;
  /** URL gambar poster/pamflet (null = tampilkan sampul grafis bawaan). */
  posterUrl: string | null;
  /** Berita: tanggal terbit. Acara: tanggal mulai. Format YYYY-MM-DD. */
  tanggalMulai: string;
  /** Acara: tanggal selesai (opsional). Berita: null. */
  tanggalSelesai: string | null;
  /** Acara: jam pelaksanaan, mis. "08.30–12.00 WITA". */
  waktu: string;
  /** Acara: lokasi pelaksanaan. */
  lokasi: string;
  /** Acara: tautan pendaftaran (opsional). */
  tautanPendaftaran: string | null;
  /** Berita: penulis/divisi. */
  penulis: string;
  published: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CartLine {
  itemId: number;
  kode: string;
  nama: string;
  kategori: Kategori;
  tipeLayanan: TipeLayanan;
  tarifSewa: number;
  fotoUrl: string | null;
  stokTotal?: number;
  qty: number;
}
