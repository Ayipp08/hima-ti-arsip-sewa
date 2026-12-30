"use client";

import type { ReactNode } from "react";
import {
  CalendarDays,
  Clock,
  ExternalLink,
  FileText,
  History,
  Image as ImageIcon,
  Package,
  Phone,
  StickyNote,
  User,
  Wallet,
} from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { ItemCover } from "@/components/public/ItemCover";
import {
  PaymentPanel,
  PickupPanel,
  ResolvePanel,
  ReturnPanel,
  VerificationPanel,
} from "@/components/admin/LoanActionPanels";
import { BarangBadge, SuratBadge, ToneBadge } from "@/components/admin/StatusBadge";
import {
  JENIS_LOAN_LABEL,
  JENIS_SURAT_MASUK_LABEL,
  JENIS_SURAT_MASUK_TONE,
  METODE_PEMBAYARAN_META,
  STATUS_PEMBAYARAN_META,
  TIPE_DOKUMEN_LABEL,
  type Tone,
} from "@/lib/constants";
import type { LoanDTO, LoanLogDTO } from "@/lib/types";
import {
  daysInclusive,
  estimatedCost,
  fileSizeLabel,
  formatDateRangeID,
  formatDateTime,
  formatRupiah,
  formatWaDisplay,
  waLink,
} from "@/lib/utils";

interface LoanDetailDrawerProps {
  loan: LoanDTO;
  onClose: () => void;
  onChanged: (message: string) => void;
}

const TRACK_META: Record<LoanLogDTO["track"], { label: string; tone: Tone }> = {
  SURAT: { label: "Surat", tone: "cyan" },
  BARANG: { label: "Barang", tone: "blue" },
  PEMBAYARAN: { label: "Pembayaran", tone: "green" },
  SISTEM: { label: "Sistem", tone: "neutral" },
};

function SummaryCell({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof User;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="panel-soft p-2.5">
      <div className="eyebrow flex items-center gap-1.5 text-[0.56rem]">
        <Icon size={12} aria-hidden className="text-accent" />
        {label}
      </div>
      <div className="mt-1 text-sm font-bold leading-snug text-text">{children}</div>
    </div>
  );
}

/**
 * Panel detail transaksi untuk admin: ringkasan pemohon, dokumen surat,
 * barang + kondisi, panel aksi sesuai state, dan riwayat audit log.
 */
