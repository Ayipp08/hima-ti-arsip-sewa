import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { buildQrisInfo, ensurePaymentForLoan } from "@/lib/payment-server";
import { getLoanByTicket, refreshOverdueLoans } from "@/lib/queries";
import { verifyTicketIdentity } from "@/lib/tickets";
import { ticketQuerySchema, zodMessage } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = ticketQuerySchema.safeParse({
      kode: searchParams.get("kode") || "",
      verifikasi: searchParams.get("verifikasi") || "",
    });
    if (!parsed.success) return apiError(zodMessage(parsed.error));

    await refreshOverdueLoans();
    const loan = await getLoanByTicket(parsed.data.kode);
    if (!loan || !verifyTicketIdentity(loan, parsed.data.verifikasi)) {
      return apiError(
        "Tiket tidak ditemukan atau data verifikasi tidak cocok. Periksa kembali kode tiket dan nama/nomor WhatsApp pemohon.",
        404,
      );
    }

    // Jaring pengaman untuk transaksi penyewaan lama yang belum memiliki baris tagihan.
    const payment = await ensurePaymentForLoan(loan);
    const qris = await buildQrisInfo({
      loanId: loan.id,
      kodeTiket: loan.kodeTiket,
      jenis: loan.jenis,
      statusBarang: loan.statusBarang,
      dikembalikanPada: loan.dikembalikanPada,
      payment,
      verifikasi: parsed.data.verifikasi,
    });

    return NextResponse.json(
      { ok: true, loan: { ...loan, payment }, payment, qris },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[tickets:GET]", error);
    return apiError("Gagal memeriksa tiket. Coba lagi beberapa saat.", 500);
  }
}
