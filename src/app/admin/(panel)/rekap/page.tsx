import type { Metadata } from "next";
import { AdminRekap } from "@/components/admin/AdminRekap";
import { getAllLoans, refreshOverdueLoans } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Rekap & CSV",
  description: "Rekap arsip transaksi dan ekspor CSV untuk LPJ HIMA TI POLNES.",
};

export default async function AdminRekapPage() {
  await refreshOverdueLoans();
  const loans = await getAllLoans();
  return <AdminRekap loans={loans} />;
}
