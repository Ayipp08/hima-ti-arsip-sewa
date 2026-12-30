"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Landmark,
  MessageCircle,
  QrCode,
  Send,
} from "lucide-react";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { PAYMENT_INFO } from "@/config/brand";
import {
  METODE_PEMBAYARAN_LIST,
  METODE_PEMBAYARAN_META,
  STATUS_PEMBAYARAN_META,
  type MetodePembayaran,
} from "@/lib/constants";
import {
  canApplicantChangeMethod,
  canClaimPaid,
  isPaymentUnlocked,
  transferConfirmWaUrl,
} from "@/lib/payment";
import type { LoanDTO, QrisInfoDTO } from "@/lib/types";
import { formatDateTime, formatRupiah, formatWaDisplay } from "@/lib/utils";

interface TicketPaymentPanelProps {
  loan: LoanDTO;
  qris: QrisInfoDTO | null;
  busy: boolean;
  onSetMethod: (metode: MetodePembayaran) => void;
  onClaimPaid: () => void;
}

/**
 * Panel pembayaran penyewaan di halaman Cek Tiket (/tiket):
 * - Sebelum barang dikembalikan: terkunci, hanya informasi tagihan & metode.
 * - Setelah dikembalikan: QRIS (metode TRANSFER) atau instruksi tunai (CASH),
 *   tombol "Saya sudah bayar", lalu layar menunggu konfirmasi admin.
 * - LUNAS: panel sukses.
 */
