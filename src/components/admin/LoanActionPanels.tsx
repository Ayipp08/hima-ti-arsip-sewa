"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  Check,
  CheckCircle2,
  ClipboardCheck,
  PackageCheck,
  QrCode,
  RotateCcw,
  ShieldAlert,
  Wallet,
  X,
} from "lucide-react";
import { PhotoPicker } from "@/components/admin/PhotoPicker";
import { PAYMENT_INFO } from "@/config/brand";
import { buildChecklist, type ChecklistEntry } from "@/lib/checklist";
import {
  METODE_PEMBAYARAN_LIST,
  METODE_PEMBAYARAN_META,
  STATUS_PEMBAYARAN_META,
  STATUS_SURAT_META,
  type MetodePembayaran,
} from "@/lib/constants";
import {
  canAdminChangeMethod,
  canConfirmPaid,
  canRejectClaim,
  isPaymentUnlocked,
} from "@/lib/payment";
import type { LoanDTO, LoanItemDTO } from "@/lib/types";
import { cn, formatDateTime, formatRupiah, formatWaDisplay } from "@/lib/utils";

interface PanelProps {
  loan: LoanDTO;
  onChanged: (message: string) => void;
}

interface ApiResult {
  ok?: boolean;
  error?: string;
  message?: string;
}

async function readApi(response: Response): Promise<ApiResult> {
  try {
    return (await response.json()) as ApiResult;
  } catch {
    return {};
  }
}

