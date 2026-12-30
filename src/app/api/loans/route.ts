import { and, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import {
  contactPersons,
  documents,
  items as itemsTable,
  loanItems,
  loanLogs,
  loans,
  payments,
} from "@/db/schema";
import { apiError, apiOk } from "@/lib/api";
import { BRAND } from "@/config/brand";
import { getSessionUser } from "@/lib/auth";
import {
  checkLoanStock,
  shortageMessage,
} from "@/lib/loan-service";
import { paymentAmount, requiresPayment } from "@/lib/payment";
import {
  deleteDocumentFile,
  saveDocumentFile,
  UploadError,
  type SavedDocument,
} from "@/lib/storage";
import { generateTicketCode } from "@/lib/tickets";
import { MAX_FOTO_ISI_SURAT, submitLoanSchema, zodMessage } from "@/lib/validation";
import {
  formatDateRangeID,
  formatRupiah,
  normalizeWa,
  waLink,
} from "@/lib/utils";
import {
  JENIS_LOAN_LABEL,
  JENIS_SURAT_MASUK_LABEL,
  METODE_PEMBAYARAN_META,
  type MetodePembayaran,
  type TipeLayanan,
} from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const savedPaths: string[] = [];
  try {
    const formData = await request.formData();
    const payloadRaw = formData.get("payload");
    if (typeof payloadRaw !== "string") {
      return apiError("Data pengajuan tidak ditemukan.");
    }
    let payload: unknown;
    try {
      payload = JSON.parse(payloadRaw);
    } catch {
      return apiError("Format data pengajuan tidak valid.");
    }
    const parsed = submitLoanSchema.safeParse(payload);
    if (!parsed.success) return apiError(zodMessage(parsed.error));
    const input = parsed.data;

    const letterField = formData.get("surat");
    const letter =
      letterField instanceof File && letterField.size > 0 ? letterField : null;
    const fotoIsiFields = formData
      .getAll("fotoIsi")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    if (fotoIsiFields.length > MAX_FOTO_ISI_SURAT) {
      return apiError(`Maksimal ${MAX_FOTO_ISI_SURAT} foto isi surat per pengajuan.`, 422);
    }
    const hasSurat = Boolean(letter) || fotoIsiFields.length > 0;
    if (input.jenis === "PEMINJAMAN" && !hasSurat) {
      return apiError(
        "Peminjaman wajib melampirkan surat: unggah berkas PDF/JPG/PNG atau minimal satu foto isi surat.",
        422,
      );
    }
    if (hasSurat && !input.jenisSurat) {
      return apiError(
        "Pilih jenis surat masuk terlebih dahulu: Surat Undangan atau Surat Peminjaman.",
        422,
      );
    }
    const jenisSurat = hasSurat ? (input.jenisSurat ?? null) : null;

    // Gabungkan baris duplikat & pastikan jumlah tidak melebihi stok total.
    const merged = new Map<number, number>();
    for (const line of input.items) {
      merged.set(line.itemId, (merged.get(line.itemId) ?? 0) + line.qty);
    }
    const lines = [...merged.entries()].map(([itemId, qty]) => ({ itemId, qty }));
    const db = await getDb();
    const sessionUser = await getSessionUser();
    const itemRows = await db
      .select()
      .from(itemsTable)
      .where(and(inArray(itemsTable.id, lines.map((line) => line.itemId)), isNull(itemsTable.archivedAt)));
    if (itemRows.length !== lines.length) {
      return apiError("Salah satu barang di keranjang tidak ditemukan atau sudah diarsipkan.");
    }
    const itemMap = new Map(itemRows.map((row) => [row.id, row]));

    for (const line of lines) {
      const item = itemMap.get(line.itemId)!;
      const tipe = item.tipeLayanan as TipeLayanan;
      const allowed =
        input.jenis === "PEMINJAMAN"
          ? tipe === "INTERNAL" || tipe === "KEDUANYA"
          : tipe === "SEWA" || tipe === "KEDUANYA";
      if (!allowed) {
        return apiError(
          `${item.nama} hanya tersedia untuk ${tipe === "INTERNAL" ? "peminjaman internal" : "penyewaan"}.`,
        );
      }
      if (line.qty > item.stokTotal) {
        return apiError(`Jumlah ${item.nama} melebihi stok total (${item.stokTotal}).`);
      }
    }

    const stock = await checkLoanStock(lines, input.tglMulai, input.tglSelesai);
    if (!stock.ok) return apiError(shortageMessage(stock.shortages), 409);

    // Simpan surat & foto isi surat lebih dulu (file divalidasi dari isinya).
    let savedDoc: SavedDocument | null = null;
    const savedFotoIsi: SavedDocument[] = [];
    try {
      if (letter) {
        savedDoc = await saveDocumentFile(letter, {
          prefix: "surat",
          originalName: letter.name || "surat-permohonan",
        });
        savedPaths.push(savedDoc.filePath);
      }
      for (const foto of fotoIsiFields) {
        const saved = await saveDocumentFile(foto, {
          prefix: "surat-isi",
          originalName: foto.name || "foto-isi-surat",
        });
        savedPaths.push(saved.filePath);
        if (!saved.mimeType.startsWith("image/")) {
          throw new UploadError("Foto isi surat harus berupa gambar JPG atau PNG.");
        }
        savedFotoIsi.push(saved);
      }
    } catch (error) {
      for (const filePath of savedPaths) deleteDocumentFile(filePath);
      savedPaths.length = 0;
      if (error instanceof UploadError) return apiError(error.message, 422);
      throw error;
    }

    const now = Date.now();
    const statusSurat = hasSurat ? "MENUNGGU_VERIFIKASI" : "BELUM_ADA_SURAT";
    const waNumber = normalizeWa(input.kontakWa);

    // Tagihan penyewaan: nominal dikunci saat pengajuan dibuat (tarif x qty x hari inklusif).
    // Peminjaman gratis sehingga tidak memiliki baris pembayaran.
    const withPayment = requiresPayment(input.jenis);
    const metodePembayaran: MetodePembayaran | null = withPayment
      ? (input.metodePembayaran ?? null)
      : null;
    if (withPayment && !metodePembayaran) {
      return apiError("Penyewaan wajib memilih metode pembayaran: Transfer/QRIS atau Tunai (Cash).", 422);
    }
    const tagihan = withPayment
      ? paymentAmount(
          input.jenis,
          input.tglMulai,
          input.tglSelesai,
          lines.map((line) => ({
            tarifSewa: itemMap.get(line.itemId)!.tarifSewa,
            qty: line.qty,
          })),
        )
      : 0;

    // Pilih CP: prioritas CP barang pertama, lalu CP kategori, lalu CP aktif pertama.
    const contacts = await db
      .select()
      .from(contactPersons)
      .where(eq(contactPersons.aktif, true));
    const firstItem = itemMap.get(lines[0].itemId)!;
    const cp =
      contacts.find((contact) => contact.id === firstItem.cpId) ??
      contacts.find((contact) => contact.kategoriScope === firstItem.kategori) ??
      contacts[0] ??
      null;

    let kodeTiket = await generateTicketCode();
    let loanId: number | null = null;
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        loanId = await db.transaction(async (tx) => {
          const inserted = await tx
            .insert(loans)
            .values({
              kodeTiket,
              jenis: input.jenis,
              userId: sessionUser ? sessionUser.id : null,
              namaPemohon: input.namaPemohon,
              instansiDivisi: input.instansiDivisi || null,
              kontakWa: waNumber,
              tglMulai: input.tglMulai,
              tglSelesai: input.tglSelesai,
              statusSurat,
              statusBarang: "DRAFT_PENGAJUAN",
              catatanAdmin: null,
              checklistKeluar: "[]",
              checklistKembali: "[]",
              createdAt: new Date(now),
              updatedAt: new Date(now),
              diserahkanPada: null,
              dikembalikanPada: null,
            })
            .$returningId();
          const insertedId = inserted[0].id;

          for (const line of lines) {
            await tx.insert(loanItems).values({
              loanId: insertedId,
              itemId: line.itemId,
              qty: line.qty,
            });
          }

          if (withPayment && metodePembayaran) {
            await tx.insert(payments).values({
              loanId: insertedId,
              jumlah: tagihan,
              metode: metodePembayaran,
              status: "BELUM_BAYAR",
              diklaimPada: null,
              dibayarPada: null,
              dikonfirmasiOleh: null,
              catatan: null,
              createdAt: new Date(now),
              updatedAt: new Date(now),
            });
          }

          if (savedDoc) {
            await tx.insert(documents).values({
              loanId: insertedId,
              tipeDokumen: "SURAT_MASUK",
              jenisSurat,
              filePath: savedDoc.filePath,
              statusVerifikasi: "PENDING",
              originalName: savedDoc.originalName,
              mimeType: savedDoc.mimeType,
              sizeBytes: savedDoc.sizeBytes,
              fase: null,
              uploadedAt: new Date(now),
            });
          }
          for (const foto of savedFotoIsi) {
            await tx.insert(documents).values({
              loanId: insertedId,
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

          let suratNote =
            hasSurat && jenisSurat
              ? savedDoc && savedFotoIsi.length > 0
                ? `Pengajuan dibuat dan ${JENIS_SURAT_MASUK_LABEL[jenisSurat].toLowerCase()} diunggah beserta ${savedFotoIsi.length} foto isi surat.`
                : savedDoc
                  ? `Pengajuan dibuat dan ${JENIS_SURAT_MASUK_LABEL[jenisSurat].toLowerCase()} diunggah.`
                  : `Pengajuan dibuat dan ${JENIS_SURAT_MASUK_LABEL[jenisSurat].toLowerCase()} diunggah melalui ${savedFotoIsi.length} foto isi surat.`
              : "Pengajuan penyewaan dibuat tanpa lampiran surat (penyewaan tidak diwajibkan surat).";
          if (input.jenis === "PEMINJAMAN" && hasSurat) {
            suratNote +=
              " Surat fisik asli diserahkan ke Sekretariat HIMA TI POLNES saat pengambilan barang.";
          }

          await tx.insert(loanLogs).values({
            loanId: insertedId,
            aksi: "Pengajuan dibuat",
            aktor: input.namaPemohon,
            catatan: suratNote,
            track: "SURAT",
            createdAt: new Date(now),
          });
          await tx.insert(loanLogs).values({
            loanId: insertedId,
            aksi: hasSurat ? "Menunggu verifikasi surat" : "Menunggu pemeriksaan admin",
            aktor: "Sistem",
            catatan: "Stok belum dikunci sampai pengajuan disetujui admin.",
            track: "BARANG",
            createdAt: new Date(now + 1),
          });
          if (withPayment && metodePembayaran) {
            await tx.insert(loanLogs).values({
              loanId: insertedId,
              aksi: "Tagihan penyewaan dibuat",
              aktor: "Sistem",
              catatan: `Tagihan ${formatRupiah(tagihan)} · metode ${METODE_PEMBAYARAN_META[metodePembayaran].label}. Pembayaran dilakukan setelah barang dikembalikan.`,
              track: "PEMBAYARAN",
              createdAt: new Date(now + 2),
            });
          }
          return insertedId;
        });
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? error.message : "";
        const isDup = message.includes("UNIQUE") || message.includes("Duplicate entry") || message.includes("ER_DUP_ENTRY");
        if (!isDup || attempt === 3) throw error;
        kodeTiket = await generateTicketCode();
      }
    }
    if (!loanId) throw lastError ?? new Error("Gagal membuat pengajuan.");

    const listText = lines
      .map((line) => {
        const item = itemMap.get(line.itemId)!;
        const price =
          input.jenis === "PENYEWAAN" && item.tarifSewa > 0
            ? ` (${formatRupiah(item.tarifSewa * line.qty)}/hari)`
            : "";
        return `${line.qty}x ${item.nama}${price}`;
      })
      .join(", ");
    const message = [
      `Halo ${cp?.nama || "CP Rumah Tangga"},`,
      `saya ${input.namaPemohon}${input.instansiDivisi ? ` dari ${input.instansiDivisi}` : ""} sudah mengajukan ${JENIS_LOAN_LABEL[input.jenis].toLowerCase()} dengan kode tiket ${kodeTiket}.`,
      `Barang: ${listText}.`,
      `Tanggal: ${formatDateRangeID(input.tglMulai, input.tglSelesai)}.`,
      ...(input.jenis === "PEMINJAMAN"
        ? [
            "Surat sudah saya unggah lewat web; surat fisik asli akan saya serahkan ke Sekretariat HIMA TI POLNES saat pengambilan barang.",
          ]
        : []),
      ...(withPayment && metodePembayaran
        ? [
            `Pembayaran: ${formatRupiah(tagihan)} (${METODE_PEMBAYARAN_META[metodePembayaran].label}), dibayar setelah barang dikembalikan.`,
          ]
        : []),
      "Mohon dibantu pengecekan dan proses selanjutnya. Terima kasih.",
    ].join("\n");

    return apiOk(
      {
        kodeTiket,
        loanId,
        cp: cp ? { nama: cp.nama, noWa: cp.noWa } : null,
        waUrl: waLink(cp?.noWa || BRAND.fallbackWa, message),
      },
      201,
    );
  } catch (error) {
    for (const filePath of savedPaths) deleteDocumentFile(filePath);
    if (error instanceof UploadError) return apiError(error.message, 400);
    console.error("[loans:POST]", error);
    return apiError("Pengajuan gagal diproses. Silakan coba lagi atau hubungi CP.", 500);
  }
}
