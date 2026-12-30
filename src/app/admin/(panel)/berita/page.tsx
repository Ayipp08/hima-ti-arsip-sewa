import type { Metadata } from "next";
import { AdminPosts } from "@/components/admin/AdminPosts";
import { getAllPostsAdmin } from "@/lib/queries";
import { todayISO } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Berita & Acara",
  description:
    "Kelola berita terbaru dan agenda kegiatan homepage HIMA TI POLNES beserta poster/pamflet.",
};

export const dynamic = "force-dynamic";

export default async function AdminPostsPage() {
  const [posts, today] = await Promise.all([getAllPostsAdmin(), Promise.resolve(todayISO())]);
  return <AdminPosts posts={posts} today={today} />;
}
