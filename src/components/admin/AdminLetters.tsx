"use client";

import { useMemo, useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import {
  ClipboardCheck,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Inbox,
  Info,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import { AdminToast, type ToastMessage } from "@/components/admin/AdminToast";
import { LoanDetailDrawer } from "@/components/admin/LoanDetailDrawer";
import { SuratBadge, ToneBadge } from "@/components/admin/StatusBadge";
import {
  JENIS_LOAN_LABEL,
  JENIS_SURAT_MASUK_LABEL,
  JENIS_SURAT_MASUK_LIST,
  JENIS_SURAT_MASUK_TONE,
  STATUS_SURAT_LIST,
  STATUS_SURAT_META,
  TIPE_DOKUMEN_LABEL,
  type JenisSuratMasuk,
  type StatusSurat,
  type TipeDokumen,
  type Tone,
} from "@/lib/constants";
import type { DocumentDTO, LoanDTO } from "@/lib/types";
import {
  fileSizeLabel,
  formatDateLongID,
  formatDateRangeID,
  formatDateTime,
  todayISO,
} from "@/lib/utils";

type DocStatus = DocumentDTO["statusVerifikasi"];
type QuickFilter = "ALL" | DocStatus;
type JenisFilter = JenisSuratMasuk | "ALL";
type JenisBerkasFilter = Extract<TipeDokumen, "SURAT_MASUK" | "FOTO_ISI_SURAT"> | "ALL";

const LETTER_DOC_TYPES: ReadonlyArray<TipeDokumen> = ["SURAT_MASUK", "FOTO_ISI_SURAT"];

const QUICK_META: Record<QuickFilter, string> = {
  ALL: "Semua berkas surat",
  PENDING: "Menunggu verifikasi",
  VALID: "Sudah terverifikasi",
  REVISI: "Perlu revisi",
};

const DOC_STATUS_META: Record<DocStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "Menunggu Verifikasi", tone: "amber" },
  VALID: { label: "Terverifikasi", tone: "green" },
  REVISI: { label: "Perlu Revisi", tone: "red" },
};

interface LetterRow {
  key: string;
  loan: LoanDTO;
  doc: DocumentDTO;
}

function unitsOf(loan: LoanDTO): number {
  return loan.items.reduce((total, line) => total + line.qty, 0);
}

function itemsSummary(loan: LoanDTO): string {
  if (loan.items.length === 0) return "—";
  return loan.items.map((line) => `${line.qty}x ${line.nama}`).join(", ");
}

function buildRows(loans: LoanDTO[]): LetterRow[] {
  const rows: LetterRow[] = [];
  for (const loan of loans) {
    for (const doc of loan.documents) {
      if (!LETTER_DOC_TYPES.includes(doc.tipeDokumen)) continue;
      rows.push({ key: `${loan.id}-${doc.id}`, loan, doc });
    }
  }
  rows.sort((a, b) => {
    if (b.doc.uploadedAt !== a.doc.uploadedAt) return b.doc.uploadedAt - a.doc.uploadedAt;
    return b.doc.id - a.doc.id;
  });
  return rows;
}

