"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  FileCheck2,
  FileUp,
  PackageOpen,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { ItemCover } from "@/components/public/ItemCover";
import { ItemDetailSheet } from "@/components/public/ItemDetailSheet";
import { PageHero } from "@/components/public/PageHero";
import { useCart } from "@/components/providers/CartProvider";
import { Drawer } from "@/components/ui/Drawer";
import {
  KATEGORI_ALL,
  KATEGORI_LIST,
  KATEGORI_META,
  type KategoriFilter,
} from "@/lib/constants";
import type {
  AvailabilityDTO,
  CatalogItemDTO,
  KatalogStatus,
} from "@/lib/types";
import {
  addDaysISO,
  cn,
  daysInclusive,
  formatDateID,
  formatRupiah,
  todayISO,
} from "@/lib/utils";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const CATEGORY_TABS: Array<{ value: KategoriFilter; label: string }> = [
  { value: KATEGORI_ALL, label: "ALL" },
  ...KATEGORI_LIST.map((kategori) => ({ value: kategori as KategoriFilter, label: kategori })),
];

const STATUS_PILL: Record<
  KatalogStatus,
  { label: string; tone: "green" | "blue" | "red" }
> = {
  READY: { label: "READY", tone: "green" },
  DIPINJAM: { label: "DIPINJAM", tone: "blue" },
  MAINTENANCE: { label: "MAINTENANCE", tone: "red" },
};

type AvailMap = Record<number, { tersedia: number; status: KatalogStatus }>;

interface CatalogExperienceProps {
  items: CatalogItemDTO[];
  defaultStart: string;
  defaultEnd: string;
}

