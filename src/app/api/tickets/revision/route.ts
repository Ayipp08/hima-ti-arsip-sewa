import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { documents, loanLogs, loans } from "@/db/schema";
import { apiError, apiOk } from "@/lib/api";
import { getLoanByTicket, refreshOverdueLoans } from "@/lib/queries";
import { canTransition } from "@/lib/state-machine";
import {
  deleteDocumentFile,
  saveDocumentFile,
  UploadError,
  type SavedDocument,
} from "@/lib/storage";
import { verifyTicketIdentity } from "@/lib/tickets";
import {
  jenisSuratMasukSchema,
  MAX_FOTO_ISI_SURAT,
  ticketQuerySchema,
  zodMessage,
} from "@/lib/validation";
import { JENIS_SURAT_MASUK_LABEL } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const savedPaths: string[] = [];
  try {
    const formData = await request.formData();
    const parsed = ticketQuerySchema.safeParse({
      kode: String(formData.get("kode") || ""),
      verifikasi: String(formData.get("verifikasi") || ""),
    });
    if (!parsed.success) return apiError(zodMessage(parsed.error));

    await refreshOverdueLoans();
    const loan = await getLoanByTicket(parsed.data.kode);
    if (!loan || !verifyTicketIdentity(loan, parsed.data.verifikasi)) {
      return apiError("Tiket tidak ditemukan atau data verifikasi tidak cocok.", 404);
    }
    const guard = canTransition(
      { statusSurat: loan.statusSurat, statusBarang: loan.statusBarang },
      "UPLOAD_REVISION",
    );
    if (!guard.allowed) return apiError(guard.reason || "Revisi tidak diizinkan.", 409);

    const letterField = formData.get("surat");
    const letter =
      letterField instanceof File && letterField.size > 0 ? letterField : null;
    const fotoIsiFields = formData
      .getAll("fotoIsi")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    if (fotoIsiFields.length > MAX_FOTO_ISI_SURAT) {
      return apiError(`Maksimal ${MAX_FOTO_ISI_SURAT} foto isi surat per unggahan.`, 422);
    }
    if (!letter && fotoIsiFields.length === 0) {
      return apiError(
        "Pilih berkas surat perbaikan (PDF/JPG/PNG) atau minimal satu foto isi surat.",
        422,
      );
    }
    const jenisParsed = jenisSuratMasukSchema.safeParse(String(formData.get("jenisSurat") || ""));
    if (!jenisParsed.success) {
      return apiError(zodMessage(jenisParsed.error), 422);
    }
    const jenisSurat = jenisParsed.data;

    let saved: SavedDocument | null = null;
    const savedFotoIsi: SavedDocument[] = [];
    try {
      if (letter) {
        saved = await saveDocumentFile(letter, {
          prefix: "revisi",
          originalName: letter.name || "surat-perbaikan",
        });
        savedPaths.push(saved.filePath);
      }
      for (const foto of fotoIsiFields) {
        const savedFoto = await saveDocumentFile(foto, {
          prefix: "revisi-isi",
          originalName: foto.name || "foto-isi-surat",
        });
        savedPaths.push(savedFoto.filePath);
        if (!savedFoto.mimeType.startsWith("image/")) {
          throw new UploadError("Foto isi surat harus berupa gambar JPG atau PNG.");
        }
        savedFotoIsi.push(savedFoto);
      }
    } catch (error) {
      for (const filePath of savedPaths) deleteDocumentFile(filePath);
      savedPaths.length = 0;
      if (error instanceof UploadError) return apiError(error.message, 422);
      throw error;
    }

    const db = await getDb();
    const now = Date.now();
    await db.transaction(async (tx) => {
      if (saved) {
        await tx.insert(documents).values({
          loanId: loan.id,
          tipeDokumen: "SURAT_MASUK",
          jenisSurat,
          filePath: saved.filePath,
          statusVerifikasi: "PENDING",
          originalName: saved.originalName,
          mimeType: saved.mimeType,
          sizeBytes: saved.sizeBytes,
          fase: null,
          uploadedAt: new Date(now),
        });
      }
      for (const foto of savedFotoIsi) {
        await tx.insert(documents).values({
          loanId: loan.id,
          tipeDokumen: "FOTO_ISI_SURAT",
          jenisSurat,
          filePath: foto.filePath,
          statusVerifikasi: "PENDING",
          originalName: foto.originalName,
          mimeType: foto.mimeType,
          sizeBytes: foto.sizeBytes,
          fase: null,
          uploadedAt: new Date(now),
        });
      }
      // Catatan revisi lama sudah tidak berlaku setelah pemohon mengunggah perbaikan.
      await tx
        .update(loans)
        .set({ statusSurat: "MENUNGGU_VERIFIKASI", catatanAdmin: null, updatedAt: new Date(now) })
        .where(eq(loans.id, loan.id));
      const noteParts = [
        saved ? `berkas ${JENIS_SURAT_MASUK_LABEL[jenisSurat].toLowerCase()}` : null,
        savedFotoIsi.length > 0 ? `${savedFotoIsi.length} foto isi surat` : null,
      ].filter(Boolean);
      await tx.insert(loanLogs).values({
        loanId: loan.id,
        aksi: "Revisi surat diunggah",
        aktor: loan.namaPemohon,
        catatan: `Pemohon mengunggah surat perbaikan (${noteParts.join(" + ")}). Menunggu verifikasi ulang admin.`,
        track: "SURAT",
        createdAt: new Date(now),
      });
    });

    return apiOk({
      kodeTiket: loan.kodeTiket,
      message: "Surat perbaikan berhasil diunggah dan menunggu verifikasi ulang admin.",
    });
  } catch (error) {
    for (const filePath of savedPaths) deleteDocumentFile(filePath);
    if (error instanceof UploadError) return apiError(error.message, 400);
    console.error("[tickets:revision]", error);
    return apiError("Gagal mengunggah surat perbaikan. Coba lagi.", 500);
  }
}
