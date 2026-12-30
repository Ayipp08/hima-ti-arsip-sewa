"use client";

import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertTriangle,
  Image as ImageIcon,
  ImagePlus,
  Save,
  Trash2,
} from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import {
  KATEGORI_LIST,
  KATEGORI_META,
  STATUS_FISIK_LIST,
  type Kategori,
  type StatusFisik,
  type TipeLayanan,
} from "@/lib/constants";
import type { ContactDTO, ItemDTO } from "@/lib/types";
import { fileSizeLabel, formatWaDisplay } from "@/lib/utils";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const TIPE_OPTIONS: Array<{ value: TipeLayanan; title: string; desc: string }> = [
  {
    value: "INTERNAL",
    title: "Internal",
    desc: "Hanya untuk peminjaman internal HIMA TI. Tarif otomatis Rp 0.",
  },
  {
    value: "SEWA",
    title: "Sewa",
    desc: "Hanya untuk penyewaan pihak luar. Wajib mencantumkan tarif.",
  },
  {
    value: "KEDUANYA",
    title: "Internal & Sewa",
    desc: "Bisa dipinjam internal maupun disewa dengan tarif.",
  },
];

const STATUS_FISIK_OPTIONS: Array<{ value: StatusFisik; title: string; desc: string }> = [
  {
    value: "NORMAL",
    title: "Normal",
    desc: "Siap dipinjam atau disewa.",
  },
  {
    value: "MAINTENANCE",
    title: "Maintenance",
    desc: "Ditandai rusak/perbaikan; ketersediaan di katalog menjadi 0.",
  },
];

function pickDefaultCp(kategori: Kategori, contacts: ContactDTO[]): string {
  const active = contacts.filter((contact) => contact.aktif);
  const exact = active.find((contact) => contact.kategoriScope === kategori);
  if (exact) return String(exact.id);
  const umum = active.find((contact) => contact.kategoriScope === "UMUM");
  if (umum) return String(umum.id);
  return "";
}

interface ItemFormDrawerProps {
  open: boolean;
  item: ItemDTO | null;
  contacts: ContactDTO[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

/**
 * Form tambah/edit barang di panel admin. Foto diunggah sebagai FormData
 * dan langsung tersimpan ke penyimpanan lokal untuk tampil di katalog publik.
 */
export function ItemFormDrawer({
  open,
  item,
  contacts,
  onClose,
  onSaved,
}: ItemFormDrawerProps) {
  const formId = useId();
  const fotoInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const readerRef = useRef<FileReader | null>(null);

  const [kode, setKode] = useState(item?.kode ?? "");
  const [nama, setNama] = useState(item?.nama ?? "");
  const [kategori, setKategori] = useState<Kategori>(item?.kategori ?? "AUDIO");
  const [tipeLayanan, setTipeLayanan] = useState<TipeLayanan>(
    item?.tipeLayanan ?? "INTERNAL",
  );
  const [tarifSewa, setTarifSewa] = useState(item ? String(item.tarifSewa) : "0");
  const [stokTotal, setStokTotal] = useState(item ? String(item.stokTotal) : "1");
  const [statusFisik, setStatusFisik] = useState<StatusFisik>(item?.statusFisik ?? "NORMAL");
  const [cpId, setCpId] = useState(item?.cpId ? String(item.cpId) : "");
  const [cpTouched, setCpTouched] = useState(Boolean(item?.cpId));
  const [deskripsi, setDeskripsi] = useState(item?.deskripsi ?? "");
  const [kelengkapan, setKelengkapan] = useState((item?.kelengkapan ?? []).join("\n"));

  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(item?.fotoUrl ?? null);
  const [removeOld, setRemoveOld] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isInternal = tipeLayanan === "INTERNAL";

  const handleKategoriChange = (next: Kategori) => {
    setKategori(next);
    if (!cpTouched) setCpId(pickDefaultCp(next, contacts));
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setError("Format foto harus JPG, PNG, atau WebP.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setError("Ukuran foto terlalu besar. Maksimal 5 MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setError(null);
    readerRef.current?.abort();
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPreviewUrl(reader.result);
    };
    reader.readAsDataURL(file);
    readerRef.current = reader;
    setFotoFile(file);
    setRemoveOld(false);
  };

  const handleRemovePhoto = () => {
    readerRef.current?.abort();
    if (fileInputRef.current) fileInputRef.current.value = "";
    setFotoFile(null);
    setPreviewUrl(null);
    setRemoveOld(Boolean(item?.fotoUrl));
    setError(null);
  };

  const validate = (): string | null => {
    const cleanKode = kode.trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9-]{1,39}$/.test(cleanKode)) {
      return "Kode hanya boleh huruf, angka, dan tanda hubung (2–40 karakter). Contoh: AUD-SPK-01.";
    }
    if (nama.trim().length < 2) return "Nama barang minimal 2 karakter.";
    if (nama.trim().length > 160) return "Nama barang maksimal 160 karakter.";
    const stok = Number(stokTotal);
    if (!Number.isInteger(stok) || stok < 1 || stok > 9999) {
      return "Stok total harus bilangan bulat antara 1 dan 9999.";
    }
    if (!isInternal) {
      const tarif = Number(tarifSewa);
      if (!Number.isInteger(tarif) || tarif < 0 || tarif > 1_000_000_000) {
        return "Tarif sewa harus bilangan bulat 0 atau lebih. Isi 0 bila gratis.";
      }
    }
    return null;
  };

