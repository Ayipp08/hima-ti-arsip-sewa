import type { Metadata } from "next";
import { AjukanForm } from "@/components/public/AjukanForm";
import { getContacts } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Ajukan Penyewaan",
  description:
    "Formulir pengajuan penyewaan barang HIMA TI POLNES. Pilih barang, atur jadwal, pilih metode pembayaran, dapatkan kode tiket, lalu hubungi CP via WhatsApp. Peminjaman internal melalui Form Peminjaman.",
};

export default async function AjukanPage() {
  const contacts = await getContacts({ activeOnly: true });
  return <AjukanForm contacts={contacts} />;
}
