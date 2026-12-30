import type { Metadata } from "next";
import { AdminContacts } from "@/components/admin/AdminContacts";
import { getContacts, getItemsAdmin } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Contact Person",
  description: "Kelola nomor WhatsApp dan cakupan contact person HIMA TI POLNES.",
};

export default async function AdminContactsPage() {
  const [contacts, items] = await Promise.all([getContacts(), getItemsAdmin()]);
  const usage: Record<number, number> = {};
  for (const item of items) {
    if (item.cpId) usage[item.cpId] = (usage[item.cpId] ?? 0) + 1;
  }
  return <AdminContacts contacts={contacts} usage={usage} />;
}
