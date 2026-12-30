"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  ImagePlus,
  Info,
  MessageCircle,
  PackageCheck,
  Printer,
  RotateCcw,
  Search,
  Send,
  Ticket,
  Upload,
  User,
  X,
} from "lucide-react";
import { BarangBadge, SuratBadge, ToneBadge } from "@/components/admin/StatusBadge";
import { TicketPaymentPanel } from "@/components/public/TicketPaymentPanel";
import { BRAND } from "@/config/brand";
import {
  JENIS_LOAN_LABEL,
  JENIS_SURAT_MASUK_LABEL,
  JENIS_SURAT_MASUK_LIST,
  METODE_PEMBAYARAN_META,
  STATUS_BARANG_META,
  STATUS_PEMBAYARAN_META,
  STATUS_SURAT_META,
  TIPE_DOKUMEN_LABEL,
  TIPE_LAYANAN_LABEL,
  type JenisSuratMasuk,
  type MetodePembayaran,
  type StatusBarang,
} from "@/lib/constants";
import type { ContactDTO, LoanDTO, LoanLogDTO, QrisInfoDTO } from "@/lib/types";
import {
  cn,
  daysInclusive,
  estimatedCost,
  fileSizeLabel,
  formatDateID,
  formatDateRangeID,
  formatDateTime,
  formatRupiah,
  waLink,
} from "@/lib/utils";

type Notice = { tone: "success" | "error" | "info"; text: string } | null;

interface TicketResponse {
  loan: LoanDTO;
  qris: QrisInfoDTO | null;
}

const PAYMENT_POLL_MS = 4000;

const MAX_LETTER_BYTES = 8 * 1024 * 1024;
const MAX_FOTO_ISI = 5;
const ALLOWED_FOTO_MIME = ["image/jpeg", "image/png", "image/jpg"];

function lastLetterJenis(documents: LoanDTO["documents"]): JenisSuratMasuk | "" {
  const suratDocs = documents.filter((doc) => doc.tipeDokumen === "SURAT_MASUK");
  const last = suratDocs[suratDocs.length - 1];
  return last?.jenisSurat ?? "";
}

