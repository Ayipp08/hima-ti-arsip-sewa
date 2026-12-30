export const KATEGORI_LIST = ["AUDIO", "VISUAL", "EVENT", "SEKRETARIAT"] as const;
export type Kategori = (typeof KATEGORI_LIST)[number];

export const TIPE_LAYANAN_LIST = ["INTERNAL", "SEWA", "KEDUANYA"] as const;
export type TipeLayanan = (typeof TIPE_LAYANAN_LIST)[number];

export const STATUS_FISIK_LIST = ["NORMAL", "MAINTENANCE"] as const;
export type StatusFisik = (typeof STATUS_FISIK_LIST)[number];

export const JENIS_LOAN_LIST = ["PEMINJAMAN", "PENYEWAAN"] as const;
export type JenisLoan = (typeof JENIS_LOAN_LIST)[number];

export const STATUS_SURAT_LIST = [
  "BELUM_ADA_SURAT",
  "MENUNGGU_VERIFIKASI",
  "PERLU_REVISI",
  "TERVERIFIKASI",
  "DITOLAK",
] as const;
export type StatusSurat = (typeof STATUS_SURAT_LIST)[number];

export const STATUS_BARANG_LIST = [
  "DRAFT_PENGAJUAN",
  "DISETUJUI_MENUNGGU_AMBIL",
  "SEDANG_DIPINJAM",
  "MENUNGGU_KONFIRMASI_BALIK",
  "SELESAI_DIKEMBALIKAN",
  "TERLAMBAT",
  "BERMASALAH",
] as const;
export type StatusBarang = (typeof STATUS_BARANG_LIST)[number];

/** Status yang mengunci stok pada rentang tanggal (sesuai spesifikasi). */
export const LOCKING_STATUS_BARANG: StatusBarang[] = [
  "DISETUJUI_MENUNGGU_AMBIL",
  "SEDANG_DIPINJAM",
  "MENUNGGU_KONFIRMASI_BALIK",
  "TERLAMBAT",
];

export const TIPE_DOKUMEN_LIST = [
  "SURAT_MASUK",
  "FOTO_ISI_SURAT",
  "SURAT_BALASAN",
  "BA_SERAH_TERIMA",
  "BUKTI_KONDISI",
] as const;
export type TipeDokumen = (typeof TIPE_DOKUMEN_LIST)[number];

export const TIPE_DOKUMEN_LABEL: Record<TipeDokumen, string> = {
  SURAT_MASUK: "Surat Masuk",
  FOTO_ISI_SURAT: "Foto Isi Surat",
  SURAT_BALASAN: "Surat Balasan",
  BA_SERAH_TERIMA: "BA Serah Terima",
  BUKTI_KONDISI: "Bukti Kondisi",
};

/** Dua jenis surat masuk yang lazim diterima Departemen Rumah Tangga. */
export const JENIS_SURAT_MASUK_LIST = ["UNDANGAN", "PEMINJAMAN"] as const;
export type JenisSuratMasuk = (typeof JENIS_SURAT_MASUK_LIST)[number];

export const JENIS_SURAT_MASUK_LABEL: Record<JenisSuratMasuk, string> = {
  UNDANGAN: "Surat Undangan",
  PEMINJAMAN: "Surat Peminjaman",
};

export const JENIS_SURAT_MASUK_DESC: Record<JenisSuratMasuk, string> = {
  UNDANGAN: "Undangan kegiatan/resmi dari pihak lain yang membutuhkan barang.",
  PEMINJAMAN: "Surat permohonan peminjaman barang dari instansi/organisasi.",
};

export const METODE_PEMBAYARAN_LIST = ["TRANSFER", "CASH"] as const;
export type MetodePembayaran = (typeof METODE_PEMBAYARAN_LIST)[number];

export const STATUS_PEMBAYARAN_LIST = [
  "BELUM_BAYAR",
  "MENUNGGU_KONFIRMASI",
  "LUNAS",
] as const;
export type StatusPembayaran = (typeof STATUS_PEMBAYARAN_LIST)[number];

export const METODE_PEMBAYARAN_META: Record<
  MetodePembayaran,
  { label: string; short: string; tone: Tone; description: string }
> = {
  TRANSFER: {
    label: "Transfer / QRIS",
    short: "QRIS",
    tone: "blue",
    description:
      "Bayar setelah barang dikembalikan: transfer Bank Mandiri atau scan QRIS resmi HIMA TI, Konter di halaman Cek Tiket, lalu konfirmasi via WhatsApp. Layar diperbarui otomatis setelah admin mengonfirmasi.",
  },
  CASH: {
    label: "Tunai (Cash)",
    short: "Tunai",
    tone: "cyan",
    description:
      "Bayar tunai ke admin/CP bersamaan saat pengembalian barang. Status pembayaran menjadi LUNAS setelah admin menerima uang.",
  },
};

export const STATUS_PEMBAYARAN_META: Record<
  StatusPembayaran,
  { label: string; short: string; tone: Tone; description: string }
> = {
  BELUM_BAYAR: {
    label: "BELUM BAYAR",
    short: "Belum Bayar",
    tone: "amber",
    description:
      "Tagihan penyewaan belum dibayar. Pembayaran dilakukan setelah barang dikembalikan.",
  },
  MENUNGGU_KONFIRMASI: {
    label: "MENUNGGU KONFIRMASI",
    short: "Menunggu Konfirmasi",
    tone: "blue",
    description:
      "Pemohon sudah menandai pembayaran dan menunggu pengecekan/pengonfirmasian admin.",
  },
  LUNAS: {
    label: "LUNAS",
    short: "Lunas",
    tone: "green",
    description: "Pembayaran penyewaan sudah diterima dan dikonfirmasi admin.",
  },
};

