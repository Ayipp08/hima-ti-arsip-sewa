"use client";

import { useCallback, useMemo, useState, useTransition, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlarmClock,
  Archive,
  Clock,
  ClipboardCheck,
  Eye,
  Inbox,
  PackageCheck,
  PackageOpen,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
  type LucideIcon,
} from "lucide-react";
import { AdminToast, type ToastMessage } from "@/components/admin/AdminToast";
import { LoanDetailDrawer } from "@/components/admin/LoanDetailDrawer";
import { BarangBadge, SuratBadge, ToneBadge } from "@/components/admin/StatusBadge";
import {
  JENIS_LOAN_LABEL,
  LOCKING_STATUS_BARANG,
  METODE_PEMBAYARAN_META,
  STATUS_BARANG_LIST,
  STATUS_BARANG_META,
  STATUS_PEMBAYARAN_LIST,
  STATUS_PEMBAYARAN_META,
  STATUS_SURAT_LIST,
  STATUS_SURAT_META,
  type StatusBarang,
  type StatusPembayaran,
  type StatusSurat,
} from "@/lib/constants";
import type { LoanDTO } from "@/lib/types";
import {
  cn,
  daysInclusive,
  formatDateLongID,
  formatDateRangeID,
  formatRupiah,
  todayISO,
} from "@/lib/utils";

type QuickFilter = "ALL" | "PERLU_DICEK" | "KELUAR" | "JATUH_TEMPO" | "SELESAI";
type StatusFilter<T extends string> = T | "ALL";

const QUICK_LABEL: Record<QuickFilter, string> = {
  ALL: "Semua transaksi",
  PERLU_DICEK: "Surat perlu dicek",
  KELUAR: "Barang sedang keluar",
  JATUH_TEMPO: "Jatuh tempo hari ini",
  SELESAI: "Selesai diarsipkan",
};

interface PrimaryAction {
  label: string;
  tone: "primary" | "neutral" | "danger";
  icon: LucideIcon;
}

function isPerluDicek(loan: LoanDTO): boolean {
  return (
    loan.statusBarang === "DRAFT_PENGAJUAN" &&
    (loan.statusSurat === "MENUNGGU_VERIFIKASI" || loan.statusSurat === "BELUM_ADA_SURAT")
  );
}

function isSedangKeluar(loan: LoanDTO): boolean {
  return loan.statusBarang === "SEDANG_DIPINJAM" || loan.statusBarang === "TERLAMBAT";
}

function isJatuhTempo(loan: LoanDTO, today: string): boolean {
  return (
    loan.tglSelesai === today &&
    (LOCKING_STATUS_BARANG as readonly string[]).includes(loan.statusBarang)
  );
}

function unitsOf(loan: LoanDTO): number {
  return loan.items.reduce((total, line) => total + line.qty, 0);
}

function itemsSummary(loan: LoanDTO): string {
  if (loan.items.length === 0) return "—";
  return loan.items
    .map((line) => `${line.qty}x ${line.nama}`)
    .join(", ");
}

function primaryAction(loan: LoanDTO): PrimaryAction {
  switch (loan.statusBarang) {
    case "DRAFT_PENGAJUAN":
      if (loan.statusSurat === "PERLU_REVISI") {
        return { label: "Tunggu Revisi", tone: "neutral", icon: Clock };
      }
      if (loan.statusSurat === "DITOLAK") {
        return { label: "Lihat Detail", tone: "neutral", icon: Eye };
      }
      return { label: "Verifikasi", tone: "primary", icon: ClipboardCheck };
    case "DISETUJUI_MENUNGGU_AMBIL":
      return { label: "Catat Keluar", tone: "primary", icon: PackageCheck };
    case "SEDANG_DIPINJAM":
    case "TERLAMBAT":
    case "MENUNGGU_KONFIRMASI_BALIK":
      return { label: "Catat Kembali", tone: "primary", icon: RotateCcw };
    case "BERMASALAH":
      return { label: "Selesaikan", tone: "danger", icon: ShieldAlert };
    case "SELESAI_DIKEMBALIKAN":
    default:
      return { label: "Lihat Arsip", tone: "neutral", icon: Archive };
  }
}

function actionButtonClass(tone: PrimaryAction["tone"], extra?: string): string {
  return cn(
    "btn",
    tone === "primary" && "btn-primary",
    tone === "danger" && "btn-danger",
    extra,
  );
}

