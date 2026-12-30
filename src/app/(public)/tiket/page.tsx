import type { Metadata } from "next";
import { TicketLookup } from "@/components/public/TicketLookup";
import { getContacts } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Cek Status Tiket",
  description:
    "Lacak status administrasi surat dan status fisik barang HIMA TI POLNES dengan kode tiket, unggah revisi surat, dan laporkan pengembalian.",
};

export default async function TiketPage({
  searchParams,
}: {
  searchParams: Promise<{ kode?: string | string[] }>;
}) {
  const params = await searchParams;
  const kodeParam = Array.isArray(params.kode) ? params.kode[0] : params.kode ?? "";
  const contacts = await getContacts({ activeOnly: true });

  return (
    <TicketLookup
      initialKode={String(kodeParam).slice(0, 40)}
      contacts={contacts}
    />
  );
}
