import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { getSessionAdmin } from "@/lib/auth";
import { refreshOverdueLoans } from "@/lib/queries";

export const metadata: Metadata = {
  title: {
    default: "Panel Admin",
    template: "%s · Admin HIMA TI POLNES",
  },
  robots: { index: false, follow: false },
};

export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const admin = await getSessionAdmin();
  if (!admin) redirect("/admin/login");

  // Tandai transaksi yang melewati tanggal selesai sebelum data dimuat.
  await refreshOverdueLoans();

  return (
    <AdminShell admin={{ nama: admin.nama, email: admin.email }}>{children}</AdminShell>
  );
}