export function TicketPaymentPanel({
  loan,
  qris,
  busy,
  onSetMethod,
  onClaimPaid,
}: TicketPaymentPanelProps) {
  const [copiedRek, setCopiedRek] = useState(false);

  const payment = loan.payment;
  if (!payment) return null;

  const unlocked = isPaymentUnlocked(loan.statusBarang, loan.dikembalikanPada);
  const statusMeta = STATUS_PEMBAYARAN_META[payment.status];
  const metode = payment.metode;
  const metodeMeta = metode ? METODE_PEMBAYARAN_META[metode] : null;
  const nominal = formatRupiah(payment.jumlah);
  const changeGuard = canApplicantChangeMethod(payment);
  const claimGuard = canClaimPaid(payment, unlocked);
  const qrDataUrl = qris?.dataUrl ?? null;
  const qrImageUrl = qris?.imageUrl ?? null;
  const hasQr = qris?.configured === true && Boolean(qrDataUrl || qrImageUrl);
  const waConfirmDisplay = formatWaDisplay(PAYMENT_INFO.confirmWa);

  const copyRekening = () => {
    const value = PAYMENT_INFO.transfer.accountNumber;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(value)
        .then(() => {
          setCopiedRek(true);
          window.setTimeout(() => setCopiedRek(false), 2000);
        })
        .catch(() => undefined);
    }
  };

  const renderQr = (sizeClass: string) => (
    <div
      className={`mx-auto w-full ${sizeClass} border-2 border-frame bg-white p-3 shadow-[4px_4px_0_var(--shadow-color)]`}
    >
      {qrDataUrl ? (
        <img
          src={qrDataUrl}
          alt={`QRIS pembayaran ${nominal} untuk tiket ${loan.kodeTiket}`}
          className="h-auto w-full"
        />
      ) : qrImageUrl ? (
        <img
          src={qrImageUrl}
          alt={`QRIS pembayaran ${nominal} untuk tiket ${loan.kodeTiket}`}
          className="h-auto w-full"
        />
      ) : (
        <div className="flex aspect-square items-center justify-center text-xs text-slate-500">
          QR belum tersedia
        </div>
      )}
    </div>
  );

  return (
    <div className="panel hard overflow-hidden">
      <div className="flex flex-col gap-3 border-b-2 border-frame bg-surface-alt p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-frame bg-accent text-[var(--accent-contrast)]">
            {metode === "CASH" ? (
              <Banknote size={18} aria-hidden />
            ) : (
              <QrCode size={18} aria-hidden />
            )}
          </span>
          <div>
            <div className="eyebrow">Pembayaran penyewaan</div>
            <h3 className="display mt-1 text-2xl leading-[1.05]">
              Bayar setelah barang dikembalikan
            </h3>
          </div>
        </div>
        <ToneBadge tone={statusMeta.tone} large>
          {statusMeta.label}
        </ToneBadge>
      </div>

      <div className="p-4 sm:p-5">
        {/* Ringkasan tagihan */}
        <dl className="grid gap-3 border-2 border-border bg-surface-alt p-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="eyebrow text-[0.56rem]">Nominal tagihan</dt>
            <dd className="price-tag mt-1 text-xl">{nominal}</dd>
          </div>
          <div>
            <dt className="eyebrow text-[0.56rem]">Metode</dt>
            <dd className="mt-1 font-bold">
              {metodeMeta ? metodeMeta.label : "Belum dipilih"}
            </dd>
          </div>
          <div>
            <dt className="eyebrow text-[0.56rem]">Status</dt>
            <dd className="mt-1">
              <ToneBadge tone={statusMeta.tone}>{statusMeta.label}</ToneBadge>
            </dd>
          </div>
        </dl>

        {/* LUNAS */}
        {payment.status === "LUNAS" ? (
          <div className="alert alert--success mt-4" role="status">
            <CheckCircle2 size={18} aria-hidden className="mt-0.5 shrink-0" />
            <div>
              <p className="font-bold">Pembayaran LUNAS — terima kasih.</p>
              <p className="mt-0.5 text-xs leading-relaxed">
                {nominal} via {metodeMeta?.label ?? "-"} dikonfirmasi oleh{" "}
                {payment.dikonfirmasiOleh || "admin"}
                {payment.dibayarPada ? ` pada ${formatDateTime(payment.dibayarPada)}` : ""}.
                {payment.catatan ? ` Catatan: ${payment.catatan}` : ""}
              </p>
            </div>
          </div>
        ) : null}

        {/* Catatan admin terakhir (mis. klaim ditolak) */}
        {payment.status === "BELUM_BAYAR" && payment.catatan ? (
          <div className="alert alert--warning mt-4" role="status">
            <AlertTriangle size={18} aria-hidden className="mt-0.5 shrink-0" />
            <div>
              <p className="font-bold">Catatan admin pembayaran</p>
              <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed">
                {payment.catatan}
              </p>
            </div>
          </div>
        ) : null}

        {/* Terkunci: sebelum barang dikembalikan */}
        {payment.status !== "LUNAS" && !unlocked ? (
          <div className="alert alert--info mt-4">
            <Info size={18} aria-hidden className="mt-0.5 shrink-0 text-accent" />
            <div>
              <p className="font-bold">
                Pembayaran terkunci — dilakukan setelah barang dikembalikan.
              </p>
              <p className="mt-0.5 text-xs leading-relaxed">
                Tagihan {nominal}
                {metodeMeta ? ` (${metodeMeta.label})` : ""} baru dapat dibayar setelah admin
                mencatat pengembalian barang (status barang{" "}
                <strong>SELESAI_DIKEMBALIKAN</strong> atau <strong>BERMASALAH</strong>).
                {loan.statusBarang === "MENUNGGU_KONFIRMASI_BALIK"
                  ? " Laporan pengembalianmu sudah diterima; tunggu admin mengecek kondisi fisik barang."
                  : ""}
              </p>
            </div>
          </div>
        ) : null}

        {/* Pilihan metode: hanya saat BELUM_BAYAR (sebelum maupun sesudah kembali) */}
        {changeGuard.allowed ? (
          <div className="mt-4">
            <div className="field-label">Metode pembayaran</div>
            <div
              className="mt-2 grid gap-2.5 sm:grid-cols-2"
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
                    disabled={busy}
                    onClick={() => {
                      if (!busy && !active) onSetMethod(option);
                    }}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        {option === "TRANSFER" ? (
                          <QrCode size={17} aria-hidden className="shrink-0 text-accent" />
                        ) : (
                          <Banknote size={17} aria-hidden className="shrink-0 text-accent" />
                        )}
                        <span className="display text-lg leading-none">{meta.label}</span>
                      </span>
                      <ToneBadge tone={meta.tone}>{active ? "Dipilih" : "Ganti"}</ToneBadge>
                    </span>
                    <span className="text-[0.7rem] leading-relaxed text-muted">
                      {meta.description}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="field-hint mt-2">
              Metode masih bisa diganti selama pembayaran belum ditandai sudah bayar.
            </p>
          </div>
        ) : null}

        {/* Setelah kembali & BELUM_BAYAR: QRIS atau tunai */}
        {unlocked && payment.status === "BELUM_BAYAR" && metode === "TRANSFER" ? (
          hasQr ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,250px)_minmax(0,1fr)] sm:items-start">
              <div>
                {renderQr("max-w-[250px]")}
                <p className="mt-2 text-center font-mono text-[0.68rem] font-bold text-muted">
                  {nominal}
                </p>
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="display text-xl leading-none">
                    Scan QRIS untuk membayar
                  </span>
                  {qris?.demo ? (
                    <ToneBadge tone="amber">QRIS contoh (demo)</ToneBadge>
                  ) : (
                    <ToneBadge tone="green">QRIS resmi</ToneBadge>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  Merchant: <strong className="text-text">{qris?.merchant}</strong>
                  {qris?.mode === "DYNAMIC"
                    ? " · Nominal tagihan sudah tertanam di QR (QRIS dinamis), cukup scan dengan aplikasi e-wallet/m-banking lalu periksa nominal sebelum membayar."
                    : ` · NMID ${PAYMENT_INFO.qris.nmid} · Masukkan nominal tagihan ${nominal} secara manual di aplikasi pembayaran setelah scan.`}
                </p>
                {qris?.demo ? (
                  <p className="alert alert--warning mt-2.5 text-[0.7rem] leading-relaxed">
                    <Info size={15} aria-hidden className="mt-0.5 shrink-0" />
                    <span>
                      QRIS ini masih data contoh dari sistem. Admin wajib menggantinya dengan
                      QRIS merchant asli HIMA TI melalui menu Pembayaran di panel admin. Jangan
                      transfer ke QR contoh ini.
                    </span>
                  </p>
                ) : null}
                {qris?.note ? (
                  <p className="mt-2 text-xs leading-relaxed text-muted">{qris.note}</p>
                ) : null}
                {claimGuard.allowed ? (
                  <button
                    type="button"
                    className="btn btn-primary mt-4 w-full sm:w-auto"
                    onClick={onClaimPaid}
                    disabled={busy}
                  >
                    {busy ? (
                      <>
                        <span className="spinner" aria-hidden />
                        Mengirim…
                      </>
                    ) : (
                      <>
                        <Send size={16} aria-hidden />
                        Saya sudah bayar
                      </>
                    )}
                  </button>
                ) : (
                  <p className="field-hint mt-3">{claimGuard.reason}</p>
                )}
                <p className="mt-2 text-[0.68rem] leading-relaxed text-muted">
                  Setelah menekan tombol, status menjadi <strong>MENUNGGU KONFIRMASI</strong>{" "}
                  dan layar ini diperbarui otomatis setiap beberapa detik sampai admin
                  mengonfirmasi pembayaranmu (LUNAS).
                </p>
              </div>
            </div>
          ) : (
            <div className="alert alert--warning mt-4">
              <AlertTriangle size={18} aria-hidden className="mt-0.5 shrink-0" />
              <div>
                <p className="font-bold">QRIS belum dikonfigurasi admin.</p>
                <p className="mt-0.5 text-xs leading-relaxed">
                  Tagihan {nominal} tetap dapat dibayar. Hubungi CP untuk petunjuk pembayaran
                  transfer, atau ganti metode ke <strong>Tunai (Cash)</strong> dan bayar saat
                  pengembalian.
                </p>
              </div>
            </div>
          )
        ) : null}

        {unlocked && payment.status === "BELUM_BAYAR" && metode === "CASH" ? (
          <div className="mt-4 border-2 border-frame bg-surface-alt p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-frame bg-surface text-accent">
                <Banknote size={18} aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="font-bold">Bayar tunai {nominal} ke admin/CP.</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Pembayaran tunai dibayarkan bersamaan saat pengembalian barang. Setelah
                  menyerahkan uang tunai {nominal} kepada admin/CP, tekan tombol di bawah agar
                  admin mengonfirmasi pembayaranmu. Bila admin sudah mencentang uang tunai
                  diterima saat pengembalian, status langsung LUNAS.
                </p>
                {claimGuard.allowed ? (
                  <button
                    type="button"
                    className="btn btn-primary mt-3 w-full sm:w-auto"
                    onClick={onClaimPaid}
                    disabled={busy}
                  >
                    {busy ? (
                      <>
                        <span className="spinner" aria-hidden />
                        Mengirim…
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={16} aria-hidden />
                        Saya sudah bayar tunai
                      </>
                    )}
                  </button>
                ) : (
                  <p className="field-hint mt-3">{claimGuard.reason}</p>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {/* Menunggu konfirmasi admin */}
        {unlocked && payment.status === "MENUNGGU_KONFIRMASI" ? (
          <div className="mt-4">
            <div className="alert alert--info">
              <span className="spinner mt-0.5 text-accent" aria-hidden />
              <div>
                <p className="font-bold">Menunggu konfirmasi admin…</p>
                <p className="mt-0.5 text-xs leading-relaxed">
                  Kamu sudah menandai pembayaran {nominal} via {metodeMeta?.label ?? "-"}
                  {payment.diklaimPada ? ` pada ${formatDateTime(payment.diklaimPada)}` : ""}.
                  Layar ini diperbarui otomatis setiap ±4 detik sampai admin mengonfirmasi
                  pembayaran LUNAS. Bila dana belum diterima, admin akan mengembalikan status ke
                  BELUM BAYAR beserta catatan.
                </p>
              </div>
            </div>
            {metode === "TRANSFER" && hasQr ? (
              <div className="mt-4 grid gap-4 border-2 border-border bg-surface-alt p-3 sm:grid-cols-[minmax(0,190px)_minmax(0,1fr)] sm:items-center">
                <div>{renderQr("max-w-[190px]")}</div>
                <div className="min-w-0 text-xs leading-relaxed text-muted">
                  <p className="font-bold text-text">Belum sempat scan QRIS?</p>
                  <p className="mt-1">
                    QRIS {nominal} masih dapat di-scan selama pembayaran belum dikonfirmasi.
                    Setelah membayar, tidak perlu menekan tombol lagi — admin akan memverifikasi
                    dan layar ini otomatis berubah menjadi LUNAS.
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Info transfer bank + konfirmasi WhatsApp: selama metode TRANSFER & belum LUNAS */}
        {metode === "TRANSFER" && payment.status !== "LUNAS" ? (
          <div
            className="mt-4 border-2 border-frame bg-surface-alt p-4"
            aria-labelledby="transfer-info-title"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-frame bg-surface text-accent">
                <Landmark size={18} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="eyebrow">Transfer bank (TF)</div>
                <h4 id="transfer-info-title" className="display mt-0.5 text-xl leading-none">
                  Transfer {nominal} ke rekening resmi
                </h4>
                <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-y-1.5">
                  <dt className="text-muted">Bank</dt>
                  <dd className="font-bold">{PAYMENT_INFO.transfer.bank}</dd>
                  <dt className="text-muted">Nomor rekening</dt>
                  <dd className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-base font-bold tracking-wide">
                      {PAYMENT_INFO.transfer.accountNumber}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={copyRekening}
                      aria-label={`Salin nomor rekening ${PAYMENT_INFO.transfer.accountNumber}`}
                    >
                      {copiedRek ? (
                        <Check size={14} aria-hidden />
                      ) : (
                        <Copy size={14} aria-hidden />
                      )}
                      {copiedRek ? "Tersalin" : "Salin"}
                    </button>
                  </dd>
                  <dt className="text-muted">Atas nama</dt>
                  <dd className="font-bold">{PAYMENT_INFO.transfer.accountName}</dd>
                  <dt className="text-muted">Jumlah transfer</dt>
                  <dd className="font-bold">
                    {nominal}{" "}
                    <span className="font-normal text-muted">(tepat sesuai tagihan)</span>
                  </dd>
                </dl>
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  Setelah transfer atau scan QRIS resmi{" "}
                  <strong className="text-text">{PAYMENT_INFO.qris.merchant}</strong> (NMID{" "}
                  <span className="font-mono">{PAYMENT_INFO.qris.nmid}</span>), konfirmasi
                  pembayaran ke WhatsApp{" "}
                  <strong className="text-text">{waConfirmDisplay}</strong> dengan menyertakan
                  kode tiket <strong className="font-mono text-text">{loan.kodeTiket}</strong> dan
                  bukti transfer.
                  {unlocked
                    ? " Setelah itu tekan tombol \"Saya sudah bayar\" di atas."
                    : " Pembayaran baru dilakukan setelah barang dikembalikan — info rekening ini untuk persiapan."}
                </p>
                <a
                  href={transferConfirmWaUrl({
                    kodeTiket: loan.kodeTiket,
                    namaPemohon: loan.namaPemohon,
                    nominal: payment.jumlah,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn mt-3 w-full sm:w-auto"
                >
                  <MessageCircle size={16} aria-hidden />
                  Konfirmasi Pembayaran via WhatsApp
                </a>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
