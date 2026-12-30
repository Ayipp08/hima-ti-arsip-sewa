import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BRAND } from "@/config/brand";

/**
 * Kerangka halaman autentikasi akun publik (masuk / daftar / profil).
 * Gaya konsisten dengan halaman login admin, tetapi bahasa/konteks untuk penyewa.
 */
export function AuthPageLayout({
  eyebrow,
  title,
  description,
  footer,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-bg">
      <div aria-hidden className="halftone pointer-events-none absolute inset-0 opacity-60" />

      <header className="relative z-10 border-b-2 border-frame bg-surface">
        <div className="container-x flex h-[64px] items-center justify-between gap-3 sm:h-[72px]">
          <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2.5">
            <BrandLogo />
            <span className="hidden min-w-0 flex-col leading-none sm:flex">
              <span className="display text-lg text-text">HIMA TI POLNES</span>
              <span className="eyebrow mt-1 truncate text-[0.58rem]">{BRAND.department}</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex">
              <Link href="/katalog" className="btn btn-sm">
                <ArrowLeft size={15} aria-hidden />
                Katalog
              </Link>
            </div>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-8 sm:py-12">
        <section className="w-full max-w-[560px] border-2 border-frame bg-surface p-5 shadow-[5px_5px_0_var(--shadow-color)] sm:p-8">
          <div className="eyebrow flex items-center gap-1.5">
            <ShieldCheck size={13} aria-hidden className="text-accent" />
            {eyebrow}
          </div>
          <h1 className="display mt-2 text-4xl leading-[1.05] text-text sm:text-[2.6rem]">
            {title}
          </h1>
          {description ? (
            <p className="mt-2.5 text-sm leading-relaxed text-muted">{description}</p>
          ) : null}

          <div className="mt-6">{children}</div>

          {footer ? (
            <div className="mt-5 border-t-2 border-border pt-4 text-center text-xs text-muted">
              {footer}
            </div>
          ) : null}
        </section>
      </main>

      <footer className="relative z-10 border-t-2 border-frame bg-surface px-4 py-3 text-center font-mono text-[0.62rem] uppercase tracking-[0.08em] text-muted">
        {BRAND.name} · {BRAND.department} · {new Date().getFullYear()}
      </footer>
    </div>
  );
}
