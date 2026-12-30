"use client";

import {
  useEffect,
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
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  ImagePlus,
  Info,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { ItemCover } from "@/components/public/ItemCover";
import { BRAND, EXTERNAL_LINKS } from "@/config/brand";
import {
  JENIS_LOAN_LABEL,
  JENIS_SURAT_MASUK_DESC,
  JENIS_SURAT_MASUK_LABEL,
  JENIS_SURAT_MASUK_LIST,
  KATEGORI_META,
  type JenisSuratMasuk,
} from "@/lib/constants";
import type {
  AvailabilityDTO,
  CatalogItemDTO,
  ContactDTO,
  KatalogStatus,
} from "@/lib/types";
import {
  addDaysISO,
  cn,
  daysInclusive,
  fileSizeLabel,
  formatDateLongID,
  formatDateRangeID,
  isValidISODate,
  isValidWa,
  todayISO,
  waLink,
} from "@/lib/utils";

const MAX_LETTER_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME = ["application/pdf", "image/jpeg", "image/png", "image/jpg"];
const MAX_FOTO_ISI = 5;
const ALLOWED_FOTO_MIME = ["image/jpeg", "image/png", "image/jpg"];

type AvailMap = Record<number, { tersedia: number; status: KatalogStatus }>;

interface FotoIsiItem {
  id: string;
  file: File;
  previewUrl: string | null;
}

interface SelectedLine {
  item: CatalogItemDTO;
  qty: number;
}

interface ResultLine {
  kode: string;
  nama: string;
  qty: number;
}

interface SubmitResult {
  kodeTiket: string;
  cp: { nama: string; noWa: string } | null;
  waUrl: string;
  summary: {
    nama: string;
    instansi: string;
    wa: string;
    start: string;
    end: string;
    days: number;
    totalUnits: number;
    lines: ResultLine[];
    jenisSurat: JenisSuratMasuk;
    fileCount: number;
    fotoCount: number;
  };
}

interface PinjamFormProps {
  items: CatalogItemDTO[];
  contacts: ContactDTO[];
  defaultStart: string;
  defaultEnd: string;
}

/**
 * Formulir PEMINJAMAN internal HIMA TI POLNES.
 *
 * Alur: pilih barang internal/KEDUANYA → atur jadwal → unggah surat
 * peminjaman (WAJIB, langsung di web) → terima kode tiket → bawa surat fisik
 * asli ke Sekretariat HIMA TI POLNES saat pengambilan barang.
 */
export function PinjamForm({
  items,
  contacts,
  defaultStart,
  defaultEnd,
}: PinjamFormProps) {
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewReaderRef = useRef<FileReader | null>(null);
  const fotoInputId = useId();
  const fotoInputRef = useRef<HTMLInputElement | null>(null);
  const fotoReadersRef = useRef<Map<string, FileReader>>(new Map());
  const fotoSeqRef = useRef(0);

  const [range, setRange] = useState({ start: defaultStart, end: defaultEnd });
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [avail, setAvail] = useState<AvailMap>(() => {
    const initial: AvailMap = {};
    for (const item of items) {
      initial[item.id] = { tersedia: item.tersedia, status: item.statusKatalog };
    }
    return initial;
  });
  const fetchedKeyRef = useRef(`${defaultStart}|${defaultEnd}`);
  const [checking, setChecking] = useState(false);
  const [availError, setAvailError] = useState<string | null>(null);

  const [nama, setNama] = useState("");
  const [instansi, setInstansi] = useState("");
  const [wa, setWa] = useState("");
  const [jenisSurat, setJenisSurat] = useState<JenisSuratMasuk>("PEMINJAMAN");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fotoIsi, setFotoIsi] = useState<FotoIsiItem[]>([]);
  const [fotoError, setFotoError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [copied, setCopied] = useState(false);

  const primaryCp = contacts[0] ?? null;

  /* ---------- Ketersediaan real-time mengikuti rentang tanggal ---------- */
  useEffect(() => {
    const key = `${range.start}|${range.end}`;
    if (key === fetchedKeyRef.current) return;
    if (!isValidISODate(range.start) || !isValidISODate(range.end) || range.end < range.start) return;

    const controller = new AbortController();

    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/availability?start=${encodeURIComponent(range.start)}&end=${encodeURIComponent(range.end)}`,
          { signal: controller.signal, cache: "no-store" },
        );
        const data = (await response.json()) as {
          ok?: boolean;
          error?: string;
          items?: AvailabilityDTO[];
        };
        if (!response.ok || !data.ok || !Array.isArray(data.items)) {
          throw new Error(data.error || "Gagal memeriksa ketersediaan.");
        }
        const next: AvailMap = {};
        for (const row of data.items) {
          next[row.itemId] = { tersedia: row.tersedia, status: row.status };
        }
        fetchedKeyRef.current = key;
        setAvail(next);
        // Sesuaikan jumlah barang terpilih dengan stok terbaru.
        setSelected((previous) => {
          const updated: Record<number, number> = {};
          for (const [rawId, qty] of Object.entries(previous)) {
            const id = Number(rawId);
            const info = next[id];
            const max = info && info.status === "READY" ? info.tersedia : 0;
            if (max > 0) updated[id] = Math.min(qty, max);
          }
          return updated;
        });
      } catch (caught) {
        if ((caught as Error).name !== "AbortError") {
          setAvailError(
            "Ketersediaan untuk tanggal ini belum berhasil dimuat. Coba ubah tanggal atau muat ulang halaman.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [range.start, range.end]);

  useEffect(() => {
    const readers = fotoReadersRef.current;
    return () => {
      previewReaderRef.current?.abort();
      for (const reader of readers.values()) reader.abort();
      readers.clear();
    };
  }, []);

  const selectedLines = useMemo<SelectedLine[]>(
    () =>
      items
        .filter((item) => (selected[item.id] ?? 0) > 0)
        .map((item) => ({ item, qty: selected[item.id] })),
    [items, selected],
  );

  const totalUnits = useMemo(
    () => selectedLines.reduce((total, line) => total + line.qty, 0),
    [selectedLines],
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      `${item.nama} ${item.kode} ${item.kategori} ${item.deskripsi}`.toLowerCase().includes(q),
    );
  }, [items, query]);

  const days =
    isValidISODate(range.start) && isValidISODate(range.end) && range.end >= range.start
      ? daysInclusive(range.start, range.end)
      : 0;

  const maxQtyFor = (itemId: number): number => {
    const info = avail[itemId];
    return info && info.status === "READY" ? info.tersedia : 0;
  };

  const changeQty = (itemId: number, nextQty: number) => {
    const max = maxQtyFor(itemId);
    const clamped = Math.max(0, Math.min(nextQty, max));
    setSelected((previous) => {
      const next = { ...previous };
      if (clamped <= 0) delete next[itemId];
      else next[itemId] = clamped;
      return next;
    });
  };

  const applyRange = (start: string, end: string) => {
    if (start === range.start && end === range.end) return;
    fetchedKeyRef.current = "";
    setChecking(true);
    setAvailError(null);
    setRange({ start, end });
  };

  const handleStartChange = (value: string) => {
    if (!value) return;
    applyRange(value, range.end < value ? value : range.end);
  };

  const handleEndChange = (value: string) => {
    if (!value) return;
    applyRange(range.start, value < range.start ? range.start : value);
  };

  const resetDates = () => {
    const today = todayISO();
    applyRange(today, addDaysISO(today, 2));
  };

  /* ---------- Berkas surat ---------- */
  const clearPreview = () => {
    previewReaderRef.current?.abort();
    previewReaderRef.current = null;
    setPreviewUrl(null);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null;
    setFileError(null);
    clearPreview();
    if (!picked) {
      setFile(null);
      return;
    }
    if (picked.size > MAX_LETTER_BYTES) {
      setFile(null);
      setFileError("Ukuran surat maksimal 8 MB. Kompres atau pecah menjadi beberapa halaman.");
      event.target.value = "";
      return;
    }
    if (picked.type && !ALLOWED_MIME.includes(picked.type)) {
      setFile(null);
      setFileError("Format surat harus PDF, JPG, atau PNG.");
      event.target.value = "";
      return;
    }
    setFile(picked);

    if (picked.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => {
        if (previewReaderRef.current === reader && typeof reader.result === "string") {
          setPreviewUrl(reader.result);
        }
      };
      reader.readAsDataURL(picked);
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
    const pickedFiles = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (pickedFiles.length === 0) return;
    setFotoError(null);

    const remaining = MAX_FOTO_ISI - fotoIsi.length;
    if (remaining <= 0) {
      setFotoError(`Maksimal ${MAX_FOTO_ISI} foto isi surat. Hapus salah satu untuk menambah.`);
      return;
    }

    const accepted: FotoIsiItem[] = [];
    let nextError: string | null = null;
    for (const picked of pickedFiles) {
      if (accepted.length >= remaining) {
        nextError = `Maksimal ${MAX_FOTO_ISI} foto isi surat. Hanya ${remaining} foto tambahan yang diterima.`;
        break;
      }
      if (picked.size > MAX_LETTER_BYTES) {
        nextError = `${picked.name}: ukuran foto maksimal 8 MB.`;
        continue;
      }
      const lowerName = picked.name.toLowerCase();
      if (
        picked.type === "application/pdf" ||
        lowerName.endsWith(".pdf") ||
        (picked.type && !ALLOWED_FOTO_MIME.includes(picked.type))
      ) {
        nextError = `${picked.name}: foto isi surat harus berupa gambar JPG atau PNG.`;
        continue;
      }
      fotoSeqRef.current += 1;
      const id = `foto-${fotoSeqRef.current}`;
      accepted.push({ id, file: picked, previewUrl: null });
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") return;
        const dataUrl = reader.result;
        setFotoIsi((previous) =>
          previous.map((item) => (item.id === id ? { ...item, previewUrl: dataUrl } : item)),
        );
      };
      fotoReadersRef.current.set(id, reader);
      reader.readAsDataURL(picked);
    }
    if (nextError) setFotoError(nextError);
    if (accepted.length > 0) setFotoIsi((previous) => [...previous, ...accepted]);
  };

  /* ---------- Kirim pengajuan ---------- */
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (selectedLines.length === 0) {
      setError("Pilih minimal satu barang yang akan dipinjam pada Langkah 03.");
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
    if (!jenisSurat) {
      setError("Pilih jenis surat masuk terlebih dahulu: Surat Undangan atau Surat Peminjaman.");
      return;
    }
    if (!file && fotoIsi.length === 0) {
      setError(
        "Surat peminjaman wajib diunggah: pilih berkas PDF/JPG/PNG atau tambahkan minimal satu foto isi surat.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append(
        "payload",
        JSON.stringify({
          jenis: "PEMINJAMAN",
          namaPemohon: nama.trim(),
          instansiDivisi: instansi.trim(),
          kontakWa: wa.trim(),
          tglMulai: range.start,
          tglSelesai: range.end,
          jenisSurat,
          items: selectedLines.map((line) => ({ itemId: line.item.id, qty: line.qty })),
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
        cp?: { nama: string; noWa: string } | null;
        waUrl?: string;
      };

      if (!response.ok || !data.ok || !data.kodeTiket || !data.waUrl) {
        setError(data.error || "Pengajuan gagal diproses. Silakan coba lagi atau hubungi CP.");
        return;
      }

      setResult({
        kodeTiket: data.kodeTiket,
        cp: data.cp ?? null,
        waUrl: data.waUrl,
        summary: {
          nama: nama.trim(),
          instansi: instansi.trim(),
          wa: wa.trim(),
          start: range.start,
          end: range.end,
          days,
          totalUnits,
          lines: selectedLines.map((line) => ({
            kode: line.item.kode,
            nama: line.item.nama,
            qty: line.qty,
          })),
          jenisSurat,
          fileCount: file ? 1 : 0,
          fotoCount: fotoIsi.length,
        },
      });

      // Bersihkan formulir; ringkasan sukses memakai salinan di `result`.
      clearPreview();
      setFile(null);
      clearFotoIsi();
      setSelected({});
      setNama("");
      setInstansi("");
      setWa("");
      setJenisSurat("PEMINJAMAN");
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

  const resetForNew = () => {
    setResult(null);
    setError(null);
    setQuery("");
    setJenisSurat("PEMINJAMAN");
    const today = todayISO();
    applyRange(today, addDaysISO(today, 2));
    window.scrollTo({ top: 0, behavior: "auto" });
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
    const suratDetail =
      s.fileCount > 0 && s.fotoCount > 0
        ? `1 berkas + ${s.fotoCount} foto isi surat`
        : s.fotoCount > 0
          ? `${s.fotoCount} foto isi surat`
          : "1 berkas surat";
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
                    Simpan kode tiket berikut untuk memantau verifikasi surat dan status
                    barang di halaman Cek Tiket.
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
                  {JENIS_SURAT_MASUK_LABEL[s.jenisSurat]} sudah diunggah ({suratDetail}) dan
                  menunggu verifikasi admin (status surat: MENUNGGU_VERIFIKASI).
                </p>
              </div>

              {/* Langkah wajib setelah upload: serahkan surat fisik di sekretariat */}
              <div className="mt-5 border-2 border-frame bg-surface-alt p-4 shadow-[4px_4px_0_var(--shadow-color)] sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-frame bg-accent text-[var(--accent-contrast)]">
                    <MapPin size={20} aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <div className="eyebrow">Langkah berikutnya · wajib</div>
                    <p className="mt-1 text-base font-extrabold leading-snug text-text sm:text-lg">
                      Bawa surat fisik asli ke Sekretariat HIMA TI POLNES saat pengambilan
                      barang.
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">
                      Surat sudah masuk ke arsip digital lewat situs ini — tidak perlu upload
                      surat lagi ke Google Form. Serahkan surat fisik asli sekalian mengambil
                      barang sesuai jadwal yang diajukan.
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-muted">
                      <strong className="text-text">{BRAND.location}</strong> ·{" "}
                      {BRAND.serviceHours}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <div>
                  <h2 className="eyebrow mb-3">Ringkasan pengajuan</h2>
                  <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
                    <dt className="text-muted">Jenis</dt>
                    <dd className="font-bold">{JENIS_LOAN_LABEL.PEMINJAMAN} (internal)</dd>
                    <dt className="text-muted">Surat</dt>
                    <dd className="font-semibold">
                      {JENIS_SURAT_MASUK_LABEL[s.jenisSurat]} · {suratDetail}
                    </dd>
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
                    <dt className="text-muted">Biaya</dt>
                    <dd className="font-semibold">
                      Gratis
                      <span className="block text-xs font-normal text-muted">
                        Peminjaman internal tidak dikenakan biaya sewa.
                      </span>
                    </dd>
                    <dt className="text-muted">Status surat</dt>
                    <dd>
                      <ToneBadge tone="amber">MENUNGGU VERIFIKASI</ToneBadge>
                    </dd>
                  </dl>
                </div>
                <div>
                  <h2 className="eyebrow mb-3">Barang ({s.totalUnits} unit)</h2>
                  <ul className="flex flex-col divide-y-2 divide-border border-2 border-frame">
                    {s.lines.map((line) => (
                      <li
                        key={line.kode}
                        className="flex items-start justify-between gap-3 p-2.5 text-sm"
                      >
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
                Tombol WhatsApp sudah terisi kode tiket, daftar barang, dan tanggal penggunaan.
                {result.cp ? ` CP tujuan: ${result.cp.nama}.` : ""}
              </p>

              <div className="mt-5 flex flex-col items-center justify-between gap-2 border-t-2 border-border pt-4 text-xs text-muted sm:flex-row">
                <Link href="/" className="footer-link !text-muted hover:!text-text">
                  ← Kembali ke beranda
                </Link>
                <button
                  type="button"
                  onClick={resetForNew}
                  className="footer-link !text-muted hover:!text-text"
                >
                  Ajukan peminjaman baru
                </button>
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
        <span className="sticker-tag">Formulir peminjaman internal</span>
        <h1 className="page-title mt-4">
          Pinjam<span className="text-accent">.</span>
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
          Formulir <strong>peminjaman barang internal</strong> HIMA TI POLNES (gratis). Pilih
          barang, atur jadwal, lalu <strong>unggah surat peminjaman langsung di sini</strong>.
          Setelah terkirim, bawa <strong>surat fisik asli</strong> ke Sekretariat HIMA TI POLNES
          sekalian saat pengambilan barang.
        </p>
        <div className="panel-soft mt-4 flex max-w-2xl flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-muted sm:text-sm">
            <strong className="text-text">Surat diunggah di formulir ini.</strong> Tidak perlu
            upload ulang di Google Form; Google Form tetap tersedia sebagai jalur manual.
          </p>
          <div className="flex shrink-0 flex-wrap gap-2">
            <a
              href={EXTERNAL_LINKS.formPeminjaman}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm"
            >
              <ExternalLink size={14} aria-hidden />
              Google Form
            </a>
            <a
              href={EXTERNAL_LINKS.rekapSuratMasuk}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm"
            >
              <ExternalLink size={14} aria-hidden />
              Rekap Surat
            </a>
          </div>
        </div>
        <ol className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-2 font-mono text-[0.64rem] font-bold uppercase tracking-[0.08em] text-muted">
          <li className="flex items-center gap-1.5 text-text">
            <span className="flex h-5 w-5 items-center justify-center bg-text text-[0.6rem] text-bg">
              1
            </span>
            Pilih barang
          </li>
          <li aria-hidden>→</li>
          <li className="flex items-center gap-1.5 text-accent">
            <span className="flex h-5 w-5 items-center justify-center bg-accent text-[0.6rem] text-[var(--accent-contrast)]">
              2
            </span>
            Unggah surat
          </li>
          <li aria-hidden>→</li>
          <li className="flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center border-2 border-frame text-[0.6rem]">
              3
            </span>
            Terima kode tiket
          </li>
          <li aria-hidden>→</li>
          <li className="flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center border-2 border-frame text-[0.6rem]">
              4
            </span>
            Serahkan surat fisik di sekretariat
          </li>
        </ol>
      </div>
    </section>
  );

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
                      placeholder="Contoh: HIMA TI / Divisi Media"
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
                      aria-describedby="pinjam-wa-hint"
                    />
                    <span id="pinjam-wa-hint" className="field-hint mt-1 block">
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
                    Durasi: <strong>{days || 0} hari</strong>{" "}
                    {days > 0 ? `(${formatDateRangeID(range.start, range.end)})` : ""}
                  </span>
                  <ToneBadge tone="green">Gratis · internal</ToneBadge>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="field-hint">
                    Tanggal dihitung inklusif. Ketersediaan dihitung ulang saat rentang tanggal
                    berubah; stok baru terkunci setelah admin menyetujui.
                  </p>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm shrink-0"
                    onClick={resetDates}
                  >
                    Pakai 3 hari dari hari ini
                  </button>
                </div>
              </fieldset>

              {/* Pilih barang */}
              <fieldset className="panel hard p-4 sm:p-5">
                <legend className="sr-only">Pilih barang</legend>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="eyebrow">Langkah 03</div>
                    <h2 className="display mt-1 text-2xl leading-[1.05]">Pilih barang</h2>
                  </div>
                  <ToneBadge tone="blue">Khusus peminjaman</ToneBadge>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Daftar ini mencakup barang khusus internal dan barang yang bisa dipinjam
                  maupun disewa. Barang khusus sewa tidak dapat dipinjam.
                </p>

                <div className="hero-search mt-3.5 flex items-center gap-2 px-3">
                  <Search size={18} aria-hidden className="shrink-0 text-accent" />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Cari nama barang, kode, kategori…"
                    className="h-12 w-full min-w-0 bg-transparent text-base text-text outline-none placeholder:text-muted sm:text-[0.95rem]"
                    aria-label="Cari barang untuk dipinjam"
                    autoComplete="off"
                  />
                  {query ? (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="flex h-11 w-11 shrink-0 items-center justify-center text-muted hover:text-text"
                      aria-label="Hapus pencarian"
                    >
                      <X size={18} aria-hidden />
                    </button>
                  ) : null}
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="eyebrow">
                    {filteredItems.length} barang dapat dipinjam
                  </span>
                  {checking ? (
                    <span className="eyebrow flex items-center gap-1.5 text-accent" role="status">
                      <span className="spinner" aria-hidden />
                      Memeriksa stok
                    </span>
                  ) : (
                    <span className="eyebrow">Stok real-time</span>
                  )}
                </div>

                {availError ? (
                  <div className="alert alert--warning mt-3" role="alert">
                    <span>{availError}</span>
                  </div>
                ) : null}

                {filteredItems.length === 0 ? (
                  <div className="panel-soft mt-3 flex flex-col items-center gap-2 px-4 py-8 text-center">
                    <p className="display text-xl">Barang tidak ditemukan</p>
                    <p className="max-w-sm text-sm text-muted">
                      Coba kata kunci lain, atau hubungi CP bila barang yang kamu butuhkan tidak
                      tercantum.
                    </p>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setQuery("")}
                    >
                      Hapus pencarian
                    </button>
                  </div>
                ) : (
                  <ul className="mt-3 flex flex-col gap-2">
                    {filteredItems.map((item) => {
                      const info = avail[item.id] ?? {
                        tersedia: item.tersedia,
                        status: item.statusKatalog,
                      };
                      const ready = info.status === "READY" && info.tersedia > 0;
                      const qty = selected[item.id] ?? 0;
                      return (
                        <li
                          key={item.id}
                          className={cn(
                            "panel-soft flex flex-col gap-2.5 p-2.5 sm:flex-row sm:items-center sm:justify-between",
                            qty > 0 && "border-accent bg-surface-alt",
                          )}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <div className="w-14 shrink-0 overflow-hidden border-2 border-frame">
                              <ItemCover
                                size="thumb"
                                nama={item.nama}
                                kode={item.kode}
                                kategori={item.kategori}
                                fotoUrl={item.fotoUrl}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="eyebrow truncate text-[0.56rem] sm:text-[0.6rem]">
                                {item.kode} · {KATEGORI_META[item.kategori].label}
                              </div>
                              <p className="mt-0.5 text-sm font-extrabold leading-snug text-text">
                                {item.nama}
                              </p>
                              <p className="mt-0.5 text-[0.68rem] leading-snug text-muted">
                                {item.tipeLayanan === "INTERNAL"
                                  ? "Khusus internal"
                                  : "Internal & sewa"}{" "}
                                ·{" "}
                                {ready
                                  ? `Tersedia ${info.tersedia}/${item.stokTotal} unit`
                                  : info.status === "MAINTENANCE"
                                    ? "Sedang servis"
                                    : "Kosong di tanggal ini"}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                            <ToneBadge tone={ready ? "green" : "red"}>
                              {ready ? "READY" : info.status === "MAINTENANCE" ? "SERVIS" : "KOSONG"}
                            </ToneBadge>
                            {qty > 0 ? (
                              <div
                                className="flex items-center border-2 border-frame bg-surface"
                                role="group"
                                aria-label={`Jumlah ${item.nama}`}
                              >
                                <button
                                  type="button"
                                  className="flex h-11 w-11 items-center justify-center disabled:opacity-40"
                                  onClick={() => changeQty(item.id, qty - 1)}
                                  aria-label={`Kurangi jumlah ${item.nama}`}
                                >
                                  <Minus size={14} aria-hidden />
                                </button>
                                <span className="min-w-7 text-center font-mono text-sm font-bold">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  className="flex h-11 w-11 items-center justify-center disabled:opacity-40"
                                  onClick={() => changeQty(item.id, qty + 1)}
                                  disabled={qty >= info.tersedia}
                                  aria-label={`Tambah jumlah ${item.nama}`}
                                >
                                  <Plus size={14} aria-hidden />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => changeQty(item.id, 1)}
                                disabled={!ready}
                                aria-label={`Tambahkan ${item.nama} ke daftar pinjam`}
                              >
                                <Plus size={14} aria-hidden />
                                Tambah
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </fieldset>

              {/* Surat peminjaman */}
              <fieldset className="panel hard p-4 sm:p-5">
                <legend className="sr-only">Surat peminjaman</legend>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="eyebrow">Langkah 04</div>
                    <h2 className="display mt-1 text-2xl leading-[1.05]">Surat peminjaman</h2>
                  </div>
                  <ToneBadge tone="amber">Wajib diunggah</ToneBadge>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Unggah surat di sini (wajib) — berupa berkas PDF/JPG/PNG atau foto halaman
                  surat. Setelah pengajuan terkirim, <strong>serahkan surat fisik asli ke
                  Sekretariat HIMA TI POLNES saat pengambilan barang</strong>.
                </p>

                {/* Jenis surat masuk */}
                <div className="mt-4">
                  <div className="field-label">
                    Jenis surat masuk <span className="text-[var(--tone-red)]">*</span>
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
                  aria-describedby="pinjam-surat-hint"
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
                      ) : file.type === "application/pdf" ||
                        file.name.toLowerCase().endsWith(".pdf") ? (
                        <FileText size={26} aria-hidden className="text-accent" />
                      ) : (
                        <ImageIcon size={26} aria-hidden className="text-accent" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{file.name}</p>
                      <p className="mt-0.5 font-mono text-xs text-muted">
                        {fileSizeLabel(file.size)} ·{" "}
                        {file.type === "application/pdf" ||
                        file.name.toLowerCase().endsWith(".pdf")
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
                    <span id="pinjam-surat-hint" className="text-xs leading-relaxed text-muted">
                      PDF, JPG, atau PNG · maksimal 8 MB · wajib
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
                          (alternatif berkas / pelengkap)
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">
                        Tidak punya file PDF? Potret halaman surat dengan HP (JPG/PNG), bisa
                        beberapa foto.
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

                <div className="panel-soft mt-4 flex items-start gap-2.5 p-3 text-xs leading-relaxed text-muted">
                  <MapPin size={16} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                  <span>
                    <strong className="text-text">Surat fisik:</strong> serahkan surat fisik
                    asli ke Sekretariat HIMA TI POLNES, {BRAND.location}, sekalian saat
                    pengambilan barang. Tidak perlu upload surat lagi ke Google Form.
                  </span>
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
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <span className="spinner" aria-hidden />
                      Mengirim pengajuan…
                    </>
                  ) : (
                    <>
                      Kirim Pengajuan Peminjaman
                      <ArrowRight size={16} aria-hidden />
                    </>
                  )}
                </button>
                <Link href="/" className="btn min-w-0 sm:w-auto">
                  Kembali ke Beranda
                </Link>
              </div>
              <p className="text-center text-xs leading-relaxed text-muted sm:text-left">
                Dengan mengirim pengajuan, kamu menerima kode tiket untuk memantau verifikasi
                surat dan status barang di halaman Cek Tiket.
              </p>
            </form>

            {/* ---------- RINGKASAN STICKY ---------- */}
            <aside className="order-1 min-w-0 lg:order-2 lg:sticky lg:top-24">
              <div className="panel hard overflow-hidden">
                <div className="flex items-center justify-between gap-3 border-b-2 border-frame bg-surface-alt px-4 py-3">
                  <div>
                    <div className="eyebrow">Ringkasan peminjaman</div>
                    <div className="display text-xl leading-none">
                      {totalUnits} unit · {selectedLines.length} jenis
                    </div>
                  </div>
                  <ToneBadge tone="green">Gratis</ToneBadge>
                </div>

                {selectedLines.length === 0 ? (
                  <div className="px-4 py-6 text-center">
                    <p className="text-sm font-bold text-text">Belum ada barang dipilih</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      Pilih barang di Langkah 03. Barang yang ditambahkan muncul di sini untuk
                      diperiksa sebelum diajukan.
                    </p>
                  </div>
                ) : (
                  <ul className="flex max-h-[46vh] flex-col divide-y-2 divide-border overflow-y-auto lg:max-h-[40vh]">
                    {selectedLines.map(({ item, qty }) => {
                      const maxQty = maxQtyFor(item.id);
                      return (
                        <li key={item.id} className="flex gap-3 p-3">
                          <div className="w-14 shrink-0 overflow-hidden border-2 border-frame">
                            <ItemCover
                              size="thumb"
                              nama={item.nama}
                              kode={item.kode}
                              kategori={item.kategori}
                              fotoUrl={item.fotoUrl}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="eyebrow text-[0.55rem]">{item.kode}</div>
                                <p className="line-clamp-2 text-sm font-extrabold leading-snug">
                                  {item.nama}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => changeQty(item.id, 0)}
                                className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-transparent text-muted hover:border-frame hover:text-[var(--tone-red)]"
                                aria-label={`Hapus ${item.nama} dari daftar pinjam`}
                              >
                                <Trash2 size={16} aria-hidden />
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-[0.68rem] font-bold text-muted">
                                Gratis · internal
                              </span>
                              <div
                                className="flex items-center border-2 border-frame"
                                role="group"
                                aria-label={`Jumlah ${item.nama}`}
                              >
                                <button
                                  type="button"
                                  className="flex h-11 w-11 items-center justify-center disabled:opacity-40"
                                  onClick={() => changeQty(item.id, qty - 1)}
                                  disabled={qty <= 1}
                                  aria-label={`Kurangi jumlah ${item.nama}`}
                                >
                                  <Minus size={14} aria-hidden />
                                </button>
                                <span className="min-w-7 text-center font-mono text-sm font-bold">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  className="flex h-11 w-11 items-center justify-center disabled:opacity-40"
                                  onClick={() => changeQty(item.id, qty + 1)}
                                  disabled={qty >= maxQty}
                                  aria-label={`Tambah jumlah ${item.nama}`}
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
                )}

                <div className="border-t-2 border-frame bg-surface p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="eyebrow">Biaya peminjaman</div>
                      <div className="price-tag text-xl">Gratis</div>
                    </div>
                    <div className="text-right text-[0.7rem] leading-tight text-muted">
                      <div className="font-mono font-bold">{days || 0} hari</div>
                      {days > 0 ? (
                        <>
                          <div>{formatDateLongID(range.start)}</div>
                          <div>s.d. {formatDateLongID(range.end)}</div>
                        </>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-2 text-[0.7rem] leading-relaxed text-muted">
                    Peminjaman internal tidak dikenakan biaya sewa maupun pembayaran.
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
                    Surat tersimpan di arsip digital dan kamu mendapat kode tiket + tombol
                    WhatsApp ke CP.
                  </li>
                  <li className="flex gap-2">
                    <span className="font-mono font-bold text-accent">02</span>
                    <span>
                      <strong className="text-text">Bawa surat fisik asli ke Sekretariat HIMA
                      TI POLNES</strong> sekalian saat pengambilan barang sesuai jadwal.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-mono font-bold text-accent">03</span>
                    Admin memverifikasi surat dan menyetujui pengajuan; pantau status di Cek
                    Tiket.
                  </li>
                  <li className="flex gap-2">
                    <span className="font-mono font-bold text-accent">04</span>
                    Ambil barang sesuai jadwal, lalu kembalikan tepat waktu agar tidak
                    terlambat.
                  </li>
                </ul>
              </div>

              <div className="panel-soft mt-4 flex items-start gap-2.5 p-3.5 text-xs leading-relaxed text-muted">
                <Info size={15} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                <span>
                  Butuh menyewa barang untuk kegiatan? Penyewaan tetap lewat katalog: cek
                  ketersediaan, pilih barang, lalu ajukan dari keranjang.
                </span>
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
                      `Halo ${primaryCp.nama}, saya ingin bertanya tentang peminjaman barang HIMA TI POLNES.`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm shrink-0"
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
