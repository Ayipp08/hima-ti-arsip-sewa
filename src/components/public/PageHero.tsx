import type { ReactNode } from "react";

interface PageHeroProps {
  /** Label kecil di atas judul (sticker tag). */
  eyebrow: string;
  /** Judul utama halaman (h1). */
  title: ReactNode;
  /** Deskripsi singkat di bawah judul. */
  description: ReactNode;
  /** Konten pendukung di kolom kanan (mis. pencarian & rentang tanggal katalog). */
  aside?: ReactNode;
  /** Konten tambahan di bawah deskripsi (mis. tautan cepat). */
  children?: ReactNode;
  /** Konten lebar penuh di bawah grid utama (mis. daftar keunggulan). */
  below?: ReactNode;
  /** Tampilkan penanda kotak aksen di depan eyebrow. */
  marker?: boolean;
}

/**
 * Header standar halaman publik: sticker tag, judul halaman besar, dan
 * deskripsi. Dipakai tiap halaman terpisah (Berita, Agenda, Katalog, Alur,
 * CP, Peminjaman) agar gaya header konsisten.
 */
export function PageHero({
  eyebrow,
  title,
  description,
  aside,
  children,
  below,
  marker = false,
}: PageHeroProps) {
  const main = (
    <>
      <span className="sticker-tag sticker-tag--plain">
        {marker ? <span className="inline-block h-2 w-2 bg-accent" aria-hidden /> : null}
        {eyebrow}
      </span>
      <h1 className="page-title mt-4">{title}</h1>
      <div className="mt-3.5 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
        {description}
      </div>
      {children}
    </>
  );

  return (
    <section className="hero-shell border-b-2 border-frame bg-surface-alt">
      <div aria-hidden className="halftone pointer-events-none absolute inset-0 opacity-60" />
      <div className="container-x relative py-8 sm:py-12">
        {aside ? (
          <div className="grid gap-7 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-end lg:gap-10">
            <div>{main}</div>
            <div>{aside}</div>
          </div>
        ) : (
          main
        )}
        {below}
      </div>
    </section>
  );
}
