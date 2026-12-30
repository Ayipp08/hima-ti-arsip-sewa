export const BRAND = {
  name: "HIMA TI POLNES",
  shortName: "HIMATI",
  fullName: "Himpunan Mahasiswa Teknologi Informasi",
  institution: "Politeknik Negeri Samarinda",
  department: "Departemen Rumah Tangga",
  systemName: "Arsip & Sewa",
  logoPath:
    process.env.NEXT_PUBLIC_BRAND_LOGO_PATH || "/assets/logo-himati.png",
  serviceHours: "Senin–Jumat · 08.00–16.00 WITA",
  location: "Politeknik Negeri Samarinda, Samarinda",
  fallbackWa: "6281268487626",
} as const;

/**
 * Tautan eksternal alur manual HIMA TI POLNES.
 * - Peminjaman internal TIDAK lewat katalog/keranjang, melainkan lewat Google Form.
 * - Rekap surat masuk tersimpan di tautan arsip terpisah.
 * Ubah di sini bila tautan form/rekap berganti.
 */
export const EXTERNAL_LINKS = {
  formPeminjaman: "https://forms.gle/3bnP2o1G5zdN4RFq7",
  rekapSuratMasuk: "https://tinyurl.com/RekapSuratHIMATI",
} as const;

/**
 * Satu sumber data untuk pembayaran penyewaan (metode Transfer/QRIS):
 * - Transfer bank manual ke rekening resmi HIMA TI, konfirmasi via WhatsApp.
 * - QRIS resmi "HIMA TI, Konter" (gambar di public/assets/qris-himati.jpg).
 * Ubah di sini bila rekening, nomor konfirmasi, atau QRIS merchant berganti.
 */
export const PAYMENT_INFO = {
  transfer: {
    bank: "Bank Mandiri",
    accountNumber: "1480026059579",
    accountName: "SITI FATONAH",
  },
  /** Nomor WhatsApp tujuan konfirmasi pembayaran (format internasional tanpa +). */
  confirmWa: "6283813416348",
  qris: {
    merchant: "HIMA TI, Konter",
    nmid: "ID1026591366947",
    /** Nama berkas QRIS resmi di public/assets/ sekaligus di storage/uploads/qris/. */
    fileName: "qris-himati.jpg",
  },
} as const;

export type SocialIconKey = "instagram" | "tiktok" | "youtube" | "globe" | "mail";

export interface SocialLink {
  name: string;
  handle: string;
  url: string;
  icon: SocialIconKey;
  brandColor: string;
  active: boolean;
}

/**
 * Satu sumber data untuk seluruh tautan media sosial organisasi.
 * Ubah `active`, `handle`, atau `url` di sini untuk memperbarui footer,
 * halaman CP, dan menu mobile sekaligus.
 */
export const SOCIAL_LINKS: SocialLink[] = [
  {
    name: "Instagram",
    handle: "@himatipolnes",
    url: "https://instagram.com/himatipolnes",
    icon: "instagram",
    brandColor: "#E4405F",
    active: true,
  },
  {
    name: "TikTok",
    handle: "@HIMATIPOLNES",
    url: "https://www.tiktok.com/@himatipolnes",
    icon: "tiktok",
    brandColor: "#00F2EA",
    active: true,
  },
  {
    name: "YouTube",
    handle: "HIMA TI POLNES",
    url: "",
    icon: "youtube",
    brandColor: "#FF0000",
    active: false,
  },
  {
    name: "Email / Website",
    handle: "",
    url: "",
    icon: "globe",
    brandColor: "#3B82F6",
    active: false,
  },
];

export const ACTIVE_SOCIAL_LINKS = SOCIAL_LINKS.filter((link) => link.active);
