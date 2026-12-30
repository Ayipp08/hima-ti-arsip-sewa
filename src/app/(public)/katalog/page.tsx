import type { Metadata } from "next";
import { CatalogExperience } from "@/components/public/CatalogExperience";
import { getCatalogWithAvailability } from "@/lib/queries";
import { addDaysISO, todayISO } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Katalog Penyewaan",
  description:
    "Katalog penyewaan barang HIMA TI POLNES: perlengkapan audio, visual, dan event. Cek ketersediaan real-time, tambahkan ke keranjang, lalu ajukan penyewaan.",
};

export default async function KatalogPage() {
  const start = todayISO();
  const end = addDaysISO(start, 2);
  const allItems = await getCatalogWithAvailability(start, end);

  // Katalog publik khusus PENYEWAAN: barang khusus internal (INTERNAL) tidak
  // ditampilkan karena peminjaman internal diajukan lewat formulir /pinjam.
  const items = allItems.filter((item) => item.tipeLayanan !== "INTERNAL");

  return <CatalogExperience items={items} defaultStart={start} defaultEnd={end} />;
}
