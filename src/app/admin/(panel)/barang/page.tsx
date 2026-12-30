import type { Metadata } from "next";
import { AdminItems } from "@/components/admin/AdminItems";
import { getContacts, getItemsAdmin } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Kelola Barang",
  description: "Kelola katalog barang, tarif sewa, stok, CP, dan foto barang HIMA TI POLNES.",
};

export default async function AdminItemsPage() {
  const [items, contacts] = await Promise.all([getItemsAdmin(), getContacts()]);
  return <AdminItems items={items} contacts={contacts} />;
}
