import type { Metadata } from "next";
import { NewsSection } from "@/components/public/NewsSection";
import { PageHero } from "@/components/public/PageHero";
import { getHomePosts } from "@/lib/queries";
import { todayISO } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Berita",
  description:
    "Kabar terbaru HIMA TI POLNES: kegiatan, prestasi, pengumuman, dan kerja sama Departemen Rumah Tangga.",
};

export default async function BeritaPage() {
  const { news } = await getHomePosts(todayISO());

  return (
    <>
      <PageHero
        eyebrow="Kabar terbaru · HIMA TI POLNES"
        title={
          <>
            Berita<span className="text-accent">.</span>
          </>
        }
        description="Kegiatan, prestasi, pengumuman, dan kerja sama terbaru HIMA TI POLNES. Ketuk berita untuk membaca isi selengkapnya."
      />
      <NewsSection news={news} />
    </>
  );
}
