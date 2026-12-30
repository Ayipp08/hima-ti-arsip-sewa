import fs from "node:fs";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getLoanByTicket } from "@/lib/queries";
import { getPaymentSettings } from "@/lib/settings";
import { mimeTypeFromFileName, resolveQrisImagePath } from "@/lib/storage";
import { verifyTicketIdentity } from "@/lib/tickets";
import { ticketQuerySchema, zodMessage } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Menyajikan gambar QRIS statis (mode IMAGE) untuk pemohon yang tiketnya
 * terverifikasi. Tidak dapat diakses tanpa kode tiket + nama/WA pemohon.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = ticketQuerySchema.safeParse({
      kode: searchParams.get("kode") || "",
      verifikasi: searchParams.get("verifikasi") || "",
    });
    if (!parsed.success) return apiError(zodMessage(parsed.error), 400);

    const loan = await getLoanByTicket(parsed.data.kode);
    if (!loan || !verifyTicketIdentity(loan, parsed.data.verifikasi)) {
      return apiError("Tiket tidak ditemukan atau data verifikasi tidak cocok.", 404);
    }
    if (loan.jenis !== "PENYEWAAN") {
      return new NextResponse("QRIS hanya untuk transaksi penyewaan.", { status: 404 });
    }

    const settings = await getPaymentSettings();
    if (settings.mode !== "IMAGE" || !settings.imageFile) {
      return new NextResponse("QRIS gambar belum dikonfigurasi.", { status: 404 });
    }
    const target = resolveQrisImagePath(settings.imageFile);
    if (!target) return new NextResponse("Gambar QRIS tidak ditemukan.", { status: 404 });

    const buffer = fs.readFileSync(target);
    const mime = mimeTypeFromFileName(settings.imageFile);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, max-age=60",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[tickets:qris-image]", error);
    return apiError("Gagal memuat gambar QRIS.", 500);
  }
}
