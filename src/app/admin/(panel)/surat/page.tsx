import type { Metadata } from "next";
import { AdminLetters } from "@/components/admin/AdminLetters";
import { getAllLoans, refreshOverdueLoans } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Surat Masuk",
  description:
    "Daftar dan pelacakan surat masuk serta foto isi surat dari pengajuan HIMA TI POLNES.",
};

export default async function AdminLettersPage() {
  await refreshOverdueLoans();
  const loans = await getAllLoans();
  return <AdminLetters loans={loans} />;
}
