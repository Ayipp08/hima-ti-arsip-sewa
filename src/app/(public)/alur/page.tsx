import type { Metadata } from "next";
import Link from "next/link";
import { FlowSection } from "@/components/public/FlowSection";
import { PageHero } from "@/components/public/PageHero";

export const metadata: Metadata = {
  title: "Alur Pengajuan",
  description:
    "Alur pengajuan penyewaan dan peminjaman HIMA TI POLNES: dua jalur status (surat dan barang) dalam satu kode tiket.",
};

export default function AlurPage() {
  return (
    <>
      <PageHero
        eyebrow="Alur pengajuan"
        title={
          <>
            Alur<span className="text-accent">.</span>
          </>
        }
        description={
          <>
            Dua jalur status. Satu kode tiket. Status administrasi surat dan status fisik
            barang tidak pernah digabung — pantau keduanya secara terpisah dengan kode tiket{" "}
            <span className="font-mono font-bold text-text">DRT-YYYY-XXXX</span> di halaman{" "}
            <Link href="/tiket" className="font-bold text-text underline">
              Cek Tiket
            </Link>
            .
          </>
        }
      />
      <FlowSection />
    </>
  );
}
