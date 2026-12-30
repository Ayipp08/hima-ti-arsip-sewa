"use client";

import { useState } from "react";
import { ArrowRight, CalendarDays, Clock, ExternalLink, MapPin } from "lucide-react";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { PostDetailDrawer } from "@/components/public/PostDetailDrawer";
import { PosterMedia } from "@/components/public/PosterMedia";
import {
  dateBadgeParts,
  eventCountdown,
  eventDateLabel,
} from "@/lib/post-format";
import type { PostDTO } from "@/lib/types";

interface EventsSectionProps {
  events: PostDTO[];
  /** Tanggal hari ini (YYYY-MM-DD, WITA) dari server agar hitung mundur konsisten. */
  today: string;
}

/**
 * Daftar agenda halaman /agenda: kartu acara mendatang dengan poster,
 * badge tanggal, hitung mundur (H-n), waktu & lokasi, serta drawer detail.
 */
export function EventsSection({ events, today }: EventsSectionProps) {
  const [selected, setSelected] = useState<PostDTO | null>(null);

  return (
    <section className="relative bg-bg" aria-label="Daftar agenda mendatang HIMA TI POLNES">
      <div className="container-x relative py-9 sm:py-12 lg:py-14">
        {events.length === 0 ? (
          <div className="panel hard flex flex-col items-center gap-3 px-5 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center border-2 border-frame bg-surface-alt shadow-[3px_3px_0_var(--shadow-color)]">
              <CalendarDays size={26} aria-hidden className="text-accent" />
            </span>
            <div>
              <p className="display text-2xl leading-none text-text">Belum ada agenda mendatang</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                Agenda kegiatan yang akan datang akan tampil di halaman ini. Pantau terus
                kanal resmi HIMA TI POLNES.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {events.map((event) => {
              const badge = dateBadgeParts(event.tanggalMulai);
              const countdown = eventCountdown(
                today,
                event.tanggalMulai,
                event.tanggalSelesai,
              );
              const registerUrl = event.tautanPendaftaran;

              return (
                <article
                  key={event.id}
                  className="panel hard comic-card flex h-full flex-col overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setSelected(event)}
                    className="relative block w-full overflow-hidden border-b-2 border-frame text-left"
                    aria-label={`Lihat detail acara: ${event.judul}`}
                  >
                    <PosterMedia post={event} variant="card" />
                    <span className="absolute left-2.5 top-2.5 z-10 flex flex-col items-center border-2 border-frame bg-surface px-2 py-1 text-center leading-none shadow-[2px_2px_0_var(--shadow-color)]">
                      <span className="display text-2xl leading-none text-accent">{badge.day}</span>
                      <span className="mt-0.5 font-mono text-[0.56rem] font-bold uppercase tracking-[0.08em] text-text">
                        {badge.month}
                      </span>
                    </span>
                    <span className="absolute right-2.5 top-2.5 z-10">
                      <ToneBadge tone={countdown.tone} solid>
                        {countdown.label}
                      </ToneBadge>
                    </span>
                  </button>

                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <ToneBadge tone="amber">{event.kategori || "Acara"}</ToneBadge>
                      <span className="font-mono text-[0.62rem] font-bold uppercase tracking-[0.05em] text-muted">
                        {eventDateLabel(event.tanggalMulai, event.tanggalSelesai)}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="mt-2.5 text-left"
                      onClick={() => setSelected(event)}
                    >
                      <h3 className="display text-2xl leading-[1.06] text-text sm:text-[1.7rem]">
                        {event.judul}
                      </h3>
                    </button>

                    {event.waktu || event.lokasi ? (
                      <ul className="mt-3 flex flex-col gap-1.5 text-xs text-muted sm:text-sm">
                        {event.waktu ? (
                          <li className="flex items-start gap-2">
                            <Clock size={15} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                            <span>{event.waktu}</span>
                          </li>
                        ) : null}
                        {event.lokasi ? (
                          <li className="flex items-start gap-2">
                            <MapPin size={15} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                            <span className="min-w-0 break-words">{event.lokasi}</span>
                          </li>
                        ) : null}
                      </ul>
                    ) : null}

                    {event.ringkasan ? (
                      <p className="mt-3 line-clamp-3 flex-1 text-xs leading-relaxed text-muted sm:text-sm">
                        {event.ringkasan}
                      </p>
                    ) : (
                      <div className="flex-1" />
                    )}

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm min-w-0 flex-1"
                        onClick={() => setSelected(event)}
                      >
                        Detail Acara
                        <ArrowRight size={14} aria-hidden />
                      </button>
                      {registerUrl ? (
                        <a
                          href={registerUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm min-w-0 flex-1"
                          aria-label={`Daftar acara: ${event.judul}`}
                        >
                          <ExternalLink size={14} aria-hidden />
                          Daftar
                        </a>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <p className="mt-5 text-xs leading-relaxed text-muted">
          Agenda yang sudah melewati tanggal selesai otomatis tidak ditampilkan di halaman
          ini. Jadwal dapat berubah; konfirmasi lewat contact person HIMA TI POLNES.
        </p>
      </div>

      {selected ? (
        <PostDetailDrawer
          key={selected.id}
          post={selected}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </section>
  );
}
