import type { Metadata } from "next";
import { PinjamForm } from "@/components/public/PinjamForm";
import { getCatalogWithAvailability, getContacts } from "@/lib/queries";
import { addDaysISO, todayISO } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Ajukan Peminjaman",
  description:
    "Formulir peminjaman internal HIMA TI POLNES: pilih barang, unggah surat peminjaman langsung di web, lalu serahkan surat fisik ke Sekretariat saat pengambilan barang.",
};

export default async function PinjamPage() {
  const start = todayISO();
  const end = addDaysISO(start, 2);
  const [allItems, contacts] = await Promise.all([
    getCatalogWithAvailability(start, end),
    getContacts({ activeOnly: true }),
  ]);

  // Peminjaman internal memakai barang khusus internal (INTERNAL) dan barang
  // yang bisa dipinjam maupun disewa (KEDUANYA). Barang khusus sewa (SEWA)
  // tidak dapat dipinjam.
  const items = allItems.filter((item) => item.tipeLayanan !== "SEWA");

  return (
    <PinjamForm
      items={items}
      contacts={contacts}
      defaultStart={start}
      defaultEnd={end}
    />
  );
}
