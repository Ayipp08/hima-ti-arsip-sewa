import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getLoansByUser } from "@/lib/queries";
import { ProfilePageContent } from "@/components/public/auth/ProfilePageContent";

export const metadata: Metadata = {
  title: "Profil & Riwayat — HIMA TI POLNES",
};

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) notFound();
  if (user.peran === "ADMIN") redirect("/admin");

  const loans = await getLoansByUser(user.id);

  return <ProfilePageContent user={user} loans={loans} />;
}
