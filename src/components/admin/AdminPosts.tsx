"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Newspaper,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AdminToast, type ToastMessage } from "@/components/admin/AdminToast";
import { PostFormDrawer } from "@/components/admin/PostFormDrawer";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { PosterMedia } from "@/components/public/PosterMedia";
import {
  JENIS_POST_LABEL,
  JENIS_POST_TONE,
  type JenisPost,
} from "@/lib/constants";
import { eventDateLabel } from "@/lib/post-format";
import type { PostDTO } from "@/lib/types";
import { cn, formatDateID } from "@/lib/utils";

type FilterJenis = "ALL" | JenisPost;

const FILTERS: Array<{ value: FilterJenis; label: string }> = [
  { value: "ALL", label: "Semua" },
  { value: "BERITA", label: "Berita" },
  { value: "EVENT", label: "Acara" },
];

interface ApiResult {
  ok?: boolean;
  error?: string;
  message?: string;
}

interface FormState {
  open: boolean;
  post: PostDTO | null;
  defaultJenis: JenisPost;
  seq: number;
}

/** Panel admin: kelola berita & agenda homepage beserta poster/pamflet. */
export function AdminPosts({ posts, today }: { posts: PostDTO[]; today: string }) {
  const router = useRouter();
  const [filter, setFilter] = useState<FilterJenis>("ALL");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<FormState>({
    open: false,
    post: null,
    defaultJenis: "BERITA",
    seq: 0,
  });
  const [busyId, setBusyId] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return posts.filter((post) => {
      if (filter !== "ALL" && post.jenis !== filter) return false;
      if (!query) return true;
      return [
        post.judul,
        post.kategori,
        post.ringkasan,
        post.lokasi,
        post.penulis,
        JENIS_POST_LABEL[post.jenis],
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [posts, filter, search]);

  const newsCount = posts.filter((post) => post.jenis === "BERITA").length;
  const eventCount = posts.filter((post) => post.jenis === "EVENT").length;
  const draftCount = posts.filter((post) => !post.published).length;
  const upcomingCount = posts.filter(
    (post) =>
      post.jenis === "EVENT" &&
      post.published &&
      (post.tanggalSelesai || post.tanggalMulai) >= today,
  ).length;

  const openForm = useCallback((post: PostDTO | null, defaultJenis: JenisPost = "BERITA") => {
    setForm((previous) => ({
      open: true,
      post,
      defaultJenis,
      seq: previous.seq + 1,
    }));
  }, []);

  const closeForm = useCallback(() => {
    setForm((previous) => ({ ...previous, open: false }));
  }, []);

  const handleSaved = useCallback(
    (message: string) => {
      setToast({ tone: "success", text: message });
      router.refresh();
    },
    [router],
  );

  const closeToast = useCallback(() => setToast(null), []);

  const handleDelete = useCallback(
    async (post: PostDTO) => {
      if (busyId !== null) return;
      const label = JENIS_POST_LABEL[post.jenis].toLowerCase();
      const confirmed = window.confirm(
        `Hapus ${label} "${post.judul}"?${
          post.posterUrl ? " Poster/pamflet yang tersimpan ikut terhapus." : ""
        }\n\nTindakan ini tidak dapat dibatalkan.`,
      );
      if (!confirmed) return;
      setBusyId(post.id);
      try {
        const response = await fetch(`/api/admin/posts/${post.id}`, { method: "DELETE" });
        const data = (await response.json().catch(() => ({}))) as ApiResult;
        if (!response.ok || !data.ok) {
          setToast({ tone: "error", text: data.error || "Gagal menghapus konten." });
          return;
        }
        setToast({ tone: "success", text: data.message || `"${post.judul}" berhasil dihapus.` });
        router.refresh();
      } catch {
        setToast({
          tone: "error",
          text: "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.",
        });
      } finally {
        setBusyId(null);
      }
    },
    [busyId, router],
  );

  const isEventDone = useCallback(
    (post: PostDTO) => post.jenis === "EVENT" && (post.tanggalSelesai || post.tanggalMulai) < today,
    [today],
  );

  const dateSummary = (post: PostDTO) =>
    post.jenis === "EVENT"
      ? eventDateLabel(post.tanggalMulai, post.tanggalSelesai)
      : formatDateID(post.tanggalMulai);

  return (
    <div className="flex flex-col gap-5">
      {/* ================= HEADER ================= */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="eyebrow">Konten homepage</div>
          <h1 className="display mt-1.5 text-4xl leading-none text-text sm:text-5xl">
            Berita &amp; Acara<span className="text-accent">.</span>
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted">
            Tulis berita terbaru dan agenda kegiatan HIMA TI POLNES, lengkap dengan unggah
            poster/pamflet. Konten yang diterbitkan tampil di homepage sebelum katalog
            penyewaan.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <button
            type="button"
            className="btn"
            onClick={() => openForm(null, "EVENT")}
          >
            <CalendarDays size={16} aria-hidden />
            Tambah Acara
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openForm(null, "BERITA")}
          >
            <Plus size={16} aria-hidden />
            Tulis Berita
          </button>
        </div>
      </header>

      {/* ================= RINGKASAN ================= */}
      <div className="alert alert--info" role="status">
        <Newspaper size={18} aria-hidden className="mt-0.5 shrink-0" />
        <div className="min-w-0 text-xs leading-relaxed sm:text-sm">
          <p className="font-extrabold">
            {newsCount} berita · {eventCount} acara ({upcomingCount} mendatang) · {draftCount}{" "}
            draf
          </p>
          <p className="mt-1">
            Tiap bagian punya halaman sendiri: <strong>Beranda</strong> (/) →{' '}
            <strong>Berita</strong> (/berita) → <strong>Agenda</strong> (/agenda) →{' '}
            <strong>Katalog Penyewaan</strong> (/katalog). Agenda otomatis tidak tampil di
            halaman Agenda setelah tanggal selesainya terlewati; berita selalu tampil di
            halaman Berita bila diterbitkan. Poster/pamflet JPG/PNG/WebP maks. 5 MB dikonversi
            otomatis ke WebP.
          </p>
        </div>
      </div>

      {/* ================= DAFTAR KONTEN ================= */}
      <section className="panel hard-sm" aria-labelledby="daftar-konten-title">
        <div className="flex flex-col gap-3 border-b-2 border-frame p-3 sm:p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2
                id="daftar-konten-title"
                className="display text-2xl leading-none text-text sm:text-[1.75rem]"
              >
                Daftar konten
              </h2>
              <p className="mt-1.5 text-xs text-muted" aria-live="polite">
                Menampilkan <strong className="text-text">{filtered.length}</strong> dari{" "}
                {posts.length} konten
              </p>
            </div>
            {search.trim() ? (
              <button type="button" className="btn btn-sm" onClick={() => setSearch("")}>
                <X size={14} aria-hidden />
                Reset pencarian
              </button>
            ) : null}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div
              className="flex flex-wrap gap-1.5"
              role="tablist"
              aria-label="Filter jenis konten"
            >
              {FILTERS.map((item) => {
                const active = filter === item.value;
                const count =
                  item.value === "ALL"
                    ? posts.length
                    : posts.filter((post) => post.jenis === item.value).length;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={cn("filter-pill", active && "gap-1.5")}
                    data-active={active}
                    onClick={() => setFilter(item.value)}
                  >
                    {item.label}
                    <span className="font-mono text-[0.62rem] opacity-75">{count}</span>
                  </button>
                );
              })}
            </div>

            <label className="block w-full sm:max-w-xs">
              <span className="field-label">Cari konten</span>
              <span className="relative block">
                <Search
                  size={16}
                  aria-hidden
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  type="search"
                  className="field pl-9"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Judul, kategori, lokasi, penulis…"
                  maxLength={120}
                />
              </span>
            </label>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center border-2 border-frame bg-surface-alt">
              <Newspaper size={26} aria-hidden className="text-accent" />
            </span>
            <div>
              <p className="display text-2xl leading-none text-text">Tidak ada konten</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                {posts.length === 0
                  ? "Belum ada berita atau acara. Tulis berita pertama atau tambahkan agenda kegiatan agar homepage menampilkan kabar terbaru."
                  : "Tidak ada konten yang cocok dengan filter atau pencarian."}
              </p>
            </div>
            {search.trim() || filter !== "ALL" ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setSearch("");
                  setFilter("ALL");
                }}
              >
                Reset filter
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => openForm(null, "BERITA")}
              >
                <Plus size={14} aria-hidden />
                Tulis Berita
              </button>
            )}
          </div>
        ) : (
          <>
            {/* ===== TABEL DESKTOP ===== */}
            <div className="hidden lg:block">
              <div className="overflow-x-auto">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Konten</th>
                      <th>Jenis</th>
                      <th>Tanggal</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((post) => {
                      const busy = busyId === post.id;
                      const done = isEventDone(post);
                      return (
                        <tr key={post.id}>
                          <td>
                            <div className="flex items-center gap-2.5">
                              <div className="w-12 shrink-0 overflow-hidden border-2 border-frame">
                                <PosterMedia post={post} variant="thumb" />
                              </div>
                              <div className="min-w-0">
                                <div className="max-w-[300px] break-words text-sm font-extrabold leading-snug text-text">
                                  {post.judul}
                                </div>
                                <div className="mt-0.5 max-w-[300px] truncate text-xs text-muted">
                                  {[post.kategori, post.penulis || post.lokasi]
                                    .filter(Boolean)
                                    .join(" · ") || "Tanpa kategori"}
                                </div>
                                <div className="mt-0.5 font-mono text-[0.6rem] text-muted">
                                  {post.posterUrl ? "Poster terunggah" : "Sampul grafis bawaan"}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <ToneBadge tone={JENIS_POST_TONE[post.jenis]}>
                              {JENIS_POST_LABEL[post.jenis]}
                            </ToneBadge>
                          </td>
                          <td>
                            <div className="text-xs font-bold text-text">
                              {dateSummary(post)}
                            </div>
                            {post.jenis === "EVENT" ? (
                              <div className="mt-1 font-mono text-[0.6rem] uppercase tracking-[0.04em] text-muted">
                                {done ? "Sudah lewat" : "Mendatang"}
                              </div>
                            ) : null}
                          </td>
                          <td>
                            {!post.published ? (
                              <ToneBadge tone="amber">Draf</ToneBadge>
                            ) : done ? (
                              <ToneBadge tone="neutral">Agenda lewat</ToneBadge>
                            ) : (
                              <ToneBadge tone="green">Terbit</ToneBadge>
                            )}
                          </td>
                          <td>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => openForm(post, post.jenis)}
                              >
                                <Pencil size={14} aria-hidden />
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-danger"
                                onClick={() => handleDelete(post)}
                                disabled={busy}
                              >
                                {busy ? (
                                  <span className="spinner" aria-hidden />
                                ) : (
                                  <Trash2 size={14} aria-hidden />
                                )}
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ===== KARTU MOBILE ===== */}
            <ul className="flex flex-col gap-2.5 p-3 lg:hidden">
              {filtered.map((post) => {
                const busy = busyId === post.id;
                const done = isEventDone(post);
                return (
                  <li key={post.id} className="panel-soft p-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-14 shrink-0 overflow-hidden border-2 border-frame">
                        <PosterMedia post={post} variant="thumb" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-extrabold leading-snug text-text">
                          {post.judul}
                        </p>
                        <p className="mt-0.5 break-words text-xs text-muted">
                          {[post.kategori, post.penulis || post.lokasi]
                            .filter(Boolean)
                            .join(" · ") || "Tanpa kategori"}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <ToneBadge tone={JENIS_POST_TONE[post.jenis]}>
                            {JENIS_POST_LABEL[post.jenis]}
                          </ToneBadge>
                          {!post.published ? (
                            <ToneBadge tone="amber">Draf</ToneBadge>
                          ) : done ? (
                            <ToneBadge tone="neutral">Agenda lewat</ToneBadge>
                          ) : (
                            <ToneBadge tone="green">Terbit</ToneBadge>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center gap-2 border-2 border-border bg-surface-alt px-2.5 py-2 text-xs text-muted">
                      <CalendarDays size={14} aria-hidden className="shrink-0 text-accent" />
                      <span className="min-w-0 flex-1 font-semibold text-text">
                        {dateSummary(post)}
                      </span>
                      <span className="shrink-0 font-mono text-[0.58rem] uppercase tracking-[0.04em]">
                        {post.jenis === "EVENT"
                          ? done
                            ? "Lewat"
                            : "Mendatang"
                          : post.posterUrl
                            ? "Poster"
                            : "Grafis"}
                      </span>
                    </div>

                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        className="btn btn-sm flex-1"
                        onClick={() => openForm(post, post.jenis)}
                      >
                        <Pencil size={14} aria-hidden />
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger flex-1"
                        onClick={() => handleDelete(post)}
                        disabled={busy}
                      >
                        {busy ? (
                          <span className="spinner" aria-hidden />
                        ) : (
                          <Trash2 size={14} aria-hidden />
                        )}
                        Hapus
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <PostFormDrawer
        key={`${form.post?.id ?? "new"}-${form.seq}`}
        open={form.open}
        post={form.post}
        defaultJenis={form.defaultJenis}
        onClose={closeForm}
        onSaved={handleSaved}
      />

      <AdminToast toast={toast} onClose={closeToast} />
    </div>
  );
}
