import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getAvailability } from "@/lib/queries";
import { addDaysISO, daysInclusive, isValidISODate, todayISO } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const today = todayISO();
    const start = searchParams.get("start") || today;
    const end = searchParams.get("end") || addDaysISO(today, 2);
    if (!isValidISODate(start) || !isValidISODate(end)) {
      return apiError("Format tanggal tidak valid.");
    }
    if (end < start) {
      return apiError("Tanggal selesai tidak boleh sebelum tanggal mulai.");
    }
    if (daysInclusive(start, end) > 90) {
      return apiError("Rentang pengecekan maksimal 90 hari.");
    }
    const map = await getAvailability(start, end);
    return NextResponse.json(
      { ok: true, start, end, items: [...map.values()] },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[availability]", error);
    return apiError("Gagal memeriksa ketersediaan. Coba lagi.", 500);
  }
}
