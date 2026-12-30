"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  MessageCircle,
  Minus,
  PackageCheck,
  Plus,
  ShieldAlert,
  ShoppingCart,
  Wrench,
} from "lucide-react";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { ItemCover } from "@/components/public/ItemCover";
import { Drawer } from "@/components/ui/Drawer";
import { KATEGORI_META } from "@/lib/constants";
import type { CatalogItemDTO } from "@/lib/types";
import {
  cn,
  formatDateRangeID,
  formatRupiah,
  initials,
  waLink,
} from "@/lib/utils";

interface ItemDetailSheetProps {
  item: CatalogItemDTO;
  inCart: number;
  range: { start: string; end: string };
  onClose: () => void;
  onAdd: (qty: number) => void;
}

export function ItemDetailSheet({
  item,
  inCart,
  range,
  onClose,
  onAdd,
}: ItemDetailSheetProps) {
  const [qty, setQty] = useState(1);
  const maxAdd = Math.max(0, item.tersedia - inCart);
  const effectiveQty = Math.min(Math.max(1, qty), Math.max(1, maxAdd));
  const ready = item.statusKatalog === "READY" && maxAdd > 0;

  const statusLabel =
    item.statusKatalog === "MAINTENANCE"
      ? "MAINTENANCE"
      : item.tersedia <= 0
        ? "DIPINJAM"
        : "READY";
  const statusTone =
    item.statusKatalog === "MAINTENANCE"
      ? "red"
      : item.tersedia <= 0
        ? "blue"
        : "green";

  return (
    <Drawer
      open
      onClose={onClose}
      side="auto"
      wide
      eyebrow={`${item.kode} · ${KATEGORI_META[item.kategori].label}`}
      title={item.nama}
      footer={
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="eyebrow">Harga sewa</div>
              <div>
                <span className="price-tag text-xl">{formatRupiah(item.tarifSewa)}</span>
                <span className="font-mono text-xs text-muted"> /hari</span>
              </div>
            </div>
            <div
              className="flex items-center border-2 border-frame bg-surface"
              role="group"
              aria-label={`Jumlah ${item.nama}`}
            >
              <button
                type="button"
                className="flex h-11 w-11 items-center justify-center disabled:opacity-40"
                onClick={() => setQty(Math.max(1, effectiveQty - 1))}
                disabled={!ready || effectiveQty <= 1}
                aria-label="Kurangi jumlah"
              >
                <Minus size={16} aria-hidden />
              </button>
              <span className="min-w-9 text-center font-mono text-base font-bold" aria-live="polite">
                {ready ? effectiveQty : 0}
              </span>
              <button
                type="button"
                className="flex h-11 w-11 items-center justify-center disabled:opacity-40"
                onClick={() => setQty(Math.min(maxAdd, effectiveQty + 1))}
                disabled={!ready || effectiveQty >= maxAdd}
                aria-label="Tambah jumlah"
              >
                <Plus size={16} aria-hidden />
              </button>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary w-full"
            onClick={() => onAdd(effectiveQty)}
            disabled={!ready}
          >
            <ShoppingCart size={17} aria-hidden />
            {item.statusKatalog === "MAINTENANCE"
              ? "Sedang dalam perbaikan"
              : maxAdd <= 0
                ? inCart > 0
                  ? `Maksimal ${item.tersedia} unit sudah di keranjang`
                  : "Tidak tersedia pada tanggal ini"
                : `Tambah ke Keranjang · ${effectiveQty} unit`}
          </button>
          {inCart > 0 ? (
            <p className="text-center text-xs text-muted">
              Sudah ada <strong>{inCart} unit</strong> di keranjang. Sisa yang bisa ditambah:{" "}
              {Math.max(0, item.tersedia - inCart)} unit.
            </p>
          ) : null}
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="group overflow-hidden border-2 border-frame shadow-[4px_4px_0_var(--shadow-color)]">
          <ItemCover
            size="detail"
            nama={item.nama}
            kode={item.kode}
            kategori={item.kategori}
            fotoUrl={item.fotoUrl}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <ToneBadge tone={statusTone} solid>
            {statusLabel}
          </ToneBadge>
          <ToneBadge tone="blue">Sewa</ToneBadge>
          <ToneBadge tone="neutral">{item.kode}</ToneBadge>
        </div>

        <div
          className={cn(
            "alert",
            item.statusKatalog === "READY"
              ? "alert--success"
              : item.statusKatalog === "MAINTENANCE"
                ? "alert--error"
                : "alert--warning",
          )}
        >
          <div className="flex items-start gap-2.5">
            {item.statusKatalog === "MAINTENANCE" ? (
              <Wrench size={17} aria-hidden className="mt-0.5 shrink-0" />
            ) : item.statusKatalog === "READY" ? (
              <PackageCheck size={17} aria-hidden className="mt-0.5 shrink-0" />
            ) : (
              <ShieldAlert size={17} aria-hidden className="mt-0.5 shrink-0" />
            )}
            <div>
              <p className="font-bold">
                {item.statusKatalog === "MAINTENANCE"
                  ? "Barang sedang maintenance"
                  : item.statusKatalog === "READY"
                    ? `Tersedia ${item.tersedia} dari ${item.stokTotal} unit`
                    : "Tidak tersedia pada rentang tanggal ini"}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed opacity-90">
                {item.statusKatalog === "MAINTENANCE"
                  ? "Barang tidak dapat diajukan sampai perbaikan selesai."
                  : `Untuk tanggal ${formatDateRangeID(range.start, range.end)}. Ketersediaan dapat berubah setelah pengajuan lain disetujui.`}
              </p>
            </div>
          </div>
        </div>

        {item.deskripsi ? (
          <div>
            <h3 className="eyebrow mb-1.5">Deskripsi</h3>
            <p className="text-sm leading-relaxed text-text/90">{item.deskripsi}</p>
          </div>
        ) : null}

        {item.kelengkapan.length > 0 ? (
          <div>
            <h3 className="eyebrow mb-2">Kelengkapan yang dicek saat serah terima</h3>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {item.kelengkapan.map((equip) => (
                <li
                  key={equip}
                  className="flex items-start gap-2 border-2 border-border bg-surface-alt/60 px-2.5 py-2 text-sm"
                >
                  <Check size={15} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                  <span>{equip}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="panel-soft p-3">
            <div className="eyebrow mb-1">Ketentuan penyewaan</div>
            <p className="text-sm leading-relaxed">
              Untuk penyewaan. Tidak wajib surat; unggah surat undangan atau surat
              peminjaman bila ada. Pembayaran dilakukan setelah barang dikembalikan.
            </p>
            <p className="mt-2 text-xs text-muted">
              Ingin meminjam untuk kegiatan internal? Peminjaman tidak lewat katalog —
              ajukan lewat{" "}
              <Link href="/pinjam" className="font-bold text-accent underline">
                Formulir Peminjaman
              </Link>{" "}
              dan unggah suratnya langsung di web.
            </p>
          </div>
          {item.cp ? (
            <div className="panel-soft p-3">
              <div className="eyebrow mb-2">Contact person</div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-frame bg-accent font-mono text-sm font-bold text-[var(--accent-contrast)]">
                  {initials(item.cp.nama)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold">{item.cp.nama}</p>
                  <p className="truncate text-xs text-muted">
                    {item.cp.divisi || item.cp.kategoriScope || "Rumah Tangga"}
                  </p>
                </div>
              </div>
              <a
                className="btn btn-sm mt-3 w-full"
                href={waLink(
                  item.cp.noWa,
                  `Halo ${item.cp.nama}, saya ingin bertanya tentang ${item.nama} (${item.kode}) di katalog HIMA TI POLNES.`,
                )}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={15} aria-hidden />
                Tanya via WhatsApp
              </a>
            </div>
          ) : null}
        </div>
      </div>
    </Drawer>
  );
}
