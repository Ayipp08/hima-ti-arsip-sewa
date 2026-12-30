"use client";

import { useState } from "react";
import { Printer, Projector, Tent, Volume2 } from "lucide-react";
import type { Kategori } from "@/lib/constants";
import { cn } from "@/lib/utils";

const CATEGORY_ICON: Record<Kategori, typeof Volume2> = {
  AUDIO: Volume2,
  VISUAL: Projector,
  EVENT: Tent,
  SEKRETARIAT: Printer,
};

const CATEGORY_WORD: Record<Kategori, string> = {
  AUDIO: "SOUND",
  VISUAL: "DISPLAY",
  EVENT: "EVENT GEAR",
  SEKRETARIAT: "OFFICE",
};

interface ItemCoverProps {
  nama: string;
  kode: string;
  kategori: Kategori;
  fotoUrl: string | null;
  size?: "card" | "detail" | "thumb";
  className?: string;
}

/**
 * Sampul barang: menampilkan foto asli (dari upload admin) dan otomatis
 * kembali ke placeholder grafis biru buatan sendiri bila foto belum ada
 * atau gagal dimuat. Tidak memakai foto stok pihak ketiga.
 */
export function ItemCover({
  nama,
  kode,
  kategori,
  fotoUrl,
  size = "card",
  className,
}: ItemCoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(fotoUrl) && failedUrl !== fotoUrl;
  const Icon = CATEGORY_ICON[kategori] ?? Volume2;

  return (
    <div
      className={cn(
        "item-cover relative isolate overflow-hidden",
        size === "card" && "aspect-[4/5]",
        size === "detail" && "aspect-[4/3] sm:aspect-[16/10]",
        size === "thumb" && "aspect-[4/5]",
        className,
      )}
    >
      {showImage && fotoUrl ? (
        <img
          src={fotoUrl}
          alt={`Foto ${nama}`}
          loading={size === "detail" ? "eager" : "lazy"}
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.035]"
          onError={() => setFailedUrl(fotoUrl)}
        />
      ) : size === "thumb" ? (
        <div className="item-cover-pattern flex h-full w-full items-center justify-center">
          <Icon
            aria-hidden
            className="text-accent"
            size={20}
            strokeWidth={1.8}
          />
          <span className="sr-only">Belum ada foto {nama}</span>
        </div>
      ) : (
        <div className="item-cover-pattern absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-3 text-center">
          <span
            aria-hidden
            className="absolute left-3 top-3 h-7 w-7 border-2 border-frame bg-accent/15"
          />
          <span
            aria-hidden
            className="absolute right-3 top-3 h-3.5 w-3.5 bg-accent"
          />
          <span
            aria-hidden
            className="absolute bottom-3 left-3 h-8 w-8 rounded-full border-2 border-frame"
          />
          <span
            aria-hidden
            className="absolute bottom-6 right-5 h-2 w-10 -rotate-12 bg-frame/80"
          />
          <div
            className={cn(
              "relative flex items-center justify-center border-2 border-frame bg-surface/85 shadow-[3px_3px_0_var(--shadow-color)]",
              size === "detail" ? "h-20 w-20 sm:h-24 sm:w-24" : "h-12 w-12 sm:h-16 sm:w-16",
            )}
          >
            <Icon
              aria-hidden
              className="text-accent"
              size={size === "detail" ? 40 : 26}
              strokeWidth={1.7}
            />
          </div>
          <span
            className={cn(
              "display relative mt-1.5 text-accent",
              size === "detail" ? "text-4xl sm:text-6xl" : "text-xl leading-none sm:text-3xl",
            )}
          >
            {kode}
          </span>
          <span
            className={cn(
              "eyebrow relative",
              size === "detail" ? "text-xs" : "text-[0.55rem] sm:text-[0.62rem]",
            )}
          >
            {CATEGORY_WORD[kategori]} · BELUM ADA FOTO
          </span>
          <span className="sticker-tag sticker-tag--plain absolute bottom-2.5 right-2.5 hidden text-[0.5rem] sm:inline-flex">
            HIMA TI
          </span>
        </div>
      )}
    </div>
  );
}