export type Tone = "green" | "cyan" | "amber" | "red" | "blue" | "neutral";

export const JENIS_SURAT_MASUK_TONE: Record<JenisSuratMasuk, Tone> = {
  UNDANGAN: "cyan",
  PEMINJAMAN: "blue",
};

export const STATUS_SURAT_META: Record<
  StatusSurat,
  { label: string; short: string; tone: Tone; description: string }
> = {
  BELUM_ADA_SURAT: {
    label: "TANPA SURAT",
    short: "Tanpa Surat",
    tone: "amber",
    description:
      "Pengajuan penyewaan diterima tanpa lampiran surat. Penyewaan tidak diwajibkan surat; admin langsung memeriksa ketersediaan barang.",
  },
  MENUNGGU_VERIFIKASI: {
    label: "MENUNGGU VERIFIKASI",
    short: "Menunggu Verifikasi",
    tone: "amber",
    description: "Berkas surat sudah masuk dan sedang menunggu pemeriksaan admin.",
  },
  PERLU_REVISI: {
    label: "PERLU REVISI",
    short: "Perlu Revisi",
    tone: "red",
    description: "Surat perlu diperbaiki sesuai catatan admin sebelum dapat disetujui.",
  },
  TERVERIFIKASI: {
    label: "TERVERIFIKASI",
    short: "Terverifikasi",
    tone: "green",
    description: "Surat sudah valid dan diarsipkan oleh admin.",
  },
  DITOLAK: {
    label: "DITOLAK",
    short: "Ditolak",
    tone: "red",
    description: "Pengajuan ditolak admin. Silakan hubungi CP untuk informasi lanjutan.",
  },
};

export const STATUS_BARANG_META: Record<
  StatusBarang,
  { label: string; short: string; tone: Tone; description: string }
> = {
  DRAFT_PENGAJUAN: {
    label: "DRAFT PENGAJUAN",
    short: "Draft Pengajuan",
    tone: "neutral",
    description: "Pengajuan baru masuk dan belum mengunci stok.",
  },
  DISETUJUI_MENUNGGU_AMBIL: {
    label: "SIAP DIAMBIL",
    short: "Siap Diambil",
    tone: "blue",
    description: "Pengajuan disetujui. Stok dikunci untuk rentang tanggal pengajuan.",
  },
  SEDANG_DIPINJAM: {
    label: "SEDANG DIPINJAM",
    short: "Sedang Dipinjam",
    tone: "blue",
    description: "Barang sudah diserahkan dan sedang digunakan.",
  },
  MENUNGGU_KONFIRMASI_BALIK: {
    label: "CEK PENGEMBALIAN",
    short: "Cek Pengembalian",
    tone: "amber",
    description: "Laporan pengembalian diterima, menunggu pengecekan fisik oleh admin.",
  },
  SELESAI_DIKEMBALIKAN: {
    label: "SELESAI DIKEMBALIKAN",
    short: "Selesai Dikembalikan",
    tone: "green",
    description: "Barang sudah dicek, stok dilepas, dan transaksi masuk arsip.",
  },
  TERLAMBAT: {
    label: "TERLAMBAT",
    short: "Terlambat",
    tone: "red",
    description: "Melewati tanggal selesai dan belum selesai dikembalikan.",
  },
  BERMASALAH: {
    label: "BERMASALAH",
    short: "Bermasalah",
    tone: "red",
    description: "Ada kerusakan, kekurangan, atau kehilangan yang perlu ditindaklanjuti.",
  },
};

export const KATEGORI_META: Record<
  Kategori,
  { label: string; blurb: string }
> = {
  AUDIO: { label: "AUDIO", blurb: "Speaker, mixer, mic, dan perlengkapan suara" },
  VISUAL: { label: "VISUAL", blurb: "Proyektor, layar, TV, dan kamera" },
  EVENT: { label: "EVENT", blurb: "Tenda, kursi, meja, dan perlengkapan acara" },
  SEKRETARIAT: {
    label: "SEKRETARIAT",
    blurb: "Perangkat kerja dan administrasi organisasi",
  },
};

export const TIPE_LAYANAN_LABEL: Record<TipeLayanan, string> = {
  INTERNAL: "Internal",
  SEWA: "Sewa",
  KEDUANYA: "Internal & Sewa",
};

export const JENIS_LOAN_LABEL: Record<JenisLoan, string> = {
  PEMINJAMAN: "Peminjaman",
  PENYEWAAN: "Penyewaan",
};

export const KATEGORI_ALL = "ALL" as const;
export type KategoriFilter = Kategori | typeof KATEGORI_ALL;

export type TipeFilter = TipeLayanan | "ALL";

/* ---------- Berita & Agenda (konten homepage) ---------- */

export const JENIS_POST_LIST = ["BERITA", "EVENT"] as const;
export type JenisPost = (typeof JENIS_POST_LIST)[number];

export const JENIS_POST_LABEL: Record<JenisPost, string> = {
  BERITA: "Berita",
  EVENT: "Acara",
};

export const JENIS_POST_TONE: Record<JenisPost, Tone> = {
  BERITA: "blue",
  EVENT: "amber",
};

/** Saran kategori (boleh diisi bebas oleh admin lewat kolom teks). */
export const KATEGORI_POST_BERITA = ["Kegiatan", "Prestasi", "Pengumuman", "Kerja Sama"] as const;
export const KATEGORI_POST_EVENT = ["Seminar", "Workshop", "Lomba", "Rekrutmen", "Bakti Sosial"] as const;
