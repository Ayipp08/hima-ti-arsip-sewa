import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { documents, loanItems, loanLogs, loans, payments } from "@/db/schema";
import { apiError, apiOk, formString } from "@/lib/api";
import { getSessionAdmin } from "@/lib/auth";
import { buildChecklist } from "@/lib/loan-service";
import { ensurePaymentForLoan } from "@/lib/payment-server";
import { getLoanById, refreshOverdueLoans } from "@/lib/queries";
import { canTransition } from "@/lib/state-machine";
import {
  deleteDocumentFile,
  saveDocumentFiles,
  UploadError,
  type SavedDocument,
} from "@/lib/storage";
import { formatRupiah, todayISO } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) return apiError("ID transaksi tidak valid.");

  const savedDocs: SavedDocument[] = [];
  try {
    await refreshOverdueLoans();
    const loan = await getLoanById(id);
    if (!loan) return apiError("Transaksi tidak ditemukan.", 404);

    const formData = await request.formData();
    const outcomeRaw = formString(formData, "outcome") || "SELESAI_DIKEMBALIKAN";
    if (!["SELESAI_DIKEMBALIKAN", "BERMASALAH"].includes(outcomeRaw)) {
      return apiError("Hasil pengembalian tidak valid.");
    }
    const outcome = outcomeRaw as "SELESAI_DIKEMBALIKAN" | "BERMASALAH";
    const note = formString(formData, "note").trim();
    const action = outcome === "BERMASALAH" ? "RETURN_ISSUE" : "RETURN_GOOD";
    const guard = canTransition(
      { statusSurat: loan.statusSurat, statusBarang: loan.statusBarang },
      action,
      { note },
    );
    if (!guard.allowed) return apiError(guard.reason || "Tidak dapat dicatat kembali.", 409);

    const conditions = parseJson<Record<string, string>>(formString(formData, "conditions"), {});
    for (const line of loan.items) {
      const value = String(conditions[String(line.id)] ?? "").trim();
      if (value.length < 2) {
        return apiError(`Kondisi masuk untuk ${line.kode} · ${line.nama} wajib diisi.`);
      }
    }

    const requiredChecklist = buildChecklist(loan.items).map((entry) => entry.key);
    const checkedRaw = parseJson<unknown[]>(formString(formData, "checklist"), []);
    const checked = checkedRaw.filter((value): value is string => typeof value === "string");
    const missing = requiredChecklist.filter((key) => !checked.includes(key));
    if (outcome === "SELESAI_DIKEMBALIKAN" && missing.length > 0) {
      return apiError(
        `Checklist pengembalian belum lengkap (${missing.length} item belum dicentang). Jika ada kekurangan, pilih hasil "Bermasalah".`,
      );
    }
    const checklist = requiredChecklist.filter((key) => checked.includes(key));

    // Pembayaran tunai (CASH) dapat diterima bersamaan saat pengembalian barang.
    const terimaTunai = formString(formData, "terimaTunai") === "true";
    const payment = await ensurePaymentForLoan(loan);
    if (terimaTunai) {
      if (!payment || payment.metode !== "CASH") {
        return apiError(
          "Pembayaran tunai hanya dapat dicatat untuk transaksi penyewaan dengan metode Tunai (Cash).",
        );
      }
      if (payment.status === "LUNAS") {
        return apiError("Pembayaran transaksi ini sudah LUNAS.");
      }
    }
    const tunaiNominal = terimaTunai && payment ? formatRupiah(payment.jumlah) : "";

    const photoFiles = formData
      .getAll("photos")
      .filter((file): file is File => file instanceof File && file.size > 0);
    savedDocs.push(...(await saveDocumentFiles(photoFiles, { prefix: "kembali" })));

    const now = Date.now();
    const wasLate = loan.statusBarang === "TERLAMBAT" || loan.tglSelesai < todayISO();
    const db = await getDb();
    await db.transaction(async (tx) => {
      for (const line of loan.items) {
        await tx
          .update(loanItems)
          .set({ kondisiMasuk: String(conditions[String(line.id)]).trim() })
          .where(and(eq(loanItems.id, line.id), eq(loanItems.loanId, id)));
      }
      for (const doc of savedDocs) {
        await tx.insert(documents).values({
          loanId: id,
          tipeDokumen: "BUKTI_KONDISI",
          filePath: doc.filePath,
          statusVerifikasi: "VALID",
          originalName: doc.originalName || "Foto kondisi kembali",
          mimeType: doc.mimeType,
          sizeBytes: doc.sizeBytes,
          fase: "KEMBALI",
          uploadedAt: new Date(now),
        });
      }
      await tx
        .update(loans)
        .set({
          statusBarang: outcome,
          checklistKembali: JSON.stringify(checklist),
          dikembalikanPada: new Date(now),
          catatanAdmin: note || loan.catatanAdmin,
          updatedAt: new Date(now),
        })
        .where(eq(loans.id, id));

      const photoNote =
        savedDocs.length > 0 ? ` ${savedDocs.length} foto kondisi kembali dilampirkan.` : "";
      if (outcome === "SELESAI_DIKEMBALIKAN") {
        await tx.insert(loanLogs).values({
          loanId: id,
          aksi: "Barang dikembalikan",
          aktor: admin.nama,
          catatan:
            (note ||
              `Kondisi baik dan lengkap${wasLate ? " (dikembalikan terlambat)" : ""}. Stok dilepas dan transaksi diarsipkan.`) +
            photoNote,
          track: "BARANG",
          createdAt: new Date(now),
        });
      } else {
        await tx.insert(loanLogs).values({
          loanId: id,
          aksi: "Barang bermasalah",
          aktor: admin.nama,
          catatan: `${note}${photoNote}`,
          track: "BARANG",
          createdAt: new Date(now),
        });
      }

      if (terimaTunai && payment) {
        await tx
          .update(payments)
          .set({
            status: "LUNAS",
            dibayarPada: new Date(now),
            dikonfirmasiOleh: admin.nama,
            catatan: "Dibayar tunai bersamaan saat pengembalian barang.",
            updatedAt: new Date(now),
          })
          .where(eq(payments.id, payment.id));
        await tx.insert(loanLogs).values({
          loanId: id,
          aksi: "Pembayaran tunai diterima",
          aktor: admin.nama,
          catatan: `Pembayaran tunai ${tunaiNominal} diterima bersamaan dengan pengembalian barang. Status pembayaran LUNAS.`,
          track: "PEMBAYARAN",
          createdAt: new Date(now + 1),
        });
      }
    });

    const updated = await getLoanById(id);
    const tunaiNote = terimaTunai && tunaiNominal ? ` Pembayaran tunai ${tunaiNominal} diterima (LUNAS).` : "";
    return apiOk({
      loan: updated,
      message:
        outcome === "SELESAI_DIKEMBALIKAN"
          ? `Pengembalian dicatat. Stok dilepas dan transaksi masuk arsip.${tunaiNote}`
          : `Barang ditandai BERMASALAH. Tindak lanjuti dengan CP terkait.${tunaiNote}`,
    });
  } catch (error) {
    for (const doc of savedDocs) deleteDocumentFile(doc.filePath);
    if (error instanceof UploadError) return apiError(error.message, 400);
    console.error("[admin:loans:return]", error);
    return apiError("Gagal mencatat pengembalian. Coba lagi.", 500);
  }
}
