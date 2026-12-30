"use client";

import { useState } from "react";
import { ArrowRight, CalendarDays, Newspaper, UserRound } from "lucide-react";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { PostDetailDrawer } from "@/components/public/PostDetailDrawer";
import { PosterMedia } from "@/components/public/PosterMedia";
import type { PostDTO } from "@/lib/types";
import { formatDateID, formatDateLongID } from "@/lib/utils";

/**
 * Daftar berita halaman /berita: satu berita unggulan (terbaru) +
 * grid berita lainnya. Kartu membuka drawer detail berita.
 */
export function NewsSection({ news }: { news: PostDTO[] }) {
  const [selected, setSelected] = useState<PostDTO | null>(null);
  const featured = news[0] ?? null;
  const rest = news.slice(1);

  return (
    <section className="relative bg-bg" aria-label="Daftar berita HIMA TI POLNES">
      <div className="container-x py-9 sm:py-12 lg:py-14">
        {!featured ? (
          <div className="panel hard flex flex-col items-center gap-3 px-5 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center border-2 border-frame bg-surface-alt shadow-[3px_3px_0_var(--shadow-color)]">
              <Newspaper size={26} aria-hidden className="text-accent" />
            </span>
            <div>
              <p className="display text-2xl leading-none text-text">Belum ada berita terbit</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                Kabar terbaru HIMA TI POLNES akan tampil di halaman ini setelah diterbitkan
                admin lewat panel Berita &amp; Acara.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* ===== BERITA UNGGULAN ===== */}
            <article className="panel hard comic-card grid overflow-hidden md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
              <button
                type="button"
                onClick={() => setSelected(featured)}
                className="relative block w-full overflow-hidden border-b-2 border-frame text-left md:border-b-0 md:border-r-2"
                aria-label={`Baca berita unggulan: ${featured.judul}`}
              >
                <PosterMedia post={featured} variant="card" eager />
                <span className="absolute left-3 top-3 z-10">
                  <ToneBadge tone="blue" solid large>
                    Berita unggulan
                  </ToneBadge>
                </span>
              </button>

              <div className="flex min-w-0 flex-col p-5 sm:p-6 lg:p-8">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted">
                  {featured.kategori ? (
                    <ToneBadge tone="blue">{featured.kategori}</ToneBadge>
                  ) : null}
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays size={14} aria-hidden className="text-accent" />
                    {formatDateLongID(featured.tanggalMulai)}
                  </span>
                  {featured.penulis ? (
                    <span className="inline-flex items-center gap-1.5">
                      <UserRound size={14} aria-hidden className="text-accent" />
                      {featured.penulis}
                    </span>
                  ) : null}
                </div>

                <h3 className="display mt-3 text-[2rem] leading-[1.04] text-text sm:text-4xl lg:text-[2.9rem]">
                  {featured.judul}
                </h3>
                {featured.ringkasan ? (
                  <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                    {featured.ringkasan}
                  </p>
                ) : null}

                <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setSelected(featured)}
                  >
                    Baca Selengkapnya
                    <ArrowRight size={16} aria-hidden />
                  </button>
                  <span className="font-mono text-[0.64rem] font-bold uppercase tracking-[0.08em] text-muted">
                    Berita · HIMA TI POLNES
                  </span>
                </div>
              </div>
            </article>

            {/* ===== GRID BERITA LAINNYA ===== */}
            {rest.length > 0 ? (
              <div className="mt-4 grid gap-4 sm:mt-5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                {rest.map((post) => (
                  <article
                    key={post.id}
                    className="panel hard comic-card flex h-full flex-col overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setSelected(post)}
                      className="relative block w-full overflow-hidden border-b-2 border-frame text-left"
                      aria-label={`Baca berita: ${post.judul}`}
                    >
                      <PosterMedia post={post} variant="card" />
                      <span className="absolute left-2.5 top-2.5 z-10">
                        <ToneBadge tone="blue" solid>
                          {post.kategori || "Berita"}
                        </ToneBadge>
                      </span>
                    </button>

                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.68rem] text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays size={13} aria-hidden className="text-accent" />
                          {formatDateID(post.tanggalMulai)}
                        </span>
                        {post.penulis ? (
                          <span className="truncate">{post.penulis}</span>
                        ) : null}
                      </div>

                      <h3 className="mt-2 line-clamp-2 text-base font-extrabold leading-snug text-text sm:text-lg">
                        {post.judul}
                      </h3>
                      {post.ringkasan ? (
                        <p className="mt-1.5 line-clamp-3 flex-1 text-xs leading-relaxed text-muted sm:text-sm">
                          {post.ringkasan}
                        </p>
                      ) : (
                        <div className="flex-1" />
                      )}

                      <button
                        type="button"
                        className="btn btn-sm mt-3.5 w-full justify-between"
                        onClick={() => setSelected(post)}
                      >
                        Baca berita
                        <ArrowRight size={15} aria-hidden />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </>
        )}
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
