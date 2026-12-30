"use client";

import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Info,
  QrCode,
  Save,
  ShieldCheck,
  Upload,
  Wallet,
} from "lucide-react";
import { AdminToast, type ToastMessage } from "@/components/admin/AdminToast";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { PAYMENT_INFO } from "@/config/brand";
import { normalizeQrisPayloadInput, parseQrisTlv, validateQrisPayload } from "@/lib/qris";
import { cn, formatDateTime, formatRupiah, formatWaDisplay, waLink } from "@/lib/utils";

const MAX_QRIS_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_QRIS_TYPES = ["image/png", "image/jpeg"];

/** Bentuk data pengaturan QRIS yang aman dikirim ke komponen klien. */
export interface QrisSettingsView {
  mode: "DYNAMIC" | "IMAGE" | "NONE";
  merchant: string;
  note: string;
  payload: string;
  imageFile: string | null;
  demo: boolean;
  configured: boolean;
  updatedAt: number | null;
}

export interface PaymentSummaryView {
  belumBayar: { count: number; jumlah: number };
  menunggu: { count: number; jumlah: number };
  lunas: { count: number; jumlah: number };
  total: number;
}

type QrisFormMode = "DYNAMIC" | "IMAGE";

interface AdminPaymentSettingsProps {
  settings: QrisSettingsView;
  /** Data URL contoh QR dinamis (nominal Rp 100.000) dari payload tersimpan. */
  previewDataUrl: string | null;
  summary: PaymentSummaryView;
}

