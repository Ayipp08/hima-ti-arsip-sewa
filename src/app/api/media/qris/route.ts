import fs from "node:fs";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getSessionAdmin } from "@/lib/auth";
import { getPaymentSettings } from "@/lib/settings";
import { mimeTypeFromFileName, resolveQrisImagePath } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Pratinjau gambar QRIS statis untuk panel admin (perlu sesi admin). */
export async function GET() {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);

  try {
    const settings = await getPaymentSettings();
    if (settings.mode !== "IMAGE" || !settings.imageFile) {
      return new NextResponse("Gambar QRIS belum diunggah.", { status: 404 });
    }
    const target = resolveQrisImagePath(settings.imageFile);
    if (!target) return new NextResponse("File gambar QRIS tidak ditemukan.", { status: 404 });
    const buffer = fs.readFileSync(target);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeTypeFromFileName(settings.imageFile),
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[media:qris]", error);
    return apiError("Gagal memuat gambar QRIS.", 500);
  }
}