function GroupedItemFields({
  line,
  entries,
  conditionValue,
  onConditionChange,
  checked,
  onToggleCheck,
  conditionLabel,
  conditionPlaceholder,
}: {
  line: LoanItemDTO;
  entries: ChecklistEntry[];
  conditionValue: string;
  onConditionChange: (value: string) => void;
  checked: Record<string, boolean>;
  onToggleCheck: (key: string, value: boolean) => void;
  conditionLabel: string;
  conditionPlaceholder: string;
}) {
  return (
    <div className="panel-soft p-3 sm:p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="eyebrow text-[0.58rem]">
            {line.kode} · {line.kategori}
          </div>
          <p className="mt-0.5 text-sm font-extrabold leading-snug text-text">{line.nama}</p>
        </div>
        <span className="shrink-0 border-2 border-frame bg-surface-alt px-2 py-0.5 font-mono text-xs font-bold">
          {line.qty}x
        </span>
      </div>

      <label className="mt-3 block">
        <span className="field-label">{conditionLabel} *</span>
        <input
          type="text"
          className="field"
          value={conditionValue}
          onChange={(event) => onConditionChange(event.target.value)}
          placeholder={conditionPlaceholder}
          maxLength={240}
          required
        />
      </label>

      {entries.length > 0 ? (
        <fieldset className="mt-3">
          <legend className="field-label">Checklist kelengkapan</legend>
          <div className="flex flex-col gap-1.5">
            {entries.map((entry) => {
              const active = Boolean(checked[entry.key]);
              return (
                <label
                  key={entry.key}
                  className={cn(
                    "flex min-h-[44px] cursor-pointer items-center gap-2.5 border-2 px-2.5 py-2 text-sm leading-snug transition-colors",
                    active
                      ? "border-[var(--tone-green)] bg-[color-mix(in_srgb,var(--tone-green)_9%,var(--surface))]"
                      : "border-border bg-surface",
                  )}
                >
                  <input
                    type="checkbox"
                    className="h-5 w-5 shrink-0 accent-[var(--accent)]"
                    checked={active}
                    onChange={(event) => onToggleCheck(entry.key, event.target.checked)}
                  />
                  <span className="min-w-0 flex-1">{entry.perlengkapan}</span>
                  {active ? (
                    <Check size={15} aria-hidden className="shrink-0 text-[var(--tone-green)]" />
                  ) : null}
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : (
        <p className="field-hint mt-2">Tidak ada checklist kelengkapan untuk barang ini.</p>
      )}
    </div>
  );
}

/* ============================================================
   VERIFIKASI SURAT (Setujui / Revisi / Tolak)
   ============================================================ */
export function VerificationPanel({ loan, onChanged }: PanelProps) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"approve" | "revision" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (loan.statusBarang !== "DRAFT_PENGAJUAN") return null;

  const canApprove =
    loan.statusSurat !== "PERLU_REVISI" && loan.statusSurat !== "DITOLAK";
  const canRevision =
    loan.statusSurat === "MENUNGGU_VERIFIKASI" || loan.statusSurat === "BELUM_ADA_SURAT";
  const canReject = loan.statusSurat !== "TERVERIFIKASI";

  const run = async (action: "approve" | "revision" | "reject") => {
    setError(null);
    const trimmed = note.trim();
    if ((action === "revision" || action === "reject") && trimmed.length < 5) {
      setError(
        action === "revision"
          ? "Catatan revisi wajib diisi minimal 5 karakter agar pemohon tahu apa yang harus diperbaiki."
          : "Alasan penolakan wajib diisi minimal 5 karakter.",
      );
      return;
    }
    setBusy(action);
    try {
      const response = await fetch(`/api/admin/loans/${loan.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note: trimmed }),
      });
      const data = await readApi(response);
      if (!response.ok || !data.ok) {
        setError(data.error || "Aksi gagal diproses. Coba lagi.");
        return;
      }
      setNote("");
      onChanged(
        data.message ||
          (action === "approve"
            ? "Pengajuan disetujui."
            : action === "revision"
              ? "Permintaan revisi dikirim."
              : "Pengajuan ditolak."),
      );
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="panel hard p-4 sm:p-5" aria-labelledby="verifikasi-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="eyebrow">Keputusan surat</div>
          <h3 id="verifikasi-title" className="display mt-1 text-2xl leading-none">
            Verifikasi pengajuan
          </h3>
        </div>
        <ClipboardCheck size={20} aria-hidden className="mt-1 shrink-0 text-accent" />
      </div>

      {loan.statusSurat === "PERLU_REVISI" ? (
        <div className="alert alert--warning mt-3 text-xs">
          <AlertTriangle size={16} aria-hidden className="mt-0.5 shrink-0" />
          <span>
            Surat sedang menunggu revisi dari pemohon. Persetujuan dinonaktifkan sampai
            pemohon mengunggah surat perbaikan melalui halaman Cek Tiket.
          </span>
        </div>
      ) : null}
      {loan.statusSurat === "DITOLAK" ? (
        <div className="alert alert--error mt-3 text-xs">
          <X size={16} aria-hidden className="mt-0.5 shrink-0" />
          <span>Pengajuan sudah ditolak dan tidak dapat disetujui.</span>
        </div>
      ) : null}
      {loan.statusSurat === "BELUM_ADA_SURAT" ? (
        <div className="alert alert--info mt-3 text-xs">
          <span>
            Pengajuan penyewaan ini dikirim tanpa lampiran surat (penyewaan tidak diwajibkan
            surat). Setujui untuk mengunci stok, atau minta revisi/tolak dengan catatan.
          </span>
        </div>
      ) : null}

      <label className="mt-4 block">
        <span className="field-label">Catatan admin</span>
        <textarea
          className="field"
          rows={3}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Wajib untuk revisi/penolakan (min. 5 karakter). Opsional untuk persetujuan."
          maxLength={1000}
        />
        <span className="field-hint mt-1 block">
          Catatan revisi/penolakan akan tampil di halaman Cek Tiket pemohon.
        </span>
      </label>

      {error ? (
        <div className="alert alert--error mt-3" role="alert">
          <AlertTriangle size={17} aria-hidden className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="mt-3.5 grid gap-2 sm:grid-cols-3">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => run("approve")}
          disabled={!canApprove || busy !== null}
          title={
            canApprove
              ? "Setujui pengajuan dan kunci stok"
              : "Tidak dapat disetujui pada status surat ini"
          }
        >
          {busy === "approve" ? (
            <span className="spinner" aria-hidden />
          ) : (
            <CheckCircle2 size={16} aria-hidden />
          )}
          Setujui
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => run("revision")}
          disabled={!canRevision || busy !== null}
          title={canRevision ? "Minta pemohon memperbaiki surat" : "Revisi tidak tersedia untuk status ini"}
        >
          {busy === "revision" ? (
            <span className="spinner" aria-hidden />
          ) : (
            <RotateCcw size={16} aria-hidden />
          )}
          Minta Revisi
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => run("reject")}
          disabled={!canReject || busy !== null}
          title={canReject ? "Tolak pengajuan dengan catatan" : "Tidak dapat ditolak pada status ini"}
        >
          {busy === "reject" ? <span className="spinner" aria-hidden /> : <X size={16} aria-hidden />}
          Tolak
        </button>
      </div>
      <p className="field-hint mt-2.5">
        Persetujuan mengunci stok untuk rentang tanggal pengajuan dan menandai surat
        TERVERIFIKASI. Sistem mengecek ulang ketersediaan saat tombol ditekan.
      </p>
    </section>
  );
}

/* ============================================================
   SERAH TERIMA (Barang Keluar)
   ============================================================ */
export function PickupPanel({ loan, onChanged }: PanelProps) {
  const checklist = useMemo(() => buildChecklist(loan.items), [loan.items]);
  const entriesByKode = useMemo(() => {
    const map = new Map<string, ChecklistEntry[]>();
    for (const entry of checklist) {
      const list = map.get(entry.kode) ?? [];
      list.push(entry);
      map.set(entry.kode, list);
    }
    return map;
  }, [checklist]);

  const [conditions, setConditions] = useState<Record<number, string>>(() => {
    const initial: Record<number, string> = {};
    for (const line of loan.items) initial[line.id] = line.kondisiKeluar ?? "";
    return initial;
  });
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [override, setOverride] = useState(false);
  const [overrideNote, setOverrideNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loan.statusBarang !== "DISETUJUI_MENUNGGU_AMBIL") return null;

  const needsOverride = loan.statusSurat === "PERLU_REVISI" || loan.statusSurat === "DITOLAK";
  const checkedCount = checklist.filter((entry) => checked[entry.key]).length;
  const allChecked = checklist.length === checkedCount;

  const toggleCheck = (key: string, value: boolean) => {
    setChecked((previous) => ({ ...previous, [key]: value }));
  };

  const handleSubmit = async () => {
    setError(null);
    for (const line of loan.items) {
      if ((conditions[line.id] ?? "").trim().length < 2) {
        setError(`Kondisi keluar untuk ${line.kode} · ${line.nama} wajib diisi.`);
        return;
      }
    }
    if (!allChecked) {
      setError(
        `Checklist kelengkapan belum lengkap (${checklist.length - checkedCount} item belum dicentang).`,
      );
    }
    if (!allChecked) return;
    if (needsOverride) {
      if (!override) {
        setError(
          "Status surat belum aman. Centang override eksplisit terlebih dahulu atau selesaikan verifikasi surat.",
        );
        return;
      }
      if (overrideNote.trim().length < 5) {
        setError("Catatan override wajib diisi minimal 5 karakter untuk audit log.");
        return;
      }
    }

    setBusy(true);
    try {
      const formData = new FormData();
      const conditionPayload: Record<string, string> = {};
      for (const line of loan.items) {
        conditionPayload[String(line.id)] = (conditions[line.id] ?? "").trim();
      }
      formData.append("conditions", JSON.stringify(conditionPayload));
      formData.append(
        "checklist",
        JSON.stringify(checklist.filter((entry) => checked[entry.key]).map((entry) => entry.key)),
      );
      formData.append("note", note.trim());
      for (const photo of photos) formData.append("photos", photo, photo.name);
      formData.append("override", needsOverride && override ? "true" : "false");
      formData.append("overrideNote", overrideNote.trim());

      const response = await fetch(`/api/admin/loans/${loan.id}/pickup`, {
        method: "POST",
        body: formData,
      });
      const data = await readApi(response);
      if (!response.ok || !data.ok) {
        setError(data.error || "Gagal mencatat serah terima. Coba lagi.");
        return;
      }
      onChanged(data.message || "Serah terima dicatat.");
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel hard p-4 sm:p-5" aria-labelledby="pickup-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="eyebrow">Jalur fisik barang</div>
          <h3 id="pickup-title" className="display mt-1 text-2xl leading-none">
            Catat serah terima
          </h3>
        </div>
        <PackageCheck size={20} aria-hidden className="mt-1 shrink-0 text-accent" />
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Isi kondisi tiap barang saat keluar dan centang seluruh kelengkapan. Setelah
        dicatat, status barang berubah menjadi <strong>SEDANG_DIPINJAM</strong>.
      </p>

      {needsOverride ? (
        <div className="alert alert--warning mt-3 flex-col gap-2.5">
          <div className="flex items-start gap-2">
            <ShieldAlert size={17} aria-hidden className="mt-0.5 shrink-0" />
            <span>
              Status surat saat ini{" "}
              <strong>{STATUS_SURAT_META[loan.statusSurat].label}</strong>. Serah terima
              hanya dapat dicatat dengan override eksplisit dan catatan audit.
            </span>
          </div>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 border-2 border-current bg-surface px-2.5 py-2 text-sm font-bold text-text">
            <input
              type="checkbox"
              className="h-5 w-5 shrink-0 accent-[var(--accent)]"
              checked={override}
              onChange={(event) => setOverride(event.target.checked)}
            />
            <span>Ya, saya mengoverride status surat untuk serah terima ini</span>
          </label>
          {override ? (
            <label className="block">
              <span className="field-label">Catatan override *</span>
              <input
                type="text"
                className="field"
                value={overrideNote}
                onChange={(event) => setOverrideNote(event.target.value)}
                placeholder="Alasan override, mis. surat menyusul / keputusan pimpinan"
                maxLength={500}
              />
            </label>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <h4 className="field-label mb-0">Kondisi keluar &amp; checklist</h4>
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "badge",
              allChecked ? "badge--green" : "badge--amber",
            )}
            aria-live="polite"
          >
            {checkedCount}/{checklist.length} centang
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() =>
              setChecked(Object.fromEntries(checklist.map((entry) => [entry.key, true])))
            }
            disabled={checklist.length === 0 || allChecked}
          >
            Centang semua
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setChecked({})}
            disabled={checkedCount === 0}
          >
            Kosongkan
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex flex-col gap-2.5">
        {loan.items.map((line) => (
          <GroupedItemFields
            key={line.id}
            line={line}
            entries={entriesByKode.get(line.kode) ?? []}
            conditionValue={conditions[line.id] ?? ""}
            onConditionChange={(value) =>
              setConditions((previous) => ({ ...previous, [line.id]: value }))
            }
            checked={checked}
            onToggleCheck={toggleCheck}
            conditionLabel="Kondisi keluar"
            conditionPlaceholder="Contoh: Baik, lengkap, tanpa lecet"
          />
        ))}
      </div>

      <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <PhotoPicker
            files={photos}
            onChange={setPhotos}
            label="Tambah foto kondisi keluar (opsional)"
          />
        </div>
        <label className="block sm:col-span-2">
          <span className="field-label">Catatan serah terima (opsional)</span>
          <textarea
            className="field"
            rows={2}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Catatan tambahan untuk audit log, mis. diambil langsung oleh PIC"
            maxLength={500}
          />
        </label>
      </div>

      {error ? (
        <div className="alert alert--error mt-3" role="alert">
          <AlertTriangle size={17} aria-hidden className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <button
        type="button"
        className="btn btn-primary mt-4 w-full"
        onClick={handleSubmit}
        disabled={busy}
      >
        {busy ? (
          <>
            <span className="spinner" aria-hidden />
            Mencatat serah terima…
          </>
        ) : (
          <>
            <PackageCheck size={17} aria-hidden />
            Catat Serah Terima &amp; Barang Keluar
          </>
        )}
      </button>
    </section>
  );
}

/* ============================================================
   PENGEMBALIAN (Catat Kembali)
   ============================================================ */
export function ReturnPanel({ loan, onChanged }: PanelProps) {
  const checklist = useMemo(() => buildChecklist(loan.items), [loan.items]);
  const entriesByKode = useMemo(() => {
    const map = new Map<string, ChecklistEntry[]>();
    for (const entry of checklist) {
      const list = map.get(entry.kode) ?? [];
      list.push(entry);
      map.set(entry.kode, list);
    }
    return map;
  }, [checklist]);

  const [outcome, setOutcome] = useState<"SELESAI_DIKEMBALIKAN" | "BERMASALAH">(
    "SELESAI_DIKEMBALIKAN",
  );
  const [conditions, setConditions] = useState<Record<number, string>>(() => {
    const initial: Record<number, string> = {};
    for (const line of loan.items) initial[line.id] = line.kondisiMasuk ?? "";
    return initial;
  });
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [cashReceived, setCashReceived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (
    loan.statusBarang !== "SEDANG_DIPINJAM" &&
    loan.statusBarang !== "TERLAMBAT" &&
    loan.statusBarang !== "MENUNGGU_KONFIRMASI_BALIK"
  ) {
    return null;
  }

  const isGood = outcome === "SELESAI_DIKEMBALIKAN";
  const tunaiEligible =
    loan.jenis === "PENYEWAAN" &&
    loan.payment?.metode === "CASH" &&
    loan.payment.status !== "LUNAS";
  const checkedCount = checklist.filter((entry) => checked[entry.key]).length;
  const missingCount = checklist.length - checkedCount;

  const toggleCheck = (key: string, value: boolean) => {
    setChecked((previous) => ({ ...previous, [key]: value }));
  };

  const handleSubmit = async () => {
    setError(null);
    for (const line of loan.items) {
      if ((conditions[line.id] ?? "").trim().length < 2) {
        setError(`Kondisi masuk untuk ${line.kode} · ${line.nama} wajib diisi.`);
        return;
      }
    }
    if (isGood && missingCount > 0) {
      setError(
        `Checklist pengembalian belum lengkap (${missingCount} item belum dicentang). Jika ada kekurangan, pilih hasil "Bermasalah".`,
      );
      return;
    }
    if (!isGood && note.trim().length < 5) {
      setError("Catatan masalah wajib diisi minimal 5 karakter (jelaskan kerusakan/kekurangan).");
      return;
    }

    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("outcome", outcome);
      const conditionPayload: Record<string, string> = {};
      for (const line of loan.items) {
        conditionPayload[String(line.id)] = (conditions[line.id] ?? "").trim();
      }
      formData.append("conditions", JSON.stringify(conditionPayload));
      formData.append(
        "checklist",
        JSON.stringify(checklist.filter((entry) => checked[entry.key]).map((entry) => entry.key)),
      );
      formData.append("note", note.trim());
      for (const photo of photos) formData.append("photos", photo, photo.name);
      formData.append("terimaTunai", tunaiEligible && cashReceived ? "true" : "false");

      const response = await fetch(`/api/admin/loans/${loan.id}/return`, {
        method: "POST",
        body: formData,
      });
      const data = await readApi(response);
      if (!response.ok || !data.ok) {
        setError(data.error || "Gagal mencatat pengembalian. Coba lagi.");
        return;
      }
      onChanged(data.message || "Pengembalian dicatat.");
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel hard p-4 sm:p-5" aria-labelledby="return-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="eyebrow">Jalur fisik barang</div>
          <h3 id="return-title" className="display mt-1 text-2xl leading-none">
            Catat pengembalian
          </h3>
        </div>
        <RotateCcw size={20} aria-hidden className="mt-1 shrink-0 text-accent" />
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Periksa kondisi fisik barang yang dikembalikan. Pilih hasil{" "}
        <strong>Selesai Dikembalikan</strong> bila baik &amp; lengkap (stok dilepas, masuk
        arsip), atau <strong>Bermasalah</strong> bila ada kerusakan/kekurangan.
      </p>

      {loan.statusBarang === "MENUNGGU_KONFIRMASI_BALIK" ? (
        <div className="alert alert--info mt-3 text-xs">
          <span>
            Pemohon sudah melaporkan pengembalian. Lakukan pengecekan fisik sebelum mencatat
            hasil di bawah.
          </span>
        </div>
      ) : null}
      {loan.statusBarang === "TERLAMBAT" ? (
        <div className="alert alert--warning mt-3 text-xs">
          <AlertTriangle size={16} aria-hidden className="mt-0.5 shrink-0" />
          <span>
            Transaksi ini melewati tanggal selesai ({loan.tglSelesai}). Catat pengembalian
            sebenarnya; sistem akan menandai keterlambatan pada catatan audit.
          </span>
        </div>
      ) : null}

      <div
        className="mt-3.5 grid gap-2.5 sm:grid-cols-2"
        role="radiogroup"
        aria-label="Hasil pengembalian"
      >
        <button
          type="button"
          role="radio"
          aria-checked={isGood}
          className="choice-card"
          data-active={isGood}
          onClick={() => setOutcome("SELESAI_DIKEMBALIKAN")}
        >
          <span className="flex items-center justify-between gap-2">
            <span className="display text-xl leading-none">Baik &amp; Lengkap</span>
            <span className="badge badge--green">Selesai</span>
          </span>
          <span className="text-xs leading-relaxed text-muted">
            Semua checklist tercentang. Stok dilepas dan transaksi diarsipkan.
          </span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={!isGood}
          className="choice-card"
          data-active={!isGood}
          onClick={() => setOutcome("BERMASALAH")}
        >
          <span className="flex items-center justify-between gap-2">
            <span className="display text-xl leading-none">Bermasalah</span>
            <span className="badge badge--red">Tindak lanjut</span>
          </span>
          <span className="text-xs leading-relaxed text-muted">
            Ada kerusakan, kehilangan, atau kekurangan. Wajib jelaskan di catatan.
          </span>
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <h4 className="field-label mb-0">
          Kondisi masuk &amp; checklist {isGood ? "(wajib lengkap)" : "(centang yang lengkap)"}
        </h4>
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn("badge", isGood && missingCount === 0 ? "badge--green" : "badge--amber")}
            aria-live="polite"
          >
            {checkedCount}/{checklist.length} centang
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() =>
              setChecked(Object.fromEntries(checklist.map((entry) => [entry.key, true])))
            }
            disabled={checklist.length === 0 || checkedCount === checklist.length}
          >
            Centang semua
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setChecked({})}
            disabled={checkedCount === 0}
          >
            Kosongkan
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex flex-col gap-2.5">
        {loan.items.map((line) => (
          <GroupedItemFields
            key={line.id}
            line={line}
            entries={entriesByKode.get(line.kode) ?? []}
            conditionValue={conditions[line.id] ?? ""}
            onConditionChange={(value) =>
              setConditions((previous) => ({ ...previous, [line.id]: value }))
            }
            checked={checked}
            onToggleCheck={toggleCheck}
            conditionLabel="Kondisi masuk"
            conditionPlaceholder="Contoh: Baik, lengkap, berfungsi normal"
          />
        ))}
      </div>

      <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <PhotoPicker
            files={photos}
            onChange={setPhotos}
            label="Tambah foto kondisi kembali (opsional)"
          />
        </div>
        <label className="block sm:col-span-2">
          <span className="field-label">
            Catatan pengembalian {isGood ? "(opsional)" : "*"}
          </span>
          <textarea
            className="field"
            rows={2}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={
              isGood
                ? "Catatan tambahan, mis. kondisi baik dan lengkap"
                : "Jelaskan kerusakan/kekurangan barang (min. 5 karakter)"
            }
            maxLength={1000}
          />
        </label>
      </div>

      {tunaiEligible && loan.payment ? (
        <div className="mt-4 border-2 border-frame bg-surface-alt p-3">
          <div className="flex items-start gap-2.5">
            <Banknote size={18} aria-hidden className="mt-0.5 shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]"
                  checked={cashReceived}
                  onChange={(event) => setCashReceived(event.target.checked)}
                />
                <span>
                  <span className="block font-extrabold">
                    Uang tunai {formatRupiah(loan.payment.jumlah)} sudah diterima
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                    Metode pembayaran: Tunai (Cash). Centang agar pembayaran langsung LUNAS
                    bersamaan dengan pengembalian ini. Biarkan kosong bila uang belum
                    diserahkan — pembayaran masih dapat dikonfirmasi terpisah di panel
                    Pembayaran setelah pengembalian tercatat.
                  </span>
                </span>
              </label>
            </div>
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="alert alert--error mt-3" role="alert">
          <AlertTriangle size={17} aria-hidden className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <button
        type="button"
        className={cn("btn mt-4 w-full", isGood ? "btn-primary" : "btn-danger")}
        onClick={handleSubmit}
        disabled={busy}
      >
        {busy ? (
          <>
            <span className="spinner" aria-hidden />
            Mencatat pengembalian…
          </>
        ) : isGood ? (
          <>
            <CheckCircle2 size={17} aria-hidden />
            Catat Pengembalian &amp; Selesaikan
          </>
        ) : (
          <>
            <AlertTriangle size={17} aria-hidden />
            Catat Pengembalian Bermasalah
          </>
        )}
      </button>
    </section>
  );
}

/* ============================================================
   PENYELESAIAN MASALAH (BERMASALAH -> SELESAI_DIKEMBALIKAN)
   ============================================================ */
export function ResolvePanel({ loan, onChanged }: PanelProps) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loan.statusBarang !== "BERMASALAH") return null;

  const handleResolve = async () => {
    setError(null);
    const trimmed = note.trim();
    if (trimmed.length < 5) {
      setError("Catatan penyelesaian wajib diisi minimal 5 karakter.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/loans/${loan.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resolve", note: trimmed }),
      });
      const data = await readApi(response);
      if (!response.ok || !data.ok) {
        setError(data.error || "Gagal menyelesaikan masalah. Coba lagi.");
        return;
      }
      setNote("");
      onChanged(data.message || "Masalah diselesaikan. Transaksi masuk arsip.");
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel hard p-4 sm:p-5" aria-labelledby="resolve-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="eyebrow">Tindak lanjut</div>
          <h3 id="resolve-title" className="display mt-1 text-2xl leading-none">
            Selesaikan masalah
          </h3>
        </div>
        <ShieldAlert size={20} aria-hidden className="mt-1 shrink-0 text-[var(--tone-red)]" />
      </div>
      <div className="alert alert--error mt-3 text-xs">
        <span>
          Transaksi berstatus <strong>BERMASALAH</strong>. Setelah kerusakan/kehilangan
          ditindaklanjuti dengan CP, tulis penyelesaiannya lalu arsipkan transaksi.
        </span>
      </div>
      <label className="mt-3.5 block">
        <span className="field-label">Catatan penyelesaian *</span>
        <textarea
          className="field"
          rows={3}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Contoh: Penggantian kabel sudah diterima, barang kembali lengkap."
          maxLength={1000}
        />
      </label>
      {error ? (
        <div className="alert alert--error mt-3" role="alert">
          <AlertTriangle size={17} aria-hidden className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}
      <button
        type="button"
        className="btn btn-primary mt-4 w-full"
        onClick={handleResolve}
        disabled={busy}
      >
        {busy ? (
          <>
            <span className="spinner" aria-hidden />
            Menyimpan penyelesaian…
          </>
        ) : (
          <>
            <CheckCircle2 size={17} aria-hidden />
            Selesaikan Masalah &amp; Arsipkan
          </>
        )}
      </button>
    </section>
  );
}

/* ============================================================
   PEMBAYARAN PENYEWAAN (QRIS/Transfer atau Tunai)
   ============================================================ */
export function PaymentPanel({ loan, onChanged }: PanelProps) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"confirm" | "reject" | "set_method" | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (loan.jenis !== "PENYEWAAN") return null;

  const payment = loan.payment;
  if (!payment) {
    return (
      <section className="panel hard p-4 sm:p-5" aria-labelledby="payment-title">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="eyebrow">Pembayaran penyewaan</div>
            <h3 id="payment-title" className="display mt-1 text-2xl leading-none">
              Pembayaran sewa
            </h3>
          </div>
          <Wallet size={20} aria-hidden className="mt-1 shrink-0 text-accent" />
        </div>
        <div className="alert alert--info mt-3 text-xs">
          <span>
            Tagihan pembayaran belum dibuat. Tagihan dibuat otomatis saat pemohon membuka
            halaman Cek Tiket, saat pengembalian dicatat, atau setelah aksi pembayaran pertama.
          </span>
        </div>
      </section>
    );
  }

  const unlocked = isPaymentUnlocked(loan.statusBarang, loan.dikembalikanPada);
  const statusMeta = STATUS_PEMBAYARAN_META[payment.status];
  const metodeMeta = payment.metode ? METODE_PEMBAYARAN_META[payment.metode] : null;
  const changeGuard = canAdminChangeMethod(payment);
  const confirmGuard = canConfirmPaid(payment, unlocked);
  const rejectGuard = canRejectClaim(payment);

  const run = async (
    action: "confirm" | "reject" | "set_method",
    metode?: MetodePembayaran,
  ) => {
    setError(null);
    const trimmed = note.trim();
    if (action === "reject" && trimmed.length < 3) {
      setError(
        "Tuliskan alasan penolakan (mis. dana belum masuk / nominal kurang) minimal 3 karakter.",
      );
      return;
    }
    setBusy(action);
    try {
      const response = await fetch(`/api/admin/loans/${loan.id}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(metode ? { metode } : {}),
          ...(trimmed ? { note: trimmed } : {}),
        }),
      });
      const data = await readApi(response);
      if (!response.ok || !data.ok) {
        setError(data.error || "Aksi pembayaran gagal diproses. Coba lagi.");
        return;
      }
      setNote("");
      onChanged(data.message || "Pembayaran diperbarui.");
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="panel hard p-4 sm:p-5" aria-labelledby="payment-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="eyebrow">Pembayaran penyewaan</div>
          <h3 id="payment-title" className="display mt-1 text-2xl leading-none">
            Pembayaran sewa
          </h3>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={cn("badge", `badge--${statusMeta.tone}`)}>{statusMeta.label}</span>
          <Wallet size={20} aria-hidden className="shrink-0 text-accent" />
        </div>
      </div>

      <dl className="mt-3.5 grid gap-2.5 border-2 border-border bg-surface-alt p-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="eyebrow text-[0.56rem]">Nominal tagihan</dt>
          <dd className="price-tag mt-1 text-xl">{formatRupiah(payment.jumlah)}</dd>
        </div>
        <div>
          <dt className="eyebrow text-[0.56rem]">Metode</dt>
          <dd className="mt-1 font-bold">
            {metodeMeta ? metodeMeta.label : "Belum dipilih"}
          </dd>
        </div>
        {payment.diklaimPada ? (
          <div>
            <dt className="eyebrow text-[0.56rem]">Ditandai sudah bayar</dt>
            <dd className="mt-1 font-mono text-xs">{formatDateTime(payment.diklaimPada)}</dd>
          </div>
        ) : null}
        {payment.dibayarPada ? (
          <div>
            <dt className="eyebrow text-[0.56rem]">Dibayar / dikonfirmasi</dt>
            <dd className="mt-1 font-mono text-xs">
              {formatDateTime(payment.dibayarPada)}
              {payment.dikonfirmasiOleh ? ` · ${payment.dikonfirmasiOleh}` : ""}
            </dd>
          </div>
        ) : null}
        {payment.catatan ? (
          <div className="sm:col-span-2">
            <dt className="eyebrow text-[0.56rem]">Catatan terakhir</dt>
            <dd className="mt-1 whitespace-pre-line text-xs text-muted">{payment.catatan}</dd>
          </div>
        ) : null}
      </dl>

      {payment.status !== "LUNAS" ? (
        <div className="mt-3 border-2 border-border bg-surface-alt p-3 text-xs leading-relaxed text-muted">
          <div className="eyebrow text-[0.56rem]">Referensi pembayaran TF (untuk cek mutasi)</div>
          <p className="mt-1.5">
            Transfer: <strong className="text-text">{PAYMENT_INFO.transfer.bank}</strong>{" "}
            <strong className="font-mono text-text">{PAYMENT_INFO.transfer.accountNumber}</strong>{" "}
            a.n. <strong className="text-text">{PAYMENT_INFO.transfer.accountName}</strong> · QRIS:{" "}
            <strong className="text-text">{PAYMENT_INFO.qris.merchant}</strong> (NMID{" "}
            <span className="font-mono">{PAYMENT_INFO.qris.nmid}</span>). Pemohon mengonfirmasi
            pembayaran via WhatsApp{" "}
            <strong className="text-text">{formatWaDisplay(PAYMENT_INFO.confirmWa)}</strong>.
            Cocokkan dana masuk sebelum menekan <strong>Konfirmasi LUNAS</strong>.
          </p>
        </div>
      ) : null}

      {payment.status === "LUNAS" ? (
        <div className="alert alert--success mt-3.5 text-xs" role="status">
          <CheckCircle2 size={16} aria-hidden className="mt-0.5 shrink-0" />
          <span>
            Pembayaran <strong>LUNAS</strong>
            {metodeMeta ? ` via ${metodeMeta.label}` : ""}
            {payment.dibayarPada ? ` pada ${formatDateTime(payment.dibayarPada)}` : ""}
            {payment.dikonfirmasiOleh ? ` (dikonfirmasi ${payment.dikonfirmasiOleh})` : ""}.
          </span>
        </div>
      ) : null}

      {payment.status !== "LUNAS" && !unlocked ? (
        <div className="alert alert--info mt-3.5 text-xs">
          <AlertTriangle size={16} aria-hidden className="mt-0.5 shrink-0 text-accent" />
          <span>
            Pembayaran terkunci: dilakukan <strong>setelah barang dikembalikan</strong>.
            Konfirmasi LUNAS dan klaim &quot;sudah bayar&quot; dari pemohon aktif setelah
            pengembalian tercatat (SELESAI_DIKEMBALIKAN / BERMASALAH). Metode tetap dapat
            ditetapkan sekarang.
          </span>
        </div>
      ) : null}

      {payment.status === "MENUNGGU_KONFIRMASI" ? (
        <div className="alert alert--warning mt-3.5 text-xs" role="status">
          <AlertTriangle size={16} aria-hidden className="mt-0.5 shrink-0" />
          <span>
            Pemohon menandai pembayaran {formatRupiah(payment.jumlah)} via{" "}
            {metodeMeta?.label ?? "-"} sudah dilakukan
            {payment.diklaimPada ? ` pada ${formatDateTime(payment.diklaimPada)}` : ""}.
            Periksa mutasi QRIS/transfer atau uang tunai sebelum menekan{" "}
            <strong>Konfirmasi LUNAS</strong>. Bila dana belum diterima, tolak klaim dengan
            catatan.
          </span>
        </div>
      ) : null}

      {changeGuard.allowed ? (
        <div className="mt-4">
          <div className="field-label">Metode pembayaran</div>
          <div
            className="mt-2 grid gap-2.5 sm:grid-cols-2"
            role="radiogroup"
            aria-label="Metode pembayaran"
          >
            {METODE_PEMBAYARAN_LIST.map((option) => {
              const meta = METODE_PEMBAYARAN_META[option];
              const active = payment.metode === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className="choice-card text-left"
                  data-active={active}
                  disabled={busy !== null}
                  onClick={() => {
                    if (busy === null && !active) void run("set_method", option);
                  }}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      {option === "TRANSFER" ? (
                        <QrCode size={17} aria-hidden className="shrink-0 text-accent" />
                      ) : (
                        <Banknote size={17} aria-hidden className="shrink-0 text-accent" />
                      )}
                      <span className="display text-lg leading-none">{meta.label}</span>
                    </span>
                    <span className={cn("badge", `badge--${meta.tone}`)}>
                      {active ? "Aktif" : "Pilih"}
                    </span>
                  </span>
                  <span className="text-[0.7rem] leading-relaxed text-muted">
                    {meta.description}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="field-hint mt-2">
            Mengubah metode akan mereset status pembayaran ke BELUM BAYAR (termasuk klaim yang
            sedang menunggu konfirmasi).
          </p>
        </div>
      ) : null}

      {payment.status !== "LUNAS" ? (
        <>
          <label className="mt-4 block">
            <span className="field-label">Catatan pembayaran</span>
            <textarea
              className="field"
              rows={2}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Opsional untuk konfirmasi LUNAS (mis. no. ref transfer). Wajib untuk menolak klaim (mis. dana belum masuk)."
              maxLength={1000}
            />
          </label>

          {error ? (
            <div className="alert alert--error mt-3" role="alert">
              <AlertTriangle size={17} aria-hidden className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              className="btn btn-primary min-w-0 flex-1"
              onClick={() => void run("confirm")}
              disabled={!confirmGuard.allowed || busy !== null}
              title={confirmGuard.allowed ? "Tandai pembayaran LUNAS" : confirmGuard.reason}
            >
              {busy === "confirm" ? (
                <span className="spinner" aria-hidden />
              ) : (
                <CheckCircle2 size={16} aria-hidden />
              )}
              Konfirmasi LUNAS
            </button>
            <button
              type="button"
              className="btn btn-danger min-w-0 flex-1"
              onClick={() => void run("reject")}
              disabled={!rejectGuard.allowed || busy !== null}
              title={rejectGuard.allowed ? "Tolak klaim pembayaran pemohon" : rejectGuard.reason}
            >
              {busy === "reject" ? (
                <span className="spinner" aria-hidden />
              ) : (
                <X size={16} aria-hidden />
              )}
              Belum Diterima / Tolak Klaim
            </button>
          </div>
          <p className="field-hint mt-2.5">
            {confirmGuard.allowed
              ? "Konfirmasi LUNAS mencatat pembayaran diterima beserta nama admin di audit log dan langsung memperbarui layar tunggu pemohon di halaman Cek Tiket."
              : confirmGuard.reason}
            {payment.metode === "CASH" && unlocked
              ? " Untuk metode Tunai, kamu juga bisa mencentang \"Uang tunai diterima\" saat mencatat pengembalian barang."
              : ""}
          </p>
        </>
      ) : null}
    </section>
  );
}
