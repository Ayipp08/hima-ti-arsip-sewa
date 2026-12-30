import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { loanLogs, loans } from "@/db/schema";
import { apiError, apiOk, readJsonBody } from "@/lib/api";
import { getLoanByTicket, refreshOverdueLoans } from "@/lib/queries";
import { canTransition } from "@/lib/state-machine";
import { verifyTicketIdentity } from "@/lib/tickets";
import { ticketQuerySchema, zodMessage } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody<{ kode?: string; verifikasi?: string }>(request);
    if (!body) return apiError("Data tidak valid.");
    const parsed = ticketQuerySchema.safeParse({
      kode: body.kode || "",
      verifikasi: body.verifikasi || "",
    });
    if (!parsed.success) return apiError(zodMessage(parsed.error));

    await refreshOverdueLoans();
    const loan = await getLoanByTicket(parsed.data.kode);
    if (!loan || !verifyTicketIdentity(loan, parsed.data.verifikasi)) {
      return apiError("Tiket tidak ditemukan atau data verifikasi tidak cocok.", 404);
    }
    const guard = canTransition(
      { statusSurat: loan.statusSurat, statusBarang: loan.statusBarang },
      "REPORT_RETURN",
    );
    if (!guard.allowed) {
      return apiError(guard.reason || "Status barang tidak memungkinkan laporan kembali.", 409);
    }

    const db = await getDb();
    const now = Date.now();
    await db.transaction(async (tx) => {
      await tx
        .update(loans)
        .set({ statusBarang: "MENUNGGU_KONFIRMASI_BALIK", updatedAt: new Date(now) })
        .where(eq(loans.id, loan.id));
      await tx.insert(loanLogs).values({
        loanId: loan.id,
        aksi: "Laporan pengembalian",
        aktor: loan.namaPemohon,
        catatan:
          "Pemohon melaporkan barang sudah dikembalikan. Menunggu pengecekan fisik oleh admin.",
        track: "BARANG",
        createdAt: new Date(now),
      });
    });

    return apiOk({
      kodeTiket: loan.kodeTiket,
      message:
        "Laporan pengembalian diterima. Serahkan barang ke admin/CP agar kondisi fisik dapat dicek.",
    });
  } catch (error) {
    console.error("[tickets:return]", error);
    return apiError("Gagal mengirim laporan pengembalian. Coba lagi.", 500);
  }
}
