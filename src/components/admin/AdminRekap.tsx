"use client";

import { useCallback, useMemo, useState, type MouseEvent } from "react";
import {
  AlertTriangle,
  CalendarRange,
  Download,
  FileSpreadsheet,
  Inbox,
  X,
} from "lucide-react";
import { BarangBadge, SuratBadge, ToneBadge } from "@/components/admin/StatusBadge";
import {
  JENIS_LOAN_LABEL,
  METODE_PEMBAYARAN_META,
  STATUS_BARANG_LIST,
  STATUS_BARANG_META,
  STATUS_PEMBAYARAN_META,
  type StatusBarang,
} from "@/lib/constants";
import type { LoanDTO } from "@/lib/types";
import {
  cn,
  daysInclusive,
  estimatedCost,
  formatDateOnlyFromMs,
  formatDateRangeID,
  formatRupiah,
  isValidISODate,
  todayISO,
} from "@/lib/utils";

type StatusFilter = StatusBarang | "ALL";

function currentMonthRange(today: string): { start: string; end: string } {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: `${today.slice(0, 7)}-01`,
    end: `${today.slice(0, 7)}-${String(lastDay).padStart(2, "0")}`,
  };
}

function unitsOf(loan: LoanDTO): number {
  return loan.items.reduce((total, line) => total + line.qty, 0);
}

function loanCost(loan: LoanDTO): number {
  if (loan.jenis !== "PENYEWAAN") return 0;
  if (loan.payment) return loan.payment.jumlah;
  return estimatedCost(loan.jenis, daysInclusive(loan.tglMulai, loan.tglSelesai), loan.items);
}

function itemsSummary(loan: LoanDTO): string {
  if (loan.items.length === 0) return "—";
  return loan.items.map((line) => `${line.qty}x ${line.nama}`).join(", ");
}

