import type { Metadata } from "next";
import QRCode from "qrcode";
import { AdminPaymentSettings, type PaymentSummaryView } from "@/components/admin/AdminPaymentSettings";
import { paymentAmount } from "@/lib/payment";
import { buildDynamicQris } from "@/lib/qris";
import { getAllLoans } from "@/lib/queries";
import { getPaymentSettings } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pembayaran & QRIS",
  description:
    "Pengaturan QRIS merchant dan ringkasan pembayaran penyewaan HIMA TI POLNES.",
};

const PREVIEW_AMOUNT = 100_000;

export default async function AdminPaymentPage() {
  const [settings, loans] = await Promise.all([getPaymentSettings(), getAllLoans()]);

  const summary: PaymentSummaryView = {
    belumBayar: { count: 0, jumlah: 0 },
    menunggu: { count: 0, jumlah: 0 },
    lunas: { count: 0, jumlah: 0 },
    total: 0,
  };

  for (const loan of loans) {
    if (loan.jenis !== "PENYEWAAN") continue;
    summary.total += 1;
    const payment = loan.payment;
    const amount =
      payment?.jumlah ??
      paymentAmount(loan.jenis, loan.tglMulai, loan.tglSelesai, loan.items);
    if (payment?.status === "LUNAS") {
      summary.lunas.count += 1;
      summary.lunas.jumlah += amount;
    } else if (payment?.status === "MENUNGGU_KONFIRMASI") {
      summary.menunggu.count += 1;
      summary.menunggu.jumlah += amount;
    } else {
      summary.belumBayar.count += 1;
      summary.belumBayar.jumlah += amount;
    }
  }

  let previewDataUrl: string | null = null;
  if (settings.mode === "DYNAMIC" && settings.payload) {
    const sample = buildDynamicQris(settings.payload, PREVIEW_AMOUNT);
    if (sample) {
      try {
        previewDataUrl = await QRCode.toDataURL(sample, {
          errorCorrectionLevel: "M",
          margin: 2,
          width: 320,
          color: { dark: "#000000", light: "#ffffff" },
        });
      } catch (error) {
        console.error("[admin:pembayaran:preview]", error);
      }
    }
  }

  return (
    <AdminPaymentSettings
      settings={{
        mode: settings.mode,
        merchant: settings.merchant,
        note: settings.note,
        payload: settings.payload,
        imageFile: settings.imageFile,
        demo: settings.demo,
        configured: settings.configured,
        updatedAt: settings.updatedAt,
      }}
      previewDataUrl={previewDataUrl}
      summary={summary}
    />
  );
}
