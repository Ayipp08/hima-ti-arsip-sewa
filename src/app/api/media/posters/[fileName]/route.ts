import fs from "node:fs";
import { NextResponse } from "next/server";
import { mimeTypeFromFileName, resolvePosterPath } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ fileName: string }> },
) {
  const { fileName } = await params;
  const target = resolvePosterPath(fileName);
  if (!target) return new NextResponse("Poster tidak ditemukan.", { status: 404 });
  try {
    const buffer = fs.readFileSync(target);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeTypeFromFileName(fileName, "image/webp"),
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new NextResponse("Poster tidak dapat dibaca.", { status: 500 });
  }
}
