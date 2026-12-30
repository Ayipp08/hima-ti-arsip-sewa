import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { loanLogs, payments } from "@/db/schema";
import { apiError, apiOk, readJsonBody } from "@/lib/api";
import {
  METODE_PEMBAYARAN_LIST,
  METODE_PEMBAYARAN_META,
  type MetodePembayaran,
} from "@/lib/constants";
import { canApplicantChangeMethod, canClaimPaid, isPaymentUnlocked } from "@/lib/payment";
import { buildQrisInfo, ensurePaymentForLoan } from "@/lib/payment-server";
import { getLoanByTicket, refreshOverdueLoans } from "@/lib/queries";
import { verifyTicketIdentity } from "@/lib/tickets";
import { formatRupiah } from "@/lib/utils";
import { ticketQuerySchema, zodMessage } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PaymentActionBody {
  kode?: string;
  verifikasi?: string;
  action?: string;
  metode?: string;
}

/**
 * Aksi pembayaran dari sisi pemohon (halaman Cek Tiket):
 * - set_method: mengganti metode (hanya selama BELUM_BAYAR)
 * - claim_paid: menandai "Saya sudah bayar" (hanya setelah barang dikembalikan)
 */
export async function POST(request: Request) {
  try {
    const body = await readJsonBody<PaymentActionBody>(request);
    if (!body) return apiError("Data pembayaran tidak valid.");

    const parsed = ticketQuerySchema.safeParse({
      kode: String(body.kode ?? ""),
      verifikasi: String(body.verifikasi ?? ""),
    });
    if (!parsed.success) return apiError(zodMessage(parsed.error));

    const action = String(body.action ?? "");
    if (action !== "set_method" && action !== "claim_paid") {
      return apiError("Aksi pembayaran tidak dikenal.");
    }

    await refreshOverdueLoans();
    const loan = await getLoanByTicket(parsed.data.kode);
    if (!loan || !verifyTicketIdentity(loan, parsed.data.verifikasi)) {
      return apiError("Tiket tidak ditemukan atau data verifikasi tidak cocok.", 404);
    }
    if (loan.jenis !== "PENYEWAAN") {
      return apiError("Pembayaran hanya berlaku untuk transaksi penyewaan.", 400);
    }

    const payment = await ensurePaymentForLoan(loan);
    if (!payment) return apiError("Tagihan pembayaran tidak ditemukan.", 500);

    const db = await getDb();
    const now = Date.now();
    let message = "";

    if (action === "set_method") {
      const metodeRaw = String(body.metode ?? "");
      if (!(METODE_PEMBAYARAN_LIST as readonly string[]).includes(metodeRaw)) {
        return apiError("Metode pembayaran harus Transfer/QRIS atau Tunai (Cash).");
      }
      const metode = metodeRaw as MetodePembayaran;
      const guard = canApplicantChangeMethod(payment);
      if (!guard.allowed) return apiError(guard.reason || "Metode tidak dapat diubah.", 409);

      if (payment.metode === metode) {
        message = `Metode pembayaran sudah ${METODE_PEMBAYARAN_META[metode].label}.`;
      } else {
        await db.transaction(async (tx) => {
          await tx
            .update(payments)
            .set({
              metode,
              status: "BELUM_BAYAR",
              diklaimPada: null,
              updatedAt: new Date(now),
            })
            .where(eq(payments.id, payment.id));
          await tx.insert(loanLogs).values({
            loanId: loan.id,
            aksi: "Metode pembayaran diubah pemohon",
            aktor: loan.namaPemohon,
            catatan: `Metode diubah ke ${METODE_PEMBAYARAN_META[metode].label}. Pembayaran dilakukan setelah barang dikembalikan.`,
            track: "PEMBAYARAN",
            createdAt: new Date(now),
          });
        });
        message = `Metode pembayaran diubah ke ${METODE_PEMBAYARAN_META[metode].label}.`;
      }
    } else {
      // claim_paid
      if (payment.status === "LUNAS") {
        const freshLoan = (await getLoanByTicket(loan.kodeTiket)) ?? loan;
        const qris = await buildQrisInfo({
          loanId: freshLoan.id,
          kodeTiket: freshLoan.kodeTiket,
          jenis: freshLoan.jenis,
          statusBarang: freshLoan.statusBarang,
          dikembalikanPada: freshLoan.dikembalikanPada,
          payment: freshLoan.payment,
          verifikasi: parsed.data.verifikasi,
        });
        return apiOk({
          loan: freshLoan,
          payment: freshLoan.payment,
          qris,
          message: "Pembayaran sudah LUNAS.",
        });
      }
      const unlocked = isPaymentUnlocked(loan.statusBarang, loan.dikembalikanPada);
      const guard = canClaimPaid(payment, unlocked);
      if (!guard.allowed) return apiError(guard.reason || "Belum dapat menandai pembayaran.", 409);

      const metode = payment.metode as MetodePembayaran;
      const nominal = formatRupiah(payment.jumlah);
      await db.transaction(async (tx) => {
        await tx
          .update(payments)
          .set({ status: "MENUNGGU_KONFIRMASI", diklaimPada: new Date(now), updatedAt: new Date(now) })
          .where(eq(payments.id, payment.id));
        await tx.insert(loanLogs).values({
          loanId: loan.id,
          aksi:
            metode === "TRANSFER"
              ? "Pemohon menandai sudah bayar (QRIS/Transfer)"
              : "Pemohon menandai sudah bayar (Tunai)",
          aktor: loan.namaPemohon,
          catatan:
            metode === "TRANSFER"
              ? `Tagihan ${nominal} ditandai sudah ditransfer melalui QRIS. Menunggu pengecekan & konfirmasi admin.`
              : `Pembayaran tunai ${nominal} ditandai sudah diserahkan. Menunggu konfirmasi admin.`,
          track: "PEMBAYARAN",
          createdAt: new Date(now),
        });
      });
      message = "Penanda pembayaran terkirim. Menunggu konfirmasi admin — layar ini diperbarui otomatis.";
    }

    const freshLoan = (await getLoanByTicket(loan.kodeTiket)) ?? loan;
    const freshPayment = freshLoan.payment ?? payment;
    const qris = await buildQrisInfo({
      loanId: freshLoan.id,
      kodeTiket: freshLoan.kodeTiket,
      jenis: freshLoan.jenis,
      statusBarang: freshLoan.statusBarang,
      dikembalikanPada: freshLoan.dikembalikanPada,
      payment: freshPayment,
      verifikasi: parsed.data.verifikasi,
    });
    return apiOk({
      loan: { ...freshLoan, payment: freshPayment },
      payment: freshPayment,
      qris,
      message,
    });
  } catch (error) {
    console.error("[tickets:payment]", error);
    return apiError("Aksi pembayaran gagal diproses. Coba lagi.", 500);
  }
}
