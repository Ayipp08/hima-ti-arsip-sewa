"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Contact,
  ExternalLink,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AdminToast, type ToastMessage } from "@/components/admin/AdminToast";
import { ContactFormDrawer } from "@/components/admin/ContactFormDrawer";
import { ToneBadge } from "@/components/admin/StatusBadge";
import type { Tone } from "@/lib/constants";
import type { ContactDTO } from "@/lib/types";
import { formatWaDisplay, initials, waLink } from "@/lib/utils";

const SCOPE_META: Record<string, { label: string; tone: Tone }> = {
  AUDIO: { label: "Audio", tone: "cyan" },
  VISUAL: { label: "Visual", tone: "blue" },
  EVENT: { label: "Event", tone: "amber" },
  SEKRETARIAT: { label: "Sekretariat", tone: "green" },
  UMUM: { label: "Umum", tone: "neutral" },
};

function scopeMeta(scope: string): { label: string; tone: Tone } {
  return SCOPE_META[scope] ?? { label: scope || "Umum", tone: "neutral" };
}

function isPlaceholderNumber(noWa: string): boolean {
  return /^628120000000[1-2]$/.test(noWa);
}

interface ApiResult {
  ok?: boolean;
  error?: string;
  message?: string;
}

export function AdminContacts({
  contacts,
  usage,
}: {
  contacts: ContactDTO[];
  usage: Record<number, number>;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<{ open: boolean; contact: ContactDTO | null }>({
    open: false,
    contact: null,
  });
  const [busyId, setBusyId] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const placeholderContacts = useMemo(
    () => contacts.filter((contact) => isPlaceholderNumber(contact.noWa)),
    [contacts],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return contacts;
    return contacts.filter((contact) =>
      [
        contact.nama,
        contact.divisi,
        contact.noWa,
        formatWaDisplay(contact.noWa),
        contact.kategoriScope,
        scopeMeta(contact.kategoriScope).label,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [contacts, search]);

  const openForm = useCallback((contact: ContactDTO | null) => {
    setForm({ open: true, contact });
  }, []);

  const closeForm = useCallback(() => {
    setForm((previous) => ({ ...previous, open: false }));
  }, []);

  const handleSaved = useCallback(
    (message: string) => {
      setToast({ tone: "success", text: message });
      router.refresh();
    },
    [router],
  );

  const closeToast = useCallback(() => setToast(null), []);

  const handleDelete = useCallback(
    async (contact: ContactDTO) => {
      if (busyId !== null) return;
      const used = usage[contact.id] ?? 0;
      const confirmed = window.confirm(
        used > 0
          ? `"${contact.nama}" masih dipakai ${used} barang sehingga tidak bisa dihapus. Nonaktifkan saja lewat tombol Edit.\n\nTetap coba hapus?`
          : `Hapus contact person "${contact.nama}"?\n\nTindakan ini tidak dapat dibatalkan.`,
      );
      if (!confirmed) return;
      setBusyId(contact.id);
      try {
        const response = await fetch(`/api/admin/cp/${contact.id}`, { method: "DELETE" });
        const data = (await response.json().catch(() => ({}))) as ApiResult;
        if (!response.ok || !data.ok) {
          setToast({
            tone: "error",
            text: data.error || "Gagal menghapus contact person.",
          });
          return;
        }
        setToast({
          tone: "success",
          text: data.message || `CP ${contact.nama} dihapus.`,
        });
        router.refresh();
      } catch {
        setToast({
          tone: "error",
          text: "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.",
        });
      } finally {
        setBusyId(null);
      }
    },
    [busyId, router, usage],
  );

  const activeCount = contacts.filter((contact) => contact.aktif).length;

  return (
    <div className="flex flex-col gap-5">
      {/* ================= HEADER ================= */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="eyebrow">Narahubung WhatsApp</div>
          <h1 className="display mt-1.5 text-4xl leading-none text-text sm:text-5xl">
            Contact Person<span className="text-accent">.</span>
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted">
            Atur nomor WhatsApp pengurus per cakupan kategori. CP aktif tampil di katalog publik
            dan dipakai tombol &quot;Hubungi CP&quot; pada tiap barang.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary shrink-0 self-start sm:self-auto"
          onClick={() => openForm(null)}
        >
          <Plus size={16} aria-hidden />
          Tambah CP
        </button>
      </header>

      {/* ================= PERINGATAN PLACEHOLDER ================= */}
      {placeholderContacts.length > 0 ? (
        <div className="alert alert--warning" role="status">
          <AlertTriangle size={18} aria-hidden className="mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="font-extrabold">
              {placeholderContacts.length} CP masih memakai nomor WhatsApp placeholder
            </p>
            <p className="mt-1 text-xs leading-relaxed">
              Nomor contoh <span className="font-mono">6281200000001</span>–
              <span className="font-mono">6281200000002</span> belum tentu aktif:{" "}
              {placeholderContacts.map((contact) => contact.nama).join(", ")}. Segera ganti dengan
              nomor asli pengurus lewat tombol Edit agar tombol WhatsApp di halaman publik
              berfungsi.
            </p>
          </div>
        </div>
      ) : null}

      {/* ================= DAFTAR CP ================= */}
      <section className="panel hard-sm" aria-labelledby="daftar-cp-title">
        <div className="flex flex-col gap-3 border-b-2 border-frame p-3 sm:p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2
                id="daftar-cp-title"
                className="display text-2xl leading-none text-text sm:text-[1.75rem]"
              >
                Daftar contact person
              </h2>
              <p className="mt-1.5 text-xs text-muted" aria-live="polite">
                Menampilkan <strong className="text-text">{filtered.length}</strong> dari{" "}
                {contacts.length} CP · {activeCount} aktif
              </p>
            </div>
            {search.trim() ? (
              <button type="button" className="btn btn-sm" onClick={() => setSearch("")}>
                <X size={14} aria-hidden />
                Reset pencarian
              </button>
            ) : null}
          </div>

          <label className="block">
            <span className="field-label">Cari CP</span>
            <span className="relative block">
              <Search
                size={16}
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                className="field pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nama, divisi, nomor WhatsApp, atau cakupan…"
                maxLength={120}
              />
            </span>
          </label>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center border-2 border-frame bg-surface-alt">
              <Contact size={26} aria-hidden className="text-accent" />
            </span>
            <div>
              <p className="display text-2xl leading-none text-text">Tidak ada CP</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                {search.trim()
                  ? "Tidak ada contact person yang cocok dengan pencarian."
                  : "Belum ada contact person. Tambahkan narahubung agar pengunjung bisa menghubungi pengurus lewat WhatsApp."}
              </p>
            </div>
            {search.trim() ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setSearch("")}
              >
                Reset pencarian
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => openForm(null)}
              >
                <Plus size={14} aria-hidden />
                Tambah CP
              </button>
            )}
          </div>
        ) : (
          <>
            {/* ===== TABEL DESKTOP ===== */}
            <div className="hidden lg:block">
              <div className="overflow-x-auto">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Contact person</th>
                      <th>WhatsApp</th>
                      <th>Cakupan</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((contact) => {
                      const busy = busyId === contact.id;
                      const used = usage[contact.id] ?? 0;
                      const scope = scopeMeta(contact.kategoriScope);
                      const placeholder = isPlaceholderNumber(contact.noWa);
                      return (
                        <tr key={contact.id}>
                          <td>
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-frame bg-accent font-mono text-xs font-bold text-[var(--accent-contrast)]">
                                {initials(contact.nama)}
                              </span>
                              <div className="min-w-0">
                                <div className="max-w-[220px] break-words text-sm font-extrabold leading-snug text-text">
                                  {contact.nama}
                                </div>
                                <div className="mt-0.5 max-w-[220px] truncate text-xs text-muted">
                                  {contact.divisi || "Tanpa divisi"}
                                </div>
                                <div className="mt-0.5 font-mono text-[0.62rem] text-muted">
                                  Dipakai {used} barang
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <a
                              href={waLink(
                                contact.noWa,
                                `Halo ${contact.nama}, saya ingin bertanya tentang peminjaman/penyewaan barang HIMA TI.`,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[32px] items-center gap-1 font-mono text-xs font-bold text-accent hover:underline"
                            >
                              {formatWaDisplay(contact.noWa)}
                              <ExternalLink size={12} aria-hidden />
                            </a>
                            {placeholder ? (
                              <div className="mt-0.5">
                                <ToneBadge tone="amber">Placeholder</ToneBadge>
                              </div>
                            ) : null}
                          </td>
                          <td>
                            <ToneBadge tone={scope.tone}>{scope.label}</ToneBadge>
                          </td>
                          <td>
                            {contact.aktif ? (
                              <ToneBadge tone="green">Aktif</ToneBadge>
                            ) : (
                              <ToneBadge tone="neutral">Nonaktif</ToneBadge>
                            )}
                          </td>
                          <td>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => openForm(contact)}
                              >
                                <Pencil size={14} aria-hidden />
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-danger"
                                onClick={() => handleDelete(contact)}
                                disabled={busy}
                              >
                                {busy ? (
                                  <span className="spinner" aria-hidden />
                                ) : (
                                  <Trash2 size={14} aria-hidden />
                                )}
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ===== KARTU MOBILE ===== */}
            <ul className="flex flex-col gap-2.5 p-3 lg:hidden">
              {filtered.map((contact) => {
                const busy = busyId === contact.id;
                const used = usage[contact.id] ?? 0;
                const scope = scopeMeta(contact.kategoriScope);
                const placeholder = isPlaceholderNumber(contact.noWa);
                return (
                  <li key={contact.id} className="panel-soft p-3">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-frame bg-accent font-mono text-xs font-bold text-[var(--accent-contrast)]">
                        {initials(contact.nama)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-extrabold leading-snug text-text">
                          {contact.nama}
                        </p>
                        <p className="mt-0.5 break-words text-xs text-muted">
                          {contact.divisi || "Tanpa divisi"}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <ToneBadge tone={scope.tone}>{scope.label}</ToneBadge>
                          {contact.aktif ? (
                            <ToneBadge tone="green">Aktif</ToneBadge>
                          ) : (
                            <ToneBadge tone="neutral">Nonaktif</ToneBadge>
                          )}
                          {placeholder ? <ToneBadge tone="amber">Placeholder</ToneBadge> : null}
                        </div>
                      </div>
                    </div>

                    <a
                      href={waLink(
                        contact.noWa,
                        `Halo ${contact.nama}, saya ingin bertanya tentang peminjaman/penyewaan barang HIMA TI.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 flex min-h-[44px] items-center gap-2 border-2 border-border bg-surface-alt px-2.5 text-xs font-bold text-accent"
                    >
                      <Phone size={15} aria-hidden className="shrink-0" />
                      <span className="min-w-0 flex-1 truncate font-mono">
                        {formatWaDisplay(contact.noWa)}
                      </span>
                      <ExternalLink size={13} aria-hidden className="shrink-0" />
                    </a>

                    <p className="mt-1.5 font-mono text-[0.62rem] text-muted">
                      Dipakai {used} barang
                    </p>

                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        className="btn btn-sm flex-1"
                        onClick={() => openForm(contact)}
                      >
                        <Pencil size={14} aria-hidden />
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger flex-1"
                        onClick={() => handleDelete(contact)}
                        disabled={busy}
                      >
                        {busy ? (
                          <span className="spinner" aria-hidden />
                        ) : (
                          <Trash2 size={14} aria-hidden />
                        )}
                        Hapus
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <ContactFormDrawer
        key={form.contact?.id ?? "new"}
        open={form.open}
        contact={form.contact}
        onClose={closeForm}
        onSaved={handleSaved}
      />

      <AdminToast toast={toast} onClose={closeToast} />
    </div>
  );
}
