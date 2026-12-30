import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import * as schema from "./schema";
import {
  users,
  contactPersons,
  documents,
  items,
  loanItems,
  loanLogs,
  loans,
  payments,
  posts,
  settings,
} from "./schema";
import type {
  JenisLoan,
  JenisPost,
  JenisSuratMasuk,
  Kategori,
  MetodePembayaran,
  StatusBarang,
  StatusPembayaran,
  StatusSurat,
  TipeLayanan,
} from "@/lib/constants";
import { PAYMENT_INFO } from "@/config/brand";
import { hashPassword, verifyPassword } from "@/lib/password";
import { paymentAmount } from "@/lib/payment";
import { DEFAULT_QRIS_NOTE, SETTING_KEYS } from "@/lib/qris";
import { ensureOfficialQrisAsset } from "@/lib/qris-asset";
import { storageRootDir } from "@/lib/runtime-env";
import { addDaysISO, formatDateID, todayISO } from "@/lib/utils";

type SeedDb = import("drizzle-orm/mysql2").MySql2Database<typeof schema>;interface SeedItem {
  kode: string;
  nama: string;
  kategori: Kategori;
  tipeLayanan: TipeLayanan;
  tarifSewa: number;
  stokTotal: number;
  statusFisik?: "NORMAL" | "MAINTENANCE";
  deskripsi: string;
  kelengkapan: string[];
  cpScope: string;
}

/**
 * Hanya ada 2 contact person (CP) Rumah Tangga. Keduanya ber-cakupan UMUM
 * sehingga bisa menangani semua kategori; pembagian barang awal:
 * CP 1 → Audio & Visual, CP 2 → Event & Sekretariat.
 */
const SEED_CONTACTS = [
  {
    key: "cp-1",
    nama: "Ayip",
    divisi: "Departemen Rumah Tangga HIMA TI",
    noWa: "6281268487626",
    kategoriScope: "UMUM",
  },
  {
    key: "cp-2",
    nama: "Dika",
    divisi: "Departemen Rumah Tangga HIMA TI",
    noWa: "6289644956677",
    kategoriScope: "UMUM",
  },
];

/** Pemetaan cakupan kategori barang awal ke salah satu dari 2 CP. */
const SEED_ITEM_CP_KEY: Record<string, string> = {
  AUDIO: "cp-1",
  VISUAL: "cp-1",
  EVENT: "cp-2",
  SEKRETARIAT: "cp-2",
};

const SEED_ITEMS: SeedItem[] = [
  {
    kode: "AUD-001",
    nama: "Speaker Aktif 12 Inci",
    kategori: "AUDIO",
    tipeLayanan: "SEWA",
    tarifSewa: 150000,
    stokTotal: 2,
    deskripsi:
      "Speaker aktif serba guna untuk acara indoor maupun outdoor skala kecil hingga menengah. Suara keras dan jernih dengan kontrol volume terpisah.",
    kelengkapan: ["Speaker aktif 12 inci", "Kabel power", "Kabel jack/XLR"],
    cpScope: "AUDIO",
  },
  {
    kode: "AUD-002",
    nama: "Mixer Audio 8 Channel",
    kategori: "AUDIO",
    tipeLayanan: "SEWA",
    tarifSewa: 125000,
    stokTotal: 1,
    deskripsi:
      "Mixer audio 8 channel dengan phantom power untuk kebutuhan seminar, band, atau podcast live.",
    kelengkapan: ["Mixer 8 channel", "Adaptor power", "Kabel audio"],
    cpScope: "AUDIO",
  },
  {
    kode: "AUD-003",
    nama: "Microphone Wireless",
    kategori: "AUDIO",
    tipeLayanan: "SEWA",
    tarifSewa: 50000,
    stokTotal: 4,
    deskripsi:
      "Microphone wireless handheld dengan receiver, cocok untuk MC, seminar, dan panggung akustik.",
    kelengkapan: ["Unit mic wireless", "Receiver", "2 baterai AA"],
    cpScope: "AUDIO",
  },
  {
    kode: "AUD-004",
    nama: "Stand Speaker",
    kategori: "AUDIO",
    tipeLayanan: "KEDUANYA",
    tarifSewa: 25000,
    stokTotal: 4,
    deskripsi:
      "Stand speaker adjustable untuk menaikkan posisi speaker agar suara tersebar merata.",
    kelengkapan: ["Stand speaker", "Pin pengunci"],
    cpScope: "AUDIO",
  },
  {
    kode: "VIS-001",
    nama: "Proyektor Full HD",
    kategori: "VISUAL",
    tipeLayanan: "KEDUANYA",
    tarifSewa: 200000,
    stokTotal: 1,
    deskripsi:
      "Proyektor Full HD 3.600 lumens untuk presentasi, screening, dan acara kampus. Termasuk kabel HDMI dan remote.",
    kelengkapan: ["Proyektor", "Kabel HDMI 5 m", "Kabel power", "Remote"],
    cpScope: "VISUAL",
  },
  {
    kode: "VIS-002",
    nama: 'Layar Proyektor 100"',
    kategori: "VISUAL",
    tipeLayanan: "KEDUANYA",
    tarifSewa: 75000,
    stokTotal: 1,
    deskripsi: "Layar proyektor tripod 100 inci dengan permukaan matte untuk hasil tayangan optimal.",
    kelengkapan: ["Layar proyektor 100 inci", "Tas layar", "Kaki penyangga"],
    cpScope: "VISUAL",
  },
  {
    kode: "VIS-003",
    nama: 'LED TV 43"',
    kategori: "VISUAL",
    tipeLayanan: "SEWA",
    tarifSewa: 150000,
    stokTotal: 1,
    deskripsi: "Smart LED TV 43 inci untuk display informasi, dokumentasi, atau gaming corner.",
    kelengkapan: ["LED TV 43 inci", "Remote", "Kabel power", "Stand meja"],
    cpScope: "VISUAL",
  },
  {
    kode: "VIS-004",
    nama: "Kamera Mirrorless + Lensa Kit",
    kategori: "VISUAL",
    tipeLayanan: "SEWA",
    tarifSewa: 250000,
    stokTotal: 1,
    deskripsi:
      "Kamera mirrorless 24 MP dengan lensa kit untuk dokumentasi acara, foto produk, dan konten media sosial.",
    kelengkapan: [
      "Bodi kamera",
      "Lensa kit",
      "Baterai + charger",
      "Tas kamera",
      "Kartu memori 64 GB",
    ],
    cpScope: "VISUAL",
  },
  {
    kode: "EVT-001",
    nama: "Tenda Lipat 3x3",
    kategori: "EVENT",
    tipeLayanan: "KEDUANYA",
    tarifSewa: 100000,
    stokTotal: 2,
    deskripsi: "Tenda lipat portable 3x3 meter untuk booth pameran, registrasi, atau area panitia.",
    kelengkapan: ["Rangka tenda", "Atap tenda", "Tas penyimpanan", "Paku pasak"],
    cpScope: "EVENT",
  },
  {
    kode: "EVT-002",
    nama: "Kursi Lipat",
    kategori: "EVENT",
    tipeLayanan: "KEDUANYA",
    tarifSewa: 5000,
    stokTotal: 20,
    deskripsi: "Kursi lipat besi dengan sandaran, praktis untuk rapat, seminar, dan kegiatan lapangan.",
    kelengkapan: ["Kursi lipat"],
    cpScope: "EVENT",
  },
  {
    kode: "EVT-003",
    nama: "Meja Lipat Panjang",
    kategori: "EVENT",
    tipeLayanan: "KEDUANYA",
    tarifSewa: 35000,
    stokTotal: 4,
    deskripsi: "Meja lipat panjang 180 cm untuk registrasi, bazar, dan kebutuhan konsumsi acara.",
    kelengkapan: ["Meja lipat", "Tas meja"],
    cpScope: "EVENT",
  },
  {
    kode: "EVT-004",
    nama: "Cooler Box 25 Liter",
    kategori: "EVENT",
    tipeLayanan: "SEWA",
    tarifSewa: 50000,
    stokTotal: 1,
    deskripsi: "Cooler box berinsulasi 25 liter untuk menyimpan konsumsi dan minuman tetap dingin.",
    kelengkapan: ["Cooler box 25 L", "Tutup box"],
    cpScope: "EVENT",
  },
  {
    kode: "SEK-001",
    nama: "Printer Inkjet",
    kategori: "SEKRETARIAT",
    tipeLayanan: "INTERNAL",
    tarifSewa: 0,
    stokTotal: 1,
    deskripsi: "Printer inkjet untuk kebutuhan cetak dokumen kepanitiaan dan administrasi himpunan.",
    kelengkapan: ["Printer", "Kabel power", "Kabel USB", "Kabel extension"],
    cpScope: "SEKRETARIAT",
  },
  {
    kode: "SEK-002",
    nama: "Laptop Inventaris",
    kategori: "SEKRETARIAT",
    tipeLayanan: "INTERNAL",
    tarifSewa: 0,
    stokTotal: 1,
    deskripsi: "Laptop inventaris untuk operator acara, sekretariat, dan pengolahan data kegiatan.",
    kelengkapan: ["Laptop", "Charger", "Tas laptop"],
    cpScope: "SEKRETARIAT",
  },
  {
    kode: "SEK-003",
    nama: "Scanner Dokumen",
    kategori: "SEKRETARIAT",
    tipeLayanan: "INTERNAL",
    tarifSewa: 0,
    stokTotal: 1,
    statusFisik: "MAINTENANCE",
    deskripsi: "Scanner dokumen A4 untuk digitalisasi arsip surat dan berkas organisasi.",
    kelengkapan: ["Scanner", "Kabel USB"],
    cpScope: "SEKRETARIAT",
  },
  {
    kode: "SEK-004",
    nama: "Papan Tulis Portabel",
    kategori: "SEKRETARIAT",
    tipeLayanan: "INTERNAL",
    tarifSewa: 0,
    stokTotal: 1,
    deskripsi: "Papan tulis whiteboard dengan stand untuk rapat kerja dan sesi presentasi.",
    kelengkapan: ["Papan tulis", "Stand", "Spidol & penghapus"],
    cpScope: "SEKRETARIAT",
  },
];