export function AdminDashboard({ loans }: { loans: LoanDTO[] }) {
  const router = useRouter();
  const today = todayISO();

  const [quick, setQuick] = useState<QuickFilter>("ALL");
  const [statusSurat, setStatusSurat] = useState<StatusFilter<StatusSurat>>("ALL");
  const [statusBarang, setStatusBarang] = useState<StatusFilter<StatusBarang>>("ALL");
  const [statusBayar, setStatusBayar] = useState<StatusFilter<StatusPembayaran>>("ALL");
  const [search, setSearch] = useState("");
  const [selectedLoanId, setSelectedLoanId] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isRefreshing, startRefresh] = useTransition();

  const counts = useMemo(() => {
    let perluDicek = 0;
    let keluar = 0;
    let jatuhTempo = 0;
    let selesai = 0;
    for (const loan of loans) {
      if (isPerluDicek(loan)) perluDicek += 1;
      if (isSedangKeluar(loan)) keluar += 1;
      if (isJatuhTempo(loan, today)) jatuhTempo += 1;
      if (loan.statusBarang === "SELESAI_DIKEMBALIKAN") selesai += 1;
    }
    return { perluDicek, keluar, jatuhTempo, selesai };
  }, [loans, today]);

  const kpiCards: Array<{
    key: Exclude<QuickFilter, "ALL">;
    label: string;
    hint: string;
    value: number;
    tone: string;
    icon: LucideIcon;
  }> = [
    {
      key: "PERLU_DICEK",
      label: "Perlu Dicek Admin",
      hint: "Pengajuan draft yang suratnya menunggu verifikasi atau penyewaan tanpa surat.",
      value: counts.perluDicek,
      tone: "var(--tone-amber)",
      icon: ClipboardCheck,
    },
    {
      key: "KELUAR",
      label: "Barang Sedang Keluar",
      hint: "Transaksi berstatus sedang dipinjam atau terlambat.",
      value: counts.keluar,
      tone: "var(--tone-blue)",
      icon: PackageOpen,
    },
    {
      key: "JATUH_TEMPO",
      label: "Jatuh Tempo Hari Ini",
      hint: "Barang dengan tanggal selesai hari ini dan belum kembali.",
      value: counts.jatuhTempo,
      tone: "var(--tone-red)",
      icon: AlarmClock,
    },
    {
      key: "SELESAI",
      label: "Selesai Diarsipkan",
      hint: "Transaksi yang sudah dikembalikan lengkap dan masuk arsip.",
      value: counts.selesai,
      tone: "var(--tone-green)",
      icon: Archive,
    },
  ];

  const hasFilter =
    quick !== "ALL" ||
    statusSurat !== "ALL" ||
    statusBarang !== "ALL" ||
    statusBayar !== "ALL" ||
    search.trim() !== "";

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return loans.filter((loan) => {
      if (quick === "PERLU_DICEK" && !isPerluDicek(loan)) return false;
      if (quick === "KELUAR" && !isSedangKeluar(loan)) return false;
      if (quick === "JATUH_TEMPO" && !isJatuhTempo(loan, today)) return false;
      if (quick === "SELESAI" && loan.statusBarang !== "SELESAI_DIKEMBALIKAN") return false;
      if (statusSurat !== "ALL" && loan.statusSurat !== statusSurat) return false;
      if (statusBarang !== "ALL" && loan.statusBarang !== statusBarang) return false;
      if (statusBayar !== "ALL" && loan.payment?.status !== statusBayar) return false;
      if (query) {
        const haystack = [
          loan.kodeTiket,
          loan.namaPemohon,
          loan.instansiDivisi,
          loan.kontakWa,
          ...loan.items.map((line) => `${line.kode} ${line.nama}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [loans, quick, statusSurat, statusBarang, statusBayar, search, today]);

  const resetFilters = useCallback(() => {
    setQuick("ALL");
    setStatusSurat("ALL");
    setStatusBarang("ALL");
    setStatusBayar("ALL");
    setSearch("");
  }, []);

  const handleQuick = useCallback((next: Exclude<QuickFilter, "ALL">) => {
    setQuick((previous) => (previous === next ? "ALL" : next));
    setStatusSurat("ALL");
    setStatusBarang("ALL");
    setStatusBayar("ALL");
    setSearch("");
  }, []);

  const handleChanged = useCallback(
    (message: string) => {
      setToast({ tone: "success", text: message });
      router.refresh();
    },
    [router],
  );

  const handleCloseDrawer = useCallback(() => setSelectedLoanId(null), []);
  const closeToast = useCallback(() => setToast(null), []);
  const handleRefresh = useCallback(() => {
    startRefresh(() => router.refresh());
  }, [router]);

  const selectedLoan = selectedLoanId
    ? loans.find((loan) => loan.id === selectedLoanId) ?? null
    : null;

  return (
    <div className="flex flex-col gap-5">
      {/* ================= HEADER ================= */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="eyebrow">Panel operasional · {formatDateLongID(today)}</div>
          <h1 className="display mt-1.5 text-4xl leading-none text-text sm:text-5xl">
            Dashboard<span className="text-accent">.</span>
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted">
            Pantau surat masuk, barang yang sedang keluar, dan transaksi yang perlu ditindaklanjuti.
            Klik kartu ringkasan untuk memfilter daftar transaksi di bawah.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link href="/admin/surat" className="btn btn-primary shrink-0">
            <Inbox size={15} aria-hidden />
            Surat Masuk
          </Link>
          <button
            type="button"
            className="btn shrink-0"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw size={15} aria-hidden className={isRefreshing ? "animate-spin" : undefined} />
            {isRefreshing ? "Memuat…" : "Muat ulang"}
          </button>
        </div>
      </header>

      {/* ================= KPI ================= */}
      <section aria-label="Ringkasan transaksi" className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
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

      {/* ================= DAFTAR TRANSAKSI ================= */}
      <section className="panel hard-sm" aria-labelledby="daftar-transaksi-title">
        <div className="flex flex-col gap-3 border-b-2 border-frame p-3 sm:p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="daftar-transaksi-title" className="display text-2xl leading-none text-text sm:text-[1.75rem]">
                Daftar transaksi
              </h2>
              <p className="mt-1.5 text-xs text-muted" aria-live="polite">
                Menampilkan <strong className="text-text">{filtered.length}</strong> dari{" "}
                {loans.length} transaksi
                {quick !== "ALL" ? (
                  <>
                    {" "}
                    · filter: <strong className="text-text">{QUICK_LABEL[quick]}</strong>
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

          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))]">
            <label className="block sm:col-span-2 xl:col-span-1">
              <span className="field-label">Cari transaksi</span>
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
                  placeholder="Kode tiket, nama pemohon, WA, atau barang…"
                  maxLength={120}
                />
              </span>
            </label>
            <label className="block">
              <span className="field-label">Status surat</span>
              <select
                className="field"
                value={statusSurat}
                onChange={(event) =>
                  setStatusSurat(event.target.value as StatusFilter<StatusSurat>)
                }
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
              <span className="field-label">Status barang</span>
              <select
                className="field"
                value={statusBarang}
                onChange={(event) =>
                  setStatusBarang(event.target.value as StatusFilter<StatusBarang>)
                }
              >
                <option value="ALL">Semua status barang</option>
                {STATUS_BARANG_LIST.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_BARANG_META[status].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="field-label">Status pembayaran</span>
              <select
                className="field"
                value={statusBayar}
                onChange={(event) =>
                  setStatusBayar(event.target.value as StatusFilter<StatusPembayaran>)
                }
              >
                <option value="ALL">Semua status pembayaran</option>
                {STATUS_PEMBAYARAN_LIST.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_PEMBAYARAN_META[status].label}
                  </option>
                ))}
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
              <p className="display text-2xl leading-none text-text">Tidak ada transaksi</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                {hasFilter
                  ? "Tidak ada transaksi yang cocok dengan filter saat ini. Longgarkan filter atau reset pencarian."
                  : "Belum ada pengajuan yang masuk. Transaksi baru akan otomatis muncul di sini."}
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
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Tiket &amp; pemohon</th>
                      <th>Barang</th>
                      <th>Jadwal</th>
                      <th>Status surat</th>
                      <th>Status barang</th>
                      <th>Status pembayaran</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((loan) => {
                      const action = primaryAction(loan);
                      const ActionIcon = action.icon;
                      const days = daysInclusive(loan.tglMulai, loan.tglSelesai);
                      return (
                        <tr key={loan.id}>
                          <td>
                            <button
                              type="button"
                              onClick={() => setSelectedLoanId(loan.id)}
                              className="font-mono text-xs font-bold text-accent hover:underline"
                              aria-label={`Buka detail transaksi ${loan.kodeTiket}`}
                            >
                              {loan.kodeTiket}
                            </button>
                            <div className="mt-0.5 max-w-[200px] truncate text-sm font-extrabold text-text">
                              {loan.namaPemohon}
                            </div>
                            <div className="mt-0.5 max-w-[200px] truncate text-[0.7rem] text-muted">
                              {loan.instansiDivisi || "—"} · {JENIS_LOAN_LABEL[loan.jenis]}
                            </div>
                          </td>
                          <td>
                            <div className="max-w-[240px] truncate text-xs font-semibold text-text">
                              {itemsSummary(loan)}
                            </div>
                            <div className="mt-0.5 font-mono text-[0.64rem] text-muted">
                              {loan.items.length} jenis · {unitsOf(loan)} unit
                            </div>
                          </td>
                          <td className="whitespace-nowrap">
                            <div className="text-xs font-bold text-text">
                              {formatDateRangeID(loan.tglMulai, loan.tglSelesai)}
                            </div>
                            <div className="mt-0.5 font-mono text-[0.64rem] text-muted">
                              {days} hari
                            </div>
                          </td>
                          <td>
                            <SuratBadge status={loan.statusSurat} short />
                          </td>
                          <td>
                            <BarangBadge status={loan.statusBarang} short />
                          </td>
                          <td>
                            {loan.payment ? (
                              <>
                                <ToneBadge
                                  tone={STATUS_PEMBAYARAN_META[loan.payment.status].tone}
                                  title={STATUS_PEMBAYARAN_META[loan.payment.status].description}
                                >
                                  {STATUS_PEMBAYARAN_META[loan.payment.status].short}
                                </ToneBadge>
                                <div className="mt-1 whitespace-nowrap font-mono text-[0.64rem] text-muted">
                                  {formatRupiah(loan.payment.jumlah)} ·{" "}
                                  {loan.payment.metode
                                    ? METODE_PEMBAYARAN_META[loan.payment.metode].short
                                    : "metode —"}
                                </div>
                              </>
                            ) : (
                              <span className="font-mono text-[0.64rem] text-muted">—</span>
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              className={actionButtonClass(action.tone, "btn-sm")}
                              onClick={() => setSelectedLoanId(loan.id)}
                            >
                              <ActionIcon size={14} aria-hidden />
                              {action.label}
                            </button>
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
              {filtered.map((loan) => {
                const action = primaryAction(loan);
                const ActionIcon = action.icon;
                return (
                  <li key={loan.id} className="panel-soft p-3">
                    <div className="flex items-start justify-between gap-2">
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
                        {loan.instansiDivisi ? (
                          <span className="mt-0.5 block truncate text-xs text-muted">
                            {loan.instansiDivisi}
                          </span>
                        ) : null}
                      </button>
                      <span className="shrink-0 font-mono text-[0.62rem] uppercase tracking-[0.06em] text-muted">
                        {JENIS_LOAN_LABEL[loan.jenis]}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <SuratBadge status={loan.statusSurat} short />
                      <BarangBadge status={loan.statusBarang} short />
                      {loan.payment ? (
                        <ToneBadge
                          tone={STATUS_PEMBAYARAN_META[loan.payment.status].tone}
                          title={STATUS_PEMBAYARAN_META[loan.payment.status].description}
                        >
                          {STATUS_PEMBAYARAN_META[loan.payment.status].short}
                        </ToneBadge>
                      ) : null}
                    </div>

                    <dl className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <dt className="eyebrow text-[0.54rem]">Jadwal</dt>
                        <dd className="mt-0.5 font-semibold text-text">
                          {formatDateRangeID(loan.tglMulai, loan.tglSelesai)}
                        </dd>
                      </div>
                      <div>
                        <dt className="eyebrow text-[0.54rem]">Barang</dt>
                        <dd className="mt-0.5 font-semibold text-text">
                          {loan.items.length} jenis · {unitsOf(loan)} unit
                        </dd>
                      </div>
                    </dl>

                    {loan.payment ? (
                      <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[0.7rem] text-muted">
                        <span>Biaya sewa:</span>
                        <span className="font-mono font-bold text-text">
                          {formatRupiah(loan.payment.jumlah)}
                        </span>
                        <span>
                          ·{" "}
                          {loan.payment.metode
                            ? METODE_PEMBAYARAN_META[loan.payment.metode].label
                            : "metode belum dipilih"}
                        </span>
                      </p>
                    ) : null}

                    <p className="mt-2 line-clamp-2 text-[0.72rem] leading-relaxed text-muted">
                      {itemsSummary(loan)}
                    </p>

                    <button
                      type="button"
                      className={actionButtonClass(action.tone, "mt-3 w-full")}
                      onClick={() => setSelectedLoanId(loan.id)}
                    >
                      <ActionIcon size={15} aria-hidden />
                      {action.label}
                    </button>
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