function Timeline({
  title,
  eyebrow,
  logs,
  emptyText,
}: {
  title: string;
  eyebrow: string;
  logs: LoanLogDTO[];
  emptyText: string;
}) {
  return (
    <div className="panel-soft flex h-full flex-col p-4 sm:p-5">
      <div className="eyebrow">{eyebrow}</div>
      <h3 className="display mt-1 text-2xl leading-[1.05]">{title}</h3>
      {logs.length === 0 ? (
        <p className="mt-4 text-sm leading-relaxed text-muted">{emptyText}</p>
      ) : (
        <ol className="timeline mt-4">
          {logs.map((log, index) => {
            const last = index === logs.length - 1;
            return (
              <li key={log.id} className="timeline-item">
                <span
                  className={cn("timeline-dot", last && "timeline-dot--active")}
                  aria-hidden
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 pt-0.5">
                  <p className="text-sm font-extrabold leading-snug">{log.aksi}</p>
                  <p className="mt-0.5 font-mono text-[0.66rem] leading-relaxed text-muted">
                    {formatDateTime(log.createdAt)} · {log.aktor}
                  </p>
                  {log.catatan ? (
                    <p className="mt-1 text-xs leading-relaxed text-muted">{log.catatan}</p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function statusSummary(status: StatusBarang): string {
  return STATUS_BARANG_META[status].description;
}

export function TicketLookup({
  initialKode,
  contacts,
}: {
  initialKode: string;
  contacts: ContactDTO[];
}) {
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fotoInputId = useId();
  const fotoInputRef = useRef<HTMLInputElement | null>(null);

  const [kode, setKode] = useState(initialKode.toUpperCase());
  const [verifikasi, setVerifikasi] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loan, setLoan] = useState<LoanDTO | null>(null);
  const [qris, setQris] = useState<QrisInfoDTO | null>(null);
  const [query, setQuery] = useState<{ kode: string; verifikasi: string } | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [paymentBusy, setPaymentBusy] = useState(false);

  const [revisionFile, setRevisionFile] = useState<File | null>(null);
  const [revisionJenisSurat, setRevisionJenisSurat] = useState<JenisSuratMasuk | "">("");
  const [revisionFotos, setRevisionFotos] = useState<File[]>([]);
  const [revisionError, setRevisionError] = useState<string | null>(null);
  const [revising, setRevising] = useState(false);
  const [confirmReturn, setConfirmReturn] = useState(false);
  const [reporting, setReporting] = useState(false);

  const fetchTicket = useCallback(async (k: string, v: string): Promise<TicketResponse> => {
    const response = await fetch(
      `/api/tickets?kode=${encodeURIComponent(k)}&verifikasi=${encodeURIComponent(v)}`,
      { cache: "no-store" },
    );
    const data = (await response.json()) as {
      ok?: boolean;
      error?: string;
      loan?: LoanDTO;
      qris?: QrisInfoDTO | null;
    };
    if (!response.ok || !data.ok || !data.loan) {
      throw new Error(data.error || "Gagal memuat tiket.");
    }
    return { loan: data.loan, qris: data.qris ?? null };
  }, []);

  // Polling otomatis selama pembayaran menunggu konfirmasi admin (±4 detik).
  const paymentStatus = loan?.payment?.status ?? null;
  const shouldPoll =
    Boolean(query) &&
    loan?.jenis === "PENYEWAAN" &&
    paymentStatus === "MENUNGGU_KONFIRMASI";
  useEffect(() => {
    if (!shouldPoll || !query) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const response = await fetch(
          `/api/tickets?kode=${encodeURIComponent(query.kode)}&verifikasi=${encodeURIComponent(query.verifikasi)}`,
          { cache: "no-store" },
        );
        const data = (await response.json()) as {
          ok?: boolean;
          loan?: LoanDTO;
          qris?: QrisInfoDTO | null;
        };
        if (cancelled || !response.ok || !data.ok || !data.loan) return;
        const nextPayment = data.loan.payment;
        setLoan(data.loan);
        setQris(data.qris ?? null);
        if (nextPayment && nextPayment.status === "LUNAS") {
          setNotice({
            tone: "success",
            text: `Pembayaran ${formatRupiah(nextPayment.jumlah)} sudah dikonfirmasi LUNAS. Terima kasih!`,
          });
        } else if (nextPayment && nextPayment.status === "BELUM_BAYAR") {
          setNotice({
            tone: "info",
            text: nextPayment.catatan
              ? `Admin belum menerima pembayaran: ${nextPayment.catatan}`
              : "Admin mengembalikan status pembayaran ke BELUM BAYAR. Silakan periksa pembayaranmu lalu tandai lagi.",
          });
        }
      } catch {
        // Abaikan gangguan sementara; percobaan berikutnya sesuai interval.
      }
    };
    const timer = window.setInterval(poll, PAYMENT_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [shouldPoll, query]);

  const handleLookup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const k = kode.trim().toUpperCase();
    const v = verifikasi.trim();
    if (k.length < 4) {
      setError("Masukkan kode tiket yang valid, contoh DRT-2026-0001.");
      return;
    }
    if (v.length < 2) {
      setError("Masukkan nama pemohon atau nomor WhatsApp yang dipakai saat mengajukan.");
      return;
    }
    setLoading(true);
    try {
      const found = await fetchTicket(k, v);
      setLoan(found.loan);
      setQris(found.qris);
      setQuery({ kode: k, verifikasi: v });
      setKode(found.loan.kodeTiket);
      setConfirmReturn(false);
      setRevisionFile(null);
      setRevisionFotos([]);
      setRevisionJenisSurat(lastLetterJenis(found.loan.documents));
      setRevisionError(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (fotoInputRef.current) fotoInputRef.current.value = "";
    } catch (lookupError) {
      setLoan(null);
      setQris(null);
      setQuery(null);
      setError((lookupError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const refresh = async () => {
    if (!query) return;
    try {
      const found = await fetchTicket(query.kode, query.verifikasi);
      setLoan(found.loan);
      setQris(found.qris);
    } catch {
      // Data lama tetap ditampilkan; pengguna bisa menekan Cek Status lagi.
    }
  };

  const submitPaymentAction = async (
    action: "set_method" | "claim_paid",
    metode?: MetodePembayaran,
  ) => {
    if (!query) return;
    setNotice(null);
    setPaymentBusy(true);
    try {
      const response = await fetch("/api/tickets/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kode: query.kode,
          verifikasi: query.verifikasi,
          action,
          ...(metode ? { metode } : {}),
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        loan?: LoanDTO;
        qris?: QrisInfoDTO | null;
      };
      if (!response.ok || !data.ok || !data.loan) {
        setNotice({ tone: "error", text: data.error || "Aksi pembayaran gagal diproses." });
        return;
      }
      setLoan(data.loan);
      setQris(data.qris ?? null);
      setNotice({
        tone: action === "claim_paid" ? "success" : "info",
        text:
          data.message ||
          (action === "claim_paid"
            ? "Penanda pembayaran terkirim. Menunggu konfirmasi admin."
            : "Metode pembayaran diperbarui."),
      });
    } catch {
      setNotice({ tone: "error", text: "Tidak dapat terhubung ke server. Coba lagi." });
    } finally {
      setPaymentBusy(false);
    }
  };

  const handleRevisionFile = (file: File | null) => {
    setRevisionError(null);
    if (!file) {
      setRevisionFile(null);
      return;
    }
    if (file.size > MAX_LETTER_BYTES) {
      setRevisionFile(null);
      setRevisionError("Ukuran surat maksimal 8 MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setRevisionFile(file);
  };

  const handleRevisionFotos = (files: File[]) => {
    setRevisionError(null);
    if (files.length === 0) return;
    if (revisionFotos.length >= MAX_FOTO_ISI) {
      setRevisionError(`Maksimal ${MAX_FOTO_ISI} foto isi surat.`);
      return;
    }
    const next = [...revisionFotos];
    let nextError: string | null = null;
    for (const file of files) {
      if (next.length >= MAX_FOTO_ISI) {
        nextError = `Maksimal ${MAX_FOTO_ISI} foto isi surat.`;
        break;
      }
      if (file.size > MAX_LETTER_BYTES) {
        nextError = `${file.name}: ukuran foto maksimal 8 MB.`;
        continue;
      }
      const lowerName = file.name.toLowerCase();
      if (
        file.type === "application/pdf" ||
        lowerName.endsWith(".pdf") ||
        (file.type && !ALLOWED_FOTO_MIME.includes(file.type))
      ) {
        nextError = `${file.name}: foto isi surat harus berupa gambar JPG atau PNG.`;
        continue;
      }
      next.push(file);
    }
    if (nextError) setRevisionError(nextError);
    setRevisionFotos(next);
  };

  const resetRevisionInputs = () => {
    setRevisionFile(null);
    setRevisionFotos([]);
    setRevisionJenisSurat("");
    setRevisionError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (fotoInputRef.current) fotoInputRef.current.value = "";
  };

  const submitRevision = async () => {
    if (!query || !loan) return;
    setNotice(null);
    if (!revisionFile && revisionFotos.length === 0) {
      setRevisionError(
        "Pilih berkas surat perbaikan (PDF/JPG/PNG) atau minimal satu foto isi surat.",
      );
      return;
    }
    if (!revisionJenisSurat) {
      setRevisionError(
        "Pilih jenis surat masuk terlebih dahulu: Surat Undangan atau Surat Peminjaman.",
      );
      return;
    }
    setRevising(true);
    try {
      const formData = new FormData();
      formData.append("kode", query.kode);
      formData.append("verifikasi", query.verifikasi);
      formData.append("jenisSurat", revisionJenisSurat);
      if (revisionFile) formData.append("surat", revisionFile);
      for (const foto of revisionFotos) formData.append("fotoIsi", foto);
      const response = await fetch("/api/tickets/revision", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; message?: string };
      if (!response.ok || !data.ok) {
        setNotice({
          tone: "error",
          text: data.error || "Gagal mengunggah surat perbaikan.",
        });
        return;
      }
      setNotice({
        tone: "success",
        text: data.message || "Surat perbaikan berhasil diunggah.",
      });
      resetRevisionInputs();
      await refresh();
    } catch {
      setNotice({ tone: "error", text: "Tidak dapat terhubung ke server. Coba lagi." });
    } finally {
      setRevising(false);
    }
  };

  const submitReturnReport = async () => {
    if (!query) return;
    setNotice(null);
    setReporting(true);
    try {
      const response = await fetch("/api/tickets/return", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kode: query.kode, verifikasi: query.verifikasi }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; message?: string };
      if (!response.ok || !data.ok) {
        setNotice({
          tone: "error",
          text: data.error || "Gagal mengirim laporan pengembalian.",
        });
        return;
      }
      setNotice({
        tone: "success",
        text: data.message || "Laporan pengembalian diterima.",
      });
      setConfirmReturn(false);
      await refresh();
    } catch {
      setNotice({ tone: "error", text: "Tidak dapat terhubung ke server. Coba lagi." });
    } finally {
      setReporting(false);
    }
  };

  const cpTarget = contacts[0] ?? null;
  const waHref = loan
    ? waLink(
        cpTarget?.noWa || BRAND.fallbackWa,
        `Halo ${cpTarget?.nama || "CP Rumah Tangga"}, saya ingin menanyakan tiket ${loan.kodeTiket} a.n. ${loan.namaPemohon} (${JENIS_LOAN_LABEL[loan.jenis]}, ${formatDateRangeID(loan.tglMulai, loan.tglSelesai)}). Mohon dibantu pengecekannya. Terima kasih.`,
      )
    : "#";

  const days = loan ? daysInclusive(loan.tglMulai, loan.tglSelesai) : 0;
  const cost = loan
    ? estimatedCost(
        loan.jenis,
        days,
        loan.items.map((line) => ({ tarifSewa: line.tarifSewa, qty: line.qty })),
      )
    : 0;
  const suratLogs = loan ? loan.logs.filter((log) => log.track === "SURAT") : [];
  const barangLogs = loan ? loan.logs.filter((log) => log.track === "BARANG") : [];
  const paymentLogs = loan ? loan.logs.filter((log) => log.track === "PEMBAYARAN") : [];
  const otherLogs = loan ? loan.logs.filter((log) => log.track === "SISTEM") : [];
  const canRevise =
    loan?.statusSurat === "PERLU_REVISI" && loan?.statusBarang === "DRAFT_PENGAJUAN";
  const canReportReturn =
    loan?.statusBarang === "SEDANG_DIPINJAM" || loan?.statusBarang === "TERLAMBAT";

  return (
    <>
      {/* ================= HERO ================= */}
      <section className="hero-shell border-b-2 border-frame bg-surface-alt">
        <div aria-hidden className="halftone pointer-events-none absolute inset-0 opacity-60" />
        <div className="container-x relative py-8 sm:py-12">
          <span className="sticker-tag">Pelacakan transaksi</span>
          <h1 className="page-title mt-4">
            Cek Tiket<span className="text-accent">.</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            Masukkan kode tiket dan nama pemohon atau nomor WhatsApp untuk melihat dua
            timeline terpisah: administrasi surat dan fisik barang. Perlu revisi surat, lapor
            kembali, atau membayar sewa (QRIS di layar tunggu / tunai saat pengembalian)?
            Semua bisa dilakukan dari halaman ini.
          </p>
        </div>
      </section>

      {/* ================= FORM LOOKUP ================= */}
      <section className="border-b-2 border-frame bg-bg">
        <div className="container-x py-7 sm:py-9">
          <form onSubmit={handleLookup} noValidate className="panel hard p-4 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="hidden h-11 w-11 shrink-0 items-center justify-center border-2 border-frame bg-accent text-[var(--accent-contrast)] sm:flex">
                <Ticket size={20} aria-hidden />
              </span>
              <div>
                <div className="eyebrow">Formulir pelacakan</div>
                <h2 className="display mt-1 text-2xl leading-[1.05]">
                  Buka tiket pengajuanmu
                </h2>
              </div>
            </div>

            <div className="mt-4 grid gap-3.5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)_auto] lg:items-end">
              <label className="block">
                <span className="field-label">Kode tiket *</span>
                <input
                  type="text"
                  className="field font-mono font-bold uppercase tracking-wide"
                  value={kode}
                  onChange={(event) => setKode(event.target.value.toUpperCase())}
                  placeholder="DRT-2026-0001"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={40}
                  required
                />
              </label>
              <label className="block">
                <span className="field-label">Verifikasi: nama pemohon / nomor WhatsApp *</span>
                <input
                  type="text"
                  className="field"
                  value={verifikasi}
                  onChange={(event) => setVerifikasi(event.target.value)}
                  placeholder="Contoh: Raka Pratama atau 0812xxxxxxxx"
                  autoComplete="off"
                  maxLength={150}
                  required
                />
              </label>
              <button type="submit" className="btn btn-primary w-full lg:w-auto" disabled={loading}>
                {loading ? (
                  <>
                    <span className="spinner" aria-hidden />
                    Mencari…
                  </>
                ) : (
                  <>
                    <Search size={16} aria-hidden />
                    Cek Status
                  </>
                )}
              </button>
            </div>
            <p className="field-hint mt-2.5">
              Kode tiket tercantum pada tampilan sukses setelah pengajuan dikirim, formatnya{" "}
              <span className="font-mono font-bold">DRT-2026-XXXX</span>. Verifikasi harus
              cocok dengan data saat pengajuan.
            </p>

            {error ? (
              <div className="alert alert--error mt-4" role="alert">
                <X size={17} aria-hidden className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}
          </form>
        </div>
      </section>

      {/* ================= HASIL ================= */}
      {loan ? (
        <section className="bg-bg">
          <div className="container-x py-7 sm:py-10">
            {notice ? (
              <div
                className={cn(
                  "alert no-print mb-4",
                  notice.tone === "success"
                    ? "alert--success"
                    : notice.tone === "error"
                      ? "alert--error"
                      : "alert--info",
                )}
                role={notice.tone === "error" ? "alert" : "status"}
              >
                {notice.tone === "success" ? (
                  <CheckCircle2 size={17} aria-hidden className="mt-0.5 shrink-0" />
                ) : notice.tone === "error" ? (
                  <AlertTriangle size={17} aria-hidden className="mt-0.5 shrink-0" />
                ) : (
                  <Info size={17} aria-hidden className="mt-0.5 shrink-0" />
                )}
                <span>{notice.text}</span>
              </div>
            ) : null}

            <article className="print-area panel hard overflow-hidden">
              <div className="thickness-bar" aria-hidden />

              {/* Kop tiket */}
              <header className="flex flex-col gap-4 border-b-2 border-frame bg-surface-alt p-4 sm:flex-row sm:items-start sm:justify-between sm:p-6">
                <div className="min-w-0">
                  <div className="eyebrow flex items-center gap-1.5">
                    <Ticket size={13} aria-hidden className="text-accent" />
                    Tiket pengajuan · HIMA TI POLNES
                  </div>
                  <div className="mt-1.5 break-all font-mono text-3xl font-bold tracking-tight text-accent sm:text-5xl">
                    {loan.kodeTiket}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted">
                    Dibuat {formatDateTime(loan.createdAt)} · Pembaruan terakhir{" "}
                    {formatDateTime(loan.updatedAt)}
                  </p>
                </div>
                <div className="no-print flex shrink-0 flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => window.print()}
                    aria-label="Cetak atau simpan tiket sebagai PDF"
                  >
                    <Printer size={15} aria-hidden />
                    Cetak / PDF
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setLoan(null);
                      setQris(null);
                      setQuery(null);
                      setNotice(null);
                      setError(null);
                      setVerifikasi("");
                      setConfirmReturn(false);
                      resetRevisionInputs();
                    }}
                  >
                    <RotateCcw size={15} aria-hidden />
                    Tiket lain
                  </button>
                </div>
              </header>

              {/* Dua status utama */}
              <div className="grid border-b-2 border-frame sm:grid-cols-2">
                <div className="border-b-2 border-frame p-4 sm:border-b-0 sm:border-r-2 sm:p-5">
                  <div className="eyebrow">Jalur 1 · Administrasi surat</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <SuratBadge status={loan.statusSurat} large />
                    <ToneBadge tone="neutral">{JENIS_LOAN_LABEL[loan.jenis]}</ToneBadge>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-muted">
                    {STATUS_SURAT_META[loan.statusSurat].description}
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <div className="eyebrow">Jalur 2 · Fisik barang</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <BarangBadge status={loan.statusBarang} large />
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-muted">
                    {statusSummary(loan.statusBarang)}
                  </p>
                </div>
              </div>

              {loan.catatanAdmin ? (
                <div
                  className={cn(
                    "alert m-4 sm:m-6",
                    loan.statusSurat === "PERLU_REVISI" ||
                      loan.statusSurat === "DITOLAK" ||
                      loan.statusBarang === "BERMASALAH"
                      ? "alert--warning"
                      : "alert--info",
                  )}
                >
                  <Info size={17} aria-hidden className="mt-0.5 shrink-0" />
                  <div>
                    <p className="font-bold">Catatan admin</p>
                    <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed">
                      {loan.catatanAdmin}
                    </p>
                  </div>
                </div>
              ) : null}

              {/* Detail & barang */}
              <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
                <div>
                  <h2 className="eyebrow mb-3 flex items-center gap-1.5">
                    <User size={13} aria-hidden className="text-accent" />
                    Data pemohon &amp; jadwal
                  </h2>
                  <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
                    <dt className="text-muted">Pemohon</dt>
                    <dd className="font-bold">{loan.namaPemohon}</dd>
                    {loan.instansiDivisi ? (
                      <>
                        <dt className="text-muted">Instansi</dt>
                        <dd>{loan.instansiDivisi}</dd>
                      </>
                    ) : null}
                    <dt className="text-muted">WhatsApp</dt>
                    <dd className="font-mono text-xs font-bold">{loan.kontakWa}</dd>
                    <dt className="text-muted">Jenis</dt>
                    <dd className="font-semibold">{JENIS_LOAN_LABEL[loan.jenis]}</dd>
                    <dt className="text-muted">Mulai</dt>
                    <dd>{formatDateID(loan.tglMulai)}</dd>
                    <dt className="text-muted">Selesai</dt>
                    <dd>{formatDateID(loan.tglSelesai)}</dd>
                    <dt className="text-muted">Durasi</dt>
                    <dd className="font-semibold">{days} hari (inklusif)</dd>
                    <dt className="text-muted">
                      {loan.jenis === "PENYEWAAN" ? "Biaya sewa" : "Biaya"}
                    </dt>
                    <dd className="price-tag text-base">
                      {loan.jenis === "PENYEWAAN"
                        ? formatRupiah(loan.payment?.jumlah ?? cost)
                        : "Rp 0 (internal)"}
                    </dd>
                    {loan.jenis === "PENYEWAAN" && loan.payment ? (
                      <>
                        <dt className="text-muted">Pembayaran</dt>
                        <dd className="flex flex-wrap items-center gap-1.5">
                          <ToneBadge
                            tone={STATUS_PEMBAYARAN_META[loan.payment.status].tone}
                          >
                            {STATUS_PEMBAYARAN_META[loan.payment.status].label}
                          </ToneBadge>
                          <span className="text-xs font-semibold text-muted">
                            {loan.payment.metode
                              ? METODE_PEMBAYARAN_META[loan.payment.metode].label
                              : "Metode belum dipilih"}
                          </span>
                        </dd>
                      </>
                    ) : null}
                    {loan.diserahkanPada ? (
                      <>
                        <dt className="text-muted">Diserahkan</dt>
                        <dd>{formatDateTime(loan.diserahkanPada)}</dd>
                      </>
                    ) : null}
                    {loan.dikembalikanPada ? (
                      <>
                        <dt className="text-muted">Dikembalikan</dt>
                        <dd>{formatDateTime(loan.dikembalikanPada)}</dd>
                      </>
                    ) : null}
                  </dl>
                </div>

                <div>
                  <h2 className="eyebrow mb-3 flex items-center gap-1.5">
                    <PackageCheck size={13} aria-hidden className="text-accent" />
                    Barang ({loan.items.reduce((total, line) => total + line.qty, 0)} unit)
                  </h2>
                  <ul className="flex flex-col divide-y-2 divide-border border-2 border-frame">
                    {loan.items.map((line) => (
                      <li key={line.id} className="p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="eyebrow text-[0.56rem]">
                              {line.kode} · {line.kategori} · {TIPE_LAYANAN_LABEL[line.tipeLayanan]}
                            </div>
                            <p className="mt-0.5 text-sm font-extrabold leading-snug">
                              {line.nama}
                            </p>
                          </div>
                          <span className="shrink-0 border-2 border-frame bg-surface-alt px-2 py-0.5 font-mono text-xs font-bold">
                            {line.qty}x
                          </span>
                        </div>
                        {line.kondisiKeluar || line.kondisiMasuk ? (
                          <dl className="mt-2 grid gap-1 text-[0.7rem] leading-relaxed text-muted">
                            {line.kondisiKeluar ? (
                              <div className="flex gap-1.5">
                                <dt className="font-bold text-text">Keluar:</dt>
                                <dd>{line.kondisiKeluar}</dd>
                              </div>
                            ) : null}
                            {line.kondisiMasuk ? (
                              <div className="flex gap-1.5">
                                <dt className="font-bold text-text">Masuk:</dt>
                                <dd>{line.kondisiMasuk}</dd>
                              </div>
                            ) : null}
                          </dl>
                        ) : null}
                      </li>
                    ))}
                  </ul>

                  {loan.documents.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {loan.documents.map((doc) => (
                        <ToneBadge
                          key={doc.id}
                          tone={
                            doc.statusVerifikasi === "VALID"
                              ? "green"
                              : doc.statusVerifikasi === "REVISI"
                                ? "red"
                                : "amber"
                          }
                          title={`${doc.originalName} · ${fileSizeLabel(doc.sizeBytes ?? 0)}`}
                        >
                          <FileText size={11} aria-hidden />
                          {doc.tipeDokumen === "SURAT_MASUK" && doc.jenisSurat
                            ? JENIS_SURAT_MASUK_LABEL[doc.jenisSurat]
                            : TIPE_DOKUMEN_LABEL[doc.tipeDokumen]}{" "}
                          · {doc.statusVerifikasi}
                        </ToneBadge>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Timeline terpisah: surat, barang, dan (khusus penyewaan) pembayaran */}
              <div className="grid gap-4 border-t-2 border-frame bg-surface-alt/50 p-4 sm:p-6 md:grid-cols-2">
                <Timeline
                  eyebrow="Timeline 1"
                  title="Administrasi Surat"
                  logs={suratLogs}
                  emptyText="Belum ada riwayat administrasi surat untuk tiket ini."
                />
                <Timeline
                  eyebrow="Timeline 2"
                  title="Fisik Barang"
                  logs={barangLogs}
                  emptyText="Belum ada pergerakan fisik barang. Stok belum dikunci sampai pengajuan disetujui."
                />
                {loan.jenis === "PENYEWAAN" ? (
                  <div className="md:col-span-2">
                    <Timeline
                      eyebrow="Timeline 3"
                      title="Pembayaran Sewa"
                      logs={paymentLogs}
                      emptyText="Belum ada riwayat pembayaran. Tagihan dibayar setelah barang dikembalikan."
                    />
                  </div>
                ) : null}
              </div>

              {otherLogs.length > 0 ? (
                <div className="border-t-2 border-frame p-4 sm:p-6">
                  <div className="eyebrow mb-2">Catatan sistem</div>
                  <ul className="flex flex-col gap-1.5 text-xs text-muted">
                    {otherLogs.map((log) => (
                      <li key={log.id}>
                        <span className="font-mono">{formatDateTime(log.createdAt)}</span> ·{" "}
                        <strong className="text-text">{log.aksi}</strong>
                        {log.catatan ? ` — ${log.catatan}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <footer className="flex flex-col gap-1 border-t-2 border-frame bg-surface-alt px-4 py-3 font-mono text-[0.64rem] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <span>Dokumen ini dicetak dari sistem Arsip &amp; Sewa HIMA TI POLNES.</span>
                <span>
                  {loan.kodeTiket} · {formatDateRangeID(loan.tglMulai, loan.tglSelesai)}
                </span>
              </footer>
            </article>

            {/* Aksi lanjutan (tidak ikut tercetak) */}
            <div className="no-print mt-6 flex flex-col gap-4">
              {loan.jenis === "PENYEWAAN" && loan.payment ? (
                <TicketPaymentPanel
                  loan={loan}
                  qris={qris}
                  busy={paymentBusy}
                  onSetMethod={(metode) => void submitPaymentAction("set_method", metode)}
                  onClaimPaid={() => void submitPaymentAction("claim_paid")}
                />
              ) : null}

              {canRevise ? (
                <div className="panel hard border-[var(--tone-red)] p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-frame bg-[var(--tone-red)] text-white">
                      <RotateCcw size={18} aria-hidden />
                    </span>
                    <div>
                      <h3 className="display text-2xl leading-[1.05]">Unggah surat perbaikan</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted">
                        Surat sebelumnya perlu direvisi. Pilih jenis surat masuk, lalu unggah
                        berkas surat yang sudah diperbaiki (PDF/JPG/PNG, maks. 8 MB) atau foto
                        isi suratnya. Status surat akan kembali menjadi MENUNGGU_VERIFIKASI.
                      </p>
                    </div>
                  </div>

                  <div
                    className="mt-4 grid gap-2 sm:grid-cols-2"
                    role="radiogroup"
                    aria-label="Jenis surat masuk"
                  >
                    {JENIS_SURAT_MASUK_LIST.map((option) => {
                      const active = revisionJenisSurat === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className="choice-card text-left"
                          data-active={active}
                          onClick={() => setRevisionJenisSurat(option)}
                        >
                          <span className="display text-base leading-none text-text">
                            {JENIS_SURAT_MASUK_LABEL[option]}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <input
                    ref={fileInputRef}
                    id={fileInputId}
                    type="file"
                    accept="image/*,application/pdf,.pdf,.jpg,.jpeg,.png"
                    className="sr-only"
                    onChange={(event) =>
                      handleRevisionFile(event.target.files?.[0] ?? null)
                    }
                  />
                  <input
                    ref={fotoInputRef}
                    id={fotoInputId}
                    type="file"
                    accept="image/jpeg,image/png,image/jpg"
                    multiple
                    className="sr-only"
                    onChange={(event) => {
                      handleRevisionFotos(Array.from(event.target.files ?? []));
                      event.target.value = "";
                    }}
                  />

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <label
                      htmlFor={fileInputId}
                      className="btn btn-sm min-w-0 max-w-full cursor-pointer overflow-hidden"
                    >
                      <Upload size={15} aria-hidden className="shrink-0" />
                      <span className="truncate normal-case tracking-normal">
                        {revisionFile ? revisionFile.name : "Pilih berkas surat…"}
                      </span>
                    </label>
                    <label
                      htmlFor={fotoInputId}
                      className="btn btn-sm cursor-pointer"
                      aria-disabled={revisionFotos.length >= MAX_FOTO_ISI}
                    >
                      <ImagePlus size={15} aria-hidden />
                      Tambah foto isi ({revisionFotos.length}/{MAX_FOTO_ISI})
                    </label>
                    {revisionFile ? (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          setRevisionFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                      >
                        <X size={14} aria-hidden />
                        Hapus berkas
                      </button>
                    ) : null}
                  </div>

                  {revisionFile ? (
                    <p className="mt-2 font-mono text-xs text-muted">
                      Berkas: {fileSizeLabel(revisionFile.size)} · siap diunggah
                    </p>
                  ) : null}

                  {revisionFotos.length > 0 ? (
                    <ul className="mt-2 flex flex-col gap-1.5">
                      {revisionFotos.map((foto, index) => (
                        <li
                          key={`${foto.name}-${foto.size}-${index}`}
                          className="flex items-center justify-between gap-2 border-2 border-border bg-surface-alt px-2.5 py-1.5"
                        >
                          <span className="min-w-0 truncate font-mono text-xs text-text">
                            Foto {index + 1} · {foto.name} ({fileSizeLabel(foto.size)})
                          </span>
                          <button
                            type="button"
                            className="btn btn-sm shrink-0"
                            onClick={() =>
                              setRevisionFotos((previous) =>
                                previous.filter((_, i) => i !== index),
                              )
                            }
                            aria-label={`Hapus foto isi surat ${index + 1}`}
                          >
                            <X size={14} aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                    <button
                      type="button"
                      className="btn btn-primary shrink-0"
                      onClick={submitRevision}
                      disabled={
                        revising || (!revisionFile && revisionFotos.length === 0)
                      }
                    >
                      {revising ? (
                        <>
                          <span className="spinner" aria-hidden />
                          Mengunggah…
                        </>
                      ) : (
                        <>
                          <Send size={15} aria-hidden />
                          Kirim Surat Perbaikan
                        </>
                      )}
                    </button>
                  </div>
                  {revisionError ? (
                    <p className="alert alert--error mt-3 text-xs" role="alert">
                      {revisionError}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {canReportReturn ? (
                <div className="panel hard border-[var(--frame)] bg-surface p-4 sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-frame bg-accent text-[var(--accent-contrast)]">
                        <PackageCheck size={18} aria-hidden />
                      </span>
                      <div>
                        <h3 className="display text-2xl leading-[1.05]">Sudah mengembalikan barang?</h3>
                        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">
                          Laporkan di sini setelah barang diserahkan kembali ke admin/CP.
                          Admin akan mengecek kondisi fisik, lalu status berubah menjadi
                          SELESAI_DIKEMBALIKAN atau BERMASALAH.
                        </p>
                      </div>
                    </div>
                    {!confirmReturn ? (
                      <button
                        type="button"
                        className="btn btn-primary shrink-0"
                        onClick={() => setConfirmReturn(true)}
                      >
                        <PackageCheck size={16} aria-hidden />
                        Lapor Pengembalian
                      </button>
                    ) : null}
                  </div>

                  {confirmReturn ? (
                    <div className="alert alert--warning mt-4 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <span>
                        Pastikan seluruh barang ({loan.items.reduce((t, l) => t + l.qty, 0)}{" "}
                        unit) sudah diserahkan ke admin/CP. Lanjutkan laporan?
                      </span>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={submitReturnReport}
                          disabled={reporting}
                        >
                          {reporting ? (
                            <>
                              <span className="spinner" aria-hidden />
                              Mengirim…
                            </>
                          ) : (
                            <>
                              <CheckCircle2 size={15} aria-hidden />
                              Ya, laporkan
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setConfirmReturn(false)}
                          disabled={reporting}
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {loan.statusBarang === "MENUNGGU_KONFIRMASI_BALIK" ? (
                <div className="alert alert--info">
                  <Clock size={17} aria-hidden className="mt-0.5 shrink-0" />
                  <span>
                    Laporan pengembalianmu sudah diterima. Serahkan barang ke admin/CP untuk
                    pengecekan fisik; status akan diperbarui setelah dicek.
                  </span>
                </div>
              ) : null}

              {loan.statusBarang === "BERMASALAH" ? (
                <div className="alert alert--error">
                  <AlertTriangle size={17} aria-hidden className="mt-0.5 shrink-0" />
                  <span>
                    Transaksi ditandai <strong>BERMASALAH</strong> (rusak/hilang/kurang
                    lengkap). Hubungi CP agar tindak lanjut dapat diselesaikan.
                  </span>
                </div>
              ) : null}

              <div className="panel-soft flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <CalendarDays size={17} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                  <p className="text-xs leading-relaxed text-muted">
                    Butuh bantuan atau ingin menanyakan tiket ini? Hubungi CP dengan kode
                    tiket yang sudah terisi otomatis.
                  </p>
                </div>
                <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-sm"
                  >
                    <MessageCircle size={15} aria-hidden />
                    Hubungi CP
                  </a>
                  <Link href="/" className="btn btn-sm">
                    Ke Katalog
                    <ArrowRight size={15} aria-hidden />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-bg">
          <div className="container-x py-8 sm:py-10">
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                {
                  step: "01",
                  title: "Kode tiket",
                  body: "Format DRT-YYYY-XXXX diterima setelah pengajuan dikirim. Simpan atau catat kodenya.",
                },
                {
                  step: "02",
                  title: "Verifikasi ringan",
                  body: "Cukup nama pemohon atau nomor WhatsApp yang sama dengan saat mengisi formulir.",
                },
                {
                  step: "03",
                  title: "Dua timeline",
                  body: "Pantau status surat dan status fisik barang secara terpisah tanpa tercampur.",
                },
              ].map((item) => (
                <div key={item.step} className="panel-soft p-4">
                  <span className="step-number">{item.step}</span>
                  <h2 className="display mt-3 text-xl leading-[1.05]">{item.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