interface SeedLoanItem {
  kode: string;
  qty: number;
  kondisiKeluar?: string;
  kondisiMasuk?: string;
}

interface SeedLoan {
  no: number;
  jenis: JenisLoan;
  nama: string;
  instansi: string;
  wa: string;
  mulaiOffset: number;
  selesaiOffset: number;
  statusSurat: StatusSurat;
  statusBarang: StatusBarang;
  items: SeedLoanItem[];
  docs: Array<{
    tipe: "SURAT_MASUK" | "BUKTI_KONDISI";
    /** Khusus dokumen SURAT_MASUK: Surat Undangan atau Surat Peminjaman. */
    jenisSurat?: JenisSuratMasuk;
    status: "PENDING" | "VALID" | "REVISI";
    title: string;
    body: string[];
    fase?: "KELUAR" | "KEMBALI";
  }>;
  logs: Array<{
    aksi: string;
    aktor: string;
    catatan?: string;
    track: "SURAT" | "BARANG" | "PEMBAYARAN" | "SISTEM";
    at: number;
  }>;
  /** Tagihan pembayaran khusus PENYEWAAN; nominal dihitung dari tarif × qty × hari. */
  pembayaran?: {
    metode: MetodePembayaran;
    status: StatusPembayaran;
    diklaimPada?: number;
    dibayarPada?: number;
    dikonfirmasiOleh?: string;
    catatan?: string;
  };
  diserahkanPada?: number;
  dikembalikanPada?: number;
  catatanAdmin?: string;
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function writeSampleDocument(options: {
  fileName: string;
  heading: string;
  applicant: string;
  body: string[];
  stamp: "PENDING" | "VALID" | "REVISI";
}): Promise<{ sizeBytes: number; mimeType: string }> {
  const docsDir = path.join(storageRootDir(), "uploads", "docs");
  fs.mkdirSync(docsDir, { recursive: true });
  const lines = options.body
    .map(
      (line, index) =>
        `<text x="86" y="${430 + index * 54}" font-family="Arial, sans-serif" font-size="26" fill="#1e293b">${xmlEscape(line)}</text>`,
    )
    .join("");
  const stampColor =
    options.stamp === "VALID" ? "#15803d" : options.stamp === "REVISI" ? "#dc2626" : "#b45309";
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1180" viewBox="0 0 900 1180">
    <rect width="900" height="1180" fill="#f8fafc"/>
    <rect x="34" y="34" width="832" height="1112" fill="#ffffff" stroke="#0b1324" stroke-width="4"/>
    <rect x="34" y="34" width="832" height="132" fill="#0066ff"/>
    <text x="86" y="92" font-family="Arial, sans-serif" font-weight="700" font-size="30" fill="#ffffff">HIMPUNAN MAHASISWA TEKNOLOGI INFORMASI</text>
    <text x="86" y="132" font-family="Arial, sans-serif" font-size="22" fill="#dbeafe">Politeknik Negeri Samarinda · Departemen Rumah Tangga</text>
    <text x="86" y="252" font-family="Arial, sans-serif" font-weight="700" font-size="36" fill="#0b1324">${xmlEscape(options.heading)}</text>
    <line x1="86" y1="278" x2="814" y2="278" stroke="#cbd8ec" stroke-width="2"/>
    <text x="86" y="340" font-family="Arial, sans-serif" font-size="28" fill="#0b1324">Pemohon: ${xmlEscape(options.applicant)}</text>
    ${lines}
    <text x="86" y="840" font-family="Arial, sans-serif" font-size="24" fill="#475569">Dokumen contoh untuk demonstrasi alur verifikasi.</text>
    <text x="86" y="878" font-family="Arial, sans-serif" font-size="24" fill="#475569">Ganti dengan surat asli melalui unggahan pada formulir pengajuan.</text>
    <g transform="translate(600 930) rotate(-9)">
      <rect x="0" y="0" width="220" height="78" fill="none" stroke="${stampColor}" stroke-width="6"/>
      <text x="110" y="50" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="34" fill="${stampColor}">${options.stamp}</text>
    </g>
  </svg>`;
  const buffer = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  fs.writeFileSync(path.join(docsDir, options.fileName), buffer);
  return { sizeBytes: buffer.byteLength, mimeType: "image/png" };
}

/* ============================================================
   BERITA & AGENDA (konten homepage) + poster/pamflet contoh
   ============================================================ */

type PosterTheme = "blue" | "amber" | "navy" | "light";

const POSTER_THEMES: Record<
  PosterTheme,
  {
    bg: string;
    ink: string;
    soft: string;
    accent: string;
    accentInk: string;
    panel: string;
    panelInk: string;
    panelAccent: string;
  }
> = {
  blue: {
    bg: "#0066ff",
    ink: "#ffffff",
    soft: "#dbeafe",
    accent: "#fde047",
    accentInk: "#0b1324",
    panel: "#ffffff",
    panelInk: "#0b1324",
    panelAccent: "#0066ff",
  },
  navy: {
    bg: "#0b1324",
    ink: "#ffffff",
    soft: "#93c5fd",
    accent: "#3b82f6",
    accentInk: "#ffffff",
    panel: "#ffffff",
    panelInk: "#0b1324",
    panelAccent: "#0066ff",
  },
  amber: {
    bg: "#facc15",
    ink: "#0b1324",
    soft: "#334155",
    accent: "#0066ff",
    accentInk: "#ffffff",
    panel: "#0b1324",
    panelInk: "#ffffff",
    panelAccent: "#fde047",
  },
  light: {
    bg: "#f8fafc",
    ink: "#0b1324",
    soft: "#475569",
    accent: "#0066ff",
    accentInk: "#ffffff",
    panel: "#0b1324",
    panelInk: "#ffffff",
    panelAccent: "#fde047",
  },
};

function wrapWords(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].slice(0, Math.max(0, maxChars - 1))}…`;
    return kept;
  }
  return lines;
}

