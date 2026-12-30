import Link from "next/link";
import { ArrowRight, CalendarDays, Clock, MapPin, Newspaper } from "lucide-react";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { PosterMedia } from "@/components/public/PosterMedia";
import {
  dateBadgeParts,
  eventCountdown,
  eventDateLabel,
} from "@/lib/post-format";
import type { PostDTO } from "@/lib/types";
import { formatDateID } from "@/lib/utils";

interface HomeHeroProps {
  latestNews: PostDTO[];
  nextEvent: PostDTO | null;
  counts: { news: number; events: number; items: number };
  /** Tanggal hari ini (YYYY-MM-DD, WITA) dari server. */
  today: string;
}

/**
 * Hero Beranda (/): memperkenalkan kabar & agenda HIMA TI POLNES, dengan panel
 * sorotan berisi agenda terdekat, kabar terbaru, dan statistik singkat.
 * Tautan mengarah ke halaman terpisah (/berita, /agenda, /katalog).
 */
export function HomeHero({ latestNews, nextEvent, counts, today }: HomeHeroProps) {
  const countdown = nextEvent
    ? eventCountdown(today, nextEvent.tanggalMulai, nextEvent.tanggalSelesai)
    : null;
  const badge = nextEvent ? dateBadgeParts(nextEvent.tanggalMulai) : null;

  const stats = [
    { label: "Berita", value: counts.news },
    { label: "Agenda", value: counts.events },
    { label: "Barang sewa", value: counts.items },
  ];

  return (
    <section className="hero-shell bg-bg" aria-labelledby="hero-title">
      <div
        aria-hidden
        className="halftone-lg pointer-events-none absolute -right-16 -top-10 h-72 w-72 rotate-12 opacity-70 sm:h-96 sm:w-96"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute right-[8%] top-6 hidden h-24 w-24 border-[3px] border-frame bg-accent/10 lg:block"
      />
      <div className="container-x relative py-9 sm:py-14 lg:py-16">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-end lg:gap-12">
          {/* ===== KIRI: JUDUL & CTA ===== */}
          <div>
            <span className="sticker-tag">
              <span className="inline-block h-2 w-2 bg-current" aria-hidden />
              HIMA TI POLNES · Kabar &amp; Agenda
            </span>
            <h1 id="hero-title" className="hero-title mt-4 sm:mt-5">
              Kabar
            </h1>
            <p className="display mt-3 text-[1.75rem] leading-[1.06] text-text sm:mt-4 sm:text-4xl lg:text-[2.6rem]">
              Berita &amp; <span className="text-accent">Agenda.</span>
            </p>
            <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
              Pantau kabar terbaru dan agenda kegiatan HIMA TI POLNES, lalu sewa perlengkapan
              yang kamu butuhkan dari katalog penyewaan Departemen Rumah Tangga — atau ajukan
              peminjaman internal dengan unggah surat langsung di situs.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <Link href="/berita" className="btn btn-primary">
                Baca Berita
                <ArrowRight size={16} aria-hidden />
              </Link>
              <Link href="/agenda" className="btn">
                <CalendarDays size={16} aria-hidden />
                Lihat Agenda
              </Link>
              <Link
                href="/katalog"
                className="inline-flex min-h-11 items-center gap-1 px-1 text-sm font-extrabold text-text underline decoration-accent decoration-2 underline-offset-4 transition-colors hover:text-accent"
              >
                Ke Katalog Penyewaan
                <ArrowRight size={15} aria-hidden />
              </Link>
            </div>
          </div>

          {/* ===== KANAN: PANEL SOROTAN ===== */}
          <div className="panel hard overflow-hidden bg-surface">
            <div className="flex items-center justify-between gap-3 border-b-2 border-frame bg-surface-alt px-4 py-2.5">
              <span className="eyebrow flex items-center gap-1.5">
                <CalendarDays size={13} aria-hidden className="text-accent" />
                Agenda terdekat
              </span>
              {countdown ? (
                <ToneBadge tone={countdown.tone} solid>
                  {countdown.label}
                </ToneBadge>
              ) : (
                <span className="eyebrow">Belum ada</span>
              )}
            </div>

            {nextEvent && badge && countdown ? (
              <div className="flex gap-3.5 p-4">
                <div className="relative w-24 shrink-0 -rotate-1 overflow-hidden border-2 border-frame shadow-[3px_3px_0_var(--shadow-color)] sm:w-28">
                  <PosterMedia post={nextEvent} variant="thumb" eager />
                  <span className="absolute inset-x-0 bottom-0 flex items-baseline justify-center gap-1 border-t-2 border-frame bg-surface px-1 py-0.5 font-mono text-[0.58rem] font-bold leading-none">
                    <span className="text-accent">{badge.day}</span>
                    <span className="uppercase text-text">{badge.month}</span>
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ToneBadge tone="amber">{nextEvent.kategori || "Acara"}</ToneBadge>
                    <span className="font-mono text-[0.62rem] font-bold uppercase tracking-[0.04em] text-muted">
                      {eventDateLabel(nextEvent.tanggalMulai, nextEvent.tanggalSelesai)}
                    </span>
                  </div>
                  <p className="display mt-1.5 line-clamp-2 text-xl leading-[1.12] text-text sm:text-2xl">
                    {nextEvent.judul}
                  </p>
                  <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-muted">
                    {nextEvent.lokasi ? (
                      <MapPin size={13} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                    ) : (
                      <Clock size={13} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                    )}
                    <span className="min-w-0">
                      {[nextEvent.waktu, nextEvent.lokasi].filter(Boolean).join(" · ") ||
                        "Detail acara menyusul."}
                    </span>
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 text-sm leading-relaxed text-muted">
                Belum ada agenda mendatang yang diterbitkan. Pantau kanal resmi HIMA TI
                POLNES untuk jadwal kegiatan berikutnya.
              </div>
            )}

            <div className="flex items-center justify-between gap-3 border-t-2 border-border px-4 py-1.5">
              <span className="text-[0.68rem] leading-snug text-muted">
                Agenda mendatang
              </span>
              <Link
                href="/agenda"
                className="inline-flex min-h-11 items-center gap-1 text-xs font-extrabold text-accent hover:underline"
              >
                Lihat semua agenda
                <ArrowRight size={13} aria-hidden />
              </Link>
            </div>

            <div className="border-t-2 border-frame p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="eyebrow flex items-center gap-1.5">
                  <Newspaper size={13} aria-hidden className="text-accent" />
                  Kabar terbaru
                </span>
                <Link
                  href="/berita"
                  className="inline-flex min-h-11 items-center gap-1 text-xs font-extrabold text-accent hover:underline"
                >
                  Semua berita
                  <ArrowRight size={13} aria-hidden />
                </Link>
              </div>
              {latestNews.length > 0 ? (
                <ul className="flex flex-col divide-y-2 divide-border border-t-2 border-border">
                  {latestNews.map((post) => (
                    <li key={post.id} className="flex items-start gap-2.5 py-2.5">
                      <span className="mt-0.5 shrink-0 font-mono text-[0.6rem] font-bold uppercase tracking-[0.03em] text-accent">
                        {formatDateID(post.tanggalMulai)}
                      </span>
                      <span className="line-clamp-2 text-sm font-bold leading-snug text-text">
                        {post.judul}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="border-t-2 border-border pt-2.5 text-sm text-muted">
                  Belum ada berita terbit.
                </p>
              )}
            </div>

            <dl className="grid grid-cols-3 divide-x-2 divide-border border-t-2 border-frame bg-surface-alt">
              {stats.map((stat) => (
                <div key={stat.label} className="flex flex-col items-center gap-0.5 px-2 py-2.5 text-center">
                  <dd className="display text-2xl leading-none text-text">
                    {String(stat.value).padStart(2, "0")}
                    <span className="text-accent">.</span>
                  </dd>
                  <dt className="font-mono text-[0.56rem] font-bold uppercase tracking-[0.07em] text-muted">
                    {stat.label}
                  </dt>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
