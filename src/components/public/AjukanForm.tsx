"use client";

import {
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  FileUp,
  Image as ImageIcon,
  ImagePlus,
  Info,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { ItemCover } from "@/components/public/ItemCover";
import { useCart } from "@/components/providers/CartProvider";
import { EXTERNAL_LINKS, PAYMENT_INFO } from "@/config/brand";
import {
  JENIS_LOAN_LABEL,
  JENIS_SURAT_MASUK_DESC,
  JENIS_SURAT_MASUK_LABEL,
  JENIS_SURAT_MASUK_LIST,
  METODE_PEMBAYARAN_LIST,
  METODE_PEMBAYARAN_META,
  type JenisLoan,
  type JenisSuratMasuk,
  type MetodePembayaran,
  type TipeLayanan,
} from "@/lib/constants";
import { transferConfirmWaUrl } from "@/lib/payment";
import type { ContactDTO } from "@/lib/types";
import {
  cn,
  daysInclusive,
  estimatedCost,
  fileSizeLabel,
  formatDateLongID,
  formatDateRangeID,
  formatRupiah,
  formatWaDisplay,
  isValidISODate,
  isValidWa,
  waLink,
} from "@/lib/utils";

const MAX_LETTER_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME = ["application/pdf", "image/jpeg", "image/png", "image/jpg"];
const MAX_FOTO_ISI = 5;
const ALLOWED_FOTO_MIME = ["image/jpeg", "image/png", "image/jpg"];

interface FotoIsiItem {
  id: string;
  file: File;
  previewUrl: string | null;
}

interface ResultLine {
  kode: string;
  nama: string;
  qty: number;
  tarifSewa: number;
  tipeLayanan: TipeLayanan;
}

interface SubmitResult {
  kodeTiket: string;
  loanId: number;
  cp: { nama: string; noWa: string } | null;
  waUrl: string;
  summary: {
    jenis: JenisLoan;
    nama: string;
    instansi: string;
    wa: string;
    start: string;
    end: string;
    days: number;
    cost: number;
    lines: ResultLine[];
    hasLetter: boolean;
    jenisSurat: JenisSuratMasuk | null;
    fotoIsiCount: number;
    metodePembayaran: MetodePembayaran | null;
  };
}

export function AjukanForm({ contacts }: { contacts: ContactDTO[] }) {
  const {
    items,
    range,
    setRange,
    hydrated,
    updateQty,
    removeItem,
    clearCart,
  } = useCart();

  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewReaderRef = useRef<FileReader | null>(null);
  const fotoInputId = useId();
  const fotoInputRef = useRef<HTMLInputElement | null>(null);
  const fotoReadersRef = useRef<Map<string, FileReader>>(new Map());
  const fotoSeqRef = useRef(0);

  const [metode, setMetode] = useState<MetodePembayaran>("TRANSFER");
  const [nama, setNama] = useState("");
  const [instansi, setInstansi] = useState("");
  const [wa, setWa] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [jenisSurat, setJenisSurat] = useState<JenisSuratMasuk | "">("");
  const [fotoIsi, setFotoIsi] = useState<FotoIsiItem[]>([]);
  const [fotoError, setFotoError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [copied, setCopied] = useState(false);

  const primaryCp = contacts[0] ?? null;

  // Formulir ini khusus PENYEWAAN. Barang khusus internal (INTERNAL) tidak dapat
  // disewa lewat katalog; peminjaman internal diajukan lewat Google Form.
  const internalLines = items.filter((line) => line.tipeLayanan === "INTERNAL");
  const compatible = items.length > 0 && internalLines.length === 0;

  const days = daysInclusive(range.start, range.end);
  const cost = estimatedCost(
    "PENYEWAAN",
    days,
    items.map((line) => ({ tarifSewa: line.tarifSewa, qty: line.qty })),
  );
  const totalUnits = useMemo(() => items.reduce((total, line) => total + line.qty, 0), [items]);

  const clearPreview = () => {
    previewReaderRef.current?.abort();
    previewReaderRef.current = null;
    setPreviewUrl(null);
  };

  const handleStartChange = (value: string) => {
    if (!value) return;
    setRange({ start: value, end: range.end < value ? value : range.end });
  };

  const handleEndChange = (value: string) => {
    if (!value) return;
    setRange({ start: range.start, end: value < range.start ? range.start : value });
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    setFileError(null);
    clearPreview();
    if (!selected) {
      setFile(null);
      return;
    }
    if (selected.size > MAX_LETTER_BYTES) {
      setFile(null);
      setFileError("Ukuran surat maksimal 8 MB. Kompres atau pecah menjadi beberapa halaman.");
      event.target.value = "";
      return;
    }
    if (selected.type && !ALLOWED_MIME.includes(selected.type)) {
      setFile(null);
      setFileError("Format surat harus PDF, JPG, atau PNG.");
      event.target.value = "";
      return;
    }
    setFile(selected);

    // Pratinjau gambar memakai FileReader (data URL) agar tidak perlu
    // membuat/mencabut object URL lewat effect.
    if (selected.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => {
        if (previewReaderRef.current === reader && typeof reader.result === "string") {
          setPreviewUrl(reader.result);
        }
      };
      reader.readAsDataURL(selected);
      previewReaderRef.current = reader;
    }
  };

  const removeFile = () => {
    clearPreview();
    setFile(null);
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const clearFotoIsi = () => {
    for (const reader of fotoReadersRef.current.values()) reader.abort();
    fotoReadersRef.current.clear();
    setFotoIsi([]);
    setFotoError(null);
    if (fotoInputRef.current) fotoInputRef.current.value = "";
  };

  const removeFoto = (id: string) => {
    const reader = fotoReadersRef.current.get(id);
    if (reader) {
      reader.abort();
      fotoReadersRef.current.delete(id);
    }
    setFotoIsi((previous) => previous.filter((item) => item.id !== id));
    setFotoError(null);
  };

  const handleFotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (selected.length === 0) return;
    setFotoError(null);

    const remaining = MAX_FOTO_ISI - fotoIsi.length;
    if (remaining <= 0) {
      setFotoError(`Maksimal ${MAX_FOTO_ISI} foto isi surat. Hapus salah satu untuk menambah.`);
      return;
    }

    const accepted: FotoIsiItem[] = [];
    let nextError: string | null = null;
    for (const selectedFile of selected) {
      if (accepted.length >= remaining) {
        nextError = `Maksimal ${MAX_FOTO_ISI} foto isi surat. Hanya ${remaining} foto tambahan yang diterima.`;
        break;
      }
      if (selectedFile.size > MAX_LETTER_BYTES) {
        nextError = `${selectedFile.name}: ukuran foto maksimal 8 MB.`;
        continue;
      }
      const lowerName = selectedFile.name.toLowerCase();
      if (
        selectedFile.type === "application/pdf" ||
        lowerName.endsWith(".pdf") ||
        (selectedFile.type && !ALLOWED_FOTO_MIME.includes(selectedFile.type))
      ) {
        nextError = `${selectedFile.name}: foto isi surat harus berupa gambar JPG atau PNG.`;
        continue;
      }
      fotoSeqRef.current += 1;
      const id = `foto-${fotoSeqRef.current}`;
      accepted.push({ id, file: selectedFile, previewUrl: null });
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") return;
        const dataUrl = reader.result;
        setFotoIsi((previous) =>
          previous.map((item) => (item.id === id ? { ...item, previewUrl: dataUrl } : item)),
        );
      };
      fotoReadersRef.current.set(id, reader);
      reader.readAsDataURL(selectedFile);
    }
    if (nextError) setFotoError(nextError);
    if (accepted.length > 0) setFotoIsi((previous) => [...previous, ...accepted]);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError("Keranjang masih kosong. Pilih barang di katalog penyewaan terlebih dahulu.");
      return;
    }
    if (internalLines.length > 0) {
      setError(
        "Keranjang berisi barang khusus internal yang tidak dapat disewa lewat katalog. Hapus barang tersebut dari ringkasan, atau ajukan peminjaman lewat Form Peminjaman.",
      );
      return;
    }
    if (nama.trim().length < 2) {
      setError("Nama pemohon minimal 2 karakter.");
      return;
    }
    if (!isValidWa(wa)) {
      setError("Nomor WhatsApp tidak valid. Gunakan format 08xxxxxxxxxx atau 628xxxxxxxxxx.");
      return;
    }
    if (!isValidISODate(range.start) || !isValidISODate(range.end) || range.end < range.start) {
      setError("Rentang tanggal tidak valid. Pastikan tanggal selesai tidak mendahului tanggal mulai.");
      return;
    }
    const hasSurat = Boolean(file) || fotoIsi.length > 0;
    if (hasSurat && !jenisSurat) {
      setError("Pilih jenis surat masuk terlebih dahulu: Surat Undangan atau Surat Peminjaman.");
      return;
    }
    if (!metode) {
      setError("Pilih metode pembayaran penyewaan: Transfer/QRIS atau Tunai (Cash).");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append(
        "payload",
        JSON.stringify({
          jenis: "PENYEWAAN",
          namaPemohon: nama.trim(),
          instansiDivisi: instansi.trim(),
          kontakWa: wa.trim(),
          tglMulai: range.start,
          tglSelesai: range.end,
          metodePembayaran: metode,
          items: items.map((line) => ({ itemId: line.itemId, qty: line.qty })),
          jenisSurat: hasSurat ? jenisSurat : null,
        }),
      );
      if (file) formData.append("surat", file);
      for (const foto of fotoIsi) formData.append("fotoIsi", foto.file);

      const response = await fetch("/api/loans", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        kodeTiket?: string;
        loanId?: number;
        cp?: { nama: string; noWa: string } | null;
        waUrl?: string;
      };

      if (!response.ok || !data.ok || !data.kodeTiket || !data.waUrl) {
        setError(data.error || "Pengajuan gagal diproses. Silakan coba lagi atau hubungi CP.");
        return;
      }

      setResult({
        kodeTiket: data.kodeTiket,
        loanId: data.loanId ?? 0,
        cp: data.cp ?? null,
        waUrl: data.waUrl,
        summary: {
          jenis: "PENYEWAAN",
          nama: nama.trim(),
          instansi: instansi.trim(),
          wa,
          start: range.start,
          end: range.end,
          days,
          cost,
          lines: items.map((line) => ({
            kode: line.kode,
            nama: line.nama,
            qty: line.qty,
            tarifSewa: line.tarifSewa,
            tipeLayanan: line.tipeLayanan,
          })),
          hasLetter: hasSurat,
          jenisSurat: hasSurat && jenisSurat ? jenisSurat : null,
          fotoIsiCount: fotoIsi.length,
          metodePembayaran: metode,
        },
      });
      clearCart();
      clearPreview();
      setFile(null);
      clearFotoIsi();
      setJenisSurat("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setCopied(false);
      window.scrollTo({ top: 0, behavior: "auto" });
    } catch {
      setError(
        "Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba kirim ulang.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const copyTicket = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.kodeTiket);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  /* =================== TAMPILAN SUKSES =================== */
  if (result) {
    const s = result.summary;
    return (
      <section className="border-b-2 border-frame bg-bg">
        <div className="container-x py-8 sm:py-14">
          <div className="panel hard mx-auto max-w-4xl overflow-hidden">
            <div className="thickness-bar" aria-hidden />
            <div className="p-5 sm:p-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="stamp stamp--green" style={{ ["--i" as string]: 0 }}>
                    Pengajuan terkirim
                  </div>
                  <h1 className="page-title mt-4 text-[2.4rem] sm:text-6xl">
                    Tiket <span className="text-accent">terbit.</span>
                  </h1>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
                    Simpan kode tiket berikut. Gunakan untuk memantau dua jalur status
                    (surat &amp; barang), mengunggah revisi surat, dan melaporkan
                    pengembalian.
                  </p>
                </div>
                <div className="flex h-16 w-16 shrink-0 items-center justify-center border-2 border-frame bg-[var(--tone-green)] text-white shadow-[4px_4px_0_var(--shadow-color)]">
                  <CheckCircle2 size={32} aria-hidden />
                </div>
              </div>

              <div className="mt-6 border-2 border-dashed border-frame bg-surface-alt p-4 sm:p-5">
                <div className="eyebrow">Kode tiket</div>
                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                  <span className="font-mono text-3xl font-bold tracking-tight text-accent sm:text-5xl">
                    {result.kodeTiket}
                  </span>
                  <button type="button" className="btn btn-sm" onClick={copyTicket}>
                    {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
                    {copied ? "Tersalin" : "Salin kode"}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {s.hasLetter
                    ? `${s.jenisSurat ? JENIS_SURAT_MASUK_LABEL[s.jenisSurat] : "Surat"} sudah diterima${
                        s.fotoIsiCount > 0 ? ` (${s.fotoIsiCount} foto isi surat)` : ""
                      } dan menunggu verifikasi admin (status surat: MENUNGGU_VERIFIKASI).`
                    : "Pengajuan penyewaan dikirim tanpa lampiran surat (status surat: TANPA SURAT). Penyewaan tidak diwajibkan surat; admin akan memeriksa ketersediaan barang."}
                </p>
              </div>

              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <div>
                  <h2 className="eyebrow mb-3">Ringkasan pengajuan</h2>
                  <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
                    <dt className="text-muted">Jenis</dt>
                    <dd className="font-bold">{JENIS_LOAN_LABEL[s.jenis]}</dd>
                    {s.hasLetter && s.jenisSurat ? (
                      <>
                        <dt className="text-muted">Surat</dt>
                        <dd className="font-semibold">
                          {JENIS_SURAT_MASUK_LABEL[s.jenisSurat]}
                          {s.fotoIsiCount > 0 ? ` · ${s.fotoIsiCount} foto isi` : ""}
                        </dd>
                      </>
                    ) : (
                      <>
                        <dt className="text-muted">Surat</dt>
                        <dd className="font-semibold">Tidak dilampirkan (penyewaan)</dd>
                      </>
                    )}
                    <dt className="text-muted">Pemohon</dt>
                    <dd className="font-bold">{s.nama}</dd>
                    {s.instansi ? (
                      <>
                        <dt className="text-muted">Instansi</dt>
                        <dd>{s.instansi}</dd>
                      </>
                    ) : null}
                    <dt className="text-muted">WhatsApp</dt>
                    <dd className="font-mono text-xs font-bold">{s.wa}</dd>
                    <dt className="text-muted">Tanggal</dt>
                    <dd className="font-semibold">
                      {formatDateRangeID(s.start, s.end)} ({s.days} hari)
                    </dd>
                    <dt className="text-muted">Biaya sewa</dt>
                    <dd className="price-tag text-base">{formatRupiah(s.cost)}</dd>
                    {s.metodePembayaran ? (
                      <>
                        <dt className="text-muted">Pembayaran</dt>
                        <dd className="font-semibold">
                          {METODE_PEMBAYARAN_META[s.metodePembayaran].label}
                          <span className="block text-xs font-normal text-muted">
                            Dibayar setelah barang dikembalikan (
                            {s.metodePembayaran === "TRANSFER"
                              ? "transfer Bank Mandiri / QRIS tampil di halaman Cek Tiket"
                              : "tunai saat pengembalian"}
                            ).
                          </span>
                        </dd>
                      </>
                    ) : null}
                  </dl>
                </div>
                <div>
                  <h2 className="eyebrow mb-3">Barang ({s.lines.reduce((t, l) => t + l.qty, 0)} unit)</h2>
                  <ul className="flex flex-col divide-y-2 divide-border border-2 border-frame">
                    {s.lines.map((line) => (
                      <li key={line.kode} className="flex items-start justify-between gap-3 p-2.5 text-sm">
                        <div className="min-w-0">
                          <span className="font-mono text-[0.62rem] font-bold text-muted">
                            {line.kode}
                          </span>
                          <p className="font-bold leading-snug">{line.nama}</p>
                        </div>
                        <span className="shrink-0 border-2 border-frame bg-surface-alt px-2 py-0.5 font-mono text-xs font-bold">
                          {line.qty}x
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {s.metodePembayaran === "TRANSFER" ? (
                <div className="mt-6 border-2 border-frame bg-surface-alt p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-frame bg-surface text-accent">
                      <QrCode size={18} aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="eyebrow">Info pembayaran — Transfer / QRIS</div>
                      <p className="mt-1 text-sm font-bold leading-snug">
                        Dibayar setelah barang dikembalikan sebesar {formatRupiah(s.cost)}.
                      </p>
                      <div className="mt-3 grid gap-4 sm:grid-cols-[112px_minmax(0,1fr)] sm:items-start">
                        <img
                          src={`/assets/${PAYMENT_INFO.qris.fileName}`}
                          alt={`QRIS resmi ${PAYMENT_INFO.qris.merchant} NMID ${PAYMENT_INFO.qris.nmid}`}
                          width={874}
                          height={1240}
                          loading="lazy"
                          className="mx-auto w-[112px] border-2 border-frame bg-white p-1 shadow-[3px_3px_0_var(--shadow-color)] sm:mx-0"
                        />
                        <div className="grid gap-3 text-sm sm:grid-cols-2">
                          <div>
                            <div className="eyebrow text-[0.56rem]">Transfer bank (TF)</div>
                            <p className="mt-1 font-extrabold">{PAYMENT_INFO.transfer.bank}</p>
                            <p className="font-mono text-sm font-bold tracking-wide">
                              {PAYMENT_INFO.transfer.accountNumber}
                            </p>
                            <p className="text-xs text-muted">
                              a.n. {PAYMENT_INFO.transfer.accountName}
                            </p>
                          </div>
                          <div>
                            <div className="eyebrow text-[0.56rem]">QRIS resmi</div>
                            <p className="mt-1 font-extrabold">{PAYMENT_INFO.qris.merchant}</p>
                            <p className="font-mono text-xs font-bold">
                              NMID {PAYMENT_INFO.qris.nmid}
                            </p>
                            <p className="text-xs text-muted">
                              Scan &amp; masukkan nominal sesuai tagihan.
                            </p>
                          </div>
                        </div>
                      </div>
                      <p className="mt-3 text-xs leading-relaxed text-muted">
                        Konfirmasi pembayaran via WhatsApp{" "}
                        <strong className="text-text">
                          {formatWaDisplay(PAYMENT_INFO.confirmWa)}
                        </strong>
                        . QRIS, nomor rekening, dan tombol konfirmasi juga tampil di halaman Cek
                        Tiket saat tagihan dibuka (setelah barang dikembalikan).
                      </p>
                      <a
                        href={transferConfirmWaUrl({
                          kodeTiket: result.kodeTiket,
                          namaPemohon: s.nama,
                          nominal: s.cost,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-sm mt-3 w-full sm:w-auto"
                      >
                        <MessageCircle size={15} aria-hidden />
                        Konfirmasi Pembayaran via WhatsApp
                      </a>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
                <a
                  href={result.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary flex-1"
                >
                  <MessageCircle size={17} aria-hidden />
                  Hubungi CP via WhatsApp
                </a>
                <Link
                  href={`/tiket?kode=${encodeURIComponent(result.kodeTiket)}`}
                  className="btn flex-1"
                >
                  <ClipboardCheck size={17} aria-hidden />
                  Cek Status Tiket
                  <ArrowRight size={15} aria-hidden />
                </Link>
              </div>
              <p className="mt-3 text-center text-xs leading-relaxed text-muted">
                Tombol WhatsApp sudah terisi kode tiket, daftar barang, dan tanggal
                penggunaan. {result.cp ? `CP tujuan: ${result.cp.nama}.` : ""}
              </p>

              <div className="mt-5 flex flex-col items-center justify-between gap-2 border-t-2 border-border pt-4 text-xs text-muted sm:flex-row">
                <Link href="/" className="footer-link !text-muted hover:!text-text">
                  ← Kembali ke katalog penyewaan
                </Link>
                <Link href="/ajukan" className="footer-link !text-muted hover:!text-text">
                  Buat pengajuan penyewaan baru
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  /* =================== HEADER HALAMAN =================== */
  const header = (
    <section className="hero-shell border-b-2 border-frame bg-surface-alt">
      <div aria-hidden className="halftone pointer-events-none absolute inset-0 opacity-60" />
      <div className="container-x relative py-8 sm:py-12">
        <span className="sticker-tag">Formulir penyewaan</span>
        <h1 className="page-title mt-4">
          Ajukan<span className="text-accent">.</span>
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
          Formulir ini khusus <strong>penyewaan barang</strong>. Lengkapi data pemohon,
          periksa daftar barang beserta jumlahnya, lalu pilih metode pembayaran Transfer/QRIS
          ({PAYMENT_INFO.transfer.bank} / QRIS {PAYMENT_INFO.qris.merchant}) atau Tunai —
          pembayaran dilakukan setelah barang dikembalikan. Surat tidak wajib
          (opsional bila ada). Setelah terkirim, kamu langsung menerima kode tiket dan tautan
          WhatsApp ke CP.
        </p>
        <div className="panel-soft mt-4 flex max-w-2xl flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-muted sm:text-sm">
            <strong className="text-text">Peminjaman internal?</strong> Peminjaman tidak
            melalui katalog atau formulir ini — ajukan lewat Formulir Peminjaman di situs,
            unggah suratnya di web, lalu serahkan surat fisiknya ke Sekretariat HIMA TI POLNES
            saat pengambilan barang.
          </p>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link href="/pinjam" className="btn btn-sm btn-primary">
              <FileUp size={14} aria-hidden />
              Form Peminjaman
            </Link>
            <a
              href={EXTERNAL_LINKS.rekapSuratMasuk}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm"
            >
              <ExternalLink size={14} aria-hidden />
              Rekap Surat Masuk
            </a>
          </div>
        </div>
        <ol className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-2 font-mono text-[0.64rem] font-bold uppercase tracking-[0.08em] text-muted">
          <li className="flex items-center gap-1.5 text-text">
            <span className="flex h-5 w-5 items-center justify-center bg-text text-[0.6rem] text-bg">1</span>
            Pilih barang
          </li>
          <li aria-hidden>→</li>
          <li className="flex items-center gap-1.5 text-accent">
            <span className="flex h-5 w-5 items-center justify-center bg-accent text-[0.6rem] text-[var(--accent-contrast)]">2</span>
            Isi formulir
          </li>
          <li aria-hidden>→</li>
          <li className="flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center border-2 border-frame text-[0.6rem]">3</span>
            Terima kode tiket
          </li>
        </ol>
      </div>
    </section>
  );

  /* =================== MEMUAT CART =================== */
  if (!hydrated) {
    return (
      <>
        {header}
        <div className="container-x py-10">
          <div className="panel flex items-center gap-3 p-6 text-sm text-muted" role="status">
            <span className="spinner" aria-hidden />
            Memuat keranjang…
          </div>
        </div>
      </>
    );
  }

  /* =================== KERANJANG KOSONG =================== */
  if (items.length === 0) {
    return (
      <>
        {header}
        <section className="container-x py-10 sm:py-14">
          <div className="panel hard mx-auto flex max-w-2xl flex-col items-center gap-4 p-6 text-center sm:p-10">
            <div className="flex h-20 w-20 items-center justify-center border-2 border-frame bg-surface-alt shadow-[4px_4px_0_var(--shadow-color)]">
              <ShoppingBag size={34} aria-hidden className="text-accent" />
            </div>
            <div>
              <h2 className="section-title text-3xl sm:text-4xl">Keranjang masih kosong</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                Pilih barang di katalog penyewaan dan atur rentang tanggal penggunaan terlebih
                dahulu. Barang yang ditambahkan akan muncul di sini untuk diperiksa sebelum
                diajukan.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Link href="/" className="btn btn-primary">
                Buka Katalog Penyewaan
                <ArrowRight size={15} aria-hidden />
              </Link>
              <Link href="/tiket" className="btn">
                <ClipboardCheck size={15} aria-hidden />
                Cek Tiket yang Sudah Ada
              </Link>
            </div>
            <div className="panel-soft mt-1 w-full p-3.5 text-left">
              <p className="text-sm font-extrabold text-text">
                Mau meminjam barang untuk kegiatan internal?
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Peminjaman internal (gratis) tidak melalui katalog maupun formulir ini. Buka
                Formulir Peminjaman: pilih barang, unggah surat langsung di web, lalu serahkan
                surat fisik aslinya ke sekretariat saat pengambilan barang.
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Link href="/pinjam" className="btn btn-primary btn-sm flex-1">
                  <FileUp size={14} aria-hidden />
                  Ajukan Peminjaman di Situs
                </Link>
                <a
                  href={EXTERNAL_LINKS.rekapSuratMasuk}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm flex-1"
                >
                  <ExternalLink size={14} aria-hidden />
                  Rekap Surat Masuk
                </a>
              </div>
            </div>
          </div>
        </section>
      </>
    );
  }

  /* =================== FORMULIR =================== */
  return (
    <>
      {header}
      <section className="border-b-2 border-frame bg-bg">
        <div className="container-x py-7 sm:py-10">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_370px] lg:items-start lg:gap-8">
            {/* ---------- KOLOM FORM ---------- */}
            <form
              onSubmit={handleSubmit}
              noValidate
              className="order-2 flex min-w-0 flex-col gap-5 lg:order-1"
            >
              {/* Barang khusus internal (tidak dapat disewa lewat katalog) */}
              {internalLines.length > 0 ? (
                <div className="alert alert--error" role="alert">
                  <Info size={17} aria-hidden className="mt-0.5 shrink-0" />
                  <span>
                    Keranjang berisi barang khusus internal (
                    <strong>{internalLines.map((line) => line.nama).join(", ")}</strong>) yang
                    tidak dapat disewa lewat katalog. Hapus barang tersebut dari ringkasan,
                    atau ajukan peminjaman lewat{" "}
                    <Link href="/pinjam" className="font-bold underline">
                      Formulir Peminjaman
                    </Link>{" "}
                    (unggah surat langsung di web).
                  </span>
                </div>
              ) : null}

              {/* Data pemohon */}
              <fieldset className="panel hard p-4 sm:p-5">
                <legend className="sr-only">Data pemohon</legend>
                <div className="eyebrow">Langkah 01</div>
                <h2 className="display mt-1 text-2xl leading-[1.05]">Data pemohon</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="field-label">Nama pemohon / PIC *</span>
                    <input
                      type="text"
                      className="field"
                      value={nama}
                      onChange={(event) => setNama(event.target.value)}
                      placeholder="Nama lengkap penanggung jawab"
                      autoComplete="name"
                      maxLength={150}
                      required
                    />
                  </label>
                  <label className="block">
                    <span className="field-label">Instansi / Divisi (opsional)</span>
                    <input
                      type="text"
                      className="field"
                      value={instansi}
                      onChange={(event) => setInstansi(event.target.value)}
                      placeholder="Contoh: BEM POLNES / Divisi Kaderisasi"
                      autoComplete="organization"
                      maxLength={150}
                    />
                  </label>
                  <label className="block">
                    <span className="field-label">Nomor WhatsApp aktif *</span>
                    <input
                      type="tel"
                      className="field"
                      value={wa}
                      onChange={(event) => setWa(event.target.value)}
                      placeholder="08xxxxxxxxxx"
                      autoComplete="tel"
                      inputMode="tel"
                      maxLength={25}
                      required
                      aria-describedby="wa-hint"
                    />
                    <span id="wa-hint" className="field-hint mt-1 block">
                      Dipakai untuk verifikasi saat cek tiket dan dihubungi CP.
                    </span>
                  </label>
                </div>
              </fieldset>

              {/* Jadwal */}
              <fieldset className="panel hard p-4 sm:p-5">
                <legend className="sr-only">Jadwal penggunaan</legend>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="eyebrow">Langkah 02</div>
                    <h2 className="display mt-1 text-2xl leading-[1.05]">Jadwal penggunaan</h2>
                  </div>
                  <CalendarDays size={18} aria-hidden className="mt-1 shrink-0 text-muted" />
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="field-label">Tanggal mulai *</span>
                    <input
                      type="date"
                      className="field"
                      value={range.start}
                      onChange={(event) => handleStartChange(event.target.value)}
                      required
                    />
                  </label>
                  <label className="block">
                    <span className="field-label">Tanggal selesai *</span>
                    <input
                      type="date"
                      className="field"
                      value={range.end}
                      min={range.start}
                      onChange={(event) => handleEndChange(event.target.value)}
                      required
                    />
                  </label>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-2 border-border bg-surface-alt px-3 py-2 text-sm">
                  <span>
                    Durasi: <strong>{days} hari</strong> ({formatDateRangeID(range.start, range.end)})
                  </span>
                  <span className="price-tag text-base">{formatRupiah(cost)}</span>
                </div>
                <p className="field-hint mt-2">
                  Tanggal dihitung inklusif. Ketersediaan dicek ulang oleh sistem saat
                  pengajuan dikirim; stok baru terkunci setelah admin menyetujui.
                </p>
              </fieldset>

              {/* Metode pembayaran */}
              <fieldset className="panel hard p-4 sm:p-5">
                <legend className="sr-only">Metode pembayaran</legend>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="eyebrow">Langkah 03</div>
                    <h2 className="display mt-1 text-2xl leading-[1.05]">Metode pembayaran</h2>
                  </div>
                  <ToneBadge tone="blue">Wajib · dibayar setelah kembali</ToneBadge>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Pembayaran sewa dilakukan <strong>setelah barang dikembalikan</strong>.
                  Pilih cara pembayarannya sekarang; metode masih bisa diganti dari halaman
                  Cek Tiket selama tagihan belum ditandai sudah dibayar.
                </p>
                <div
                  className="mt-3.5 grid gap-2.5 sm:grid-cols-2"
                  role="radiogroup"
                  aria-label="Metode pembayaran"
                >
                  {METODE_PEMBAYARAN_LIST.map((option) => {
                    const meta = METODE_PEMBAYARAN_META[option];
                    const active = metode === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className="choice-card text-left"
                        data-active={active}
                        onClick={() => setMetode(option)}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2">
                            {option === "TRANSFER" ? (
                              <QrCode size={18} aria-hidden className="shrink-0 text-accent" />
                            ) : (
                              <Banknote size={18} aria-hidden className="shrink-0 text-accent" />
                            )}
                            <span className="display text-xl leading-none">{meta.label}</span>
                          </span>
                          <ToneBadge tone={meta.tone}>{active ? "Dipilih" : meta.short}</ToneBadge>
                        </span>
                        <span className="text-xs leading-relaxed text-muted">
                          {meta.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="field-hint mt-2">
                  {metode === "TRANSFER"
                    ? "Setelah pengembalian dicatat, QRIS resmi, nomor rekening, dan tombol konfirmasi WhatsApp tampil di halaman Cek Tiket. Tekan \"Saya sudah bayar\" lalu layar diperbarui otomatis setelah admin mengonfirmasi."
                    : "Siapkan uang tunai sebesar tagihan saat mengembalikan barang. Admin mencatat pembayaran tunai bersamaan dengan pengembalian."}
                </p>

                {metode === "TRANSFER" ? (
                  <div className="mt-3.5 border-2 border-frame bg-surface-alt p-3.5 sm:p-4">
                    <div className="eyebrow">
                      Tujuan pembayaran (dibayar setelah barang dikembalikan)
                    </div>
                    <div className="mt-3 grid gap-4 sm:grid-cols-[104px_minmax(0,1fr)] sm:items-start">
                      <img
                        src={`/assets/${PAYMENT_INFO.qris.fileName}`}
                        alt={`QRIS resmi ${PAYMENT_INFO.qris.merchant} NMID ${PAYMENT_INFO.qris.nmid}`}
                        width={874}
                        height={1240}
                        loading="lazy"
                        className="mx-auto w-[104px] border-2 border-frame bg-white p-1 shadow-[3px_3px_0_var(--shadow-color)] sm:mx-0"
                      />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <div className="text-[0.66rem] font-bold uppercase tracking-wide text-muted">
                            Transfer bank (TF)
                          </div>
                          <p className="mt-1 text-sm font-extrabold">
                            {PAYMENT_INFO.transfer.bank}
                          </p>
                          <p className="font-mono text-sm font-bold tracking-wide">
                            {PAYMENT_INFO.transfer.accountNumber}
                          </p>
                          <p className="text-xs text-muted">
                            a.n. {PAYMENT_INFO.transfer.accountName}
                          </p>
                        </div>
                        <div>
                          <div className="text-[0.66rem] font-bold uppercase tracking-wide text-muted">
                            QRIS resmi
                          </div>
                          <p className="mt-1 text-sm font-extrabold">
                            {PAYMENT_INFO.qris.merchant}
                          </p>
                          <p className="font-mono text-xs font-bold">
                            NMID {PAYMENT_INFO.qris.nmid}
                          </p>
                          <p className="text-xs text-muted">
                            Scan QRIS di halaman Cek Tiket, masukkan nominal sesuai tagihan.
                          </p>
                        </div>
                      </div>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-muted">
                      Konfirmasi pembayaran via WhatsApp{" "}
                      <strong className="text-text">
                        {formatWaDisplay(PAYMENT_INFO.confirmWa)}
                      </strong>
                      . Kode tiket, nama pemohon, dan nominal tagihan otomatis terisi pada pesan
                      konfirmasi di halaman Cek Tiket.
                    </p>
                  </div>
                ) : null}
              </fieldset>

              {/* Surat masuk */}
              <fieldset className="panel hard p-4 sm:p-5">
                <legend className="sr-only">Surat masuk</legend>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="eyebrow">Langkah 04</div>
                    <h2 className="display mt-1 text-2xl leading-[1.05]">Surat masuk</h2>
                  </div>
                  <ToneBadge tone="green">Opsional</ToneBadge>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Pengajuan penyewaan tidak wajib surat. Bila ada surat undangan atau surat
                  peminjaman, unggah agar tercatat di arsip Surat Masuk. Ingin meminjam barang
                  untuk kegiatan internal? Peminjaman tidak lewat katalog — ajukan lewat{" "}
                  <Link href="/pinjam" className="font-bold text-accent underline">
                    Formulir Peminjaman
                  </Link>{" "}
                  dan unggah suratnya di sana.
                </p>

                {/* Jenis surat masuk */}
                <div className="mt-4">
                  <div className="field-label">
                    Jenis surat masuk{" "}
                    {file || fotoIsi.length > 0 ? (
                      <span className="text-[var(--tone-red)]">*</span>
                    ) : (
                      <span className="font-normal normal-case tracking-normal text-muted">
                        (wajib bila melampirkan surat)
                      </span>
                    )}
                  </div>
                  <div
                    className="mt-2 grid gap-2 sm:grid-cols-2"
                    role="radiogroup"
                    aria-label="Jenis surat masuk"
                  >
                    {JENIS_SURAT_MASUK_LIST.map((option) => {
                      const active = jenisSurat === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className="choice-card text-left"
                          data-active={active}
                          onClick={() => setJenisSurat(option)}
                        >
                          <span className="display text-lg leading-none text-text">
                            {JENIS_SURAT_MASUK_LABEL[option]}
                          </span>
                          <span className="text-[0.7rem] leading-relaxed text-muted">
                            {JENIS_SURAT_MASUK_DESC[option]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  id={fileInputId}
                  type="file"
                  accept="image/*,application/pdf,.pdf,.jpg,.jpeg,.png"
                  className="sr-only"
                  onChange={handleFileChange}
                  aria-describedby="surat-hint"
                />

                {file ? (
                  <div className="mt-3.5 flex items-center gap-3 border-2 border-frame bg-surface p-3">
                    <div className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden border-2 border-frame bg-surface-alt">
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt={`Pratinjau ${file.name}`}
                          className="h-full w-full object-contain"
                        />
                      ) : file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf") ? (
                        <FileText size={26} aria-hidden className="text-accent" />
                      ) : (
                        <ImageIcon size={26} aria-hidden className="text-accent" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{file.name}</p>
                      <p className="mt-0.5 font-mono text-xs text-muted">
                        {fileSizeLabel(file.size)} ·{" "}
                        {file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
                          ? "PDF"
                          : "Gambar"}
                      </p>
                      <div className="mt-1.5 flex gap-2">
                        <label htmlFor={fileInputId} className="btn btn-sm cursor-pointer">
                          <Upload size={14} aria-hidden />
                          Ganti file
                        </label>
                        <button type="button" className="btn btn-sm" onClick={removeFile}>
                          <Trash2 size={14} aria-hidden />
                          Hapus
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <label htmlFor={fileInputId} className="upload-zone mt-3.5">
                    <span className="flex h-11 w-11 items-center justify-center border-2 border-frame bg-surface shadow-[2px_2px_0_var(--shadow-color)]">
                      <Upload size={20} aria-hidden className="text-accent" />
                    </span>
                    <span className="text-sm font-extrabold">
                      Ketuk untuk memilih berkas surat
                    </span>
                    <span id="surat-hint" className="text-xs leading-relaxed text-muted">
                      PDF, JPG, atau PNG · maksimal 8 MB
                    </span>
                  </label>
                )}

                {fileError ? (
                  <p className="alert alert--error mt-3 text-xs" role="alert">
                    {fileError}
                  </p>
                ) : null}

                {/* Foto isi surat */}
                <div className="mt-4 border-t-2 border-dashed border-border pt-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="field-label">
                        Foto isi surat{" "}
                        <span className="font-normal normal-case tracking-normal text-muted">
                          (opsional)
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">
                        Unggah foto halaman isi surat (JPG/PNG) sebagai alternatif berkas
                        surat, atau untuk melengkapi. Bisa beberapa foto.
                      </p>
                    </div>
                    <ToneBadge tone="neutral">
                      {fotoIsi.length}/{MAX_FOTO_ISI}
                    </ToneBadge>
                  </div>

                  <input
                    ref={fotoInputRef}
                    id={fotoInputId}
                    type="file"
                    accept="image/jpeg,image/png,image/jpg"
                    multiple
                    className="sr-only"
                    onChange={handleFotoChange}
                  />

                  {fotoIsi.length > 0 ? (
                    <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {fotoIsi.map((item, index) => (
                        <li key={item.id} className="border-2 border-frame bg-surface p-1.5">
                          <div className="flex h-24 items-center justify-center overflow-hidden border-2 border-border bg-surface-alt">
                            {item.previewUrl ? (
                              <img
                                src={item.previewUrl}
                                alt={`Foto isi surat ${index + 1}: ${item.file.name}`}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <ImageIcon size={22} aria-hidden className="text-accent" />
                            )}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-1">
                            <p
                              className="min-w-0 truncate font-mono text-[0.62rem] text-muted"
                              title={item.file.name}
                            >
                              Foto {index + 1} · {fileSizeLabel(item.file.size)}
                            </p>
                            <button
                              type="button"
                              className="btn btn-sm shrink-0"
                              onClick={() => removeFoto(item.id)}
                              aria-label={`Hapus foto isi surat ${index + 1}`}
                            >
                              <Trash2 size={13} aria-hidden />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-2">
                    <label
                      htmlFor={fotoInputId}
                      className={cn(
                        "btn btn-sm cursor-pointer",
                        fotoIsi.length >= MAX_FOTO_ISI && "pointer-events-none opacity-50",
                      )}
                      aria-disabled={fotoIsi.length >= MAX_FOTO_ISI}
                    >
                      <ImagePlus size={14} aria-hidden />
                      Tambah foto isi surat
                    </label>
                    {fotoIsi.length > 0 ? (
                      <button type="button" className="btn btn-sm" onClick={clearFotoIsi}>
                        <Trash2 size={14} aria-hidden />
                        Hapus semua foto
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-2 text-[0.68rem] leading-relaxed text-muted">
                    JPG atau PNG · maksimal {MAX_FOTO_ISI} foto · masing-masing maksimal 8 MB.
                  </p>
                  {fotoError ? (
                    <p className="alert alert--error mt-2 text-xs" role="alert">
                      {fotoError}
                    </p>
                  ) : null}
                </div>
              </fieldset>

              {error ? (
                <div className="alert alert--error" role="alert">
                  <X size={17} aria-hidden className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <button
                  type="submit"
                  className="btn btn-primary min-w-0 flex-1"
                  disabled={submitting || !compatible}
                >
                  {submitting ? (
                    <>
                      <span className="spinner" aria-hidden />
                      Mengirim pengajuan…
                    </>
                  ) : (
                    <>
                      Kirim Pengajuan
                      <ArrowRight size={16} aria-hidden />
                    </>
                  )}
                </button>
                <Link href="/" className="btn min-w-0 sm:w-auto">
                  Kembali ke Katalog
                </Link>
              </div>
              <p className="text-center text-xs leading-relaxed text-muted sm:text-left">
                Dengan mengirim pengajuan, kamu akan menerima kode tiket untuk memantau
                status surat dan barang di halaman Cek Tiket.
              </p>
            </form>

            {/* ---------- RINGKASAN STICKY ---------- */}
            <aside className="order-1 min-w-0 lg:order-2 lg:sticky lg:top-24">
              <div className="panel hard overflow-hidden">
                <div className="flex items-center justify-between gap-3 border-b-2 border-frame bg-surface-alt px-4 py-3">
                  <div>
                    <div className="eyebrow">Ringkasan keranjang</div>
                    <div className="display text-xl leading-none">
                      {totalUnits} unit · {items.length} jenis
                    </div>
                  </div>
                  <Link href="/" className="btn btn-sm">
                    Ubah
                  </Link>
                </div>

                <ul className="flex max-h-[46vh] flex-col divide-y-2 divide-border overflow-y-auto lg:max-h-[40vh]">
                  {items.map((line) => {
                    const maxQty = line.stokTotal ?? 999;
                    return (
                      <li key={line.itemId} className="flex gap-3 p-3">
                        <div className="w-14 shrink-0 overflow-hidden border-2 border-frame">
                          <ItemCover
                            size="thumb"
                            nama={line.nama}
                            kode={line.kode}
                            kategori={line.kategori}
                            fotoUrl={line.fotoUrl}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="eyebrow text-[0.55rem]">{line.kode}</div>
                              <p className="line-clamp-2 text-sm font-extrabold leading-snug">
                                {line.nama}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeItem(line.itemId)}
                              className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-transparent text-muted hover:border-frame hover:text-[var(--tone-red)]"
                              aria-label={`Hapus ${line.nama} dari keranjang`}
                            >
                              <Trash2 size={16} aria-hidden />
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[0.68rem] font-bold text-muted">
                              {line.tipeLayanan === "INTERNAL"
                                ? "Internal · Rp 0"
                                : `${formatRupiah(line.tarifSewa)}/hari`}
                            </span>
                            <div
                              className="flex items-center border-2 border-frame"
                              role="group"
                              aria-label={`Jumlah ${line.nama}`}
                            >
                              <button
                                type="button"
                                className="flex h-11 w-11 items-center justify-center disabled:opacity-40"
                                onClick={() => updateQty(line.itemId, line.qty - 1, maxQty)}
                                disabled={line.qty <= 1}
                                aria-label={`Kurangi jumlah ${line.nama}`}
                              >
                                <Minus size={14} aria-hidden />
                              </button>
                              <span className="min-w-7 text-center font-mono text-sm font-bold">
                                {line.qty}
                              </span>
                              <button
                                type="button"
                                className="flex h-11 w-11 items-center justify-center disabled:opacity-40"
                                onClick={() => updateQty(line.itemId, line.qty + 1, maxQty)}
                                disabled={line.qty >= maxQty}
                                aria-label={`Tambah jumlah ${line.nama}`}
                              >
                                <Plus size={14} aria-hidden />
                              </button>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="border-t-2 border-frame bg-surface p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="eyebrow">Estimasi biaya</div>
                      <div className="price-tag text-xl">
                        {compatible ? formatRupiah(cost) : "Rp 0"}
                      </div>
                    </div>
                    <div className="text-right text-[0.7rem] leading-tight text-muted">
                      <div className="font-mono font-bold">{days} hari</div>
                      <div>{formatDateLongID(range.start)}</div>
                      <div>s.d. {formatDateLongID(range.end)}</div>
                    </div>
                  </div>
                  {compatible ? (
                    <p className="mt-2 flex items-start gap-1.5 text-[0.7rem] font-bold leading-relaxed text-accent">
                      {metode === "TRANSFER" ? (
                        <QrCode size={13} aria-hidden className="mt-0.5 shrink-0" />
                      ) : (
                        <Banknote size={13} aria-hidden className="mt-0.5 shrink-0" />
                      )}
                      <span>
                        Pembayaran: {METODE_PEMBAYARAN_META[metode].label} · dilakukan setelah
                        barang dikembalikan.
                      </span>
                    </p>
                  ) : null}
                  <p className="mt-2 text-[0.7rem] leading-relaxed text-muted">
                    Estimasi = tarif sewa per hari × jumlah unit × durasi inklusif. Nominal
                    tagihan dikunci saat pengajuan dibuat.
                  </p>
                </div>
              </div>

              <div className="panel-soft mt-4 p-4">
                <div className="eyebrow mb-2 flex items-center gap-1.5">
                  <ShieldCheck size={14} aria-hidden className="text-accent" />
                  Yang terjadi setelah kirim
                </div>
                <ul className="flex flex-col gap-2 text-xs leading-relaxed text-muted">
                  <li className="flex gap-2">
                    <span className="font-mono font-bold text-accent">01</span>
                    Kamu mendapat kode tiket dan tombol WhatsApp ke CP.
                  </li>
                  <li className="flex gap-2">
                    <span className="font-mono font-bold text-accent">02</span>
                    Admin memeriksa kelengkapan surat (bila dilampirkan) &amp; ketersediaan
                    barang, lalu menyetujui atau meminta revisi.
                  </li>
                  <li className="flex gap-2">
                    <span className="font-mono font-bold text-accent">03</span>
                    Setelah disetujui, ambil barang sesuai jadwal; status barang dapat
                    dipantau di Cek Tiket.
                  </li>
                  <li className="flex gap-2">
                    <span className="font-mono font-bold text-accent">04</span>
                    <span>
                      Setelah barang dikembalikan, bayar{" "}
                      {metode === "TRANSFER"
                        ? "dengan transfer Bank Mandiri atau scan QRIS di halaman Cek Tiket, lalu konfirmasi via WhatsApp"
                        : "tunai bersamaan saat pengembalian"}{" "}
                      — status pembayaran tampil di Cek Tiket.
                    </span>
                  </li>
                </ul>
              </div>

              {primaryCp ? (
                <div className="panel-soft mt-4 flex items-center justify-between gap-3 p-3.5">
                  <div className="min-w-0">
                    <div className="eyebrow">CP utama</div>
                    <p className="truncate text-sm font-extrabold">{primaryCp.nama}</p>
                    <p className="truncate text-xs text-muted">
                      {primaryCp.kategoriScope} · {primaryCp.divisi}
                    </p>
                  </div>
                  <a
                    href={waLink(
                      primaryCp.noWa,
                      `Halo ${primaryCp.nama}, saya ingin bertanya tentang penyewaan barang HIMA TI POLNES.`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn("btn btn-sm shrink-0")}
                    aria-label={`Chat ${primaryCp.nama} via WhatsApp`}
                  >
                    <MessageCircle size={15} aria-hidden />
                    WA
                  </a>
                </div>
              ) : null}
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
