import type { LoanItemDTO } from "./types";

export interface ChecklistEntry {
  key: string;
  label: string;
  kode: string;
  perlengkapan: string;
}

/**
 * Checklist kelengkapan diturunkan dari master barang tiap baris transaksi.
 * Modul ini murni (tanpa server-only) agar bisa dipakai di klien admin juga.
 */
export function buildChecklist(
  items: Array<Pick<LoanItemDTO, "kode" | "nama" | "kelengkapan">>,
): ChecklistEntry[] {
  const entries: ChecklistEntry[] = [];
  for (const line of items) {
    for (const equip of line.kelengkapan) {
      entries.push({
        key: `${line.kode}::${equip}`,
        label: `${line.kode} · ${line.nama}`,
        kode: line.kode,
        perlengkapan: equip,
      });
    }
  }
  return entries;
}
