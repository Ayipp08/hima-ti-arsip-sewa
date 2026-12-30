import { apiError } from "@/lib/api";
import { getSessionAdmin } from "@/lib/auth";
import {
  JENIS_LOAN_LABEL,
  METODE_PEMBAYARAN_META,
  STATUS_BARANG_LIST,
  STATUS_BARANG_META,
  STATUS_PEMBAYARAN_META,
  STATUS_SURAT_META,
} from "@/lib/constants";
import { getAllLoans } from "@/lib/queries";
import {
  daysInclusive,
  estimatedCost,
  formatDateOnlyFromMs,
  isValidISODate,
  todayISO,
} from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  const text = String(value ?? "").replace(/\r?\n/g, " ");
  if (/[;"\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export async function GET(request: Request) {
  const admin = await getSessionAdmin();
  if (!admin) return apiError("Sesi admin diperlukan.", 401);

  try {
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from") || "";
    const to = searchParams.get("to") || "";
    const status = searchParams.get("status") || "ALL";
    if (from && !isValidISODate(from)) return apiError("Tanggal mulai filter tidak valid.");
    if (to && !isValidISODate(to)) return apiError("Tanggal selesai filter tidak valid.");
    if (from && to && to < from) return apiError("Tanggal akhir filter tidak boleh sebelum tanggal awal.");
    if (status !== "ALL" && !(STATUS_BARANG_LIST as readonly string[]).includes(status)) {
      return apiError("Filter status barang tidak valid.");
    }

    const all = await getAllLoans();
    const filtered = all.filter((loan) => {
      if (from && loan.tglMulai < from) return false;
      if (to && loan.tglMulai > to) return false;
      if (status !== "ALL" && loan.statusBarang !== status) return false;
      return true;
    });

    const header = [
      "Kode Tiket",
      "Jenis",
      "Pemohon",
      "Instansi/Divisi",
      "Kontak WA",
      "Tanggal Mulai",
      "Tanggal Selesai",
      "Durasi (hari)",
      "Status Surat",
      "Status Barang",
      "Daftar Barang",
      "Kondisi Keluar",
      "Kondisi Masuk",
      "Estimasi Biaya (Rp)",
      "Jumlah Tagihan (Rp)",
      "Metode Pembayaran",
      "Status Pembayaran",
      "Dibayar Pada",
      "Catatan Admin",
      "Dibuat",
      "Diserahkan",
      "Dikembalikan",
    ];
    const rows = filtered.map((loan) => {
      const days = daysInclusive(loan.tglMulai, loan.tglSelesai);
      const cost = estimatedCost(
        loan.jenis,
        days,
        loan.items.map((line) => ({ tarifSewa: line.tarifSewa, qty: line.qty })),
      );
      return [
        loan.kodeTiket,
        JENIS_LOAN_LABEL[loan.jenis],
        loan.namaPemohon,
        loan.instansiDivisi,
        loan.kontakWa,
        loan.tglMulai,
        loan.tglSelesai,
        days,
        STATUS_SURAT_META[loan.statusSurat].label,
        STATUS_BARANG_META[loan.statusBarang].label,
        loan.items.map((line) => `${line.qty}x ${line.nama} [${line.kode}]`).join(" | "),
        loan.items.map((line) => `${line.kode}: ${line.kondisiKeluar || "-"}`).join(" | "),
        loan.items.map((line) => `${line.kode}: ${line.kondisiMasuk || "-"}`).join(" | "),
        loan.jenis === "PENYEWAAN" ? cost : 0,
        loan.jenis === "PENYEWAAN" ? loan.payment?.jumlah ?? cost : 0,
        loan.payment?.metode ? METODE_PEMBAYARAN_META[loan.payment.metode].label : "-",
        loan.payment ? STATUS_PEMBAYARAN_META[loan.payment.status].label : "-",
        loan.payment?.dibayarPada ? formatDateOnlyFromMs(loan.payment.dibayarPada) : "-",
        loan.catatanAdmin || "",
        formatDateOnlyFromMs(loan.createdAt),
        formatDateOnlyFromMs(loan.diserahkanPada),
        formatDateOnlyFromMs(loan.dikembalikanPada),
      ];
    });

    const csv = `\uFEFF${[header, ...rows]
      .map((row) => row.map(csvCell).join(";"))
      .join("\r\n")}\r\n`;
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="rekap-lpj-himati-${todayISO()}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[admin:export:loans]", error);
    return apiError("Gagal membuat file rekap CSV.", 500);
  }
}
