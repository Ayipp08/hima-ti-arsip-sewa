import type { Metadata } from "next";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { getAllLoans, refreshOverdueLoans } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Ringkasan surat masuk, barang keluar, dan arsip transaksi HIMA TI POLNES.",
};

export default async function AdminDashboardPage() {
  await refreshOverdueLoans();
  const loans = await getAllLoans();
  return <AdminDashboard loans={loans} />;
}
