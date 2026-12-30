import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { loanLogs, payments } from "@/db/schema";
import { apiError, apiOk, readJsonBody } from "@/lib/api";
import { getSessionAdmin } from "@/lib/auth";
import {
  METODE_PEMBAYARAN_LIST,
  METODE_PEMBAYARAN_META,
  type MetodePembayaran,
} from "@/lib/constants";
import {
  canAdminChangeMethod,
  canConfirmPaid,
  canRejectClaim,
  isPaymentUnlocked,
} from "@/lib/payment";
import { ensurePaymentForLoan } from "@/lib/payment-server";
import { getLoanById, refreshOverdueLoans } from "@/lib/queries";
import { formatRupiah } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface AdminPaymentBody {
  action?: string;
  metode?: string;
  note?: string;
}

/**
 * Aksi pembayaran penyewaan dari panel admin:
 * - confirm: tandai LUNAS (hanya setelah barang dikembalikan & metode terisi)
 * - reject: tolak klaim "sudah bayar" (hanya saat MENUNGGU_KONFIRMASI), wajib catatan
 * - set_method: tetapkan/ubah metode (selama belum LUNAS; mereset status ke BELUM_BAYAR)
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);

  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) return apiError("ID transaksi tidak valid.");

  try {
    const body = await readJsonBody<AdminPaymentBody>(request);
    if (!body) return apiError("Data pembayaran tidak valid.");
    const action = String(body.action ?? "");
    if (!["confirm", "reject", "set_method"].includes(action)) {
      return apiError("Aksi pembayaran tidak dikenal.");
    }
    const note = String(body.note ?? "").trim().slice(0, 1000);

    await refreshOverdueLoans();
    const loan = await getLoanById(id);
    if (!loan) return apiError("Transaksi tidak ditemukan.", 404);
    if (loan.jenis !== "PENYEWAAN") {
      return apiError("Pembayaran hanya berlaku untuk transaksi penyewaan.", 400);
    }

    const payment = await ensurePaymentForLoan(loan);
    if (!payment) return apiError("Tagihan pembayaran tidak ditemukan.", 500);

    const unlocked = isPaymentUnlocked(loan.statusBarang, loan.dikembalikanPada);
    const db = await getDb();
    const now = Date.now();
    let message = "";

    if (action === "confirm") {
      const guard = canConfirmPaid(payment, unlocked);
      if (!guard.allowed) return apiError(guard.reason || "Belum dapat dikonfirmasi.", 409);
      const metode = payment.metode as MetodePembayaran;
      const nominal = formatRupiah(payment.jumlah);
      await db.transaction(async (tx) => {
        await tx
          .update(payments)
          .set({
            status: "LUNAS",
            dibayarPada: new Date(now),
            dikonfirmasiOleh: admin.nama,
            catatan: note || payment.catatan,
            updatedAt: new Date(now),
          })
          .where(eq(payments.id, payment.id));
        await tx.insert(loanLogs).values({
          loanId: loan.id,
          aksi: "Pembayaran lunas",
          aktor: admin.nama,
          catatan:
            (metode === "TRANSFER"
              ? `Pembayaran ${nominal} via ${METODE_PEMBAYARAN_META[metode].label} dikonfirmasi masuk.`
              : `Pembayaran tunai ${nominal} dikonfirmasi diterima.`) +
            (note ? ` Catatan: ${note}` : ""),
          track: "PEMBAYARAN",
          createdAt: new Date(now),
        });
      });
      message = `Pembayaran ${nominal} dikonfirmasi LUNAS.`;
    } else if (action === "reject") {
      const guard = canRejectClaim(payment);
      if (!guard.allowed) return apiError(guard.reason || "Tidak ada klaim yang menunggu.", 409);
      if (note.length < 3) {
        return apiError("Tuliskan alasan penolakan (mis. dana belum masuk) minimal 3 karakter.");
      }
      await db.transaction(async (tx) => {
        await tx
          .update(payments)
          .set({ status: "BELUM_BAYAR", diklaimPada: null, catatan: note, updatedAt: new Date(now) })
          .where(eq(payments.id, payment.id));
        await tx.insert(loanLogs).values({
          loanId: loan.id,
          aksi: "Konfirmasi pembayaran ditolak",
          aktor: admin.nama,
          catatan: `Pembayaran belum diterima. Pemohon perlu memeriksa/mengulang pembayaran. Catatan: ${note}`,
          track: "PEMBAYARAN",
          createdAt: new Date(now),
        });
      });
      message = "Klaim pembayaran ditolak. Status dikembalikan ke BELUM BAYAR dan pemohon dapat mencoba lagi.";
    } else {
      // set_method
      const metodeRaw = String(body.metode ?? "");
      if (!(METODE_PEMBAYARAN_LIST as readonly string[]).includes(metodeRaw)) {
        return apiError("Metode pembayaran harus Transfer/QRIS atau Tunai (Cash).");
      }
      const metode = metodeRaw as MetodePembayaran;
      const guard = canAdminChangeMethod(payment);
      if (!guard.allowed) return apiError(guard.reason || "Metode tidak dapat diubah.", 409);
      const resetStatus = payment.status !== "BELUM_BAYAR";
      if (payment.metode === metode && !resetStatus) {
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
            aksi: "Metode pembayaran diubah admin",
            aktor: admin.nama,
            catatan: `Metode ditetapkan ke ${METODE_PEMBAYARAN_META[metode].label}.${resetStatus ? " Status pembayaran direset ke BELUM BAYAR." : ""}`,
            track: "PEMBAYARAN",
            createdAt: new Date(now),
          });
        });
        message = `Metode pembayaran ditetapkan ke ${METODE_PEMBAYARAN_META[metode].label}.`;
      }
    }

    const updated = await getLoanById(id);
    return apiOk({ loan: updated, payment: updated?.payment ?? null, message });
  } catch (error) {
    console.error("[admin:loans:payment]", error);
    return apiError("Aksi pembayaran gagal diproses. Coba lagi.", 500);
  }
}
