"use client";

import Link from "next/link";
import { ArrowRight, FileUp, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { ItemCover } from "@/components/public/ItemCover";
import { useCart } from "@/components/providers/CartProvider";
import { Drawer } from "@/components/ui/Drawer";
import {
  cn,
  daysInclusive,
  estimatedCost,
  formatDateRangeID,
  formatRupiah,
} from "@/lib/utils";

export function CartDrawer() {
  const {
    items,
    range,
    isCartOpen,
    closeCart,
    updateQty,
    removeItem,
    clearCart,
    totalItems,
  } = useCart();

  const days = daysInclusive(range.start, range.end);
  const rentEstimate = estimatedCost(
    "PENYEWAAN",
    days,
    items.map((line) => ({ tarifSewa: line.tarifSewa, qty: line.qty })),
  );

  return (
    <Drawer
      open={isCartOpen}
      onClose={closeCart}
      side="auto"
      eyebrow="Keranjang"
      title={`Pilihan Barang${items.length > 0 ? ` (${totalItems})` : ""}`}
      footer={
        items.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="eyebrow">Estimasi sewa {days} hari</div>
                <div className="price-tag text-xl">{formatRupiah(rentEstimate)}</div>
              </div>
              <div className="text-right text-[0.68rem] leading-tight text-muted">
                <div>{formatDateRangeID(range.start, range.end)}</div>
                <div className="font-mono">{days} hari inklusif</div>
              </div>
            </div>
            <Link href="/ajukan" className="btn btn-primary w-full" onClick={closeCart}>
              Lanjut ke Formulir Penyewaan
              <ArrowRight size={16} aria-hidden />
            </Link>
            <p className="text-center text-[0.68rem] leading-snug text-muted">
              Estimasi penyewaan. Biaya final dikonfirmasi CP.
            </p>
          </div>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 py-10 text-center">
          <div className="flex h-20 w-20 items-center justify-center border-2 border-frame bg-surface-alt shadow-[4px_4px_0_var(--shadow-color)]">
            <ShoppingBag size={32} aria-hidden className="text-accent" />
          </div>
          <div>
            <p className="display text-2xl">Keranjang kosong</p>
            <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-muted">
              Pilih barang di katalog penyewaan, atur tanggal penggunaan, lalu tambahkan ke
              keranjang untuk mengajukan penyewaan.
            </p>
          </div>
          <Link href="/" className="btn btn-primary" onClick={closeCart}>
            Jelajahi Katalog
          </Link>
          <Link
            href="/pinjam"
            onClick={closeCart}
            className="footer-link gap-1.5 !text-muted hover:!text-text text-xs font-bold"
          >
            <FileUp size={13} aria-hidden />
            Mau meminjam (internal)? Ajukan + unggah surat di sini
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="alert alert--info text-xs">
            <span>
              Tanggal penggunaan:{" "}
              <strong>{formatDateRangeID(range.start, range.end)}</strong>. Ubah rentang
              tanggal di katalog atau formulir penyewaan.
            </span>
          </div>

          <ul className="flex flex-col gap-3">
            {items.map((line) => {
              const maxQty = line.stokTotal ?? 999;
              const perLineRent =
                line.tipeLayanan === "INTERNAL" ? 0 : line.tarifSewa * line.qty * days;
              return (
                <li key={line.itemId} className="panel flex gap-3 p-2.5">
                  <div className="group w-20 shrink-0 overflow-hidden border-2 border-frame">
                    <ItemCover
                      size="thumb"
                      nama={line.nama}
                      kode={line.kode}
                      kategori={line.kategori}
                      fotoUrl={line.fotoUrl}
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="eyebrow text-[0.58rem]">
                          {line.kode} · Sewa
                        </div>
                        <p className="line-clamp-2 text-sm font-extrabold leading-snug">
                          {line.nama}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon shrink-0"
                        style={{ color: "var(--tone-red)" }}
                        onClick={() => removeItem(line.itemId)}
                        aria-label={`Hapus ${line.nama} dari keranjang`}
                      >
                        <Trash2 size={16} aria-hidden />
                      </button>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="font-mono text-xs font-bold text-muted">
                        {line.tipeLayanan === "INTERNAL" ? (
                          "Internal · Rp 0"
                        ) : (
                          <>
                            {formatRupiah(line.tarifSewa)}
                            <span className="font-normal"> /hari</span>
                          </>
                        )}
                      </div>
                      <div
                        className="flex items-center border-2 border-frame bg-surface"
                        role="group"
                        aria-label={`Jumlah ${line.nama}`}
                      >
                        <button
                          type="button"
                          className="flex h-11 w-11 items-center justify-center disabled:opacity-40"
                          onClick={() => updateQty(line.itemId, line.qty - 1, maxQty)}
                          disabled={line.qty <= 1}
                          aria-label={`Kurangi jumlah ${line.nama}`}
                        >
                          <Minus size={15} aria-hidden />
                        </button>
                        <span className="min-w-8 text-center font-mono text-sm font-bold">
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          className="flex h-11 w-11 items-center justify-center disabled:opacity-40"
                          onClick={() => updateQty(line.itemId, line.qty + 1, maxQty)}
                          disabled={line.qty >= maxQty}
                          aria-label={`Tambah jumlah ${line.nama}`}
                        >
                          <Plus size={15} aria-hidden />
                        </button>
                      </div>
                    </div>
                    {perLineRent > 0 ? (
                      <div className="mt-1 text-right font-mono text-[0.7rem] font-bold text-accent">
                        {formatRupiah(perLineRent)} / {days} hari
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              className={cn("btn btn-ghost btn-sm")}
              onClick={clearCart}
            >
              Kosongkan keranjang
            </button>
            <Link href="/" className="btn btn-sm" onClick={closeCart}>
              Tambah barang lain
            </Link>
          </div>
        </div>
      )}
    </Drawer>
  );
}
