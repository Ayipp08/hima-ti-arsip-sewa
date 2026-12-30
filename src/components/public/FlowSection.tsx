"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Archive,
  BadgeCheck,
  ClipboardList,
  ExternalLink,
  FileUp,
  PackageSearch,
  Ticket,
} from "lucide-react";
import { BarangBadge, SuratBadge } from "@/components/admin/StatusBadge";
import { EXTERNAL_LINKS, PAYMENT_INFO } from "@/config/brand";
import { STATUS_BARANG_LIST, STATUS_SURAT_LIST } from "@/lib/constants";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const STEPS = [
  {
    icon: PackageSearch,
    title: "Pilih Barang & Cek Tanggal",
    body: "Telusuri katalog penyewaan, atur rentang tanggal penggunaan, lalu tambahkan barang ke keranjang. Ketersediaan dihitung real-time dan inklusif.",
    chip: "Katalog sewa",
  },
  {
    icon: FileUp,
    title: "Ajukan Penyewaan",
    body: `Isi data pemohon, periksa jumlah tiap barang, dan pilih metode pembayaran Transfer/QRIS (${PAYMENT_INFO.transfer.bank} atau QRIS ${PAYMENT_INFO.qris.merchant}) atau Tunai di /ajukan. Surat tidak wajib — unggah surat undangan atau surat peminjaman bila ada.`,
    chip: "Formulir sewa",
  },
  {
    icon: BadgeCheck,
    title: "Verifikasi Admin",
    body: "Admin memeriksa kelengkapan surat (bila dilampirkan) dan ketersediaan barang: disetujui, diminta revisi, atau ditolak. Stok baru dikunci setelah pengajuan disetujui.",
    chip: "Jalur surat",
  },
  {
    icon: ClipboardList,
    title: "Serah Terima Barang",
    body: "Checklist kelengkapan dan kondisi keluar dicatat admin, termasuk foto bila perlu. Status barang berpindah ke SEDANG_DIPINJAM.",
    chip: "Jalur barang",
  },
  {
    icon: Archive,
    title: "Kembali, Bayar & Masuk Arsip",
    body: "Laporkan pengembalian lewat /tiket, admin mengecek fisik barang. Pembayaran dilakukan setelah barang dikembalikan: transfer Bank Mandiri / scan QRIS resmi (konfirmasi via WhatsApp) atau tunai saat pengembalian. Lalu transaksi selesai dan tercatat di rekap LPJ.",
    chip: "Selesai",
  },
] as const;

export function FlowSection() {
  const reduceMotion = useReducedMotion();

  return (
    <section className="relative bg-bg" aria-label="Alur pengajuan dan status tiket">
      <div className="container-x relative py-9 sm:py-12 lg:py-14">
        <div className="grid gap-7 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:gap-9">
          {/* Langkah pengajuan */}
          <motion.ol
            className="flex flex-col gap-3"
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.12 }}
            variants={{
              hidden: {},
              show: { transition: { staggerChildren: reduceMotion ? 0 : 0.06 } },
            }}
          >
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <motion.li
                  key={step.title}
                  variants={{
                    hidden: reduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 },
                    show: { opacity: 1, y: 0 },
                  }}
                  transition={{ duration: reduceMotion ? 0 : 0.34, ease: EASE }}
                  className="step-card hard-sm flex items-start gap-3.5 sm:gap-4"
                >
                  <span className="step-number shrink-0">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="display text-xl leading-none text-text sm:text-2xl">
                        {step.title}
                      </h3>
                      <span className="font-mono text-[0.58rem] font-bold uppercase tracking-[0.1em] text-accent">
                        {step.chip}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.body}</p>
                  </div>
                  <Icon
                    size={22}
                    aria-hidden
                    className="hidden shrink-0 text-accent sm:block"
                    strokeWidth={1.8}
                  />
                </motion.li>
              );
            })}
          </motion.ol>

          {/* Panel dua jalur status */}
          <div className="flex flex-col gap-4">
            <div className="panel hard p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="display text-2xl leading-none">Jalur 1 · Surat</h3>
                <span className="font-mono text-[0.6rem] font-bold uppercase tracking-[0.1em] text-muted">
                  status_surat
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Mengurus berkas administrasi. Surat yang perlu revisi dapat diunggah ulang
                pemohon lewat halaman Cek Tiket tanpa membuat tiket baru.
              </p>
              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {STATUS_SURAT_LIST.map((status) => (
                  <SuratBadge key={status} status={status} short />
                ))}
              </div>
            </div>

            <div className="panel hard p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="display text-2xl leading-none">Jalur 2 · Barang</h3>
                <span className="font-mono text-[0.6rem] font-bold uppercase tracking-[0.1em] text-muted">
                  status_barang
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Mengurus pergerakan fisik dan stok. Keterlambatan ditandai otomatis oleh
                sistem; kerusakan atau kekurangan masuk status bermasalah.
              </p>
              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {STATUS_BARANG_LIST.map((status) => (
                  <BarangBadge key={status} status={status} short />
                ))}
              </div>
            </div>

            <div className="panel hard bg-[var(--footer-bg)] p-4 text-[var(--footer-text)] sm:p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-white/25 bg-accent text-white">
                  <Ticket size={20} aria-hidden />
                </span>
                <div>
                  <h3 className="display text-2xl leading-[1.05]">Sudah pernah mengajukan?</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/70">
                    Buka kode tiket untuk melihat dua timeline status, mengunggah revisi
                    surat, atau melaporkan pengembalian.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <Link href="/tiket" className="btn btn-primary flex-1">
                  Cek Tiket
                  <ArrowRight size={15} aria-hidden />
                </Link>
                <Link
                  href="/ajukan"
                  className="btn flex-1 border-white/40 bg-white/10 text-white shadow-none hover:bg-white/20"
                >
                  Ajukan Penyewaan
                </Link>
              </div>
            </div>

            <div className="panel-soft p-4 text-xs leading-relaxed text-muted sm:p-5 sm:text-sm">
              <p className="font-extrabold text-text">
                Peminjaman internal tidak melalui katalog.
              </p>
              <p className="mt-1">
                Ajukan lewat formulir Peminjaman di situs: unggah surat langsung di web, lalu
                bawa surat fisik aslinya ke Sekretariat HIMA TI POLNES sekalian saat
                pengambilan barang. Sudah terunggah? Tidak perlu upload ulang di Google Form.
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Link href="/pinjam" className="btn btn-primary btn-sm flex-1">
                  <FileUp size={14} aria-hidden />
                  Ajukan Peminjaman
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
              <p className="mt-2 text-[0.68rem] leading-relaxed text-muted">
                Jalur manual lewat{" "}
                <a
                  href={EXTERNAL_LINKS.formPeminjaman}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-text underline"
                >
                  Google Form
                </a>{" "}
                tetap tersedia (tanpa upload surat di form).
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
