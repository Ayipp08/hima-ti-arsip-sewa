import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { getSessionAdmin } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Masuk Panel Admin",
  description: "Halaman login pengelola arsip surat, peminjaman, dan katalog HIMA TI POLNES.",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  const admin = await getSessionAdmin();
  if (admin) redirect("/admin");
  return <AdminLogin />;
}
