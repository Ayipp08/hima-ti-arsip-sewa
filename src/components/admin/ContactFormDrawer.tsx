"use client";

import { useId, useState, type FormEvent } from "react";
import { AlertTriangle, Phone, Save, UserRound } from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import type { ContactDTO } from "@/lib/types";
import { formatWaDisplay, isValidWa } from "@/lib/utils";

type Scope = "AUDIO" | "VISUAL" | "EVENT" | "SEKRETARIAT" | "UMUM";

const SCOPE_OPTIONS: Array<{ value: Scope; label: string; desc: string }> = [
  { value: "AUDIO", label: "Audio", desc: "Speaker, mixer, mic" },
  { value: "VISUAL", label: "Visual", desc: "Proyektor, layar, kamera" },
  { value: "EVENT", label: "Event", desc: "Tenda, kursi, meja" },
  { value: "SEKRETARIAT", label: "Sekretariat", desc: "Perangkat kerja & admin" },
  { value: "UMUM", label: "Umum", desc: "Semua kategori / cadangan" },
];

const SCOPE_VALUES: Scope[] = ["AUDIO", "VISUAL", "EVENT", "SEKRETARIAT", "UMUM"];

interface ContactFormDrawerProps {
  open: boolean;
  contact: ContactDTO | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

/** Form tambah/edit contact person (nomor WhatsApp & cakupan kategori). */
export function ContactFormDrawer({
  open,
  contact,
  onClose,
  onSaved,
}: ContactFormDrawerProps) {
  const formId = useId();

  const initialScope = SCOPE_VALUES.includes(contact?.kategoriScope as Scope)
    ? (contact?.kategoriScope as Scope)
    : "UMUM";

  const [nama, setNama] = useState(contact?.nama ?? "");
  const [divisi, setDivisi] = useState(contact?.divisi ?? "");
  const [noWa, setNoWa] = useState(contact?.noWa ?? "");
  const [kategoriScope, setKategoriScope] = useState<Scope>(initialScope);
  const [aktif, setAktif] = useState(contact ? contact.aktif : true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const waValid = isValidWa(noWa);

  const handleSubmit = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (busy) return;
    setError(null);

    if (nama.trim().length < 2) {
      setError("Nama CP minimal 2 karakter.");
      return;
    }
    if (nama.trim().length > 120) {
      setError("Nama CP maksimal 120 karakter.");
      return;
    }
    if (divisi.trim().length > 120) {
      setError("Divisi maksimal 120 karakter.");
      return;
    }
    if (!waValid) {
      setError("Nomor WhatsApp tidak valid. Contoh: 0812xxxxxxx atau 62812xxxxxxx.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(contact ? `/api/admin/cp/${contact.id}` : "/api/admin/cp", {
        method: contact ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: nama.trim(),
          divisi: divisi.trim(),
          noWa: noWa.trim(),
          kategoriScope,
          aktif,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!response.ok || !data.ok) {
        setError(data.error || "Gagal menyimpan contact person. Coba lagi.");
        return;
      }
      onSaved(
        data.message ||
          (contact ? "Contact person berhasil diperbarui." : "Contact person baru ditambahkan."),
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
      eyebrow={contact ? "Edit contact person" : "Contact person baru"}
      title={contact ? contact.nama : "Tambah CP"}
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
            className="btn btn-primary sm:min-w-[170px]"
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
                {contact ? "Simpan Perubahan" : "Tambah CP"}
              </>
            )}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {error ? (
          <div className="alert alert--error" role="alert">
            <AlertTriangle size={17} aria-hidden className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <label className="block">
          <span className="field-label">Nama CP *</span>
          <span className="relative block">
            <UserRound
              size={16}
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="text"
              className="field pl-9"
              value={nama}
              onChange={(event) => setNama(event.target.value)}
              placeholder="Nama pengurus yang bisa dihubungi"
              maxLength={120}
              autoComplete="off"
              required
            />
          </span>
        </label>

        <label className="block">
          <span className="field-label">Divisi / jabatan</span>
          <input
            type="text"
            className="field"
            value={divisi}
            onChange={(event) => setDivisi(event.target.value)}
            placeholder="Contoh: Divisi Audio HIMA TI"
            maxLength={120}
          />
        </label>

        <label className="block">
          <span className="field-label">Nomor WhatsApp *</span>
          <span className="relative block">
            <Phone
              size={16}
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="tel"
              className="field pl-9"
              value={noWa}
              onChange={(event) => setNoWa(event.target.value)}
              placeholder="0812xxxxxxx atau 62812xxxxxxx"
              maxLength={24}
              inputMode="tel"
              autoComplete="off"
              required
            />
          </span>
          <span className="field-hint mt-1 block">
            {noWa.trim() ? (
              waValid ? (
                <>
                  Terbaca sebagai{" "}
                  <span className="font-semibold text-text">{formatWaDisplay(noWa)}</span>. Nomor
                  disimpan format internasional (62…).
                </>
              ) : (
                "Nomor belum valid. Gunakan nomor Indonesia diawali 08 atau 628, minimal 10 digit."
              )
            ) : (
              "Nomor ini yang dipakai tombol WhatsApp di halaman publik dan detail barang."
            )}
          </span>
        </label>

        <fieldset>
          <legend className="field-label">Cakupan kategori *</legend>
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Cakupan kategori">
            {SCOPE_OPTIONS.map((option) => {
              const active = kategoriScope === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className="choice-card"
                  data-active={active}
                  onClick={() => setKategoriScope(option.value)}
                >
                  <span className="display text-lg leading-none text-text">{option.label}</span>
                  <span className="text-[0.7rem] leading-relaxed text-muted">{option.desc}</span>
                </button>
              );
            })}
          </div>
          <span className="field-hint mt-2 block">
            CP dengan cakupan yang sama dengan kategori barang akan dipilih otomatis saat menambah
            barang baru. Pilih <strong>Umum</strong> untuk CP cadangan yang bisa menangani semua
            kategori.
          </span>
        </fieldset>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 border-2 border-border bg-surface px-3 py-2.5">
          <input
            type="checkbox"
            className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]"
            checked={aktif}
            onChange={(event) => setAktif(event.target.checked)}
          />
          <span className="min-w-0">
            <span className="block text-sm font-extrabold text-text">
              Aktif &amp; tampil di halaman publik
            </span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted">
              Hilangkan centang bila CP sedang tidak bertugas. Data tetap tersimpan dan bisa
              diaktifkan kembali kapan saja.
            </span>
          </span>
        </label>
      </form>
    </Drawer>
  );
}
