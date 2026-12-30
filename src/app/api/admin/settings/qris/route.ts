import { apiError, apiOk, formString } from "@/lib/api";
import { getSessionAdmin } from "@/lib/auth";
import { validateQrisPayload } from "@/lib/qris";
import {
  DEFAULT_QRIS_NOTE,
  getPaymentSettings,
  saveSettingEntries,
  SETTING_KEYS,
} from "@/lib/settings";
import {
  deleteQrisImage,
  resolveQrisImagePath,
  saveQrisImage,
  UploadError,
} from "@/lib/storage";
import { paymentSettingsSchema, zodMessage } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Menyimpan konfigurasi QRIS merchant (hanya admin):
 * - mode DYNAMIC: payload QRIS statis merchant divalidasi lalu dipakai untuk membuat QR dinamis.
 * - mode IMAGE: gambar QRIS statis (PNG/JPG, maks 2 MB) diunggah dan ditampilkan ke pemohon.
 */
export async function POST(request: Request) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);

  let uploadedFilePath: string | null = null;
  try {
    const formData = await request.formData();
    const parsed = paymentSettingsSchema.safeParse({
      mode: formString(formData, "mode"),
      merchant: formString(formData, "merchant"),
      note: formString(formData, "note"),
      payload: formString(formData, "payload"),
    });
    if (!parsed.success) return apiError(zodMessage(parsed.error), 422);
    const input = parsed.data;

    const current = await getPaymentSettings();
    const imageField = formData.get("image");
    const imageFile =
      imageField instanceof File && imageField.size > 0 ? imageField : null;

    const merchant = input.merchant || "HIMATI POLNES";
    const note = input.note || DEFAULT_QRIS_NOTE;
    const now = Date.now();

    let payloadToStore = current.payload;
    let imageToStore = current.imageFile;

    if (input.mode === "DYNAMIC") {
      if (!input.payload) {
        return apiError(
          "Payload QRIS wajib diisi untuk mode Dinamis. Tempel payload QRIS statis dari merchant (diawali 000201).",
          422,
        );
      }
      const check = validateQrisPayload(input.payload);
      if (!check.ok) return apiError(check.error || "Payload QRIS tidak valid.", 422);
      payloadToStore = input.payload;
      // Gambar statis lama tidak dipakai lagi pada mode dinamis.
      imageToStore = null;
    } else {
      // mode IMAGE
      if (input.payload && validateQrisPayload(input.payload).ok) {
        payloadToStore = input.payload;
      }
      if (imageFile) {
        try {
          const saved = await saveQrisImage(imageFile);
          uploadedFilePath = saved.fileName;
          imageToStore = saved.fileName;
        } catch (error) {
          if (error instanceof UploadError) return apiError(error.message, 422);
          throw error;
        }
      } else if (!current.imageFile || !resolveQrisImagePath(current.imageFile)) {
        return apiError(
          "Unggah gambar QRIS statis (PNG/JPG, maks 2 MB) untuk mode Gambar QRIS.",
          422,
        );
      }
    }

    await saveSettingEntries({
      [SETTING_KEYS.mode]: input.mode,
      [SETTING_KEYS.payload]: payloadToStore,
      [SETTING_KEYS.image]: imageToStore ?? "",
      [SETTING_KEYS.merchant]: merchant,
      [SETTING_KEYS.note]: note,
      [SETTING_KEYS.demo]: "0",
      [SETTING_KEYS.updatedAt]: String(now),
    });

    // Hapus file gambar lama setelah pengaturan baru tersimpan (bukan file baru yang dipakai).
    if (current.imageFile && current.imageFile !== imageToStore) {
      deleteQrisImage(current.imageFile);
    }

    const settings = await getPaymentSettings();
    return apiOk({
      message:
        input.mode === "DYNAMIC"
          ? "Pengaturan QRIS disimpan. QR dinamis dengan nominal tagihan kini dibuat otomatis di layar pembayaran pemohon."
          : "Pengaturan QRIS disimpan. Gambar QRIS statis kini ditampilkan di layar pembayaran pemohon.",
      settings,
    });
  } catch (error) {
    if (uploadedFilePath) deleteQrisImage(uploadedFilePath);
    console.error("[admin:settings:qris]", error);
    return apiError("Gagal menyimpan pengaturan QRIS. Coba lagi.", 500);
  }
}
