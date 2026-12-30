import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { documents, loanLogs, loans } from "@/db/schema";
import { apiError, apiOk, readJsonBody } from "@/lib/api";
import { getSessionAdmin } from "@/lib/auth";
import { checkLoanStock, shortageMessage } from "@/lib/loan-service";
import { getLoanById, refreshOverdueLoans } from "@/lib/queries";
import { canTransition } from "@/lib/state-machine";
import { formatDateRangeID } from "@/lib/utils";
import { verifyActionSchema, zodMessage } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
    const body = await readJsonBody<{ action?: string; note?: string }>(request);
    if (!body) return apiError("Data aksi tidak valid.");
    const parsed = verifyActionSchema.safeParse(body);
    if (!parsed.success) return apiError(zodMessage(parsed.error));
    const { action } = parsed.data;
    const note = parsed.data.note.trim();

    await refreshOverdueLoans();
    const loan = await getLoanById(id);
    if (!loan) return apiError("Transaksi tidak ditemukan.", 404);
    const db = await getDb();
    const now = Date.now();
    const snapshot = { statusSurat: loan.statusSurat, statusBarang: loan.statusBarang };
    let message = "";

    if (action === "approve") {
      const guard = canTransition(snapshot, "APPROVE");
      if (!guard.allowed) return apiError(guard.reason || "Tidak dapat disetujui.", 409);

      const stock = await checkLoanStock(
        loan.items.map((line) => ({ itemId: line.itemId, qty: line.qty })),
        loan.tglMulai,
        loan.tglSelesai,
        loan.id,
      );
      if (!stock.ok) return apiError(shortageMessage(stock.shortages), 409);

      const tanpaSurat = loan.statusSurat === "BELUM_ADA_SURAT";
      await db.transaction(async (tx) => {
        await tx
          .update(loans)
          .set({
            statusSurat: "TERVERIFIKASI",
            statusBarang: "DISETUJUI_MENUNGGU_AMBIL",
            catatanAdmin: note || loan.catatanAdmin,
            updatedAt: new Date(now),
          })
          .where(eq(loans.id, id));
        await tx
          .update(documents)
          .set({ statusVerifikasi: "VALID" })
          .where(and(eq(documents.loanId, id), eq(documents.statusVerifikasi, "PENDING")));
        await tx.insert(loanLogs).values({
          loanId: id,
          aksi: tanpaSurat ? "Pengajuan tanpa surat diverifikasi" : "Surat diverifikasi",
          aktor: admin.nama,
          catatan:
            note ||
            (tanpaSurat
              ? "Penyewaan tidak diwajibkan surat. Pengajuan lolos pemeriksaan admin."
              : "Surat valid dan siap diarsipkan."),
          track: "SURAT",
          createdAt: new Date(now),
        });
        await tx.insert(loanLogs).values({
          loanId: id,
          aksi: "Pengajuan disetujui",
          aktor: admin.nama,
          catatan: `Stok dikunci untuk rentang ${formatDateRangeID(loan.tglMulai, loan.tglSelesai)}.`,
          track: "BARANG",
          createdAt: new Date(now + 1),
        });
      });
      message = tanpaSurat
        ? "Pengajuan disetujui. Stok dikunci untuk tanggal pengajuan (tanpa surat)."
        : "Pengajuan disetujui. Surat terverifikasi dan stok dikunci untuk tanggal pengajuan.";
    } else if (action === "revision") {
      const guard = canTransition(snapshot, "REQUEST_REVISION", { note });
      if (!guard.allowed) return apiError(guard.reason || "Tidak dapat diminta revisi.", 409);

      await db.transaction(async (tx) => {
        await tx
          .update(loans)
          .set({ statusSurat: "PERLU_REVISI", catatanAdmin: note, updatedAt: new Date(now) })
          .where(eq(loans.id, id));
        await tx
          .update(documents)
          .set({ statusVerifikasi: "REVISI" })
          .where(and(eq(documents.loanId, id), eq(documents.statusVerifikasi, "PENDING")));
        await tx.insert(loanLogs).values({
          loanId: id,
          aksi: "Surat dikembalikan untuk revisi",
          aktor: admin.nama,
          catatan: note,
          track: "SURAT",
          createdAt: new Date(now),
        });
      });
      message = "Permintaan revisi dikirim. Pemohon dapat mengunggah surat perbaikan melalui halaman Cek Tiket.";
    } else if (action === "reject") {
      const guard = canTransition(snapshot, "REJECT", { note });
      if (!guard.allowed) return apiError(guard.reason || "Tidak dapat ditolak.", 409);

      await db.transaction(async (tx) => {
        await tx
          .update(loans)
          .set({ statusSurat: "DITOLAK", catatanAdmin: note, updatedAt: new Date(now) })
          .where(eq(loans.id, id));
        await tx
          .update(documents)
          .set({ statusVerifikasi: "REVISI" })
          .where(and(eq(documents.loanId, id), eq(documents.statusVerifikasi, "PENDING")));
        await tx.insert(loanLogs).values({
          loanId: id,
          aksi: "Pengajuan ditolak",
          aktor: admin.nama,
          catatan: note,
          track: "SURAT",
          createdAt: new Date(now),
        });
      });
      message = "Pengajuan ditolak dan catatan alasan telah disimpan.";
    } else {
      // resolve: tindak lanjut transaksi BERMASALAH -> selesai diarsipkan
      const guard = canTransition(snapshot, "RESOLVE_ISSUE", { note });
      if (!guard.allowed) return apiError(guard.reason || "Tidak dapat diselesaikan.", 409);

      await db.transaction(async (tx) => {
        await tx
          .update(loans)
          .set({
            statusBarang: "SELESAI_DIKEMBALIKAN",
            catatanAdmin: note,
            updatedAt: new Date(now),
          })
          .where(eq(loans.id, id));
        await tx.insert(loanLogs).values({
          loanId: id,
          aksi: "Masalah diselesaikan",
          aktor: admin.nama,
          catatan: note,
          track: "BARANG",
          createdAt: new Date(now),
        });
      });
      message = "Tindak lanjut masalah selesai. Transaksi masuk arsip.";
    }

    const updated = await getLoanById(id);
    return apiOk({ loan: updated, message });
  } catch (error) {
    console.error("[admin:loans:action]", error);
    return apiError("Aksi gagal diproses. Coba lagi.", 500);
  }
}
