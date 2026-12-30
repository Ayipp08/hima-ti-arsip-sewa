"use client";

import { CalendarDays, Clock, ExternalLink, MapPin, UserRound } from "lucide-react";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { PosterMedia } from "@/components/public/PosterMedia";
import { Drawer } from "@/components/ui/Drawer";
import { JENIS_POST_LABEL, JENIS_POST_TONE } from "@/lib/constants";
import {
  eventDateLabel,
  eventDateLongLabel,
  splitParagraphs,
} from "@/lib/post-format";
import type { PostDTO } from "@/lib/types";
import { formatDateLongID } from "@/lib/utils";

interface PostDetailDrawerProps {
  post: PostDTO;
  onClose: () => void;
}

/** Drawer detail berita atau agenda acara (poster penuh + isi konten). */
export function PostDetailDrawer({ post, onClose }: PostDetailDrawerProps) {
  const isEvent = post.jenis === "EVENT";
  const paragraphs = splitParagraphs(post.konten);
  const registerUrl = isEvent && post.tautanPendaftaran ? post.tautanPendaftaran : null;

  return (
    <Drawer
      open
      onClose={onClose}
      side="auto"
      wide
      eyebrow={`${JENIS_POST_LABEL[post.jenis]}${post.kategori ? ` · ${post.kategori}` : ""}`}
      title={isEvent ? "Detail Acara" : "Baca Berita"}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <button type="button" className="btn sm:min-w-[110px]" onClick={onClose}>
            Tutup
          </button>
          {registerUrl ? (
            <a
              href={registerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              <ExternalLink size={15} aria-hidden />
              Daftar / Info Pendaftaran
            </a>
          ) : null}
        </div>
      }
    >
      <article className="flex flex-col gap-5">
        <div className="mx-auto w-full max-w-[300px]">
          <PosterMedia
            post={post}
            variant="detail"
            eager
            className="border-2 border-frame shadow-[4px_4px_0_var(--shadow-color)]"
          />
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <ToneBadge tone={JENIS_POST_TONE[post.jenis]} solid large>
              {JENIS_POST_LABEL[post.jenis]}
            </ToneBadge>
            {post.kategori ? <ToneBadge tone="neutral">{post.kategori}</ToneBadge> : null}
            {isEvent ? (
              <ToneBadge tone="amber">
                {eventDateLabel(post.tanggalMulai, post.tanggalSelesai)}
              </ToneBadge>
            ) : null}
          </div>

          <h2 className="display mt-3 text-3xl leading-[1.04] text-text sm:text-4xl">
            {post.judul}
          </h2>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
            {isEvent ? (
              <>
                <span className="inline-flex items-start gap-1.5">
                  <CalendarDays size={14} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                  <span>{eventDateLongLabel(post.tanggalMulai, post.tanggalSelesai)}</span>
                </span>
                {post.waktu ? (
                  <span className="inline-flex items-start gap-1.5">
                    <Clock size={14} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                    <span>{post.waktu}</span>
                  </span>
                ) : null}
              </>
            ) : (
              <>
                <span className="inline-flex items-start gap-1.5">
                  <CalendarDays size={14} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                  <span>{formatDateLongID(post.tanggalMulai)}</span>
                </span>
                {post.penulis ? (
                  <span className="inline-flex items-start gap-1.5">
                    <UserRound size={14} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                    <span>{post.penulis}</span>
                  </span>
                ) : null}
              </>
            )}
          </div>
        </div>

        {post.ringkasan ? (
          <p className="border-l-4 border-accent bg-surface-alt px-3.5 py-3 text-sm font-semibold leading-relaxed text-text">
            {post.ringkasan}
          </p>
        ) : null}

        {isEvent && (post.waktu || post.lokasi) ? (
          <dl className="grid gap-2.5 border-2 border-frame bg-surface p-3.5 text-sm shadow-[3px_3px_0_var(--shadow-color)]">
            <div className="flex items-start gap-2.5">
              <CalendarDays size={16} aria-hidden className="mt-0.5 shrink-0 text-accent" />
              <div className="min-w-0">
                <dt className="eyebrow">Tanggal</dt>
                <dd className="mt-0.5 font-bold text-text">
                  {eventDateLongLabel(post.tanggalMulai, post.tanggalSelesai)}
                </dd>
              </div>
            </div>
            {post.waktu ? (
              <div className="flex items-start gap-2.5">
                <Clock size={16} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                <div className="min-w-0">
                  <dt className="eyebrow">Waktu</dt>
                  <dd className="mt-0.5 font-bold text-text">{post.waktu}</dd>
                </div>
              </div>
            ) : null}
            {post.lokasi ? (
              <div className="flex items-start gap-2.5">
                <MapPin size={16} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                <div className="min-w-0">
                  <dt className="eyebrow">Lokasi</dt>
                  <dd className="mt-0.5 break-words font-bold text-text">{post.lokasi}</dd>
                </div>
              </div>
            ) : null}
          </dl>
        ) : null}

        {paragraphs.length > 0 ? (
          <div className="flex flex-col gap-3">
            {paragraphs.map((paragraph, index) => (
              <p
                key={index}
                className="text-sm leading-relaxed text-text/90 sm:text-[0.95rem]"
              >
                {paragraph}
              </p>
            ))}
          </div>
        ) : !post.ringkasan ? (
          <p className="text-sm leading-relaxed text-muted">
            Belum ada isi konten untuk {isEvent ? "acara" : "berita"} ini.
          </p>
        ) : null}

        {!isEvent && post.penulis ? (
          <p className="border-t-2 border-border pt-3 text-xs text-muted">
            Ditulis oleh <strong className="text-text">{post.penulis}</strong> · HIMA TI
            POLNES
          </p>
        ) : null}

        {isEvent && !registerUrl ? (
          <p className="border-2 border-dashed border-border bg-surface-alt p-3 text-xs leading-relaxed text-muted">
            Informasi pendaftaran dan narahubung dapat ditanyakan ke contact person HIMA TI
            POLNES di halaman utama.
          </p>
        ) : null}
      </article>
    </Drawer>
  );
}