/** Membuat gambar poster/pamflet contoh (1080×1350, rasio 4:5) ke folder unggahan poster. */
async function writeSamplePoster(options: {
  fileName: string;
  kicker: string;
  panelKicker: string;
  headline: string;
  metaLines: string[];
  theme: PosterTheme;
}): Promise<void> {
  const postersDir = path.join(storageRootDir(), "uploads", "posters");
  fs.mkdirSync(postersDir, { recursive: true });
  const theme = POSTER_THEMES[options.theme];
  const kicker = options.kicker.toUpperCase();
  const kickerWidth = Math.round(kicker.length * 21 + 58);
  const headlineLines = wrapWords(options.headline.toUpperCase(), 15, 4);
  const headlineStart = 404;
  const metaLines = options.metaLines
    .flatMap((line, index) => wrapWords(line, index === 0 ? 40 : 46, 2))
    .slice(0, 3);

  const headlineSvg = headlineLines
    .map(
      (line, index) =>
        `<text x="76" y="${headlineStart + index * 104}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="90" letter-spacing="-1" fill="${theme.ink}">${xmlEscape(line)}</text>`,
    )
    .join("");
  const metaSvg = metaLines
    .map(
      (line, index) =>
        `<text x="130" y="${1084 + index * 52}" font-family="Arial, Helvetica, sans-serif" font-weight="${index === 0 ? 700 : 400}" font-size="${index === 0 ? 34 : 29}" fill="${theme.panelInk}">${xmlEscape(line)}</text>`,
    )
    .join("");

  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
    <defs>
      <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse">
        <circle cx="5" cy="5" r="3.2" fill="${theme.ink}" opacity="0.18"/>
      </pattern>
    </defs>
    <rect width="1080" height="1350" fill="${theme.bg}"/>
    <rect x="560" y="0" width="520" height="480" fill="url(#dots)"/>
    <rect x="36" y="36" width="1008" height="1278" fill="none" stroke="${theme.ink}" stroke-width="8"/>
    <text x="80" y="112" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="34" letter-spacing="3" fill="${theme.ink}">HIMA TI POLNES</text>
    <text x="1000" y="112" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="21" letter-spacing="2.5" fill="${theme.soft}">DEPARTEMEN RUMAH TANGGA</text>
    <line x1="80" y1="142" x2="1000" y2="142" stroke="${theme.ink}" stroke-width="4"/>
    <g transform="translate(80 194) rotate(-2 160 32)">
      <rect x="0" y="0" width="${kickerWidth}" height="64" fill="${theme.accent}" stroke="${theme.ink}" stroke-width="5"/>
      <text x="26" y="44" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="29" letter-spacing="2" fill="${theme.accentInk}">${xmlEscape(kicker)}</text>
    </g>
    <rect x="820" y="212" width="168" height="168" fill="none" stroke="${theme.ink}" stroke-width="6" transform="rotate(8 904 296)"/>
    <rect x="884" y="268" width="64" height="64" fill="${theme.accent}" stroke="${theme.ink}" stroke-width="5" transform="rotate(-6 916 300)"/>
    ${headlineSvg}
    <rect x="80" y="968" width="920" height="256" fill="${theme.panel}" stroke="${theme.ink}" stroke-width="5"/>
    <rect x="80" y="968" width="20" height="256" fill="${theme.panelAccent}"/>
    <text x="130" y="1022" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="23" letter-spacing="3" fill="${theme.panelAccent}">HIMA TI POLNES · ${xmlEscape(options.panelKicker)}</text>
    ${metaSvg}
    <text x="80" y="1278" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="23" letter-spacing="2" fill="${theme.soft}">POLITEKNIK NEGERI SAMARINDA · @HIMATIPOLNES</text>
  </svg>`;

  const buffer = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  fs.writeFileSync(path.join(postersDir, options.fileName), buffer);
}

interface SeedPost {
  jenis: JenisPost;
  judul: string;
  kategori: string;
  ringkasan: string;
  konten: string[];
  /** Berita: tanggal terbit (offset hari). Acara: tanggal mulai (offset hari). */
  tanggalOffset: number;
  /** Khusus acara: jumlah hari acara (0 = sehari). */
  durasiHari?: number;
  waktu?: string;
  lokasi?: string;
  penulis?: string;
  poster?: {
    fileName: string;
    kicker: string;
    headline: string;
    theme: PosterTheme;
  };
}

const SEED_POSTS: SeedPost[] = [
  {
    jenis: "BERITA",
    judul: "Workshop UI/UX untuk Mahasiswa Baru Resmi Digelar",
    kategori: "Kegiatan",
    ringkasan:
      "Peserta belajar alur riset pengguna, wireframe, hingga prototipe klik-cepat bersama mentor dari komunitas desain Samarinda.",
    konten: [
      "Departemen Rumah Tangga HIMA TI POLNES kembali menggelar Workshop UI/UX untuk mahasiswa baru Teknologi Informasi. Kegiatan berlangsung di laboratorium komputer kampus dengan peserta lebih dari 60 mahasiswa.",
      "Dalam sesi pertama, peserta diajak memahami alur riset pengguna sederhana, membuat wireframe, lalu menyusun prototipe yang bisa diuji langsung. Sesi kedua diisi studi kasus redesain halaman profil kampus.",
      "Materi dan dokumentasi kegiatan dapat diminta melalui sekretariat HIMA TI POLNES atau contact person yang tertera di situs ini. Pantau kanal Instagram @himatipolnes untuk jadwal kegiatan berikutnya.",
    ],
    tanggalOffset: -2,
    penulis: "Departemen Rumah Tangga",
    poster: {
      fileName: "seed-poster-berita-01.png",
      kicker: "KEGIATAN",
      headline: "Workshop UI/UX Mahasiswa Baru",
      theme: "blue",
    },
  },
  {
    jenis: "BERITA",
    judul: "Tim HIMA TI Raih Juara 2 Kompetisi Inovasi Digital Regional",
    kategori: "Prestasi",
    ringkasan:
      "Aplikasi pencatatan inventaris berbasis web karya anggota HIMA TI berhasil menyabet posisi runner-up di kompetisi inovasi digital regional.",
    konten: [
      "Kabar membanggakan datang dari tim perwakilan HIMA TI POLNES. Aplikasi pencatatan inventaris organisasi berbasis web yang mereka kembangkan berhasil meraih Juara 2 pada kompetisi inovasi digital tingkat regional.",
      "Aplikasi tersebut membantu pengurus mencatat peminjaman perlengkapan, memantau stok, dan membuat rekap otomatis. Dewan juri menilai solusi ini praktis serta relevan dengan kebutuhan organisasi kampus.",
      "Seluruh pengurus HIMA TI POLNES mengucapkan terima kasih atas dukungan anggota dan mitra. Semoga prestasi ini memotivasi mahasiswa lain untuk terus berkarya.",
    ],
    tanggalOffset: -5,
    penulis: "Divisi Kompetisi",
    poster: {
      fileName: "seed-poster-berita-02.png",
      kicker: "PRESTASI",
      headline: "Juara 2 Inovasi Digital Regional",
      theme: "amber",
    },
  },
  {
    jenis: "BERITA",
    judul: "Pendaftaran Anggota Baru HIMA TI 2027 Resmi Dibuka",
    kategori: "Pengumuman",
    ringkasan:
      "Pendaftaran dibuka untuk seluruh mahasiswa aktif Teknologi Informasi POLNES. Ada tiga tahap seleksi: administrasi, wawancara, dan proyek mini.",
    konten: [
      "HIMA TI POLNES membuka pendaftaran anggota baru untuk kepengurusan periode 2027. Kegiatan ini terbuka bagi seluruh mahasiswa aktif Program Studi Teknologi Informasi Politeknik Negeri Samarinda.",
      "Calon anggota akan melewati tiga tahap: seleksi administrasi, wawancara bersama pengurus, dan proyek mini berkelompok. Pendaftar dapat memilih minat divisi sesuai bidang yang diminati.",
      "Informasi lengkap mengenai syarat, jadwal, dan formulir pendaftaran dapat ditanyakan langsung ke contact person HIMA TI POLNES. Jangan lewatkan kesempatan bergabung dan berkontribusi bersama.",
    ],
    tanggalOffset: -8,
    penulis: "Badan Pengurus Harian",
    poster: {
      fileName: "seed-poster-berita-03.png",
      kicker: "PENGUMUMAN",
      headline: "Open Recruitment 2027",
      theme: "navy",
    },
  },
  {
    jenis: "BERITA",
    judul: "Kolaborasi HIMA TI dan BEM POLNES Gelar Kelas Digital untuk Pelajar",
    kategori: "Kerja Sama",
    ringkasan:
      "Kegiatan pengabdian ini mengenalkan dasar komputer, internet sehat, dan keamanan akun kepada pelajar di sekitar kampus.",
    konten: [
      "HIMA TI POLNES bersama BEM POLNES menyelenggarakan kelas digital bagi pelajar di sekitar kampus. Peserta dikenalkan dengan dasar penggunaan komputer, pencarian informasi yang baik, dan menjaga keamanan akun pribadi.",
      "Kegiatan berlangsung interaktif dengan pendampingan langsung dari anggota HIMA TI. Di akhir sesi, peserta mempraktikkan membuat dokumen sederhana dan mempresentasikan hasil karyanya.",
      "Kolaborasi ini menjadi bagian dari program kerja kemasyarakatan HIMA TI POLNES. Terima kasih kepada seluruh relawan dan pihak yang telah mendukung terselenggaranya kegiatan.",
    ],
    tanggalOffset: -13,
    penulis: "Departemen Rumah Tangga",
  },
  {
    jenis: "EVENT",
    judul: "Seminar Nasional: Karier Digital di Era AI",
    kategori: "Seminar",
    ringkasan:
      "Bedah peluang karier data, AI, dan keamanan siber bersama praktisi industri. Terbuka untuk seluruh mahasiswa POLNES.",
    konten: [
      "Seminar Nasional HIMA TI POLNES kembali hadir dengan tema Karier Digital di Era AI. Acara ini membahas peluang dan tantangan karier di bidang data, kecerdasan buatan, dan keamanan siber.",
      "Pembicara yang hadir merupakan praktisi industri yang akan berbagi pengalaman nyata, tips membangun portofolio, serta cara menyiapkan diri menghadapi dunia kerja digital.",
      "Acara terbuka untuk seluruh mahasiswa Politeknik Negeri Samarinda. Peserta disarankan membawa buku catatan dan datang lebih awal untuk registrasi ulang di lokasi.",
    ],
    tanggalOffset: 4,
    waktu: "08.30–12.00 WITA",
    lokasi: "Auditorium Politeknik Negeri Samarinda",
    poster: {
      fileName: "seed-poster-event-01.png",
      kicker: "SEMINAR NASIONAL",
      headline: "Karier Digital di Era AI",
      theme: "blue",
    },
  },
  {
    jenis: "EVENT",
    judul: "Workshop Dasar Fotografi & Editing Video",
    kategori: "Workshop",
    ringkasan:
      "Belajar komposisi foto, pencahayaan, hingga editing video untuk kebutuhan dokumentasi kegiatan kampus dan konten media sosial.",
    konten: [
      "Workshop Dasar Fotografi & Editing Video dirancang untuk pemula yang ingin mendokumentasikan kegiatan kampus dengan hasil lebih rapi dan menarik.",
      "Materi mencakup dasar komposisi, pengaturan pencahayaan, teknik pengambilan gambar dengan ponsel maupun kamera, serta alur editing video singkat untuk media sosial.",
      "Peserta disarankan membawa perangkat sendiri (kamera atau ponsel) bila memungkinkan. Kuota tempat terbatas, segera konfirmasi kehadiran ke contact person HIMA TI POLNES.",
    ],
    tanggalOffset: 9,
    waktu: "13.00–16.30 WITA",
    lokasi: "Lab Multimedia Politeknik Negeri Samarinda",
    poster: {
      fileName: "seed-poster-event-02.png",
      kicker: "WORKSHOP",
      headline: "Fotografi & Editing Video",
      theme: "amber",
    },
  },
  {
    jenis: "EVENT",
    judul: "Bakti Digital: Kelas Komputer untuk Pelajar Sekitar Kampus",
    kategori: "Bakti Sosial",
    ringkasan:
      "Kegiatan kerelawanan mengajak pelajar mengenal dasar komputer, internet sehat, dan membuat karya digital sederhana.",
    konten: [
      "Bakti Digital adalah kegiatan kerelawanan HIMA TI POLNES yang menyasar pelajar di sekitar kampus. Relawan akan mendampingi peserta mengenal dasar komputer dan internet sehat.",
      "Selain belajar, peserta diajak membuat karya digital sederhana yang bisa langsung ditunjukkan kepada orang tua masing-masing. Relawan dari seluruh divisi dipersilakan ikut mendampingi.",
      "Pendaftaran relawan dan informasi teknis kegiatan dapat ditanyakan ke sekretariat HIMA TI POLNES. Mari berbagi ilmu dan semangat bersama.",
    ],
    tanggalOffset: 16,
    waktu: "09.00–14.00 WITA",
    lokasi: "Aula Kelurahan Sungai Pinang",
    poster: {
      fileName: "seed-poster-event-03.png",
      kicker: "BAKTI SOSIAL",
      headline: "Kelas Komputer Pelajar",
      theme: "navy",
    },
  },
];

/**
 * Mengisi contoh berita & agenda hanya bila tabel `posts` masih kosong.
 * Poster contoh dibuat sebagai PNG di folder unggahan poster, sehingga
 * tampilan homepage langsung lengkap (termasuk di mode ephemeral Netlify).
 */
async function ensureSeedPosts(db: SeedDb): Promise<void> {
  const existing = await db.select({ id: posts.id }).from(posts).limit(1);
  if (existing.length > 0) return;

  const today = todayISO();
  const now = Date.now();

  for (const post of SEED_POSTS) {
    if (!post.poster) continue;
    const tanggal = addDaysISO(today, post.tanggalOffset);
    const tanggalSelesai =
      post.jenis === "EVENT" && post.durasiHari
        ? addDaysISO(tanggal, post.durasiHari)
        : null;
    const dateLabel =
      post.jenis === "EVENT"
        ? `${formatDateID(tanggal)}${tanggalSelesai ? ` – ${formatDateID(tanggalSelesai)}` : ""}${post.waktu ? ` · ${post.waktu}` : ""}`
        : `Terbit ${formatDateID(tanggal)}${post.penulis ? ` · ${post.penulis}` : ""}`;
    const secondary =
      post.jenis === "EVENT"
        ? post.lokasi || "Politeknik Negeri Samarinda"
        : "HIMA TI POLNES · Politeknik Negeri Samarinda";
    await writeSamplePoster({
      fileName: post.poster.fileName,
      kicker: post.poster.kicker,
      panelKicker: post.jenis === "EVENT" ? "AGENDA ACARA" : "KABAR TERBARU",
      headline: post.poster.headline,
      metaLines: [dateLabel, secondary],
      theme: post.poster.theme,
    });
  }

  for (let index = 0; index < SEED_POSTS.length; index += 1) {
    const post = SEED_POSTS[index];
    const tanggalMulai = addDaysISO(today, post.tanggalOffset);
    const tanggalSelesai =
      post.jenis === "EVENT" && post.durasiHari
        ? addDaysISO(tanggalMulai, post.durasiHari)
        : null;
    await db.insert(posts).values({
      jenis: post.jenis,
      judul: post.judul,
      kategori: post.kategori,
      ringkasan: post.ringkasan,
      konten: post.konten.join("\n\n"),
      posterFile: post.poster?.fileName ?? null,
      tanggalMulai,
      tanggalSelesai,
      waktu: post.jenis === "EVENT" ? post.waktu ?? null : null,
      lokasi: post.jenis === "EVENT" ? post.lokasi ?? null : null,
      tautanPendaftaran: null,
      penulis: post.penulis ?? null,
      published: true,
      createdAt: new Date(now - index * 1000),
      updatedAt: new Date(now - index * 1000),
    });
  }
}

async function ensureAdminUser(db: SeedDb): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn(
      "[seed] Lewati pembuatan admin: set ADMIN_EMAIL & ADMIN_PASSWORD di environment.",
    );
    return;
  }
  const nama = process.env.ADMIN_NAME || "Admin";
  const existingRows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const existing = existingRows[0];
  if (!existing) {
    await db.insert(users).values({
      email,
      nama,
      peran: "ADMIN",
      passwordHash: await hashPassword(password),
      aktif: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    console.log(`[seed] Akun admin dibuat: ${email}`);
    return;
  }
  if (existing.peran !== "ADMIN") {
    await db
      .update(users)
      .set({ peran: "ADMIN", updatedAt: new Date() })
      .where(eq(users.id, existing.id));
  }
  if (!(await verifyPassword(password, existing.passwordHash))) {
    await db
      .update(users)
      .set({ passwordHash: await hashPassword(password), updatedAt: new Date() })
      .where(eq(users.id, existing.id));
  } else {
    console.log(`[seed] Admin sudah aktif & kata sandi sesuai: ${email}`);
  }
}

/**
 * Mengisi pengaturan QRIS resmi "HIMA TI, Konter" (mode gambar statis) beserta
 * catatan pembayaran yang memuat rekening Bank Mandiri & nomor WhatsApp
 * konfirmasi. Tidak menimpa konfigurasi yang sudah diatur admin
 * (`qris_demo = "0"`), tetapi mengganti data contoh lama (`qris_demo = "1"`).
 */
function ensureOfficialQrisSettings(db: SeedDb): void {
  ensureOfficialQrisAsset();
  db.transaction(async (tx) => {
    const existingDemoRows = await tx
      .select({ value: settings.value })
      .from(settings)
      .where(eq(settings.key, SETTING_KEYS.demo))
      .limit(1);
    const existingDemo = existingDemoRows[0];
    if (existingDemo && existingDemo.value !== "1") return;

    const now = Date.now();
    const qrisEntries: Record<string, string> = {
      [SETTING_KEYS.mode]: "IMAGE",
      [SETTING_KEYS.payload]: "",
      [SETTING_KEYS.image]: PAYMENT_INFO.qris.fileName,
      [SETTING_KEYS.merchant]: PAYMENT_INFO.qris.merchant,
      [SETTING_KEYS.note]: DEFAULT_QRIS_NOTE,
      [SETTING_KEYS.demo]: "0",
      [SETTING_KEYS.updatedAt]: String(now),
    };
    for (const [key, value] of Object.entries(qrisEntries)) {
      await tx
        .insert(settings)
        .values({ key, value, updatedAt: new Date(now) })
        .onDuplicateKeyUpdate({ set: { value, updatedAt: new Date(now) } });
    }
  });
}

export async function seedDatabase(db: SeedDb): Promise<void> {
  await ensureAdminUser(db);
  ensureOfficialQrisSettings(db);
  await ensureSeedPosts(db);

  const existingItem = await db.select({ id: items.id }).from(items).limit(1);
  if (existingItem.length > 0) return;

  const now = Date.now();
  const today = todayISO();
  const year = today.slice(0, 4);
  const hour = 3_600_000;
  const day = 86_400_000;

  /* ---------- Dokumen contoh (PNG) dibuat lebih dulu (async) ---------- */
  const seedLoansBase: Array<Omit<SeedLoan, "no">> = [
    {
      jenis: "PENYEWAAN",
      nama: "Raka Pratama",
      instansi: "BEM POLNES",
      wa: "6281200000101",
      mulaiOffset: 2,
      selesaiOffset: 3,
      statusSurat: "MENUNGGU_VERIFIKASI",
      statusBarang: "DRAFT_PENGAJUAN",
      items: [{ kode: "AUD-001", qty: 1 }, { kode: "AUD-003", qty: 2 }],
      pembayaran: { metode: "TRANSFER", status: "BELUM_BAYAR" },
      docs: [
        {
          tipe: "SURAT_MASUK",
          jenisSurat: "UNDANGAN",
          status: "PENDING",
          title: "Surat Undangan Orientasi Anggota BEM POLNES",
          body: [
            "Kepada Departemen Rumah Tangga HIMA TI POLNES,",
            "Kami mengundang HIMA TI POLNES dalam kegiatan orientasi",
            "anggota BEM POLNES. Sebagai dukungan acara, kami mengajukan",
            "1 unit Speaker Aktif dan 2 unit Microphone Wireless.",
          ],
        },
      ],
      logs: [
        {
          aksi: "Pengajuan dibuat",
          aktor: "Raka Pratama",
          catatan: "Pengajuan penyewaan dibuat dan surat permohonan diunggah.",
          track: "SURAT",
          at: now - 5 * hour,
        },
        {
          aksi: "Menunggu verifikasi surat",
          aktor: "Sistem",
          catatan: "Stok belum dikunci sampai pengajuan disetujui admin.",
          track: "BARANG",
          at: now - 5 * hour + 60_000,
        },
        {
          aksi: "Tagihan penyewaan dibuat",
          aktor: "Sistem",
          catatan:
            "Tagihan Rp 500.000 · metode Transfer / QRIS. Pembayaran dilakukan setelah barang dikembalikan.",
          track: "PEMBAYARAN",
          at: now - 5 * hour + 120_000,
        },
      ],
    },
    {
      jenis: "PEMINJAMAN",
      nama: "Nabila Putri",
      instansi: "HIMA TI POLNES",
      wa: "6281200000102",
      mulaiOffset: 0,
      selesaiOffset: 0,
      statusSurat: "TERVERIFIKASI",
      statusBarang: "SEDANG_DIPINJAM",
      items: [
        { kode: "VIS-001", qty: 1, kondisiKeluar: "Baik, lengkap dalam tas" },
        { kode: "VIS-002", qty: 1, kondisiKeluar: "Baik, tidak ada sobekan" },
      ],
      docs: [
        {
          tipe: "SURAT_MASUK",
          jenisSurat: "PEMINJAMAN",
          status: "VALID",
          title: "Surat Peminjaman Perangkat Presentasi",
          body: [
            "Kepada Departemen Rumah Tangga HIMA TI POLNES,",
            "Kami meminjam 1 unit Proyektor Full HD dan 1 unit Layar",
            "Proyektor untuk kegiatan kelas terbuka divisi kaderisasi.",
            "Barang akan dikembalikan pada hari yang sama setelah acara.",
          ],
        },
      ],
      logs: [
        {
          aksi: "Pengajuan dibuat",
          aktor: "Nabila Putri",
          catatan: "Pengajuan peminjaman dibuat dan surat diunggah.",
          track: "SURAT",
          at: now - 2 * day,
        },
        {
          aksi: "Surat diverifikasi",
          aktor: "Admin Rumah Tangga",
          catatan: "Surat lengkap dan valid.",
          track: "SURAT",
          at: now - 30 * hour,
        },
        {
          aksi: "Pengajuan disetujui",
          aktor: "Admin Rumah Tangga",
          catatan: "Stok proyektor dan layar dikunci untuk hari ini.",
          track: "BARANG",
          at: now - 30 * hour + 60_000,
        },
        {
          aksi: "Barang diserahkan",
          aktor: "Admin Rumah Tangga",
          catatan: "Checklist lengkap. Kondisi keluar tercatat baik.",
          track: "BARANG",
          at: now - 4 * hour,
        },
      ],
      diserahkanPada: now - 4 * hour,
    },
    {
      jenis: "PENYEWAAN",
      nama: "Dimas Saputra",
      instansi: "UKM Robotik",
      wa: "6281200000103",
      mulaiOffset: -3,
      selesaiOffset: -1,
      statusSurat: "TERVERIFIKASI",
      statusBarang: "TERLAMBAT",
      items: [
        { kode: "AUD-002", qty: 1, kondisiKeluar: "Baik, adaptor lengkap" },
        { kode: "AUD-004", qty: 2, kondisiKeluar: "Baik" },
      ],
      pembayaran: { metode: "CASH", status: "BELUM_BAYAR" },
      docs: [
        {
          tipe: "SURAT_MASUK",
          jenisSurat: "PEMINJAMAN",
          status: "VALID",
          title: "Surat Permohonan Penyewaan Mixer dan Stand",
          body: [
            "Kepada Departemen Rumah Tangga HIMA TI POLNES,",
            "Kami menyewa 1 unit Mixer Audio 8 Channel dan 2 unit",
            "Stand Speaker untuk kegiatan pelatihan robotik regional.",
            "Penggunaan 3 hari sesuai jadwal pada formulir pengajuan.",
          ],
        },
      ],
      logs: [
        {
          aksi: "Pengajuan dibuat",
          aktor: "Dimas Saputra",
          catatan: "Pengajuan penyewaan dibuat dan surat diunggah.",
          track: "SURAT",
          at: now - 6 * day,
        },
        {
          aksi: "Surat diverifikasi",
          aktor: "Admin Rumah Tangga",
          catatan: "Surat valid.",
          track: "SURAT",
          at: now - 5 * day,
        },
        {
          aksi: "Pengajuan disetujui",
          aktor: "Admin Rumah Tangga",
          catatan: "Stok dikunci untuk rentang 3 hari.",
          track: "BARANG",
          at: now - 5 * day + 60_000,
        },
        {
          aksi: "Barang diserahkan",
          aktor: "Admin Rumah Tangga",
          catatan: "Checklist lengkap. Kondisi keluar baik.",
          track: "BARANG",
          at: now - 3 * day,
        },
        {
          aksi: "Ditandai terlambat",
          aktor: "Sistem",
          catatan: "Melewati tanggal selesai dan belum dikembalikan.",
          track: "BARANG",
          at: now - 8 * hour,
        },
        {
          aksi: "Tagihan penyewaan dibuat",
          aktor: "Sistem",
          catatan:
            "Tagihan Rp 525.000 · metode Tunai (Cash). Pembayaran dilakukan bersamaan saat barang dikembalikan.",
          track: "PEMBAYARAN",
          at: now - 6 * day + 120_000,
        },
      ],
      diserahkanPada: now - 3 * day,
      catatanAdmin: "Sudah dihubungi via WhatsApp, menunggu konfirmasi pengembalian.",
    },
    {
      jenis: "PEMINJAMAN",
      nama: "Salsabila Rahma",
      instansi: "HIMA TI POLNES",
      wa: "6281200000104",
      mulaiOffset: -6,
      selesaiOffset: -5,
      statusSurat: "TERVERIFIKASI",
      statusBarang: "SELESAI_DIKEMBALIKAN",
      items: [
        { kode: "EVT-002", qty: 10, kondisiKeluar: "Baik", kondisiMasuk: "Baik, lengkap 10 unit" },
        { kode: "EVT-003", qty: 1, kondisiKeluar: "Baik", kondisiMasuk: "Baik" },
      ],
      docs: [
        {
          tipe: "SURAT_MASUK",
          jenisSurat: "PEMINJAMAN",
          status: "VALID",
          title: "Surat Peminjaman Kursi dan Meja",
          body: [
            "Kepada Departemen Rumah Tangga HIMA TI POLNES,",
            "Kami meminjam 10 unit kursi lipat dan 1 unit meja lipat",
            "untuk kegiatan rapat kerja pengurus harian.",
            "Barang telah dikembalikan dalam kondisi lengkap.",
          ],
        },
      ],
      logs: [
        {
          aksi: "Pengajuan dibuat",
          aktor: "Salsabila Rahma",
          catatan: "Pengajuan peminjaman dibuat dan surat diunggah.",
          track: "SURAT",
          at: now - 9 * day,
        },
        {
          aksi: "Surat diverifikasi",
          aktor: "Admin Rumah Tangga",
          catatan: "Surat valid.",
          track: "SURAT",
          at: now - 8 * day,
        },
        {
          aksi: "Pengajuan disetujui",
          aktor: "Admin Rumah Tangga",
          catatan: "Stok dikunci.",
          track: "BARANG",
          at: now - 8 * day + 60_000,
        },
        {
          aksi: "Barang diserahkan",
          aktor: "Admin Rumah Tangga",
          catatan: "Checklist lengkap.",
          track: "BARANG",
          at: now - 6 * day,
        },
        {
          aksi: "Laporan pengembalian",
          aktor: "Salsabila Rahma",
          catatan: "Barang sudah dikembalikan ke sekretariat.",
          track: "BARANG",
          at: now - 5 * day + 6 * hour,
        },
        {
          aksi: "Barang dikembalikan",
          aktor: "Admin Rumah Tangga",
          catatan: "Kondisi baik dan lengkap. Stok dilepas dan transaksi diarsipkan.",
          track: "BARANG",
          at: now - 5 * day + 8 * hour,
        },
      ],
      diserahkanPada: now - 6 * day,
      dikembalikanPada: now - 5 * day + 8 * hour,
      catatanAdmin: "Selesai tanpa kendala.",
    },
    {
      jenis: "PEMINJAMAN",
      nama: "Andi Firmansyah",
      instansi: "BEM POLNES",
      wa: "6281200000105",
      mulaiOffset: 5,
      selesaiOffset: 6,
      statusSurat: "PERLU_REVISI",
      statusBarang: "DRAFT_PENGAJUAN",
      items: [
        { kode: "EVT-002", qty: 2 },
        { kode: "EVT-003", qty: 3 },
        { kode: "AUD-004", qty: 1 },
        { kode: "VIS-001", qty: 1 },
      ],
      docs: [
        {
          tipe: "SURAT_MASUK",
          jenisSurat: "PEMINJAMAN",
          status: "REVISI",
          title: "Surat Peminjaman Kursi, Meja, dan Proyektor",
          body: [
            "Kepada Departemen Rumah Tangga HIMA TI POLNES,",
            "Kami meminjam 2 unit Kursi Lipat, 3 unit Meja Lipat Panjang,",
            "1 unit Stand Speaker, dan 1 unit Proyektor Full HD untuk",
            "rapat kerja kepengurusan BEM POLNES.",
            "Surat ini belum ditandatangani oleh ketua himpunan.",
          ],
        },
      ],
      logs: [
        {
          aksi: "Pengajuan dibuat",
          aktor: "Andi Firmansyah",
          catatan: "Pengajuan peminjaman dibuat dan surat diunggah.",
          track: "SURAT",
          at: now - 20 * hour,
        },
        {
          aksi: "Surat dikembalikan untuk revisi",
          aktor: "Admin Rumah Tangga",
          catatan:
            "Tanda tangan ketua himpunan belum ada. Mohon unggah ulang surat yang sudah ditandatangani.",
          track: "SURAT",
          at: now - 6 * hour,
        },
      ],
      catatanAdmin: "Menunggu unggahan ulang surat dari pemohon.",
    },
    {
      jenis: "PENYEWAAN",
      nama: "Citra Lestari",
      instansi: "PT Nusantara Digital",
      wa: "6281200000106",
      mulaiOffset: 7,
      selesaiOffset: 8,
      statusSurat: "BELUM_ADA_SURAT",
      statusBarang: "DRAFT_PENGAJUAN",
      items: [{ kode: "EVT-001", qty: 1 }, { kode: "EVT-002", qty: 20 }],
      pembayaran: { metode: "TRANSFER", status: "BELUM_BAYAR" },
      docs: [],
      logs: [
        {
          aksi: "Pengajuan dibuat",
          aktor: "Citra Lestari",
          catatan:
            "Pengajuan penyewaan dibuat tanpa lampiran surat (penyewaan tidak diwajibkan surat).",
          track: "SURAT",
          at: now - 2 * hour,
        },
        {
          aksi: "Menunggu pemeriksaan admin",
          aktor: "Sistem",
          catatan: "Stok belum dikunci sampai pengajuan disetujui admin.",
          track: "BARANG",
          at: now - 2 * hour + 60_000,
        },
        {
          aksi: "Tagihan penyewaan dibuat",
          aktor: "Sistem",
          catatan:
            "Tagihan Rp 400.000 · metode Transfer / QRIS. Pembayaran dilakukan setelah barang dikembalikan.",
          track: "PEMBAYARAN",
          at: now - 2 * hour + 120_000,
        },
      ],
    },
    {
      jenis: "PEMINJAMAN",
      nama: "Fajar Nugroho",
      instansi: "HIMA TI POLNES",
      wa: "6281200000107",
      mulaiOffset: 3,
      selesaiOffset: 4,
      statusSurat: "MENUNGGU_VERIFIKASI",
      statusBarang: "DRAFT_PENGAJUAN",
      items: [
        { kode: "EVT-002", qty: 2 },
        { kode: "EVT-003", qty: 3 },
        { kode: "AUD-004", qty: 1 },
        { kode: "VIS-001", qty: 1 },
      ],
      docs: [
        {
          tipe: "SURAT_MASUK",
          jenisSurat: "PEMINJAMAN",
          status: "PENDING",
          title: "Surat Peminjaman Perlengkapan Rapat Kerja",
          body: [
            "Kepada Departemen Rumah Tangga HIMA TI POLNES,",
            "Kami meminjam 2 unit Kursi Lipat, 3 unit Meja Lipat Panjang,",
            "1 unit Stand Speaker, dan 1 unit Proyektor Full HD untuk",
            "rapat kerja pengurus HIMA TI POLNES.",
          ],
        },
      ],
      logs: [
        {
          aksi: "Pengajuan dibuat",
          aktor: "Fajar Nugroho",
          catatan: "Pengajuan peminjaman dibuat dan surat diunggah.",
          track: "SURAT",
          at: now - 3 * hour,
        },
        {
          aksi: "Menunggu verifikasi surat",
          aktor: "Sistem",
          catatan: "Stok belum dikunci sampai pengajuan disetujui admin.",
          track: "BARANG",
          at: now - 3 * hour + 60_000,
        },
      ],
    },
    {
      // Contoh penyewaan yang sudah selesai dikembalikan tetapi belum dibayar:
      // membuka layar QRIS di halaman Cek Tiket setelah verifikasi.
      jenis: "PENYEWAAN",
      nama: "Yoga Prasetya",
      instansi: "Komunitas Fotografi Samarinda",
      wa: "6281200000108",
      mulaiOffset: -2,
      selesaiOffset: -2,
      statusSurat: "BELUM_ADA_SURAT",
      statusBarang: "SELESAI_DIKEMBALIKAN",
      items: [
        {
          kode: "VIS-001",
          qty: 1,
          kondisiKeluar: "Baik, lengkap dengan remote",
          kondisiMasuk: "Baik, lengkap",
        },
        {
          kode: "VIS-002",
          qty: 1,
          kondisiKeluar: "Baik, tidak ada sobekan",
          kondisiMasuk: "Baik, tidak ada sobekan",
        },
      ],
      pembayaran: { metode: "TRANSFER", status: "BELUM_BAYAR" },
      docs: [],
      logs: [
        {
          aksi: "Pengajuan dibuat",
          aktor: "Yoga Prasetya",
          catatan:
            "Pengajuan penyewaan dibuat tanpa lampiran surat (penyewaan tidak diwajibkan surat).",
          track: "SURAT",
          at: now - 5 * day,
        },
        {
          aksi: "Menunggu pemeriksaan admin",
          aktor: "Sistem",
          catatan: "Stok belum dikunci sampai pengajuan disetujui admin.",
          track: "BARANG",
          at: now - 5 * day + 60_000,
        },
        {
          aksi: "Tagihan penyewaan dibuat",
          aktor: "Sistem",
          catatan:
            "Tagihan Rp 275.000 · metode Transfer / QRIS. Pembayaran dilakukan setelah barang dikembalikan.",
          track: "PEMBAYARAN",
          at: now - 5 * day + 120_000,
        },
        {
          aksi: "Pengajuan disetujui",
          aktor: "Admin Rumah Tangga",
          catatan: "Stok proyektor dan layar dikunci untuk 1 hari.",
          track: "BARANG",
          at: now - 4 * day,
        },
        {
          aksi: "Barang diserahkan",
          aktor: "Admin Rumah Tangga",
          catatan: "Checklist lengkap. Kondisi keluar baik.",
          track: "BARANG",
          at: now - 2 * day,
        },
        {
          aksi: "Laporan pengembalian",
          aktor: "Yoga Prasetya",
          catatan: "Barang sudah dikembalikan ke sekretariat.",
          track: "BARANG",
          at: now - 2 * day + 5 * hour,
        },
        {
          aksi: "Barang dikembalikan",
          aktor: "Admin Rumah Tangga",
          catatan:
            "Kondisi baik dan lengkap. Stok dilepas dan transaksi diarsipkan. Pembayaran sewa belum diterima — QRIS dibuka di halaman Cek Tiket.",
          track: "BARANG",
          at: now - 2 * day + 6 * hour,
        },
      ],
      diserahkanPada: now - 2 * day,
      dikembalikanPada: now - 2 * day + 6 * hour,
      catatanAdmin: "Barang sudah kembali lengkap. Menunggu pelunasan sewa via QRIS.",
    },
  ];

  const preparedDocs: Array<
    Array<{ filePath: string; originalName: string; mimeType: string; sizeBytes: number }>
  > = [];
  for (let loanIndex = 0; loanIndex < seedLoansBase.length; loanIndex += 1) {
    const loan = seedLoansBase[loanIndex];
    const loanDocs: Array<{
      filePath: string;
      originalName: string;
      mimeType: string;
      sizeBytes: number;
    }> = [];
    for (let docIndex = 0; docIndex < loan.docs.length; docIndex += 1) {
      const doc = loan.docs[docIndex];
      const fileName = `seed-surat-${String(loanIndex + 1).padStart(2, "0")}-${docIndex + 1}.png`;
      const written = await writeSampleDocument({
        fileName,
        heading: doc.title,
        applicant: `${loan.nama} — ${loan.instansi}`,
        body: doc.body,
        stamp: doc.status,
      });
      loanDocs.push({
        filePath: fileName,
        originalName: `${doc.title.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}.png`,
        ...written,
      });
    }
    preparedDocs.push(loanDocs);
  }

  /* ---------- Semua insert dalam satu transaksi ---------- */
  await db.transaction(async (tx) => {
    const cpIdByKey = new Map<string, number>();
    for (const { key, ...contact } of SEED_CONTACTS) {
      const inserted = await tx
        .insert(contactPersons)
        .values({ ...contact, aktif: true, createdAt: new Date(now) })
        .$returningId();
      cpIdByKey.set(key, inserted[0].id);
    }

    const itemIdByKode = new Map<string, number>();
    for (const item of SEED_ITEMS) {
      const inserted = await tx
        .insert(items)
        .values({
          kode: item.kode,
          nama: item.nama,
          kategori: item.kategori,
          tipeLayanan: item.tipeLayanan,
          tarifSewa: item.tarifSewa,
          stokTotal: item.stokTotal,
          statusFisik: item.statusFisik ?? "NORMAL",
          deskripsi: item.deskripsi,
          kelengkapan: item.kelengkapan.join("\n"),
          fotoUrl: null,
          cpId: cpIdByKey.get(SEED_ITEM_CP_KEY[item.cpScope] ?? "") ?? null,
          archivedAt: null,
          createdAt: new Date(now),
        })
        .$returningId();
      itemIdByKode.set(item.kode, inserted[0].id);
    }

    const tarifByKode = new Map(SEED_ITEMS.map((item) => [item.kode, item.tarifSewa]));
    for (let index = 0; index < seedLoansBase.length; index += 1) {
      const loan = seedLoansBase[index];
      const kodeTiket = `DRT-${year}-${String(index + 1).padStart(4, "0")}`;
      const tglMulai = addDaysISO(today, loan.mulaiOffset);
      const tglSelesai = addDaysISO(today, loan.selesaiOffset);
      const insertedLoan = await tx
        .insert(loans)
        .values({
          kodeTiket,
          jenis: loan.jenis,
          namaPemohon: loan.nama,
          instansiDivisi: loan.instansi,
          kontakWa: loan.wa,
          tglMulai,
          tglSelesai,
          statusSurat: loan.statusSurat,
          statusBarang: loan.statusBarang,
          catatanAdmin: loan.catatanAdmin ?? null,
          checklistKeluar: "[]",
          checklistKembali: "[]",
          createdAt: new Date(now - 10 * day + index * 1000),
          updatedAt: new Date(now),
          diserahkanPada: loan.diserahkanPada ? new Date(loan.diserahkanPada) : null,
          dikembalikanPada: loan.dikembalikanPada ? new Date(loan.dikembalikanPada) : null,
        })
        .$returningId();
      const loanId = insertedLoan[0].id;

      for (const line of loan.items) {
        const itemId = itemIdByKode.get(line.kode);
        if (!itemId) continue;
        await tx.insert(loanItems).values({
          loanId,
          itemId,
          qty: line.qty,
          kondisiKeluar: line.kondisiKeluar ?? null,
          kondisiMasuk: line.kondisiMasuk ?? null,
        });
      }

      for (let docIndex = 0; docIndex < loan.docs.length; docIndex += 1) {
        const doc = loan.docs[docIndex];
        const prepared = preparedDocs[index][docIndex];
        await tx.insert(documents).values({
          loanId,
          tipeDokumen: doc.tipe,
          jenisSurat: doc.jenisSurat ?? null,
          filePath: prepared.filePath,
          statusVerifikasi: doc.status,
          originalName: prepared.originalName,
          mimeType: prepared.mimeType,
          sizeBytes: prepared.sizeBytes,
          fase: doc.fase ?? null,
          uploadedAt: new Date(now - 10 * day + index * 1000 + 500),
        });
      }

      for (const log of loan.logs) {
        await tx.insert(loanLogs).values({
          loanId,
          aksi: log.aksi,
          aktor: log.aktor,
          catatan: log.catatan ?? null,
          track: log.track,
          createdAt: new Date(log.at),
        });
      }

      if (loan.pembayaran) {
        const jumlah = paymentAmount(
          loan.jenis,
          tglMulai,
          tglSelesai,
          loan.items.map((line) => ({
            tarifSewa: tarifByKode.get(line.kode) ?? 0,
            qty: line.qty,
          })),
        );
        await tx.insert(payments).values({
          loanId,
          jumlah,
          metode: loan.pembayaran.metode,
          status: loan.pembayaran.status,
          diklaimPada: loan.pembayaran.diklaimPada ? new Date(loan.pembayaran.diklaimPada) : null,
          dibayarPada: loan.pembayaran.dibayarPada ? new Date(loan.pembayaran.dibayarPada) : null,
          dikonfirmasiOleh: loan.pembayaran.dikonfirmasiOleh ?? null,
          catatan: loan.pembayaran.catatan ?? null,
          createdAt: new Date(now - 10 * day + index * 1000 + 2000),
          updatedAt: new Date(now),
        });
      }
    }

    // Pengaturan QRIS resmi & info pembayaran sudah diisi oleh ensureOfficialQrisSettings().
  });
}

/** Dipakai oleh CLI seed untuk melaporkan jumlah baris setelah seed. */
export async function countSeededRows(pool: import("mysql2/promise").Pool): Promise<{
  items: number;
  loans: number;
  payments: number;
  posts: number;
}> {
  const [itemResult] = await pool.query("SELECT COUNT(*) AS total FROM items");
  const [loanResult] = await pool.query("SELECT COUNT(*) AS total FROM loans");
  const [paymentResult] = await pool.query("SELECT COUNT(*) AS total FROM payments");
  const [postResult] = await pool.query("SELECT COUNT(*) AS total FROM posts");
  const total = (rows: unknown): number => {
    const arr = rows as Array<{ total?: number }>;
    return arr && arr[0] ? arr[0].total ?? 0 : 0;
  };
  return {
    items: total(itemResult),
    loans: total(loanResult),
    payments: total(paymentResult),
    posts: total(postResult),
  };
}