export function AdminLetters({ loans }: { loans: LoanDTO[] }) {
  const router = useRouter();
  const today = todayISO();

  const [quick, setQuick] = useState<QuickFilter>("ALL");
  const [jenisSurat, setJenisSurat] = useState<JenisFilter>("ALL");
  const [statusSurat, setStatusSurat] = useState<StatusSurat | "ALL">("ALL");
  const [jenisBerkas, setJenisBerkas] = useState<JenisBerkasFilter>("ALL");
  const [search, setSearch] = useState("");
  const [selectedLoanId, setSelectedLoanId] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isRefreshing, startRefresh] = useTransition();

  const allRows = useMemo(() => buildRows(loans), [loans]);

  const counts = useMemo(() => {
    const result = { ALL: allRows.length, PENDING: 0, VALID: 0, REVISI: 0 };
    for (const row of allRows) {
      result[row.doc.statusVerifikasi] += 1;
    }
    return result;
  }, [allRows]);

  const kpiCards: Array<{
    key: QuickFilter;
    label: string;
    hint: string;
    value: number;
    tone: string;
    icon: LucideIcon;
  }> = [
    {
      key: "PENDING",
      label: "Perlu Dicek",
      hint: "Berkas surat baru yang menunggu verifikasi admin.",
      value: counts.PENDING,
      tone: "var(--tone-amber)",
      icon: ClipboardCheck,
    },
    {
      key: "VALID",
      label: "Terverifikasi",
      hint: "Surat atau foto isi surat yang sudah valid diarsipkan.",
      value: counts.VALID,
      tone: "var(--tone-green)",
      icon: ShieldCheck,
    },
    {
      key: "REVISI",
      label: "Perlu Revisi",
      hint: "Berkas surat yang dikembalikan ke pemohon untuk diperbaiki.",
      value: counts.REVISI,
      tone: "var(--tone-red)",
      icon: RotateCcw,
    },
    {
      key: "ALL",
      label: "Semua Berkas",
      hint: "Total surat masuk dan foto isi surat dari seluruh pengajuan.",
      value: counts.ALL,
      tone: "var(--tone-blue)",
      icon: Inbox,
    },
  ];

  const hasFilter =
    quick !== "ALL" ||
    jenisSurat !== "ALL" ||
    statusSurat !== "ALL" ||
    jenisBerkas !== "ALL" ||
    search.trim() !== "";

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allRows.filter((row) => {
      if (quick !== "ALL" && row.doc.statusVerifikasi !== quick) return false;
      if (jenisSurat !== "ALL" && row.doc.jenisSurat !== jenisSurat) return false;
      if (statusSurat !== "ALL" && row.loan.statusSurat !== statusSurat) return false;
      if (jenisBerkas !== "ALL" && row.doc.tipeDokumen !== jenisBerkas) return false;
      if (query) {
        const haystack = [
          row.loan.kodeTiket,
          row.loan.namaPemohon,
          row.loan.instansiDivisi,
          row.loan.kontakWa,
          row.doc.originalName,
          row.doc.jenisSurat ? JENIS_SURAT_MASUK_LABEL[row.doc.jenisSurat] : "",
          TIPE_DOKUMEN_LABEL[row.doc.tipeDokumen],
          ...row.loan.items.map((line) => `${line.kode} ${line.nama}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [allRows, quick, jenisSurat, statusSurat, jenisBerkas, search]);

  function resetFilters() {
    setQuick("ALL");
    setJenisSurat("ALL");
    setStatusSurat("ALL");
    setJenisBerkas("ALL");
    setSearch("");
  }

  function handleQuick(next: QuickFilter) {
    setQuick((previous) => (previous === next ? "ALL" : next));
  }

  function handleChanged(message: string) {
    setToast({ tone: "success", text: message });
    router.refresh();
  }

  function handleCloseDrawer() {
    setSelectedLoanId(null);
  }

  function closeToast() {
    setToast(null);
  }

  function handleRefresh() {
    startRefresh(() => router.refresh());
  }

  const selectedLoan = selectedLoanId
    ? loans.find((loan) => loan.id === selectedLoanId) ?? null
    : null;

  return (
    <div className="flex flex-col gap-5">
      {/* ================= HEADER ================= */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="eyebrow">Arsip surat masuk · {formatDateLongID(today)}</div>
          <h1 className="display mt-1.5 text-4xl leading-none text-text sm:text-5xl">
            Surat Masuk<span className="text-accent">.</span>
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted">
            Pantau semua surat dan foto isi surat yang sudah masuk, lalu lacak berkasnya untuk
            memverifikasi pengajuan. Surat diwajibkan untuk peminjaman; penyewaan boleh tanpa
            surat.
          </p>
        </div>
        <button
          type="button"
          className="btn shrink-0 self-start sm:self-auto"
          onClick={handleRefresh}
          disabled={isRefreshing}
        >
          <RefreshCw size={15} aria-hidden className={isRefreshing ? "animate-spin" : undefined} />
          {isRefreshing ? "Memuat…" : "Muat ulang"}
        </button>
      </header>

      <div className="panel-soft flex items-start gap-2.5 p-3 text-xs leading-relaxed text-muted">
        <Info size={16} aria-hidden className="mt-0.5 shrink-0 text-accent" />
        <p>
          Daftar ini menghimpun dokumen <strong className="text-text">Surat Masuk</strong> dan{" "}
          <strong className="text-text">Foto Isi Surat</strong> dari pengajuan peminjaman maupun
          penyewaan. Pengajuan penyewaan tanpa lampiran surat berstatus{" "}
          <strong className="text-text">TANPA SURAT</strong> dan tidak muncul di sini, tetapi tetap
          dapat diproses dari Dashboard.
        </p>
      </div>

      {/* ================= KPI ================= */}
      <section aria-label="Ringkasan surat masuk" className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const active = quick === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => handleQuick(card.key)}
              aria-pressed={active}
              className="kpi-card hard-sm flex flex-col text-left transition-colors"
              style={
                {
                  "--kpi-tone": card.tone,
                  borderColor: active ? "var(--accent)" : undefined,
                } as CSSProperties
              }
            >
              <span className="flex items-start justify-between gap-2">
                <span className="eyebrow flex items-center gap-1.5 text-[0.58rem] leading-snug">
                  <Icon
                    size={15}
                    aria-hidden
                    className="shrink-0"
                    style={{ color: card.tone }}
                  />
                  {card.label}
                </span>
                {active ? <span className="badge badge--blue shrink-0">Aktif</span> : null}
              </span>
              <span className="kpi-card__value mt-2.5 block">{card.value}</span>
              <span className="mt-2 block text-[0.72rem] leading-snug text-muted">{card.hint}</span>
            </button>
          );
        })}
      </section>

      {/* ================= DAFTAR SURAT ================= */}
      <section className="panel hard-sm" aria-labelledby="daftar-surat-title">
        <div className="flex flex-col gap-3 border-b-2 border-frame p-3 sm:p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2
                id="daftar-surat-title"
                className="display text-2xl leading-none text-text sm:text-[1.75rem]"
              >
                Daftar surat masuk
              </h2>
              <p className="mt-1.5 text-xs text-muted" aria-live="polite">
                Menampilkan <strong className="text-text">{filtered.length}</strong> dari{" "}
                {allRows.length} berkas
                {quick !== "ALL" ? (
                  <>
                    {" "}
                    · status berkas: <strong className="text-text">{QUICK_META[quick]}</strong>
                  </>
                ) : null}
              </p>
            </div>
            {hasFilter ? (
              <button type="button" className="btn btn-sm" onClick={resetFilters}>
                <X size={14} aria-hidden />
                Reset filter
              </button>
            ) : null}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
            <label className="block sm:col-span-2 xl:col-span-1">
              <span className="field-label">Cari surat masuk</span>
              <span className="relative block">
                <Search
                  size={16}
                  aria-hidden
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  type="search"
                  className="field pl-9"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Kode tiket, pemohon, instansi, nama berkas…"
                  maxLength={120}
                />
              </span>
            </label>
            <label className="block">
              <span className="field-label">Jenis surat</span>
              <select
                className="field"
                value={jenisSurat}
                onChange={(event) => setJenisSurat(event.target.value as JenisFilter)}
              >
                <option value="ALL">Semua jenis surat</option>
                {JENIS_SURAT_MASUK_LIST.map((option) => (
                  <option key={option} value={option}>
                    {JENIS_SURAT_MASUK_LABEL[option]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="field-label">Status surat</span>
              <select
                className="field"
                value={statusSurat}
                onChange={(event) => setStatusSurat(event.target.value as StatusSurat | "ALL")}
              >
                <option value="ALL">Semua status surat</option>
                {STATUS_SURAT_LIST.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_SURAT_META[status].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="field-label">Jenis berkas</span>
              <select
                className="field"
                value={jenisBerkas}
                onChange={(event) =>
                  setJenisBerkas(event.target.value as JenisBerkasFilter)
                }
              >
                <option value="ALL">Semua jenis berkas</option>
                <option value="SURAT_MASUK">{TIPE_DOKUMEN_LABEL.SURAT_MASUK}</option>
                <option value="FOTO_ISI_SURAT">{TIPE_DOKUMEN_LABEL.FOTO_ISI_SURAT}</option>
              </select>
            </label>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center border-2 border-frame bg-surface-alt">
              <Inbox size={26} aria-hidden className="text-accent" />
            </span>
            <div>
              <p className="display text-2xl leading-none text-text">Tidak ada surat masuk</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                {hasFilter
                  ? "Tidak ada berkas surat yang cocok dengan filter saat ini. Longgarkan filter atau reset pencarian."
                  : "Belum ada surat atau foto isi surat yang diunggah. Surat baru dari pengajuan peminjaman (atau penyewaan yang melampirkan surat) akan muncul di sini."}
              </p>
            </div>
            {hasFilter ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={resetFilters}>
                Reset filter
              </button>
            ) : null}
          </div>
        ) : (
          <>
            {/* ===== TABEL DESKTOP ===== */}
            <div className="hidden lg:block">
              <div className="overflow-x-auto">
                <table className="admin-table letters-table">
                  <thead>
                    <tr>
                      <th>Berkas surat</th>
                      <th>Pemohon &amp; tiket</th>
                      <th>Barang</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(({ key, loan, doc }) => {
                      const statusMeta = DOC_STATUS_META[doc.statusVerifikasi];
                      const url = `/api/media/docs/${doc.id}`;
                      return (
                        <tr key={key}>
                          <td>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <ToneBadge tone="blue">
                                {TIPE_DOKUMEN_LABEL[doc.tipeDokumen]}
                              </ToneBadge>
                              {doc.jenisSurat ? (
                                <ToneBadge tone={JENIS_SURAT_MASUK_TONE[doc.jenisSurat]}>
                                  {JENIS_SURAT_MASUK_LABEL[doc.jenisSurat]}
                                </ToneBadge>
                              ) : null}
                            </div>
                            <div className="mt-1 flex max-w-[200px] items-center gap-1.5">
                              {doc.mimeType.startsWith("image/") ? (
                                <ImageIcon size={13} aria-hidden className="shrink-0 text-muted" />
                              ) : (
                                <FileText size={13} aria-hidden className="shrink-0 text-muted" />
                              )}
                              <span
                                className="truncate text-xs font-bold text-text"
                                title={doc.originalName}
                              >
                                {doc.originalName}
                              </span>
                            </div>
                            <div className="mt-0.5 font-mono text-[0.64rem] text-muted">
                              {doc.sizeBytes ? `${fileSizeLabel(doc.sizeBytes)} · ` : ""}
                              {formatDateTime(doc.uploadedAt)}
                            </div>
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => setSelectedLoanId(loan.id)}
                              className="inline-flex min-h-11 items-center font-mono text-xs font-bold text-accent hover:underline"
                              aria-label={`Buka detail transaksi ${loan.kodeTiket}`}
                            >
                              {loan.kodeTiket}
                            </button>
                            <div className="mt-0.5 max-w-[170px] truncate text-sm font-extrabold text-text">
                              {loan.namaPemohon}
                            </div>
                            <div className="mt-0.5 max-w-[170px] truncate text-[0.7rem] text-muted">
                              {loan.instansiDivisi || "—"} · {JENIS_LOAN_LABEL[loan.jenis]}
                            </div>
                          </td>
                          <td>
                            <div className="max-w-[180px] truncate text-xs font-semibold text-text">
                              {itemsSummary(loan)}
                            </div>
                            <div className="mt-0.5 font-mono text-[0.64rem] text-muted">
                              {loan.items.length} jenis · {unitsOf(loan)} unit
                            </div>
                            <div className="mt-0.5 font-mono text-[0.62rem] text-muted">
                              {formatDateRangeID(loan.tglMulai, loan.tglSelesai)}
                            </div>
                          </td>
                          <td>
                            <div className="flex flex-col items-start gap-1">
                              <ToneBadge tone={statusMeta.tone}>{statusMeta.label}</ToneBadge>
                              <SuratBadge status={loan.statusSurat} short />
                            </div>
                          </td>
                          <td>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => setSelectedLoanId(loan.id)}
                              >
                                <Eye size={14} aria-hidden />
                                Lacak
                              </button>
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-sm"
                                aria-label={`Buka berkas ${doc.originalName}`}
                              >
                                <ExternalLink size={14} aria-hidden />
                                Buka
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ===== KARTU MOBILE ===== */}
            <ul className="flex flex-col gap-2.5 p-3 lg:hidden">
              {filtered.map(({ key, loan, doc }) => {
                const statusMeta = DOC_STATUS_META[doc.statusVerifikasi];
                const url = `/api/media/docs/${doc.id}`;
                return (
                  <li key={key} className="panel-soft p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ToneBadge tone="blue">
                            {TIPE_DOKUMEN_LABEL[doc.tipeDokumen]}
                          </ToneBadge>
                          {doc.jenisSurat ? (
                            <ToneBadge tone={JENIS_SURAT_MASUK_TONE[doc.jenisSurat]}>
                              {JENIS_SURAT_MASUK_LABEL[doc.jenisSurat]}
                            </ToneBadge>
                          ) : null}
                        </div>
                        <p className="mt-1.5 break-all text-sm font-extrabold leading-snug text-text">
                          {doc.originalName}
                        </p>
                        <p className="mt-0.5 font-mono text-[0.64rem] text-muted">
                          {doc.sizeBytes ? `${fileSizeLabel(doc.sizeBytes)} · ` : ""}
                          {formatDateTime(doc.uploadedAt)}
                        </p>
                      </div>
                      <ToneBadge tone={statusMeta.tone} className="shrink-0">
                        {statusMeta.label}
                      </ToneBadge>
                    </div>

                    <div className="mt-2.5 border-t-2 border-dashed border-border pt-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedLoanId(loan.id)}
                        className="min-w-0 text-left"
                        aria-label={`Buka detail transaksi ${loan.kodeTiket}`}
                      >
                        <span className="block font-mono text-xs font-bold text-accent">
                          {loan.kodeTiket}
                        </span>
                        <span className="mt-0.5 block break-words text-sm font-extrabold leading-snug text-text">
                          {loan.namaPemohon}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted">
                          {loan.instansiDivisi || "—"} · {JENIS_LOAN_LABEL[loan.jenis]}
                        </span>
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <SuratBadge status={loan.statusSurat} short />
                      <ToneBadge tone="neutral">
                        {loan.items.length} jenis · {unitsOf(loan)} unit
                      </ToneBadge>
                    </div>
                    <p className="mt-2 line-clamp-2 text-[0.72rem] leading-relaxed text-muted">
                      {itemsSummary(loan)}
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => setSelectedLoanId(loan.id)}
                      >
                        <Eye size={15} aria-hidden />
                        Lacak
                      </button>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn"
                        aria-label={`Buka berkas ${doc.originalName}`}
                      >
                        <ExternalLink size={15} aria-hidden />
                        Buka
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      {selectedLoan ? (
        <LoanDetailDrawer
          key={selectedLoan.id}
          loan={selectedLoan}
          onClose={handleCloseDrawer}
          onChanged={handleChanged}
        />
      ) : null}

      <AdminToast toast={toast} onClose={closeToast} />
    </div>
  );
}
