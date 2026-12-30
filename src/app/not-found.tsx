import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Compass, Home, Ticket } from "lucide-react";
import { BrandLogo } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "Halaman Tidak Ditemukan",
};

export default function NotFound() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-bg text-text">
      <div aria-hidden className="halftone pointer-events-none absolute inset-0 opacity-70" />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-20 top-28 h-72 w-72 border-[3px] border-frame bg-accent/10"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-20 -left-12 h-64 w-64 bg-accent/10"
      />

      <header className="relative z-10 border-b-2 border-frame bg-surface">
        <div className="container-x flex h-[64px] items-center justify-between gap-3 sm:h-[72px]">
          <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2.5">
            <BrandLogo />
            <span className="flex min-w-0 flex-col leading-none">
              <span className="display text-lg text-text sm:text-xl">HIMA TI POLNES</span>
              <span className="eyebrow mt-1 truncate text-[0.56rem] sm:text-[0.6rem]">
                Katalog Penyewaan &amp; Arsip Surat
              </span>
            </span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main
        id="konten"
        className="relative z-10 flex flex-1 items-center justify-center px-4 py-12 sm:py-16"
      >
        <div className="w-full max-w-[880px]">
          <div className="panel hard p-5 sm:p-8 lg:p-10">
            <span className="sticker-tag">
              <Compass size={13} aria-hidden />
              Error 404
            </span>

            <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0">
                <p className="font-mono text-xs font-bold tracking-[0.16em] text-accent sm:text-sm">
                  404 · HALAMAN TIDAK DITEMUKAN
                </p>
                <h1 className="hero-title mt-2">Nyasar?</h1>
                <p className="mt-5 max-w-md text-sm leading-relaxed text-muted sm:text-base">
                  Alamat yang kamu buka tidak tersedia, sudah dipindahkan, atau salah ketik.
                  Kembali ke katalog penyewaan atau cek status tiket pengajuanmu.
                </p>
              </div>
              <div
                aria-hidden
                className="hidden shrink-0 select-none border-2 border-frame bg-surface-alt px-5 py-3 text-right lg:block"
              >
                <span className="display block text-[5.5rem] leading-[0.8] text-accent">404</span>
                <span className="eyebrow mt-1.5 block text-[0.56rem]">
                  Hilang dari rak arsip
                </span>
              </div>
            </div>

            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
              <Link href="/" className="btn btn-primary">
                <Home size={16} aria-hidden />
                Kembali ke Katalog Penyewaan
              </Link>
              <Link href="/tiket" className="btn">
                <Ticket size={16} aria-hidden />
                Cek Status Tiket
              </Link>
              <Link href="/ajukan" className="btn">
                <ArrowLeft size={16} aria-hidden />
                Ajukan Penyewaan
              </Link>
            </div>
          </div>

          <p className="mt-4 text-center font-mono text-[0.62rem] uppercase tracking-[0.08em] text-muted">
            {BRAND.name} · {BRAND.department} · {BRAND.institution}
          </p>
        </div>
      </main>
    </div>
  );
}
