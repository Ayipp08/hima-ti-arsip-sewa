import type { Metadata } from "next";
import { CpSection } from "@/components/public/CpSection";
import { PageHero } from "@/components/public/PageHero";
import { getContacts } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Contact Person",
  description:
    "Contact person HIMA TI POLNES per kategori barang, media sosial resmi, jam layanan, dan lokasi sekretariat.",
};

export default async function CpPage() {
  const contacts = await getContacts({ activeOnly: true });

  return (
    <>
      <PageHero
        eyebrow="Contact person · HIMA TI POLNES"
        title={
          <>
            CP<span className="text-accent">.</span>
          </>
        }
        description="Butuh bantuan? Hubungi CP kami. CP tersedia per kategori barang — cantumkan kode tiket bila sudah mengajukan agar proses pengecekan lebih cepat."
      />
      <CpSection contacts={contacts} />
    </>
  );
}
