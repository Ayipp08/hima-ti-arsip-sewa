import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { AuthPageLayout } from "@/components/public/auth/AuthPageLayout";
import { LoginForm } from "@/components/public/auth/LoginForm";

export const metadata: Metadata = {
  title: "Masuk — HIMA TI POLNES",
};

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) {
    redirect(user.peran === "ADMIN" ? "/admin" : "/profil");
  }

  return (
    <AuthPageLayout
      eyebrow="AKUN PENYEWA"
      title={<>Masuk ke<span className="text-accent"> akun.</span></>}
      description="Masuk untuk melihat riwayat tiket penyewaan/peminjaman dan menyimpan progres formulir."
      footer={
        <>
          Belum punya akun?{" "}
          <Link href="/register" className="font-bold text-accent underline">
            Daftar gratis
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthPageLayout>
  );
}