export function AdminRekap({ loans }: { loans: LoanDTO[] }) {
  const today = todayISO();
  const monthRange = currentMonthRange(today);

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [statusBarang, setStatusBarang] = useState<StatusFilter>("ALL");

  const rangeInvalid = Boolean(from && to && to < from);

  const hasFilter = from !== "" || to !== "" || statusBarang !== "ALL";
  const isMonthPreset = from === monthRange.start && to === monthRange.end;

  const filtered = useMemo(() => {
    if (rangeInvalid) return [];
    return loans.filter((loan) => {
      if (from && loan.tglMulai < from) return false;
      if (to && loan.tglMulai > to) return false;
      if (statusBarang !== "ALL" && loan.statusBarang !== statusBarang) return false;
      return true;
    });
  }, [loans, from, to, statusBarang, rangeInvalid]);

  const summary = useMemo(() => {
    let units = 0;
    let cost = 0;
    let selesai = 0;
    let paid = 0;
    let lunas = 0;
    for (const loan of filtered) {
      units += unitsOf(loan);
      cost += loanCost(loan);
      if (loan.statusBarang === "SELESAI_DIKEMBALIKAN") selesai += 1;
      if (loan.payment?.status === "LUNAS") {
        paid += loan.payment.jumlah;
        lunas += 1;
      }
    }
    return { transaksi: filtered.length, units, cost, selesai, paid, lunas };
  }, [filtered]);

  const exportParams = new URLSearchParams();
  if (from && isValidISODate(from)) exportParams.set("from", from);
  if (to && isValidISODate(to)) exportParams.set("to", to);
  if (statusBarang !== "ALL") exportParams.set("status", statusBarang);
  const exportHref = `/api/admin/export/loans${
    exportParams.toString() ? `?${exportParams.toString()}` : ""
  }`;

  const resetFilters = useCallback(() => {
    setFrom("");
    setTo("");
    setStatusBarang("ALL");
  }, []);

  const handleExportClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      if (rangeInvalid) event.preventDefault();
    },
    [rangeInvalid],
  );

  const statCards = [
    {
      label: "Transaksi",
      value: String(summary.transaksi),
      hint: `${summary.selesai} di antaranya selesai diarsipkan.`,
      tone: "var(--tone-blue)",
      compact: false,
    },
    {
      label: "Unit barang",
      value: String(summary.units),
      hint: "Total qty seluruh barang yang tercatat.",
      tone: "var(--tone-cyan)",
      compact: false,
    },
    {
      label: "Tagihan sewa",
      value: formatRupiah(summary.cost),
      hint: "Total tagihan penyewaan; tarif × qty × hari inklusif.",
      tone: "var(--tone-amber)",
      compact: true,
    },
    {
      label: "Sudah lunas",
      value: formatRupiah(summary.paid),
      hint: `${summary.lunas} transaksi penyewaan sudah dibayar LUNAS.`,
      tone: "var(--tone-green)",
      compact: true,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* ================= HEADER ================= */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="eyebrow">Arsip &amp; laporan</div>
          <h1 className="display mt-1.5 text-4xl leading-none text-text sm:text-5xl">
            Rekap &amp; CSV<span className="text-accent">.</span>
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted">
            Saring transaksi berdasarkan tanggal mulai dan status barang, lalu unduh rekapnya
            sebagai CSV untuk arsip LPJ Departemen Rumah Tangga.
          </p>
        </div>
        <a
          href={exportHref}
          download
          onClick={handleExportClick}
          aria-disabled={rangeInvalid || undefined}
          tabIndex={rangeInvalid ? -1 : undefined}
          title={
            rangeInvalid
              ? "Perbaiki rentang tanggal terlebih dahulu"
              : "Unduh rekap sesuai filter aktif"
          }
          className="btn btn-primary shrink-0 self-start sm:self-auto"
        >
          <Download size={16} aria-hidden />
          Unduh CSV
        </a>
      </header>

      {/* ================= FILTER ================= */}
      <section className="panel hard-sm p-3 sm:p-4" aria-labelledby="filter-rekap-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="filter-rekap-title"
            className="eyebrow flex items-center gap-1.5 text-[0.62rem]"
          >
            <CalendarRange size={14} aria-hidden className="text-accent" />
            Filter rekap
          </h2>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Preset rentang tanggal">
            <button
              type="button"
              className="filter-pill"
              data-active={!from && !to}
              aria-pressed={!from && !to}
              onClick={() => {
                setFrom("");
                setTo("");
              }}
            >
              Semua tanggal
            </button>
            <button
              type="button"
              className="filter-pill"
              data-active={isMonthPreset}
              aria-pressed={isMonthPreset}
              onClick={() => {
                setFrom(monthRange.start);
                setTo(monthRange.end);
              }}
            >
              Bulan ini
            </button>
            {hasFilter ? (
              <button type="button" className="btn btn-sm" onClick={resetFilters}>
                <X size={14} aria-hidden />
                Reset
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)]">
          <label className="block">
            <span className="field-label">Tanggal mulai dari</span>
            <input
              type="date"
              className="field"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              max={to || undefined}
            />
          </label>
          <label className="block">
            <span className="field-label">Tanggal mulai sampai</span>
            <input
              type="date"
              className="field"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              min={from || undefined}
              aria-invalid={rangeInvalid || undefined}
            />
          </label>
          <label className="block">
            <span className="field-label">Status barang</span>
            <select
              className="field"
              value={statusBarang}
              onChange={(event) => setStatusBarang(event.target.value as StatusFilter)}
            >
              <option value="ALL">Semua status barang</option>
              {STATUS_BARANG_LIST.map((status) => (
                <option key={status} value={status}>
                  {STATUS_BARANG_META[status].label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="field-hint mt-2.5">
          Rentang tanggal memfilter berdasarkan <strong>tanggal mulai</strong> pengajuan (sama
          dengan aturan ekspor CSV).
        </p>

        {rangeInvalid ? (
          <div className="alert alert--error mt-3" role="alert">
            <AlertTriangle size={17} aria-hidden className="mt-0.5 shrink-0" />
            <span>
              Tanggal akhir tidak boleh sebelum tanggal awal. Perbaiki rentang tanggal untuk
              melihat rekap dan mengunduh CSV.
            </span>
          </div>
        ) : null}
      </section>

      {/* ================= RINGKASAN ================= */}
      <section
        aria-label="Ringkasan rekap"
        className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4"
      >
        {statCards.map((card) => (
          <div
            key={card.label}
            className="kpi-card hard-sm"
            style={{ ["--kpi-tone" as string]: card.tone }}
          >
            <div className="eyebrow text-[0.58rem] leading-snug">{card.label}</div>
            <div
              className={cn(
                "kpi-card__value mt-2.5 block",
                card.compact && "text-[clamp(1.5rem,3vw,2.2rem)]",
              )}
            >
              {card.value}
            </div>
            <div className="mt-2 text-[0.72rem] leading-snug text-muted">{card.hint}</div>
          </div>
        ))}
      </section>

      {/* ================= TABEL REKAP ================= */}
      <section className="panel hard-sm" aria-labelledby="tabel-rekap-title">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b-2 border-frame p-3 sm:p-4">
          <div>
            <h2
              id="tabel-rekap-title"
              className="display text-2xl leading-none text-text sm:text-[1.75rem]"
            >
              Rekap transaksi
            </h2>
            <p className="mt-1.5 text-xs text-muted" aria-live="polite">
              {rangeInvalid ? (
                "Rentang tanggal tidak valid."
              ) : (
                <>
                  Menampilkan <strong className="text-text">{filtered.length}</strong> dari{" "}
                  {loans.length} transaksi
                  {from || to ? (
                    <>
                      {" "}
                      · periode{" "}
                      <strong className="text-text">
                        {from ? formatDateRangeID(from, to || from) : `s.d. ${formatDateRangeID(to, to)}`}
                      </strong>
                    </>
                  ) : null}
                </>
              )}
            </p>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center border-2 border-frame bg-surface-alt">
              <Inbox size={26} aria-hidden className="text-accent" />
            </span>
            <div>
              <p className="display text-2xl leading-none text-text">
                {rangeInvalid ? "Rentang tidak valid" : "Tidak ada transaksi"}
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                {rangeInvalid
                  ? "Tanggal akhir lebih awal daripada tanggal awal. Koreksi filter untuk melanjutkan."
                  : hasFilter
                    ? "Tidak ada transaksi yang cocok dengan filter rekap. Longgarkan filter atau pilih preset lain."
                    : "Belum ada transaksi yang tercatat di arsip."}
              </p>
            </div>
            {hasFilter && !rangeInvalid ? (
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
                      <th>Jenis</th>
                      <th>Status surat</th>
                      <th>Status barang</th>
                      <th>Biaya sewa</th>
                      <th>Pembayaran</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((loan) => {
                      const cost = loanCost(loan);
                      return (
                        <tr key={loan.id}>
                          <td>
                            <div className="font-mono text-xs font-bold text-accent">
                              {loan.kodeTiket}
                            </div>
                            <div className="mt-0.5 max-w-[190px] truncate text-sm font-extrabold text-text">
                              {loan.namaPemohon}
                            </div>
                            <div className="mt-0.5 max-w-[190px] truncate text-[0.7rem] text-muted">
                              {loan.instansiDivisi || "—"}
                            </div>
                          </td>
                          <td>
                            <div className="max-w-[220px] truncate text-xs font-semibold text-text">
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
                              {daysInclusive(loan.tglMulai, loan.tglSelesai)} hari
                            </div>
                          </td>
                          <td>
                            <span className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.03em] text-text">
                              {JENIS_LOAN_LABEL[loan.jenis]}
                            </span>
                          </td>
                          <td>
                            <SuratBadge status={loan.statusSurat} short />
                          </td>
                          <td>
                            <BarangBadge status={loan.statusBarang} short />
                          </td>
                          <td className="whitespace-nowrap font-mono text-xs font-bold text-text">
                            {loan.jenis === "PENYEWAAN" ? formatRupiah(cost) : "—"}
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
                                  {loan.payment.metode
                                    ? METODE_PEMBAYARAN_META[loan.payment.metode].short
                                    : "metode —"}
                                  {loan.payment.dibayarPada
                                    ? ` · ${formatDateOnlyFromMs(loan.payment.dibayarPada)}`
                                    : ""}
                                </div>
                              </>
                            ) : (
                              <span className="font-mono text-[0.64rem] text-muted">—</span>
                            )}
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
              {filtered.map((loan) => (
                <li key={loan.id} className="panel-soft p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-bold text-accent">
                        {loan.kodeTiket}
                      </div>
                      <p className="mt-0.5 break-words text-sm font-extrabold leading-snug text-text">
                        {loan.namaPemohon}
                      </p>
                      {loan.instansiDivisi ? (
                        <p className="mt-0.5 truncate text-xs text-muted">{loan.instansiDivisi}</p>
                      ) : null}
                    </div>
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
                      <dd className="font-mono text-[0.62rem] text-muted">
                        {daysInclusive(loan.tglMulai, loan.tglSelesai)} hari
                      </dd>
                    </div>
                    <div>
                      <dt className="eyebrow text-[0.54rem]">Biaya sewa</dt>
                      <dd className="mt-0.5 font-mono font-bold text-text">
                        {loan.jenis === "PENYEWAAN" ? formatRupiah(loanCost(loan)) : "—"}
                      </dd>
                      <dd className="font-mono text-[0.62rem] text-muted">
                        {loan.payment
                          ? loan.payment.metode
                            ? METODE_PEMBAYARAN_META[loan.payment.metode].label
                            : "Metode belum dipilih"
                          : `${unitsOf(loan)} unit`}
                      </dd>
                    </div>
                  </dl>

                  <p className="mt-2 line-clamp-2 text-[0.72rem] leading-relaxed text-muted">
                    {itemsSummary(loan)}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="flex items-start gap-2 border-t-2 border-border bg-surface-alt px-3 py-2.5 text-[0.7rem] leading-relaxed text-muted sm:px-4">
          <FileSpreadsheet size={15} aria-hidden className="mt-0.5 shrink-0 text-accent" />
          <p>
            CSV memakai pemisah titik koma (<span className="font-mono">;</span>) dan BOM UTF-8
            agar rapi dibuka di Excel berbahasa Indonesia. Isi kolom mengikuti filter aktif:
            kode tiket, jenis, pemohon, kontak, jadwal, durasi, status surat &amp; barang, daftar
            barang, kondisi keluar/masuk, estimasi biaya, jumlah tagihan, metode &amp; status
            pembayaran, tanggal dibayar, catatan admin, dan waktu proses.
          </p>
        </div>
      </section>
    </div>
  );
}
