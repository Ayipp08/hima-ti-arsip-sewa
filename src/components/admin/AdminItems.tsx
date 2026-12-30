"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ImageOff,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Wrench,
  X,
} from "lucide-react";
import { AdminToast, type ToastMessage } from "@/components/admin/AdminToast";
import { ItemFormDrawer } from "@/components/admin/ItemFormDrawer";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { ItemCover } from "@/components/public/ItemCover";
import {
  KATEGORI_LIST,
  KATEGORI_META,
  TIPE_LAYANAN_LABEL,
  type Kategori,
} from "@/lib/constants";
import type { ContactDTO, ItemDTO } from "@/lib/types";
import { formatRupiah, formatWaDisplay } from "@/lib/utils";

type ArchiveFilter = "AKTIF" | "ARSIP" | "SEMUA";

interface ApiResult {
  ok?: boolean;
  error?: string;
  message?: string;
}

export function AdminItems({
  items,
  contacts,
}: {
  items: ItemDTO[];
  contacts: ContactDTO[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [kategori, setKategori] = useState<Kategori | "ALL">("ALL");
  const [archive, setArchive] = useState<ArchiveFilter>("AKTIF");
  const [form, setForm] = useState<{ open: boolean; item: ItemDTO | null }>({
    open: false,
    item: null,
  });
  const [busyId, setBusyId] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const stats = useMemo(() => {
    let aktif = 0;
    let arsip = 0;
    let tanpaFoto = 0;
    let maintenance = 0;
    for (const item of items) {
      if (item.archivedAt) {
        arsip += 1;
      } else {
        aktif += 1;
        if (!item.fotoUrl) tanpaFoto += 1;
        if (item.statusFisik === "MAINTENANCE") maintenance += 1;
      }
    }
    return { aktif, arsip, tanpaFoto, maintenance };
  }, [items]);

  const hasFilter = search.trim() !== "" || kategori !== "ALL" || archive !== "AKTIF";

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      if (archive === "AKTIF" && item.archivedAt) return false;
      if (archive === "ARSIP" && !item.archivedAt) return false;
      if (kategori !== "ALL" && item.kategori !== kategori) return false;
      if (query) {
        const haystack = [
          item.kode,
          item.nama,
          item.kategori,
          item.deskripsi,
          item.cp?.nama ?? "",
          ...item.kelengkapan,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [items, archive, kategori, search]);

  const resetFilters = useCallback(() => {
    setSearch("");
    setKategori("ALL");
    setArchive("AKTIF");
  }, []);

  const openForm = useCallback((item: ItemDTO | null) => {
    setForm({ open: true, item });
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

  const handleArchive = useCallback(
    async (item: ItemDTO) => {
      if (busyId !== null) return;
      const confirmed = window.confirm(
        `Arsipkan "${item.nama}" (${item.kode})?\n\nBarang akan hilang dari katalog publik, tetapi riwayat transaksi tetap aman. Kamu bisa memulihkannya kapan saja.`,
      );
      if (!confirmed) return;
      setBusyId(item.id);
      try {
        const response = await fetch(`/api/admin/items/${item.id}`, { method: "DELETE" });
        const data = (await response.json().catch(() => ({}))) as ApiResult;
        if (!response.ok || !data.ok) {
          setToast({ tone: "error", text: data.error || "Gagal mengarsipkan barang." });
          return;
        }
        setToast({ tone: "success", text: data.message || `${item.nama} diarsipkan.` });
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

  const handleRestore = useCallback(
    async (item: ItemDTO) => {
      if (busyId !== null) return;
      setBusyId(item.id);
      try {
        const response = await fetch(`/api/admin/items/${item.id}`, { method: "POST" });
        const data = (await response.json().catch(() => ({}))) as ApiResult;
        if (!response.ok || !data.ok) {
          setToast({ tone: "error", text: data.error || "Gagal memulihkan barang." });
          return;
        }
        setToast({
          tone: "success",
          text: data.message || `${item.nama} dikembalikan ke katalog.`,
        });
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

  const statCards = [
    { label: "Barang aktif", value: stats.aktif, icon: Package, tone: "var(--tone-blue)" },
    { label: "Tanpa foto", value: stats.tanpaFoto, icon: ImageOff, tone: "var(--tone-amber)" },
    { label: "Maintenance", value: stats.maintenance, icon: Wrench, tone: "var(--tone-red)" },
    { label: "Diarsipkan", value: stats.arsip, icon: Archive, tone: "var(--tone-neutral)" },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* ================= HEADER ================= */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="eyebrow">Katalog &amp; inventaris</div>
          <h1 className="display mt-1.5 text-4xl leading-none text-text sm:text-5xl">
            Barang<span className="text-accent">.</span>
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted">
            Kelola barang, tarif sewa, stok, contact person, dan foto yang tampil di katalog
            publik. Foto yang diunggah langsung menggantikan sampul placeholder di katalog.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary shrink-0 self-start sm:self-auto"
          onClick={() => openForm(null)}
        >
          <Plus size={16} aria-hidden />
          Tambah Barang
        </button>
      </header>

      {/* ================= STATISTIK ================= */}
      <section aria-label="Statistik barang" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="panel-soft flex items-center gap-3 p-3"
              style={{ borderLeft: `5px solid ${card.tone}` }}
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-frame bg-surface-alt"
                style={{ color: card.tone }}
              >
                <Icon size={19} aria-hidden />
              </span>
              <div className="min-w-0">
                <div className="font-mono text-[0.6rem] font-bold uppercase tracking-[0.08em] text-muted">
                  {card.label}
                </div>
                <div className="display text-3xl leading-none text-text">{card.value}</div>
              </div>
            </div>
          );
        })}
      </section>

      {/* ================= DAFTAR BARANG ================= */}
      <section className="panel hard-sm" aria-labelledby="daftar-barang-title">
        <div className="flex flex-col gap-3 border-b-2 border-frame p-3 sm:p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2
                id="daftar-barang-title"
                className="display text-2xl leading-none text-text sm:text-[1.75rem]"
              >
                Daftar barang
              </h2>
              <p className="mt-1.5 text-xs text-muted" aria-live="polite">
                Menampilkan <strong className="text-text">{filtered.length}</strong> dari{" "}
                {items.length} barang
              </p>
            </div>
            {hasFilter ? (
              <button type="button" className="btn btn-sm" onClick={resetFilters}>
                <X size={14} aria-hidden />
                Reset filter
              </button>
            ) : null}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <label className="block">
              <span className="field-label">Cari barang</span>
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
                  placeholder="Kode, nama barang, kategori, CP…"
                  maxLength={120}
                />
              </span>
            </label>
            <label className="block">
              <span className="field-label">Kategori</span>
              <select
                className="field"
                value={kategori}
                onChange={(event) => setKategori(event.target.value as Kategori | "ALL")}
              >
                <option value="ALL">Semua kategori</option>
                {KATEGORI_LIST.map((value) => (
                  <option key={value} value={value}>
                    {KATEGORI_META[value].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow text-[0.58rem]">Tampilkan</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter arsip barang">
              {(
                [
                  { value: "AKTIF", label: `Aktif (${stats.aktif})` },
                  { value: "ARSIP", label: `Arsip (${stats.arsip})` },
                  { value: "SEMUA", label: `Semua (${items.length})` },
                ] as Array<{ value: ArchiveFilter; label: string }>
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="filter-pill"
                  data-active={archive === option.value}
                  aria-pressed={archive === option.value}
                  onClick={() => setArchive(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center border-2 border-frame bg-surface-alt">
              <Package size={26} aria-hidden className="text-accent" />
            </span>
            <div>
              <p className="display text-2xl leading-none text-text">Tidak ada barang</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                {hasFilter
                  ? "Tidak ada barang yang cocok dengan filter saat ini. Longgarkan filter atau reset pencarian."
                  : "Belum ada barang di katalog. Tambahkan barang pertama untuk mulai menampilkannya di halaman publik."}
              </p>
            </div>
            {hasFilter ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={resetFilters}>
                Reset filter
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => openForm(null)}
              >
                <Plus size={14} aria-hidden />
                Tambah Barang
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
                      <th>Barang</th>
                      <th>Layanan &amp; tarif</th>
                      <th>Contact person</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((item) => {
                      const busy = busyId === item.id;
                      return (
                        <tr key={item.id}>
                          <td>
                            <div className="flex items-center gap-2.5">
                              <ItemCover
                                nama={item.nama}
                                kode={item.kode}
                                kategori={item.kategori}
                                fotoUrl={item.fotoUrl}
                                size="thumb"
                                className="w-12 shrink-0 border-2 border-frame"
                              />
                              <div className="min-w-0">
                                <div className="font-mono text-[0.66rem] font-bold text-accent">
                                  {item.kode}
                                </div>
                                <div className="mt-0.5 max-w-[240px] break-words text-sm font-extrabold leading-snug text-text">
                                  {item.nama}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                  <ToneBadge tone="neutral">{KATEGORI_META[item.kategori].label}</ToneBadge>
                                  {!item.fotoUrl ? (
                                    <ToneBadge tone="amber">Tanpa foto</ToneBadge>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="text-xs font-bold text-text">
                              {TIPE_LAYANAN_LABEL[item.tipeLayanan]}
                            </div>
                            <div className="mt-0.5 font-mono text-[0.68rem] text-muted">
                              {item.tipeLayanan === "INTERNAL"
                                ? "Gratis (internal)"
                                : `${formatRupiah(item.tarifSewa)} / hari`}
                            </div>
                            <div className="mt-0.5 font-mono text-[0.64rem] text-muted">
                              Stok {item.stokTotal} unit
                            </div>
                          </td>
                          <td>
                            {item.cp ? (
                              <>
                                <div className="max-w-[170px] truncate text-xs font-bold text-text">
                                  {item.cp.nama}
                                </div>
                                <div className="mt-0.5 font-mono text-[0.64rem] text-muted">
                                  {formatWaDisplay(item.cp.noWa)}
                                </div>
                              </>
                            ) : (
                              <span className="text-xs text-muted">Tanpa CP</span>
                            )}
                          </td>
                          <td>
                            <div className="flex flex-wrap gap-1.5">
                              {item.archivedAt ? (
                                <ToneBadge tone="neutral">Arsip</ToneBadge>
                              ) : item.statusFisik === "MAINTENANCE" ? (
                                <ToneBadge tone="amber">Maintenance</ToneBadge>
                              ) : (
                                <ToneBadge tone="green">Normal</ToneBadge>
                              )}
                            </div>
                          </td>
                          <td>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => openForm(item)}
                              >
                                <Pencil size={14} aria-hidden />
                                Edit
                              </button>
                              {item.archivedAt ? (
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => handleRestore(item)}
                                  disabled={busy}
                                >
                                  {busy ? (
                                    <span className="spinner" aria-hidden />
                                  ) : (
                                    <RotateCcw size={14} aria-hidden />
                                  )}
                                  Pulihkan
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger"
                                  onClick={() => handleArchive(item)}
                                  disabled={busy}
                                >
                                  {busy ? (
                                    <span className="spinner" aria-hidden />
                                  ) : (
                                    <Archive size={14} aria-hidden />
                                  )}
                                  Arsipkan
                                </button>
                              )}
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
              {filtered.map((item) => {
                const busy = busyId === item.id;
                return (
                  <li key={item.id} className="panel-soft p-3">
                    <div className="flex items-start gap-3">
                      <ItemCover
                        nama={item.nama}
                        kode={item.kode}
                        kategori={item.kategori}
                        fotoUrl={item.fotoUrl}
                        size="thumb"
                        className="w-[68px] shrink-0 border-2 border-frame"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-[0.66rem] font-bold text-accent">
                          {item.kode}
                        </div>
                        <p className="mt-0.5 break-words text-sm font-extrabold leading-snug text-text">
                          {item.nama}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <ToneBadge tone="neutral">{item.kategori}</ToneBadge>
                          {item.archivedAt ? (
                            <ToneBadge tone="neutral">Arsip</ToneBadge>
                          ) : item.statusFisik === "MAINTENANCE" ? (
                            <ToneBadge tone="amber">Maintenance</ToneBadge>
                          ) : (
                            <ToneBadge tone="green">Normal</ToneBadge>
                          )}
                          {!item.fotoUrl ? <ToneBadge tone="amber">Tanpa foto</ToneBadge> : null}
                        </div>
                      </div>
                    </div>

                    <dl className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <dt className="eyebrow text-[0.54rem]">Layanan</dt>
                        <dd className="mt-0.5 font-semibold text-text">
                          {TIPE_LAYANAN_LABEL[item.tipeLayanan]}
                        </dd>
                        <dd className="font-mono text-[0.64rem] text-muted">
                          {item.tipeLayanan === "INTERNAL"
                            ? "Gratis"
                            : `${formatRupiah(item.tarifSewa)} / hari`}
                        </dd>
                      </div>
                      <div>
                        <dt className="eyebrow text-[0.54rem]">Stok &amp; CP</dt>
                        <dd className="mt-0.5 font-semibold text-text">{item.stokTotal} unit</dd>
                        <dd className="truncate text-[0.68rem] text-muted">
                          {item.cp ? item.cp.nama : "Tanpa CP"}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        className="btn btn-sm flex-1"
                        onClick={() => openForm(item)}
                      >
                        <Pencil size={14} aria-hidden />
                        Edit
                      </button>
                      {item.archivedAt ? (
                        <button
                          type="button"
                          className="btn btn-sm flex-1"
                          onClick={() => handleRestore(item)}
                          disabled={busy}
                        >
                          {busy ? (
                            <span className="spinner" aria-hidden />
                          ) : (
                            <RotateCcw size={14} aria-hidden />
                          )}
                          Pulihkan
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-danger flex-1"
                          onClick={() => handleArchive(item)}
                          disabled={busy}
                        >
                          {busy ? (
                            <span className="spinner" aria-hidden />
                          ) : (
                            <Archive size={14} aria-hidden />
                          )}
                          Arsipkan
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <ItemFormDrawer
        key={form.item?.id ?? "new"}
        open={form.open}
        item={form.item}
        contacts={contacts}
        onClose={closeForm}
        onSaved={handleSaved}
      />

      <AdminToast toast={toast} onClose={closeToast} />
    </div>
  );
}
