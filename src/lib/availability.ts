import {
  LOCKING_STATUS_BARANG,
  type StatusBarang,
  type StatusFisik,
} from "./constants";
import type { AvailabilityDTO, KatalogStatus } from "./types";

export interface AvailabilityItemInput {
  id: number;
  stokTotal: number;
  statusFisik: StatusFisik;
}

export interface BookingInput {
  loanId?: number;
  itemId: number;
  qty: number;
  statusBarang: StatusBarang;
  tglMulai: string;
  tglSelesai: string;
}

/** Dua rentang tanggal inklusif dianggap bentrok bila ada irisan hari. */
export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function isLockingStatus(status: StatusBarang): boolean {
  return LOCKING_STATUS_BARANG.includes(status);
}

export function katalogStatus(
  statusFisik: StatusFisik,
  tersedia: number,
): KatalogStatus {
  if (statusFisik === "MAINTENANCE") return "MAINTENANCE";
  if (tersedia <= 0) return "DIPINJAM";
  return "READY";
}

/**
 * Menghitung ketersediaan tiap barang pada rentang [start, end].
 * - Hanya transaksi berstatus pengunci stok yang dihitung (sesuai spesifikasi).
 * - Barang berstatus MAINTENANCE selalu 0.
 */
export function computeAvailability(
  items: AvailabilityItemInput[],
  bookings: BookingInput[],
  start: string,
  end: string,
  options?: { excludeLoanId?: number },
): Map<number, AvailabilityDTO> {
  const usedByItem = new Map<number, number>();
  for (const booking of bookings) {
    if (options?.excludeLoanId && booking.loanId === options.excludeLoanId) continue;
    if (!isLockingStatus(booking.statusBarang)) continue;
    if (!rangesOverlap(booking.tglMulai, booking.tglSelesai, start, end)) continue;
    usedByItem.set(booking.itemId, (usedByItem.get(booking.itemId) ?? 0) + booking.qty);
  }

  const result = new Map<number, AvailabilityDTO>();
  for (const item of items) {
    const terpakai = usedByItem.get(item.id) ?? 0;
    const tersedia =
      item.statusFisik === "MAINTENANCE"
        ? 0
        : Math.max(0, item.stokTotal - terpakai);
    result.set(item.id, {
      itemId: item.id,
      tersedia,
      terpakai,
      status: katalogStatus(item.statusFisik, tersedia),
    });
  }
  return result;
}