export function CatalogExperience({
  items,
  defaultStart,
  defaultEnd,
}: CatalogExperienceProps) {
  const reduceMotion = useReducedMotion();
  const {
    range,
    setRange,
    hydrated,
    addItem,
    itemCount,
    openCart,
  } = useCart();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<KategoriFilter>(KATEGORI_ALL);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);
  const [availError, setAvailError] = useState<string | null>(null);

  const [avail, setAvail] = useState<AvailMap>(() => {
    const initial: AvailMap = {};
    for (const item of items) {
      initial[item.id] = { tersedia: item.tersedia, status: item.statusKatalog };
    }
    return initial;
  });

  const fetchedKeyRef = useRef(`${defaultStart}|${defaultEnd}`);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  // Ambil ulang ketersediaan setiap rentang tanggal berubah (setelah hidrasi).
  useEffect(() => {
    if (!hydrated) return;
    if (range.end < range.start) return;
    const key = `${range.start}|${range.end}`;
    if (key === fetchedKeyRef.current) return;

    const controller = new AbortController();
    setChecking(true);
    setAvailError(null);

    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/availability?start=${encodeURIComponent(range.start)}&end=${encodeURIComponent(range.end)}`,
          { signal: controller.signal, cache: "no-store" },
        );
        const data = (await response.json()) as {
          ok?: boolean;
          error?: string;
          items?: AvailabilityDTO[];
        };
        if (!response.ok || !data.ok || !Array.isArray(data.items)) {
          throw new Error(data.error || "Gagal memeriksa ketersediaan.");
        }
        const next: AvailMap = {};
        for (const row of data.items) {
          next[row.itemId] = { tersedia: row.tersedia, status: row.status };
        }
        fetchedKeyRef.current = key;
        setAvail(next);
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          setAvailError(
            "Ketersediaan untuk tanggal ini belum berhasil dimuat. Coba ubah tanggal atau muat ulang halaman.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [range.start, range.end, hydrated]);

  const merged = useMemo<CatalogItemDTO[]>(
    () =>
      items.map((item) => {
        const info = avail[item.id];
        if (!info) return item;
        return { ...item, tersedia: info.tersedia, statusKatalog: info.status };
      }),
    [items, avail],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return merged.filter((item) => {
      if (category !== KATEGORI_ALL && item.kategori !== category) return false;
      if (onlyAvailable && item.statusKatalog !== "READY") return false;
      if (q) {
        const haystack = `${item.nama} ${item.kode} ${item.kategori} ${item.deskripsi} ${item.kelengkapan.join(" ")}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [merged, category, onlyAvailable, query]);

  const days = daysInclusive(range.start, range.end) || 1;
  const filtersActive = query.trim() !== "" || category !== KATEGORI_ALL || onlyAvailable;
  const activeFilterCount = (category !== KATEGORI_ALL ? 1 : 0) + (onlyAvailable ? 1 : 0);

  const detailItem = detailId != null ? merged.find((item) => item.id === detailId) ?? null : null;

  const handleAdd = useCallback(
    (item: CatalogItemDTO, qty = 1) => {
      if (item.statusKatalog !== "READY" || item.tersedia <= 0) return;
      addItem(
        {
          itemId: item.id,
          kode: item.kode,
          nama: item.nama,
          kategori: item.kategori,
          tipeLayanan: item.tipeLayanan,
          tarifSewa: item.tarifSewa,
          fotoUrl: item.fotoUrl,
          stokTotal: item.stokTotal,
        },
        item.tersedia,
        qty,
      );
      showToast(`${item.nama} ditambahkan ke keranjang.`);
    },
    [addItem, showToast],
  );

  const handleStartChange = (value: string) => {
    if (!value) return;
    setRange({ start: value, end: range.end < value ? value : range.end });
  };

  const handleEndChange = (value: string) => {
    if (!value) return;
    setRange({ start: range.start, end: value < range.start ? range.start : value });
  };

  const resetFilters = () => {
    setQuery("");
    setCategory(KATEGORI_ALL);
    setOnlyAvailable(false);
  };

  const resetDates = () => {
    const today = todayISO();
    setRange({ start: today, end: addDaysISO(today, 2) });
  };

  return (
    <>
      {/* ================= HEADER KATALOG ================= */}
      <PageHero
        eyebrow={`Katalog penyewaan · ${new Date().getFullYear()}`}
        marker
        title={
          <>
            Katalog<span className="text-accent">.</span>
          </>
        }
        description="Sewa perlengkapan audio, visual, dan event Departemen Rumah Tangga HIMA TI POLNES. Cek ketersediaan untuk rentang tanggal yang kamu butuhkan, lalu ajukan penyewaan langsung dari keranjang. Pembayaran dilakukan setelah barang dikembalikan."
        aside={
          <div className="flex flex-col gap-3.5">
            <div className="hero-search flex items-center gap-2 px-3">
              <Search size={19} aria-hidden className="shrink-0 text-accent" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari barang, kode, kategori…"
                className="h-12 w-full min-w-0 bg-transparent text-base text-text outline-none placeholder:text-muted sm:text-[0.95rem]"
                aria-label="Cari barang di katalog"
                autoComplete="off"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="flex h-11 w-11 shrink-0 items-center justify-center text-muted hover:text-text"
                  aria-label="Hapus pencarian"
                >
                  <X size={18} aria-hidden />
                </button>
              ) : null}
            </div>

            <div className="panel hard-sm bg-surface p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="eyebrow flex items-center gap-1.5">
                  <CalendarDays size={13} aria-hidden className="text-accent" />
                  Rentang penggunaan
                </span>
                {checking ? (
                  <span className="eyebrow flex items-center gap-1.5 text-accent" role="status">
                    <span className="spinner" aria-hidden />
                    Memeriksa stok
                  </span>
                ) : (
                  <span className="eyebrow">Stok real-time</span>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="field-label">Mulai</span>
                  <input
                    type="date"
                    className="field"
                    value={range.start}
                    onChange={(event) => handleStartChange(event.target.value)}
                  />
                </label>
                <label className="block">
                  <span className="field-label">Selesai</span>
                  <input
                    type="date"
                    className="field"
                    value={range.end}
                    min={range.start}
                    onChange={(event) => handleEndChange(event.target.value)}
                  />
                </label>
              </div>
              <p className="field-hint mt-2">
                Dihitung inklusif: <strong>{days} hari</strong> ({formatDateID(range.start)} –{" "}
                {formatDateID(range.end)}).
              </p>
            </div>

            {availError ? (
              <div className="alert alert--warning" role="alert">
                <span>{availError}</span>
              </div>
            ) : null}
          </div>
        }
        below={
          <ul className="mt-7 grid gap-2 border-t-2 border-frame/15 pt-5 text-xs font-semibold text-muted sm:grid-cols-3 sm:gap-4">
            <li className="flex items-center gap-2">
              <ShieldCheck size={16} aria-hidden className="shrink-0 text-accent" />
              Stok dikunci setelah pengajuan disetujui admin
            </li>
            <li className="flex items-center gap-2">
              <FileCheck2 size={16} aria-hidden className="shrink-0 text-accent" />
              Penyewaan tanpa surat · surat opsional bila ada
            </li>
            <li className="flex items-center gap-2">
              <PackageOpen size={16} aria-hidden className="shrink-0 text-accent" />
              Status surat &amp; fisik barang dilacak terpisah
            </li>
          </ul>
        }
      >
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/pinjam"
            className="inline-flex min-h-11 items-center gap-2 border-2 border-frame bg-surface px-3 py-2 text-xs font-bold text-text shadow-[2px_2px_0_var(--shadow-color)] transition-colors hover:text-accent sm:text-sm"
          >
            <FileUp size={15} aria-hidden className="shrink-0 text-accent" />
            <span>
              Peminjaman internal?{" "}
              <span className="underline decoration-accent decoration-2 underline-offset-2">
                Ajukan &amp; unggah surat di sini
              </span>
            </span>
            <ArrowRight size={15} aria-hidden className="shrink-0" />
          </Link>
        </div>
      </PageHero>

      {/* ================= FILTER BAR ================= */}
      <div className="filter-bar" role="region" aria-label="Filter katalog">
        <div className="container-x flex items-center gap-2 py-2">
          <div
            className="no-scrollbar flex flex-1 items-center gap-0.5 overflow-x-auto"
            role="tablist"
            aria-label="Kategori barang"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className="cat-tab"
                  data-active={active}
                  onClick={() => setCategory(tab.value)}
                >
                  {active ? (
                    <motion.span
                      layoutId="category-pill"
                      className="cat-tab-pill"
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 430, damping: 34 }
                      }
                    />
                  ) : null}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden items-center gap-1.5 lg:flex">
            <button
              type="button"
              className="filter-pill"
              data-active={onlyAvailable}
              onClick={() => setOnlyAvailable((value) => !value)}
              aria-pressed={onlyAvailable}
            >
              {onlyAvailable ? <Check size={13} aria-hidden className="mr-1" /> : null}
              Tersedia
            </button>
          </div>

          <div className="shrink-0 lg:hidden">
            <button
              type="button"
              className="btn btn-sm relative"
              onClick={() => setFilterOpen(true)}
              aria-label={`Buka filter lanjutan${activeFilterCount > 0 ? `, ${activeFilterCount} filter aktif` : ""}`}
            >
              <SlidersHorizontal size={15} aria-hidden />
              <span className="hidden sm:inline">Filter</span>
              {activeFilterCount > 0 ? (
                <span className="inline-flex h-5 min-w-5 items-center justify-center bg-accent px-1 font-mono text-[0.62rem] text-[var(--accent-contrast)]">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
          </div>
        </div>
      </div>

      {/* ================= GRID KATALOG ================= */}
      <section className="container-x py-7 sm:py-10" aria-label="Daftar barang katalog">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3 sm:mb-6">
          <div>
            <div className="eyebrow">Hasil katalog</div>
            <h2 className="display mt-1 text-2xl leading-[1.05] text-text sm:text-3xl">
              {filtered.length} Barang{" "}
              <span className="text-muted">
                · {formatDateID(range.start)}
                {range.start !== range.end ? ` – ${formatDateID(range.end)}` : ""}
              </span>
            </h2>
          </div>
          {filtersActive ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
              <RotateCcw size={14} aria-hidden />
              Reset filter
            </button>
          ) : null}
        </div>

        {filtered.length === 0 ? (
          <div className="panel hard flex flex-col items-center justify-center gap-4 px-5 py-14 text-center">
            <div className="flex h-16 w-16 items-center justify-center border-2 border-frame bg-surface-alt shadow-[3px_3px_0_var(--shadow-color)]">
              <PackageOpen size={28} aria-hidden className="text-accent" />
            </div>
            <div>
              <p className="display text-2xl sm:text-3xl">Barang tidak ditemukan</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                Coba kata kunci lain, longgarkan filter kategori/tipe, atau ubah rentang
                tanggal. Bila stok sedang kosong, hubungi CP untuk informasi ketersediaan.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className="btn btn-primary" onClick={resetFilters}>
                <RotateCcw size={15} aria-hidden />
                Reset filter
              </button>
              <button type="button" className="btn" onClick={resetDates}>
                <CalendarDays size={15} aria-hidden />
                Pakai tanggal awal
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            <AnimatePresence mode="popLayout" initial={false}>
              {filtered.map((item, index) => {
                const inCart = itemCount(item.id);
                const ready = item.statusKatalog === "READY";
                const canAdd = ready && inCart < item.tersedia;
                const pill = STATUS_PILL[item.statusKatalog];
                const addLabel =
                  !ready ? "Tidak tersedia" : canAdd ? "Tambah ke keranjang" : "Jumlah maksimal di keranjang";
                const addText = !ready ? "Habis" : inCart > 0 ? "Keranjang" : "Keranjang";
                return (
                  <motion.div
                    key={item.id}
                    layout={!reduceMotion}
                    initial={reduceMotion ? false : { opacity: 0, y: 18, rotate: -1 }}
                    animate={{ opacity: 1, y: 0, rotate: 0 }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { duration: 0.34, ease: EASE, delay: Math.min(index, 7) * 0.045 }
                    }
                    className="h-full"
                  >
                    <article className="panel comic-card hard group flex h-full flex-col">
                      <button
                        type="button"
                        onClick={() => setDetailId(item.id)}
                        className="relative block w-full overflow-hidden border-b-2 border-frame text-left"
                        aria-label={`Lihat detail ${item.nama}`}
                      >
                        <ItemCover
                          size="card"
                          nama={item.nama}
                          kode={item.kode}
                          kategori={item.kategori}
                          fotoUrl={item.fotoUrl}
                        />
                        <span className="absolute left-2 top-2 z-10 sm:left-2.5 sm:top-2.5">
                          <ToneBadge tone={pill.tone} solid className="text-[0.56rem] sm:text-[0.62rem]">
                            {pill.label}
                          </ToneBadge>
                        </span>
                      </button>

                      <div className="flex flex-1 flex-col p-2.5 sm:p-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="eyebrow truncate text-[0.54rem] sm:text-[0.62rem]">
                            {item.kode} · {KATEGORI_META[item.kategori].label}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setDetailId(item.id)}
                          className="mt-1.5 flex min-h-11 w-full items-center text-left"
                        >
                          <h3 className="line-clamp-2 text-[0.92rem] font-extrabold leading-tight text-text sm:text-base">
                            {item.nama}
                          </h3>
                        </button>

                        <div className="mt-2 flex flex-1 items-end justify-between gap-2">
                          <div className="min-w-0">
                            <div className="leading-tight">
                              <span className="price-tag text-sm sm:text-base">
                                {formatRupiah(item.tarifSewa)}
                              </span>
                              <span className="font-mono text-[0.58rem] text-muted"> /hari</span>
                            </div>
                          </div>
                          <div className="shrink-0 text-right font-mono text-[0.56rem] leading-tight text-muted sm:text-[0.64rem]">
                            {item.statusKatalog === "READY" ? (
                              <>
                                <span className="font-bold text-[var(--tone-green)]">
                                  {item.tersedia}
                                </span>
                                /{item.stokTotal} unit
                              </>
                            ) : item.statusKatalog === "MAINTENANCE" ? (
                              "Servis"
                            ) : (
                              "Kosong"
                            )}
                          </div>
                        </div>

                        <div className="mt-3 flex items-center gap-1.5 sm:gap-2">
                          <button
                            type="button"
                            className="btn btn-sm min-w-0 flex-1 px-2"
                            onClick={() => setDetailId(item.id)}
                          >
                            Detail
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm min-w-0 flex-1 px-2"
                            onClick={() => handleAdd(item)}
                            disabled={!canAdd}
                            aria-label={`${addLabel}: ${item.nama}`}
                            title={addLabel}
                          >
                            {inCart > 0 && ready ? (
                              <>
                                <ShoppingCart size={15} aria-hidden />
                                <span className="font-mono">{inCart}</span>
                                <span className="hidden sm:inline">{addText}</span>
                              </>
                            ) : (
                              <>
                                <Plus size={15} aria-hidden />
                                <span className="hidden sm:inline">{addText}</span>
                                <span className="sr-only sm:hidden">{addLabel}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </article>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}

        <p className="mt-8 text-xs leading-relaxed text-muted">
          Ketersediaan dihitung dari transaksi berstatus siap diambil, sedang dipinjam, cek
          pengembalian, dan terlambat pada rentang tanggal terpilih. Pengajuan baru belum
          mengunci stok sampai disetujui admin.
        </p>
      </section>

      {/* ================= DRAWER FILTER (MOBILE/TABLET) ================= */}
      <Drawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        side="auto"
        eyebrow="Katalog"
        title="Filter"
        footer={
          <div className="flex gap-2">
            <button type="button" className="btn flex-1" onClick={resetFilters}>
              <RotateCcw size={15} aria-hidden />
              Reset
            </button>
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={() => setFilterOpen(false)}
            >
              Tampilkan {filtered.length} barang
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-6">
          <div>
            <h3 className="field-label">Kategori</h3>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  className="filter-pill"
                  data-active={category === tab.value}
                  onClick={() => setCategory(tab.value)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="field-label">Ketersediaan</h3>
            <button
              type="button"
              className={cn("filter-pill w-full justify-between", onlyAvailable && "gap-2")}
              data-active={onlyAvailable}
              onClick={() => setOnlyAvailable((value) => !value)}
              aria-pressed={onlyAvailable}
            >
              <span>Hanya tampilkan yang tersedia</span>
              <span
                className={cn(
                  "flex h-5 w-5 items-center justify-center border-2 border-current",
                )}
                aria-hidden
              >
                {onlyAvailable ? <Check size={13} /> : null}
              </span>
            </button>
          </div>

          <div>
            <h3 className="field-label">Rentang tanggal</h3>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="field-label text-[0.62rem] text-muted">Mulai</span>
                <input
                  type="date"
                  className="field"
                  value={range.start}
                  onChange={(event) => handleStartChange(event.target.value)}
                />
              </label>
              <label className="block">
                <span className="field-label text-[0.62rem] text-muted">Selesai</span>
                <input
                  type="date"
                  className="field"
                  value={range.end}
                  min={range.start}
                  onChange={(event) => handleEndChange(event.target.value)}
                />
              </label>
            </div>
            <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={resetDates}>
              <CalendarDays size={14} aria-hidden />
              Pakai tanggal awal (3 hari)
            </button>
          </div>

          <div className="panel-soft p-3 text-xs leading-relaxed text-muted">
            {onlyAvailable
              ? "Hanya barang berstatus READY pada tanggal terpilih yang ditampilkan."
              : "Menampilkan semua barang yang dapat disewa pada katalog."}
          </div>
        </div>
      </Drawer>

      {/* ================= DETAIL BARANG ================= */}
      {detailItem ? (
        <ItemDetailSheet
          key={detailItem.id}
          item={detailItem}
          inCart={itemCount(detailItem.id)}
          range={range}
          onClose={() => setDetailId(null)}
          onAdd={(qty) => {
            handleAdd(detailItem, qty);
            setDetailId(null);
          }}
        />
      ) : null}

      {/* ================= TOAST ================= */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex justify-center px-4">
        <AnimatePresence>
          {toast ? (
            <motion.div
              key="toast"
              role="status"
              aria-live="polite"
              initial={reduceMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: reduceMotion ? 0 : 0.22, ease: EASE }}
              className="panel hard pointer-events-auto flex w-full max-w-md items-center gap-3 bg-surface px-3.5 py-3"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center border-2 border-frame bg-accent text-[var(--accent-contrast)]">
                <Check size={18} aria-hidden />
              </span>
              <p className="min-w-0 flex-1 text-sm font-semibold leading-snug">{toast}</p>
              <button
                type="button"
                className="btn btn-primary btn-sm shrink-0"
                onClick={() => {
                  setToast(null);
                  openCart();
                }}
              >
                Lihat
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </>
  );
}
