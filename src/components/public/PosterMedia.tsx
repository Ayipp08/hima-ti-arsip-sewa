"use client";

import { useState } from "react";
import { CalendarDays, Newspaper } from "lucide-react";
import type { PostDTO } from "@/lib/types";
import { cn, formatDateID } from "@/lib/utils";

type PosterVariant = "card" | "thumb" | "detail";

interface PosterMediaProps {
  post: Pick<
    PostDTO,
    "jenis" | "judul" | "kategori" | "posterUrl" | "tanggalMulai" | "tanggalSelesai"
  >;
  variant?: PosterVariant;
  eager?: boolean;
  className?: string;
}

/**
 * Sampul poster/pamflet berita atau acara.
 * Bila poster belum diunggah (atau gagal dimuat), tampil sampul grafis
 * bawaan yang tetap memuat jenis, kategori, dan judul konten.
 */
function FallbackPoster({
  post,
  variant,
}: {
  post: PosterMediaProps["post"];
  variant: PosterVariant;
}) {
  const isEvent = post.jenis === "EVENT";
  const Icon = isEvent ? CalendarDays : Newspaper;
  const tone = isEvent ? "var(--tone-amber)" : "var(--tone-blue)";
  const kindLabel = isEvent ? "Agenda" : "Berita";
  const style = {
    background: `linear-gradient(150deg, color-mix(in srgb, ${tone} 26%, var(--surface)) 0%, var(--surface-alt) 55%, color-mix(in srgb, var(--accent) 18%, var(--surface)) 100%)`,
  };

  if (variant === "thumb") {
    return (
      <div
        className="relative flex h-full w-full flex-col justify-between overflow-hidden p-2"
        style={style}
      >
        <Icon
          aria-hidden
          size={42}
          strokeWidth={1.6}
          className="pointer-events-none absolute -bottom-1 -right-1"
          style={{ color: `color-mix(in srgb, ${tone} 30%, transparent)` }}
        />
        <span
          className="relative font-mono text-[0.5rem] font-bold uppercase leading-none tracking-[0.08em]"
          style={{ color: `color-mix(in srgb, ${tone} 58%, var(--text))` }}
        >
          {kindLabel}
        </span>
        <span className="relative line-clamp-3 pb-3 text-[0.62rem] font-extrabold leading-tight text-text">
          {post.judul}
        </span>
      </div>
    );
  }

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden p-4 sm:p-5"
      style={style}
    >
      <div aria-hidden className="halftone pointer-events-none absolute inset-0 opacity-40" />
      <Icon
        aria-hidden
        size={132}
        strokeWidth={1.4}
        className="pointer-events-none absolute -bottom-5 -right-4"
        style={{ color: `color-mix(in srgb, ${tone} 24%, transparent)` }}
      />
      <div className="relative">
        <span className="inline-flex items-center gap-1.5 border-2 border-frame bg-surface px-2 py-1 font-mono text-[0.58rem] font-bold uppercase leading-none tracking-[0.07em] text-text shadow-[2px_2px_0_var(--shadow-color)]">
          <span aria-hidden className="inline-block h-2 w-2 shrink-0" style={{ background: tone }} />
          {kindLabel} · HIMA TI POLNES
        </span>
      </div>

      <div className="relative mt-4">
        {post.kategori ? (
          <div
            className="font-mono text-[0.62rem] font-bold uppercase tracking-[0.14em]"
            style={{ color: `color-mix(in srgb, ${tone} 54%, var(--text))` }}
          >
            {post.kategori}
          </div>
        ) : null}
        <p className="display mt-1.5 line-clamp-4 text-[1.7rem] leading-[1.05] text-text sm:text-[2rem]">
          {post.judul}
        </p>
      </div>

      <div className="relative mt-4 flex items-center justify-between gap-2 border-t-2 border-border pt-2 font-mono text-[0.58rem] font-bold uppercase tracking-[0.05em] text-muted">
        <span className="truncate">
          {isEvent
            ? "Segera hadir"
            : `Terbit ${formatDateID(post.tanggalMulai)}`}
        </span>
        <span className="shrink-0">DRT</span>
      </div>
    </div>
  );
}

export function PosterMedia({
  post,
  variant = "card",
  eager = false,
  className,
}: PosterMediaProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(post.posterUrl) && failedUrl !== post.posterUrl;

  return (
    <div
      className={cn(
        "relative isolate overflow-hidden bg-surface-alt",
        variant === "card" && "aspect-[4/5]",
        variant === "thumb" && "aspect-[4/5]",
        variant === "detail" && "aspect-[4/5] w-full",
        className,
      )}
    >
      {showImage && post.posterUrl ? (
        <img
          src={post.posterUrl}
          alt={`Poster ${post.jenis === "EVENT" ? "acara" : "berita"}: ${post.judul}`}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className={cn(
            "h-full w-full",
            variant === "detail" ? "object-contain" : "object-cover",
          )}
          onError={() => setFailedUrl(post.posterUrl)}
        />
      ) : (
        <FallbackPoster post={post} variant={variant} />
      )}
    </div>
  );
}
