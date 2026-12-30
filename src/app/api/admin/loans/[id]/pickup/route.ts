import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { documents, loanItems, loanLogs, loans } from "@/db/schema";
import { apiError, apiOk, formString } from "@/lib/api";
import { getSessionAdmin } from "@/lib/auth";
import { buildChecklist } from "@/lib/loan-service";
import { getLoanById, refreshOverdueLoans } from "@/lib/queries";
import { canTransition } from "@/lib/state-machine";
import {
  deleteDocumentFile,
  saveDocumentFiles,
  UploadError,
  type SavedDocument,
} from "@/lib/storage";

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
    const override = formString(formData, "override") === "true";
    const overrideNote = formString(formData, "overrideNote").trim();
    const note = formString(formData, "note").trim();
    const guard = canTransition(
      { statusSurat: loan.statusSurat, statusBarang: loan.statusBarang },
      "PICKUP",
      { override, overrideNote },
    );
    if (!guard.allowed) return apiError(guard.reason || "Tidak dapat dicatat keluar.", 409);

    const conditions = parseJson<Record<string, string>>(formString(formData, "conditions"), {});
    for (const line of loan.items) {
      const value = String(conditions[String(line.id)] ?? "").trim();
      if (value.length < 2) {
        return apiError(`Kondisi keluar untuk ${line.kode} · ${line.nama} wajib diisi.`);
      }
    }

    const requiredChecklist = buildChecklist(loan.items).map((entry) => entry.key);
    const checkedRaw = parseJson<unknown[]>(formString(formData, "checklist"), []);
    const checked = checkedRaw.filter((value): value is string => typeof value === "string");
    const missing = requiredChecklist.filter((key) => !checked.includes(key));
    if (missing.length > 0) {
      return apiError(
        `Checklist kelengkapan belum lengkap (${missing.length} item belum dicentang).`,
      );
    }
    const checklist = requiredChecklist;

    const photoFiles = formData
      .getAll("photos")
      .filter((file): file is File => file instanceof File && file.size > 0);
    savedDocs.push(...(await saveDocumentFiles(photoFiles, { prefix: "keluar" })));

    const now = Date.now();
    const needsOverride = loan.statusSurat === "PERLU_REVISI" || loan.statusSurat === "DITOLAK";
    const db = await getDb();
    await db.transaction(async (tx) => {
      for (const line of loan.items) {
        await tx
          .update(loanItems)
          .set({ kondisiKeluar: String(conditions[String(line.id)]).trim() })
          .where(and(eq(loanItems.id, line.id), eq(loanItems.loanId, id)));
      }
      for (const doc of savedDocs) {
        await tx.insert(documents).values({
          loanId: id,
          tipeDokumen: "BUKTI_KONDISI",
          filePath: doc.filePath,
          statusVerifikasi: "VALID",
          originalName: doc.originalName || "Foto kondisi keluar",
          mimeType: doc.mimeType,
          sizeBytes: doc.sizeBytes,
          fase: "KELUAR",
          uploadedAt: new Date(now),
        });
      }
      await tx
        .update(loans)
        .set({
          statusBarang: "SEDANG_DIPINJAM",
          checklistKeluar: JSON.stringify(checklist),
          diserahkanPada: new Date(now),
          catatanAdmin: note || loan.catatanAdmin,
          updatedAt: new Date(now),
        })
        .where(eq(loans.id, id));

      if (needsOverride && override) {
        await tx.insert(loanLogs).values({
          loanId: id,
          aksi: "Override status surat saat serah terima",
          aktor: admin.nama,
          catatan: overrideNote,
          track: "SURAT",
          createdAt: new Date(now),
        });
      }
      const photoNote =
        savedDocs.length > 0 ? ` ${savedDocs.length} foto kondisi keluar dilampirkan.` : "";
      await tx.insert(loanLogs).values({
        loanId: id,
        aksi: "Barang diserahkan",
        aktor: admin.nama,
        catatan: (note || "Checklist lengkap. Kondisi keluar tercatat.") + photoNote,
        track: "BARANG",
        createdAt: new Date(now + 1),
      });
    });

    const updated = await getLoanById(id);
    return apiOk({
      loan: updated,
      message: `Serah terima dicatat. ${loan.items.length} jenis barang berstatus SEDANG_DIPINJAM.`,
    });
  } catch (error) {
    for (const doc of savedDocs) deleteDocumentFile(doc.filePath);
    if (error instanceof UploadError) return apiError(error.message, 400);
    console.error("[admin:loans:pickup]", error);
    return apiError("Gagal mencatat serah terima. Coba lagi.", 500);
  }
}