export function LoanDetailDrawer({ loan, onClose, onChanged }: LoanDetailDrawerProps) {
  const days = daysInclusive(loan.tglMulai, loan.tglSelesai);
  const cost = estimatedCost(loan.jenis, days, loan.items);
  const payment = loan.jenis === "PENYEWAAN" ? loan.payment : null;
  const paymentMeta = payment ? STATUS_PEMBAYARAN_META[payment.status] : null;
  const totalUnits = loan.items.reduce((total, line) => total + line.qty, 0);
  const logsNewestFirst = [...loan.logs].reverse();
  const waHref = waLink(
    loan.kontakWa,
    `Halo ${loan.namaPemohon}, kami dari HIMA TI POLNES terkait pengajuan ${loan.kodeTiket}.`,
  );

  const panelKey = `${loan.id}-${loan.statusBarang}-${loan.statusSurat}-${payment?.status ?? ""}-${payment?.metode ?? ""}`;

  return (
    <Drawer
      open
      onClose={onClose}
      side="auto"
      wide
      eyebrow={`Detail transaksi · ${JENIS_LOAN_LABEL[loan.jenis]}`}
      title={loan.kodeTiket}
      footer={
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[0.64rem] uppercase tracking-[0.06em] text-muted">
            Terakhir diperbarui {formatDateTime(loan.updatedAt)}
          </p>
          <button type="button" className="btn w-full sm:w-auto" onClick={onClose}>
            Tutup
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {/* ================= STATUS & RINGKASAN ================= */}
        <section aria-label="Ringkasan transaksi" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <SuratBadge status={loan.statusSurat} large />
            <BarangBadge status={loan.statusBarang} large />
            <ToneBadge tone="neutral">{JENIS_LOAN_LABEL[loan.jenis]}</ToneBadge>
            {payment && paymentMeta ? (
              <ToneBadge tone={paymentMeta.tone} large>
                Bayar: {paymentMeta.short}
              </ToneBadge>
            ) : null}
          </div>

          {loan.catatanAdmin ? (
            <div className="alert alert--info text-xs">
              <StickyNote size={16} aria-hidden className="mt-0.5 shrink-0" />
              <span>
                <strong className="block">Catatan admin terakhir</strong>
                {loan.catatanAdmin}
              </span>
            </div>
          ) : null}

          <div className="grid gap-2 sm:grid-cols-2">
            <SummaryCell icon={User} label="Pemohon">
              <span className="block break-words">{loan.namaPemohon}</span>
              {loan.instansiDivisi ? (
                <span className="mt-0.5 block text-xs font-medium text-muted">
                  {loan.instansiDivisi}
                </span>
              ) : null}
            </SummaryCell>

            <SummaryCell icon={Phone} label="WhatsApp">
              <span className="block">{formatWaDisplay(loan.kontakWa)}</span>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex min-h-11 items-center gap-1 font-mono text-[0.66rem] font-bold text-accent hover:underline"
              >
                Chat pemohon
                <ExternalLink size={12} aria-hidden />
              </a>
            </SummaryCell>

            <SummaryCell icon={CalendarDays} label="Jadwal">
              <span className="block">{formatDateRangeID(loan.tglMulai, loan.tglSelesai)}</span>
              <span className="mt-0.5 block text-xs font-medium text-muted">
                {days} hari inklusif
              </span>
            </SummaryCell>

            <SummaryCell
              icon={Wallet}
              label={loan.jenis === "PENYEWAAN" ? "Biaya sewa" : "Estimasi biaya"}
            >
              <span className="block">
                {loan.jenis === "PENYEWAAN"
                  ? formatRupiah(payment?.jumlah ?? cost)
                  : "Gratis (internal)"}
              </span>
              <span className="mt-0.5 block text-xs font-medium text-muted">
                {loan.jenis === "PENYEWAAN"
                  ? payment && paymentMeta
                    ? `${paymentMeta.short} · ${
                        payment.metode
                          ? METODE_PEMBAYARAN_META[payment.metode].short
                          : "metode belum dipilih"
                      } · bayar setelah kembali`
                    : "Tarif × jumlah × hari"
                  : "Peminjaman tidak dikenakan tarif"}
              </span>
            </SummaryCell>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[0.66rem] text-muted">
            <span className="inline-flex items-center gap-1">
              <Clock size={12} aria-hidden />
              Diajukan {formatDateTime(loan.createdAt)}
            </span>
            {loan.diserahkanPada ? (
              <span>Diserahkan {formatDateTime(loan.diserahkanPada)}</span>
            ) : null}
            {loan.dikembalikanPada ? (
              <span>Dikembalikan {formatDateTime(loan.dikembalikanPada)}</span>
            ) : null}
          </div>
        </section>

        {/* ================= PANEL AKSI ================= */}
        <div key={panelKey} className="flex flex-col gap-4">
          {loan.statusBarang === "DRAFT_PENGAJUAN" ? (
            <VerificationPanel loan={loan} onChanged={onChanged} />
          ) : null}
          {loan.statusBarang === "DISETUJUI_MENUNGGU_AMBIL" ? (
            <PickupPanel loan={loan} onChanged={onChanged} />
          ) : null}
          {loan.statusBarang === "SEDANG_DIPINJAM" ||
          loan.statusBarang === "TERLAMBAT" ||
          loan.statusBarang === "MENUNGGU_KONFIRMASI_BALIK" ? (
            <ReturnPanel loan={loan} onChanged={onChanged} />
          ) : null}
          {loan.statusBarang === "BERMASALAH" ? (
            <ResolvePanel loan={loan} onChanged={onChanged} />
          ) : null}
          {loan.statusBarang === "SELESAI_DIKEMBALIKAN" ? (
            <div className="alert alert--success text-xs">
              <Package size={16} aria-hidden className="mt-0.5 shrink-0" />
              <span>
                Transaksi sudah selesai dikembalikan dan masuk arsip. Stok barang sudah dilepas
                kembali ke katalog.
                {payment && payment.status !== "LUNAS"
                  ? " Pembayaran sewa belum LUNAS — selesaikan di panel Pembayaran di bawah."
                  : ""}
              </span>
            </div>
          ) : null}
          {loan.jenis === "PENYEWAAN" ? (
            <PaymentPanel loan={loan} onChanged={onChanged} />
          ) : null}
        </div>

        {/* ================= DOKUMEN ================= */}
        <section aria-labelledby="dokumen-title" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 id="dokumen-title" className="eyebrow flex items-center gap-1.5">
              <FileText size={13} aria-hidden className="text-accent" />
              Dokumen &amp; surat
            </h3>
            <span className="font-mono text-[0.62rem] text-muted">
              {loan.documents.length} berkas
            </span>
          </div>

          {loan.documents.length === 0 ? (
            <p className="panel-soft p-3 text-xs leading-relaxed text-muted">
              Belum ada dokumen yang diunggah.{" "}
              {loan.jenis === "PENYEWAAN"
                ? "Pengajuan penyewaan ini dikirim tanpa lampiran surat (penyewaan tidak diwajibkan surat)."
                : "Pengajuan peminjaman wajib melampirkan surat; minta revisi bila dokumen belum ada."}
            </p>
          ) : (
            loan.documents.map((doc) => {
              const url = `/api/media/docs/${doc.id}`;
              const isImage = doc.mimeType.startsWith("image/");
              const isPdf =
                doc.mimeType === "application/pdf" || doc.originalName.toLowerCase().endsWith(".pdf");
              return (
                <article key={doc.id} className="panel-soft overflow-hidden">
                  <div className="flex flex-wrap items-start justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ToneBadge tone="blue">{TIPE_DOKUMEN_LABEL[doc.tipeDokumen]}</ToneBadge>
                        {doc.tipeDokumen === "SURAT_MASUK" && doc.jenisSurat ? (
                          <ToneBadge tone={JENIS_SURAT_MASUK_TONE[doc.jenisSurat]}>
                            {JENIS_SURAT_MASUK_LABEL[doc.jenisSurat]}
                          </ToneBadge>
                        ) : null}
                        {doc.fase ? <ToneBadge tone="neutral">{doc.fase}</ToneBadge> : null}
                      </div>
                      <p className="mt-1.5 break-all text-sm font-bold text-text">
                        {doc.originalName}
                      </p>
                      <p className="mt-0.5 font-mono text-[0.64rem] text-muted">
                        {doc.sizeBytes ? `${fileSizeLabel(doc.sizeBytes)} · ` : ""}
                        {formatDateTime(doc.uploadedAt)}
                      </p>
                    </div>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm shrink-0"
                    >
                      <ExternalLink size={14} aria-hidden />
                      Buka
                    </a>
                  </div>

                  {isImage ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block border-t-2 border-border bg-surface-alt p-3"
                      aria-label={`Perbesar pratinjau ${doc.originalName}`}
                    >
                      <img
                        src={url}
                        alt={`Pratinjau ${doc.originalName}`}
                        className="mx-auto max-h-[420px] w-auto max-w-full border-2 border-frame object-contain"
                        loading="lazy"
                      />
                    </a>
                  ) : isPdf ? (
                    <div className="border-t-2 border-border bg-surface-alt">
                      <iframe
                        src={url}
                        title={`Pratinjau PDF ${doc.originalName}`}
                        className="block h-[360px] w-full sm:h-[440px]"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 border-t-2 border-border bg-surface-alt px-3 py-2 text-xs text-muted">
                      <ImageIcon size={14} aria-hidden className="shrink-0" />
                      Pratinjau tidak tersedia untuk tipe berkas ini. Gunakan tombol Buka.
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>

        {/* ================= BARANG ================= */}
        <section aria-labelledby="barang-title" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 id="barang-title" className="eyebrow flex items-center gap-1.5">
              <Package size={13} aria-hidden className="text-accent" />
              Barang ({loan.items.length} jenis · {totalUnits} unit)
            </h3>
          </div>

          {loan.items.length === 0 ? (
            <p className="panel-soft p-3 text-xs text-muted">Tidak ada barang pada transaksi ini.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {loan.items.map((line) => (
                <li key={line.id} className="panel-soft flex items-start gap-3 p-2.5">
                  <ItemCover
                    nama={line.nama}
                    kode={line.kode}
                    kategori={line.kategori}
                    fotoUrl={line.fotoUrl}
                    size="thumb"
                    className="w-14 shrink-0 border-2 border-frame"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="eyebrow text-[0.56rem]">
                          {line.kode} · {line.kategori}
                        </div>
                        <p className="mt-0.5 break-words text-sm font-extrabold leading-snug text-text">
                          {line.nama}
                        </p>
                      </div>
                      <span className="shrink-0 border-2 border-frame bg-surface-alt px-2 py-0.5 font-mono text-xs font-bold">
                        {line.qty}x
                      </span>
                    </div>

                    <dl className="mt-2 grid gap-1.5 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="font-mono text-[0.58rem] uppercase tracking-[0.08em] text-muted">
                          Kondisi keluar
                        </dt>
                        <dd className="mt-0.5 break-words font-semibold text-text">
                          {line.kondisiKeluar || "Belum dicatat"}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.58rem] uppercase tracking-[0.08em] text-muted">
                          Kondisi masuk
                        </dt>
                        <dd className="mt-0.5 break-words font-semibold text-text">
                          {line.kondisiMasuk || "Belum dicatat"}
                        </dd>
                      </div>
                    </dl>

                    {line.kelengkapan.length > 0 ? (
                      <p className="mt-1.5 text-[0.68rem] leading-relaxed text-muted">
                        Kelengkapan: {line.kelengkapan.join(", ")}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ================= RIWAYAT / AUDIT LOG ================= */}
        <section aria-labelledby="riwayat-title" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 id="riwayat-title" className="eyebrow flex items-center gap-1.5">
              <History size={13} aria-hidden className="text-accent" />
              Riwayat &amp; audit log
            </h3>
            <span className="font-mono text-[0.62rem] text-muted">
              {loan.logs.length} catatan
            </span>
          </div>

          {logsNewestFirst.length === 0 ? (
            <p className="panel-soft p-3 text-xs text-muted">Belum ada catatan audit.</p>
          ) : (
            <ol className="timeline">
              {logsNewestFirst.map((log, index) => {
                const track = TRACK_META[log.track] ?? TRACK_META.SISTEM;
                return (
                  <li key={log.id} className="timeline-item">
                    <span
                      className={`timeline-dot ${index === 0 ? "timeline-dot--active" : ""}`}
                      aria-hidden
                    >
                      {String(logsNewestFirst.length - index).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 border-2 border-border bg-surface p-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ToneBadge tone={track.tone}>{track.label}</ToneBadge>
                        <span className="text-sm font-extrabold leading-snug text-text">
                          {log.aksi}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[0.62rem] uppercase tracking-[0.05em] text-muted">
                        {log.aktor} · {formatDateTime(log.createdAt)}
                      </p>
                      {log.catatan ? (
                        <p className="mt-1.5 break-words text-xs leading-relaxed text-muted">
                          {log.catatan}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </Drawer>
  );
}
