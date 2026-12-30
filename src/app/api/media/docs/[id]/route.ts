import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { documents } from "@/db/schema";
import { apiError } from "@/lib/api";
import { getSessionAdmin } from "@/lib/auth";
import { mimeTypeFromFileName, resolveDocumentPath } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);

  const { id } = await params;
  const docId = Number(id);
  if (!Number.isInteger(docId) || docId <= 0) return apiError("Dokumen tidak valid.", 400);

  const db = await getDb();
  const docRows = await db.select().from(documents).where(eq(documents.id, docId)).limit(1);
  const doc = docRows[0];
  if (!doc) return new NextResponse("Dokumen tidak ditemukan.", { status: 404 });
  const target = resolveDocumentPath(doc.filePath);
  if (!target) return new NextResponse("File dokumen tidak ditemukan di penyimpanan.", { status: 404 });

  try {
    const buffer = fs.readFileSync(target);
    const ext = path.extname(doc.filePath).toLowerCase();
    const mime = doc.mimeType || mimeTypeFromFileName(doc.filePath);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Content-Length": String(buffer.byteLength),
        "Content-Disposition": `inline; filename="dokumen-${doc.id}${ext}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Dokumen tidak dapat dibaca.", { status: 500 });
  }
}