  const handleSubmit = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (busy) return;
    setError(null);
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setBusy(true);
    try {
      const formData = new FormData();
      formData.set("kode", kode.trim().toUpperCase());
      formData.set("nama", nama.trim());
      formData.set("kategori", kategori);
      formData.set("tipeLayanan", tipeLayanan);
      formData.set("tarifSewa", isInternal ? "0" : String(Number(tarifSewa) || 0));
      formData.set("stokTotal", String(Number(stokTotal)));
      formData.set("statusFisik", statusFisik);
      formData.set("cpId", cpId);
      formData.set("deskripsi", deskripsi.trim());
      formData.set("kelengkapan", kelengkapan.trim());
      if (fotoFile) formData.set("foto", fotoFile, fotoFile.name);
      if (removeOld && !fotoFile) formData.set("removePhoto", "true");

      const response = await fetch(
        item ? `/api/admin/items/${item.id}` : "/api/admin/items",
        {
          method: item ? "PATCH" : "POST",
          body: formData,
        },
      );
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!response.ok || !data.ok) {
        setError(data.error || "Gagal menyimpan barang. Coba lagi.");
        return;
      }
      onSaved(
        data.message ||
          (item ? "Barang berhasil diperbarui." : "Barang baru berhasil ditambahkan."),
      );
      onClose();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      side="auto"
      wide
      eyebrow={item ? `Edit barang · ${item.kode}` : "Barang baru"}
      title={item ? "Edit Barang" : "Tambah Barang"}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            className="btn sm:min-w-[110px]"
            onClick={onClose}
            disabled={busy}
          >
            Batal
          </button>
          <button
            type="submit"
            form={formId}
            className="btn btn-primary sm:min-w-[180px]"
            disabled={busy}
          >
            {busy ? (
              <>
                <span className="spinner" aria-hidden />
                Menyimpan…
              </>
            ) : (
              <>
                <Save size={16} aria-hidden />
                {item ? "Simpan Perubahan" : "Tambah Barang"}
              </>
            )}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        {error ? (
          <div className="alert alert--error" role="alert">
            <AlertTriangle size={17} aria-hidden className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* ================= IDENTITAS ================= */}
        <section className="flex flex-col gap-3" aria-labelledby="item-identitas-title">
          <h3 id="item-identitas-title" className="eyebrow border-b-2 border-border pb-1.5">
            01 · Identitas barang
          </h3>
          <div className="grid gap-3 sm:grid-cols-[170px_minmax(0,1fr)]">
            <label className="block">
              <span className="field-label">Kode barang *</span>
              <input
                type="text"
                className="field font-mono uppercase"
                value={kode}
                onChange={(event) => setKode(event.target.value.toUpperCase())}
                placeholder="AUD-SPK-01"
                maxLength={40}
                autoComplete="off"
                spellCheck={false}
                required
              />
              <span className="field-hint mt-1 block">Huruf, angka, tanda hubung.</span>
            </label>
            <label className="block">
              <span className="field-label">Nama barang *</span>
              <input
                type="text"
                className="field"
                value={nama}
                onChange={(event) => setNama(event.target.value)}
                placeholder="Contoh: Speaker Aktif 12 inci"
                maxLength={160}
                required
              />
            </label>
          </div>
          <label className="block">
            <span className="field-label">Kategori *</span>
            <select
              className="field"
              value={kategori}
              onChange={(event) => handleKategoriChange(event.target.value as Kategori)}
            >
              {KATEGORI_LIST.map((value) => (
                <option key={value} value={value}>
                  {KATEGORI_META[value].label}
                </option>
              ))}
            </select>
            <span className="field-hint mt-1 block">{KATEGORI_META[kategori].blurb}</span>
          </label>
          <label className="block">
            <span className="field-label">Deskripsi singkat</span>
            <textarea
              className="field"
              rows={2}
              value={deskripsi}
              onChange={(event) => setDeskripsi(event.target.value)}
              placeholder="Penjelasan singkat barang yang tampil di detail katalog."
              maxLength={2000}
            />
          </label>
        </section>

        {/* ================= LAYANAN & TARIF ================= */}
        <section className="flex flex-col gap-3" aria-labelledby="item-layanan-title">
          <h3 id="item-layanan-title" className="eyebrow border-b-2 border-border pb-1.5">
            02 · Layanan, tarif &amp; stok
          </h3>
          <fieldset>
            <legend className="field-label">Tipe layanan *</legend>
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Tipe layanan">
              {TIPE_OPTIONS.map((option) => {
                const active = tipeLayanan === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className="choice-card"
                    data-active={active}
                    onClick={() => setTipeLayanan(option.value)}
                  >
                    <span className="display text-lg leading-none text-text">{option.title}</span>
                    <span className="text-[0.7rem] leading-relaxed text-muted">{option.desc}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="field-label">Tarif sewa per hari (Rp)</span>
              <input
                type="number"
                className="field"
                value={isInternal ? "0" : tarifSewa}
                onChange={(event) => setTarifSewa(event.target.value)}
                min={0}
                max={1_000_000_000}
                step={1}
                inputMode="numeric"
                disabled={isInternal}
                aria-describedby="tarif-hint"
              />
              <span id="tarif-hint" className="field-hint mt-1 block">
                {isInternal
                  ? "Dinonaktifkan untuk layanan internal (otomatis Rp 0)."
                  : "Isi 0 bila barang disewakan gratis. Estimasi = tarif × jumlah × hari."}
              </span>
            </label>
            <label className="block">
              <span className="field-label">Stok total (unit) *</span>
              <input
                type="number"
                className="field"
                value={stokTotal}
                onChange={(event) => setStokTotal(event.target.value)}
                min={1}
                max={9999}
                step={1}
                inputMode="numeric"
                required
              />
              <span className="field-hint mt-1 block">
                Jumlah unit fisik yang dimiliki. Stok terpakai dihitung otomatis dari transaksi aktif.
              </span>
            </label>
          </div>
        </section>

        {/* ================= STATUS & CP ================= */}
        <section className="flex flex-col gap-3" aria-labelledby="item-status-title">
          <h3 id="item-status-title" className="eyebrow border-b-2 border-border pb-1.5">
            03 · Status fisik &amp; contact person
          </h3>
          <fieldset>
            <legend className="field-label">Status fisik *</legend>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Status fisik">
              {STATUS_FISIK_LIST.map((value) => {
                const meta = STATUS_FISIK_OPTIONS.find((option) => option.value === value);
                if (!meta) return null;
                const active = statusFisik === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className="choice-card"
                    data-active={active}
                    onClick={() => setStatusFisik(value)}
                  >
                    <span className="display text-lg leading-none text-text">{meta.title}</span>
                    <span className="text-[0.7rem] leading-relaxed text-muted">{meta.desc}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="block">
            <span className="field-label">Contact person (CP)</span>
            <select
              className="field"
              value={cpId}
              onChange={(event) => {
                setCpId(event.target.value);
                setCpTouched(true);
              }}
            >
              <option value="">— Tanpa CP —</option>
              {contacts.map((contact) => (
                <option key={contact.id} value={String(contact.id)}>
                  {contact.nama}
                  {contact.divisi ? ` — ${contact.divisi}` : ""} ({contact.kategoriScope}
                  {contact.aktif ? "" : " · nonaktif"})
                </option>
              ))}
            </select>
            <span className="field-hint mt-1 block">
              {cpId && contacts.some((contact) => String(contact.id) === cpId) ? (
                <>
                  WA:{" "}
                  <span className="font-semibold text-text">
                    {formatWaDisplay(contacts.find((contact) => String(contact.id) === cpId)?.noWa ?? "")}
                  </span>
                  .{" "}
                </>
              ) : null}
              Otomatis mengikuti kategori saat belum dipilih manual; kamu bisa menggantinya kapan
              saja.
            </span>
          </label>
        </section>

        {/* ================= FOTO ================= */}
        <section className="flex flex-col gap-3" aria-labelledby="item-foto-title">
          <h3 id="item-foto-title" className="eyebrow border-b-2 border-border pb-1.5">
            04 · Foto barang
          </h3>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative aspect-[4/5] w-[150px] shrink-0 overflow-hidden border-2 border-frame bg-surface-alt sm:w-[180px]">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Pratinjau foto barang"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-3 text-center">
                  <ImageIcon size={26} aria-hidden className="text-accent" />
                  <span className="eyebrow text-[0.54rem] leading-relaxed">
                    Belum ada foto
                  </span>
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <input
                ref={fileInputRef}
                id={fotoInputId}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={handleFileChange}
              />
              <label
                htmlFor={fotoInputId}
                className="upload-zone"
                style={{ minHeight: 112 }}
              >
                <ImagePlus size={20} aria-hidden className="text-accent" />
                <span className="text-sm font-extrabold">
                  {previewUrl ? "Ganti foto barang" : "Unggah foto barang"}
                </span>
                <span className="text-xs leading-relaxed text-muted">
                  JPG, PNG, atau WebP · maks. 5 MB · otomatis dikonversi ke WebP
                </span>
              </label>
              {fotoFile ? (
                <p className="mt-2 break-all text-xs text-muted">
                  File dipilih:{" "}
                  <span className="font-semibold text-text">{fotoFile.name}</span> (
                  {fileSizeLabel(fotoFile.size)})
                </p>
              ) : null}
              {previewUrl ? (
                <button
                  type="button"
                  className="btn btn-sm btn-danger mt-2.5"
                  onClick={handleRemovePhoto}
                >
                  <Trash2 size={14} aria-hidden />
                  Hapus foto
                </button>
              ) : null}
              <p className="field-hint mt-2.5">
                Foto tampil di kartu katalog publik dengan rasio 4:5. Tanpa foto, katalog memakai
                sampul placeholder biru buatan sendiri.
              </p>
            </div>
          </div>
        </section>

        {/* ================= KELENGKAPAN ================= */}
        <section className="flex flex-col gap-3" aria-labelledby="item-kelengkapan-title">
          <h3 id="item-kelengkapan-title" className="eyebrow border-b-2 border-border pb-1.5">
            05 · Kelengkapan
          </h3>
          <label className="block">
            <span className="field-label">Daftar kelengkapan (satu per baris)</span>
            <textarea
              className="field"
              rows={4}
              value={kelengkapan}
              onChange={(event) => setKelengkapan(event.target.value)}
              placeholder={"Contoh:\nUnit speaker\nKabel power\nTas pelindung"}
              maxLength={2000}
            />
            <span className="field-hint mt-1 block">
              Setiap baris menjadi item checklist yang wajib dicentang admin saat serah terima dan
              pengembalian barang.
            </span>
          </label>
        </section>
      </form>
    </Drawer>
  );
}
