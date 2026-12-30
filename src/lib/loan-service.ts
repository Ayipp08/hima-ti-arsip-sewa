import "server-only";
import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { items as itemsTable, loanItems, loans } from "@/db/schema";
import { LOCKING_STATUS_BARANG, type StatusBarang, type StatusFisik } from "./constants";
import { computeAvailability } from "./availability";
import { buildChecklist, type ChecklistEntry } from "./checklist";

export { buildChecklist };
export type { ChecklistEntry };

export interface StockShortage {
  kode: string;
  nama: string;
  tersedia: number;
  diminta: number;
}

/**
 * Memeriksa apakah stok cukup untuk seluruh item pengajuan pada rentang tanggal.
 * Dipakai saat submit (validasi awal) dan saat admin menyetujui (penguncian stok).
 */
export async function checkLoanStock(
  lines: Array<{ itemId: number; qty: number }>,
  start: string,
  end: string,
  excludeLoanId?: number,
): Promise<{ ok: boolean; shortages: StockShortage[] }> {
  if (lines.length === 0) return { ok: false, shortages: [] };
  const db = await getDb();
  const ids = [...new Set(lines.map((line) => line.itemId))];
  const itemRows = await db
    .select({
      id: itemsTable.id,
      kode: itemsTable.kode,
      nama: itemsTable.nama,
      stokTotal: itemsTable.stokTotal,
      statusFisik: itemsTable.statusFisik,
      archivedAt: itemsTable.archivedAt,
    })
    .from(itemsTable)
    .where(inArray(itemsTable.id, ids));
  const itemMap = new Map(itemRows.map((row) => [row.id, row]));

  const bookingRows = await db
    .select({
      loanId: loans.id,
      itemId: loanItems.itemId,
      qty: loanItems.qty,
      statusBarang: loans.statusBarang,
      tglMulai: loans.tglMulai,
      tglSelesai: loans.tglSelesai,
    })
    .from(loanItems)
    .innerJoin(loans, eq(loanItems.loanId, loans.id))
    .where(
      and(
        inArray(loanItems.itemId, ids),
        inArray(loans.statusBarang, LOCKING_STATUS_BARANG),
        lte(loans.tglMulai, end),
        gte(loans.tglSelesai, start),
      ),
    );

  const availability = computeAvailability(
    itemRows.map((row) => ({
      id: row.id,
      stokTotal: row.stokTotal,
      statusFisik: row.statusFisik as StatusFisik,
    })),
    bookingRows.map((row) => ({
      ...row,
      statusBarang: row.statusBarang as StatusBarang,
    })),
    start,
    end,
    { excludeLoanId },
  );

  const shortages: StockShortage[] = [];
  for (const line of lines) {
    const item = itemMap.get(line.itemId);
    if (!item) {
      shortages.push({
        kode: "?",
        nama: "Barang tidak ditemukan",
        tersedia: 0,
        diminta: line.qty,
      });
      continue;
    }
    if (item.archivedAt) {
      shortages.push({
        kode: item.kode,
        nama: `${item.nama} (sudah diarsipkan)`,
        tersedia: 0,
        diminta: line.qty,
      });
      continue;
    }
    const info = availability.get(line.itemId);
    const tersedia = info?.tersedia ?? 0;
    if (tersedia < line.qty) {
      shortages.push({
        kode: item.kode,
        nama: item.nama,
        tersedia,
        diminta: line.qty,
      });
    }
  }
  return { ok: shortages.length === 0, shortages };
}

export function shortageMessage(shortages: StockShortage[]): string {
  if (shortages.length === 0) return "Stok tidak mencukupi untuk tanggal yang dipilih.";
  return `Stok tidak mencukupi: ${shortages
    .map((item) => `${item.kode} ${item.nama} (tersedia ${item.tersedia}, diminta ${item.diminta})`)
    .join("; ")}.`;
}
