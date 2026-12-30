import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { AuthPageLayout } from "@/components/public/auth/AuthPageLayout";
import { RegisterForm } from "@/components/public/auth/RegisterForm";

export const metadata: Metadata = {
  title: "Daftar Akun — HIMA TI POLNES",
};

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) {
    redirect(user.peran === "ADMIN" ? "/admin" : "/profil");
  }

  return (
    <AuthPageLayout
      eyebrow="AKUN PENYEWA"
      title={<>Buat akun<span className="text-accent">.</span></>}
      description="Daftar gratis untuk melacak tiket penyewaan/peminjaman dan menyimpan progres formulir pengajuan."
      footer={
        <>
          Sudah punya akun?{" "}
          <Link href="/login" className="font-bold text-accent underline">
            Masuk
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthPageLayout>
  );
}