export function AdminPaymentSettings({
  settings,
  previewDataUrl,
  summary,
}: AdminPaymentSettingsProps) {
  const router = useRouter();
  const imageInputId = useId();
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const [saved, setSaved] = useState<QrisSettingsView>(settings);
  const [mode, setMode] = useState<QrisFormMode>(
    settings.mode === "IMAGE" ? "IMAGE" : "DYNAMIC",
  );
  const [merchant, setMerchant] = useState(settings.merchant);
  const [note, setNote] = useState(settings.note);
  const [payload, setPayload] = useState(settings.payload);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const payloadCheck = useMemo(() => {
    const trimmed = normalizeQrisPayloadInput(payload);
    if (!trimmed) return null;
    const check = validateQrisPayload(trimmed);
    if (!check.ok) {
      return { ok: false as const, message: check.error || "Payload QRIS tidak valid." };
    }
    const fields = parseQrisTlv(trimmed) ?? [];
    const get = (tag: string) => fields.find((field) => field.tag === tag)?.value ?? "";
    return {
      ok: true as const,
      message: `Payload valid · merchant ${get("59")} · kota ${get("60")} · CRC ${get("63").toUpperCase()} cocok.`,
    };
  }, [payload]);

  const closeToast = useCallback(() => setToast(null), []);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setImageFile(null);
      setImagePreview(null);
      return;
    }
    if (!ALLOWED_QRIS_TYPES.includes(file.type)) {
      setError("Format gambar QRIS harus PNG atau JPG.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_QRIS_IMAGE_BYTES) {
      setError("Ukuran gambar QRIS terlalu besar. Maksimal 2 MB.");
      event.target.value = "";
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setImagePreview(reader.result);
    };
    reader.readAsDataURL(file);
    setImageFile(file);
  };

  const handleSubmit = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (busy) return;
    setError(null);

    const cleanMerchant = merchant.trim();
    const cleanNote = note.trim();
    const cleanPayload = normalizeQrisPayloadInput(payload);

    if (cleanMerchant.length > 60) {
      setError("Nama merchant maksimal 60 karakter.");
      return;
    }
    if (cleanNote.length > 600) {
      setError("Catatan pembayaran maksimal 600 karakter.");
      return;
    }
    if (mode === "DYNAMIC") {
      if (!cleanPayload) {
        setError(
          "Payload QRIS wajib diisi untuk mode Dinamis. Tempel payload QRIS statis dari merchant (diawali 000201).",
        );
        return;
      }
      const check = validateQrisPayload(cleanPayload);
      if (!check.ok) {
        setError(check.error || "Payload QRIS tidak valid.");
        return;
      }
    } else if (!imageFile && !saved.imageFile) {
      setError("Unggah gambar QRIS statis (PNG/JPG, maks 2 MB) untuk mode Gambar QRIS.");
      return;
    }

    setBusy(true);
    try {
      const formData = new FormData();
      formData.set("mode", mode);
      formData.set("merchant", cleanMerchant);
      formData.set("note", cleanNote);
      formData.set("payload", cleanPayload);
      if (mode === "IMAGE" && imageFile) formData.set("image", imageFile, imageFile.name);

      const response = await fetch("/api/admin/settings/qris", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
        settings?: QrisSettingsView;
      };
      if (!response.ok || !data.ok || !data.settings) {
        setError(data.error || "Gagal menyimpan pengaturan QRIS. Coba lagi.");
        return;
      }
      setSaved(data.settings);
      setMode(data.settings.mode === "IMAGE" ? "IMAGE" : "DYNAMIC");
      setMerchant(data.settings.merchant);
      setNote(data.settings.note);
      setPayload(data.settings.payload);
      setImageFile(null);
      setImagePreview(null);
      if (imageInputRef.current) imageInputRef.current.value = "";
      setToast({ tone: "success", text: data.message || "Pengaturan QRIS disimpan." });
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  const summaryCards = [
    {
      label: "Belum dibayar",
      count: summary.belumBayar.count,
      amount: summary.belumBayar.jumlah,
      hint: "Tagihan penyewaan berstatus BELUM BAYAR (dibuka setelah barang dikembalikan).",
      tone: "var(--tone-amber)",
      icon: Wallet,
    },
    {
      label: "Menunggu konfirmasi",
      count: summary.menunggu.count,
      amount: summary.menunggu.jumlah,
      hint: "Pemohon sudah menandai bayar. Cek mutasi lalu konfirmasi LUNAS dari Dashboard.",
      tone: "var(--tone-blue)",
      icon: Clock,
    },
    {
      label: "Lunas",
      count: summary.lunas.count,
      amount: summary.lunas.jumlah,
      hint: "Pembayaran sewa yang sudah diterima dan dikonfirmasi admin.",
      tone: "var(--tone-green)",
      icon: CheckCircle2,
    },
  ];

  const savedImageSrc =
    saved.mode === "IMAGE" && saved.imageFile
      ? `/api/media/qris?v=${saved.updatedAt ?? 0}`
      : null;
  const previewImageSrc = imagePreview ?? savedImageSrc;

  return (
    <div className="flex flex-col gap-5">
      {/* ================= HEADER ================= */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="eyebrow">Pembayaran &amp; QRIS</div>
          <h1 className="display mt-1.5 text-4xl leading-none text-text sm:text-5xl">
            Pembayaran<span className="text-accent">.</span>
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted">
            Atur QRIS merchant yang tampil di layar tunggu pembayaran penyewaan. Pemohon juga
            dapat transfer ke rekening resmi dan mengonfirmasi via WhatsApp (lihat panel Info
            Pembayaran TF). Konfirmasi pembayaran LUNAS dilakukan dari Dashboard → buka transaksi →
            panel Pembayaran. Pembayaran selalu dilakukan{" "}
            <strong>setelah barang dikembalikan</strong>.
          </p>
        </div>
        <Link href="/admin" className="btn shrink-0 self-start sm:self-auto">
          <Wallet size={15} aria-hidden />
          Buka Dashboard
        </Link>
      </header>

      {/* ================= STATUS QRIS ================= */}
      {saved.demo ? (
        <div className="alert alert--warning" role="status">
          <AlertTriangle size={18} aria-hidden className="mt-0.5 shrink-0" />
          <div>
            <p className="font-bold">QRIS masih data contoh (demo) dari seed.</p>
            <p className="mt-0.5 text-xs leading-relaxed">
              Jangan pakai transaksi sungguhan sebelum QRIS diganti. Tempel payload QRIS asli
              HIMA TI (mode Dinamis) atau unggah gambar QRIS resmi (mode Gambar), lalu simpan.
            </p>
          </div>
        </div>
      ) : saved.configured ? (
        <div className="alert alert--success" role="status">
          <ShieldCheck size={18} aria-hidden className="mt-0.5 shrink-0" />
          <div>
            <p className="font-bold">QRIS aktif untuk pembayaran penyewaan.</p>
            <p className="mt-0.5 text-xs leading-relaxed">
              Mode {saved.mode === "DYNAMIC" ? "Dinamis (nominal tertanam di QR)" : "Gambar QRIS statis"} ·
              merchant {saved.merchant}
              {saved.updatedAt ? ` · diperbarui ${formatDateTime(saved.updatedAt)}` : ""}.
            </p>
          </div>
        </div>
      ) : (
        <div className="alert alert--warning" role="status">
          <AlertTriangle size={18} aria-hidden className="mt-0.5 shrink-0" />
          <div>
            <p className="font-bold">QRIS belum dikonfigurasi.</p>
            <p className="mt-0.5 text-xs leading-relaxed">
              Pemohon dengan metode Transfer/QRIS akan melihat peringatan bahwa QRIS belum
              tersedia. Atur QRIS di formulir di bawah agar QR tampil setelah barang dikembalikan.
            </p>
          </div>
        </div>
      )}

      {/* ================= RINGKASAN TAGIHAN ================= */}
      <section
        aria-label="Ringkasan pembayaran penyewaan"
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3"
      >
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="kpi-card hard-sm"
              style={{ "--kpi-tone": card.tone } as CSSProperties}
            >
              <span className="eyebrow flex items-center gap-1.5 text-[0.58rem] leading-snug">
                <Icon size={15} aria-hidden className="shrink-0" style={{ color: card.tone }} />
                {card.label}
              </span>
              <span className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="kpi-card__value block">{card.count}</span>
                <span className="font-mono text-xs font-bold text-text">
                  {formatRupiah(card.amount)}
                </span>
              </span>
              <span className="mt-2 block text-[0.72rem] leading-snug text-muted">
                {card.hint}
              </span>
            </div>
          );
        })}
      </section>
      <p className="-mt-2 text-xs text-muted">
        Total <strong className="text-text">{summary.total}</strong> transaksi penyewaan tercatat
        di sistem.
      </p>

      {/* ================= FORM + PRATINJAU ================= */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        {/* ---------- FORM PENGATURAN ---------- */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="panel hard-sm flex flex-col gap-4 p-4 sm:p-5"
          aria-labelledby="form-qris-title"
        >
          <div>
            <div className="eyebrow">Konfigurasi merchant</div>
            <h2 id="form-qris-title" className="display mt-1 text-2xl leading-none text-text">
              Pengaturan QRIS
            </h2>
          </div>

          <fieldset>
            <legend className="field-label">Mode QRIS *</legend>
            <div
              className="mt-2 grid gap-2.5 sm:grid-cols-2"
              role="radiogroup"
              aria-label="Mode QRIS"
            >
              <button
                type="button"
                role="radio"
                aria-checked={mode === "DYNAMIC"}
                className="choice-card text-left"
                data-active={mode === "DYNAMIC"}
                onClick={() => setMode("DYNAMIC")}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <QrCode size={17} aria-hidden className="shrink-0 text-accent" />
                    <span className="display text-lg leading-none">QRIS Dinamis</span>
                  </span>
                  <ToneBadge tone={mode === "DYNAMIC" ? "blue" : "neutral"}>
                    {mode === "DYNAMIC" ? "Dipilih" : "Payload"}
                  </ToneBadge>
                </span>
                <span className="text-[0.72rem] leading-relaxed text-muted">
                  Tempel payload QRIS statis merchant. Sistem membuat QR baru berisi nominal
                  tagihan untuk setiap transaksi.
                </span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "IMAGE"}
                className="choice-card text-left"
                data-active={mode === "IMAGE"}
                onClick={() => setMode("IMAGE")}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <ImageIcon size={17} aria-hidden className="shrink-0 text-accent" />
                    <span className="display text-lg leading-none">Gambar QRIS Statis</span>
                  </span>
                  <ToneBadge tone={mode === "IMAGE" ? "blue" : "neutral"}>
                    {mode === "IMAGE" ? "Dipilih" : "Gambar"}
                  </ToneBadge>
                </span>
                <span className="text-[0.72rem] leading-relaxed text-muted">
                  Unggah gambar/screenshot QRIS merchant. Pemohon memasukkan nominal tagihan
                  sendiri di aplikasi pembayaran.
                </span>
              </button>
            </div>
          </fieldset>

          <label className="block">
            <span className="field-label">Nama merchant</span>
            <input
              type="text"
              className="field"
              value={merchant}
              onChange={(event) => setMerchant(event.target.value)}
              placeholder="HIMATI POLNES"
              maxLength={60}
              autoComplete="off"
            />
            <span className="field-hint mt-1 block">
              Tampil di layar pembayaran pemohon. Kosongkan untuk memakai &quot;HIMATI POLNES&quot;.
            </span>
          </label>

          <label className="block">
            <span className="field-label">Catatan pembayaran</span>
            <textarea
              className="field"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Instruksi singkat yang tampil di bawah QRIS…"
              maxLength={600}
            />
            <span className="field-hint mt-1 block">
              Tampil di bawah QRIS pada layar pembayaran pemohon. Kosongkan untuk memakai catatan
              bawaan. ({note.length}/600)
            </span>
          </label>

          {mode === "DYNAMIC" ? (
            <div>
              <label className="block">
                <span className="field-label">Payload QRIS merchant *</span>
                <textarea
                  className="field font-mono text-[0.72rem] leading-relaxed"
                  rows={5}
                  value={payload}
                  onChange={(event) =>
                    setPayload(event.target.value.replace(/[\r\n\t]+/g, ""))
                  }
                  placeholder="00020101021126…6304ABCD"
                  maxLength={1200}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  aria-invalid={payloadCheck ? !payloadCheck.ok : undefined}
                />
              </label>
              {payloadCheck ? (
                <p
                  className={cn(
                    "mt-2 flex items-start gap-1.5 text-xs font-semibold leading-relaxed",
                    payloadCheck.ok ? "text-[var(--tone-green)]" : "text-[var(--tone-red)]",
                  )}
                  role={payloadCheck.ok ? "status" : "alert"}
                >
                  {payloadCheck.ok ? (
                    <CheckCircle2 size={15} aria-hidden className="mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangle size={15} aria-hidden className="mt-0.5 shrink-0" />
                  )}
                  <span>{payloadCheck.message}</span>
                </p>
              ) : (
                <p className="field-hint mt-2">
                  Tempel payload QRIS statis dari merchant (diawali{" "}
                  <span className="font-mono">000201</span> dan diakhiri tag CRC{" "}
                  <span className="font-mono">6304</span>). Spasi dan baris baru otomatis dihapus.
                </p>
              )}
            </div>
          ) : (
            <div>
              <div className="field-label">Gambar QRIS statis {savedImageSrc ? "" : "*"}</div>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-start">
                <div className="relative aspect-square w-[150px] shrink-0 overflow-hidden border-2 border-frame bg-white p-2">
                  {previewImageSrc ? (
                    <img
                      src={previewImageSrc}
                      alt="Pratinjau gambar QRIS statis"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 p-2 text-center text-[0.68rem] text-slate-500">
                      <ImageIcon size={24} aria-hidden />
                      Belum ada gambar
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <input
                    ref={imageInputRef}
                    id={imageInputId}
                    type="file"
                    accept="image/png,image/jpeg"
                    className="sr-only"
                    onChange={handleFileChange}
                  />
                  <label htmlFor={imageInputId} className="btn cursor-pointer">
                    <Upload size={15} aria-hidden />
                    {imagePreview || savedImageSrc ? "Ganti gambar QRIS" : "Pilih gambar QRIS"}
                  </label>
                  <p className="field-hint mt-2">
                    PNG atau JPG, maksimal 2 MB.
                    {savedImageSrc
                      ? " Biarkan kosong bila tidak ingin mengganti gambar tersimpan."
                      : " Wajib untuk mode Gambar QRIS."}
                  </p>
                  {imageFile ? (
                    <p className="mt-1.5 text-xs font-semibold text-text">
                      Dipilih: {imageFile.name} ({Math.ceil(imageFile.size / 1024)} KB)
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          )}

          {error ? (
            <div className="alert alert--error" role="alert">
              <AlertTriangle size={17} aria-hidden className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="flex flex-col gap-3 border-t-2 border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="field-hint sm:max-w-sm">
              QRIS hanya tampil untuk penyewaan bermetode Transfer/QRIS yang belum LUNAS dan
              sudah dikembalikan barangnya.
            </p>
            <button type="submit" className="btn btn-primary shrink-0" disabled={busy}>
              {busy ? (
                <>
                  <span className="spinner" aria-hidden />
                  Menyimpan…
                </>
              ) : (
                <>
                  <Save size={16} aria-hidden />
                  Simpan Pengaturan QRIS
                </>
              )}
            </button>
          </div>
        </form>

        {/* ---------- PRATINJAU & PANDUAN ---------- */}
        <aside className="flex flex-col gap-4">
          <section className="panel hard-sm p-4 sm:p-5" aria-labelledby="pratinjau-qris-title">
            <div className="eyebrow">Pratinjau</div>
            <h2 id="pratinjau-qris-title" className="display mt-1 text-2xl leading-none text-text">
              Tampilan QRIS
            </h2>

            {saved.configured ? (
              <>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <ToneBadge tone={saved.demo ? "amber" : "green"}>
                    {saved.demo ? "QRIS contoh (demo)" : "QRIS resmi"}
                  </ToneBadge>
                  <ToneBadge tone="neutral">
                    {saved.mode === "DYNAMIC" ? "Dinamis" : "Gambar statis"}
                  </ToneBadge>
                </div>

                {saved.mode === "DYNAMIC" ? (
                  previewDataUrl ? (
                    <div className="mx-auto mt-3 w-full max-w-[260px] border-2 border-frame bg-white p-3 shadow-[4px_4px_0_var(--shadow-color)]">
                      <img
                        src={previewDataUrl}
                        alt="Contoh QRIS dinamis untuk tagihan Rp 100.000"
                        className="h-auto w-full"
                      />
                    </div>
                  ) : (
                    <div className="alert alert--warning mt-3 text-xs">
                      <AlertTriangle size={16} aria-hidden className="mt-0.5 shrink-0" />
                      <span>
                        Payload tersimpan belum dapat dirender menjadi QR. Periksa kembali payload
                        lalu simpan ulang.
                      </span>
                    </div>
                  )
                ) : imagePreview || savedImageSrc ? (
                  <div className="mx-auto mt-3 w-full max-w-[240px] border-2 border-frame bg-white p-3 shadow-[4px_4px_0_var(--shadow-color)]">
                    <img
                      src={(imagePreview ?? savedImageSrc) as string}
                      alt="Gambar QRIS statis tersimpan"
                      className="h-auto w-full object-contain"
                    />
                  </div>
                ) : null}

                <dl className="mt-3 grid gap-1.5 border-t-2 border-border pt-3 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Merchant</dt>
                    <dd className="text-right font-bold text-text">{saved.merchant}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Terakhir disimpan</dt>
                    <dd className="text-right font-mono text-[0.68rem] text-text">
                      {saved.updatedAt ? formatDateTime(saved.updatedAt) : "—"}
                    </dd>
                  </div>
                </dl>

                <p className="mt-2.5 text-[0.7rem] leading-relaxed text-muted">
                  {saved.mode === "DYNAMIC"
                    ? "Contoh QR dinamis untuk tagihan Rp 100.000. Nominal nyata mengikuti tagihan tiap transaksi penyewaan."
                    : "Gambar QRIS statis yang tampil ke pemohon. Pastikan nominal tagihan dimasukkan manual saat membayar."}
                </p>
                {imagePreview ? (
                  <p className="mt-1.5 text-[0.7rem] font-semibold text-accent">
                    Pratinjau di atas memakai gambar baru yang belum disimpan.
                  </p>
                ) : null}
              </>
            ) : (
              <div className="alert alert--warning mt-3 text-xs">
                <Info size={16} aria-hidden className="mt-0.5 shrink-0" />
                <span>
                  QRIS belum aktif. Layar pembayaran pemohon akan menampilkan peringatan bahwa
                  QRIS belum dikonfigurasi admin.
                </span>
              </div>
            )}
          </section>

          <section className="panel hard-sm p-4 text-xs leading-relaxed" aria-labelledby="info-tf-title">
            <div className="eyebrow text-[0.58rem]">Referensi</div>
            <h2 id="info-tf-title" className="display mt-1 text-2xl leading-none text-text">
              Info Pembayaran TF
            </h2>
            <p className="mt-2 text-muted">
              Data resmi yang tampil di layar pembayaran pemohon (/tiket &amp; /ajukan) dan
              menjadi acuan pengecekan mutasi oleh admin.
            </p>
            <dl className="mt-3 grid gap-1.5 border-t-2 border-border pt-3">
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Bank</dt>
                <dd className="text-right font-bold text-text">{PAYMENT_INFO.transfer.bank}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Nomor rekening</dt>
                <dd className="text-right font-mono font-bold text-text">
                  {PAYMENT_INFO.transfer.accountNumber}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Atas nama</dt>
                <dd className="text-right font-bold text-text">
                  {PAYMENT_INFO.transfer.accountName}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Konfirmasi pembayaran</dt>
                <dd className="text-right font-bold text-text">
                  <a
                    href={waLink(
                      PAYMENT_INFO.confirmWa,
                      "Halo Admin Rumah Tangga HIMA TI POLNES, saya ingin bertanya tentang pembayaran penyewaan barang.",
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-2 underline-offset-2 hover:text-accent"
                  >
                    WhatsApp {formatWaDisplay(PAYMENT_INFO.confirmWa)}
                  </a>
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">QRIS resmi</dt>
                <dd className="text-right font-bold text-text">
                  {PAYMENT_INFO.qris.merchant} ·{" "}
                  <span className="font-mono">NMID {PAYMENT_INFO.qris.nmid}</span>
                </dd>
              </div>
            </dl>
            <p className="mt-2.5 text-[0.7rem] leading-relaxed text-muted">
              Rekening &amp; nomor WhatsApp konfirmasi diatur di{" "}
              <span className="font-mono">PAYMENT_INFO</span> (src/config/brand.ts). Gambar QRIS
              resmi bawaan:{" "}
              <span className="font-mono">public/assets/{PAYMENT_INFO.qris.fileName}</span>.
            </p>
          </section>

          <section className="panel-soft p-4 text-xs leading-relaxed text-muted">
            <div className="eyebrow text-[0.58rem]">Panduan singkat</div>
            <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-4">
              <li>
                Minta payload QRIS statis ke merchant/bendahara, atau salin dari aplikasi QRIS
                HIMA TI.
              </li>
              <li>
                <strong className="text-text">Mode Dinamis:</strong> tempel payload (diawali{" "}
                <span className="font-mono">000201</span>) — nominal tagihan otomatis tertanam di
                QR.
              </li>
              <li>
                <strong className="text-text">Mode Gambar:</strong> unggah screenshot QRIS
                merchant (PNG/JPG, maks 2 MB).
              </li>
              <li>
                QRIS tampil di halaman Cek Tiket pemohon setelah pengembalian barang dicatat dan
                metode Transfer/QRIS dipilih. Pemohon menekan &quot;Saya sudah bayar&quot;, lalu
                admin mengonfirmasi LUNAS.
              </li>
            </ol>
          </section>
        </aside>
      </div>

      <AdminToast toast={toast} onClose={closeToast} />
    </div>
  );
}
